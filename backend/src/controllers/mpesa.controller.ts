import { Request, Response } from 'express'
import { z } from 'zod'
import { MpesaTransaction, Prisma } from '@prisma/client'
import { prisma } from '../lib/prisma'
import { resolveEstateScope } from '../lib/estateScope'
import { auditLog } from '../lib/audit'
import { sendSms, buildMpesaReceiptMessage } from '../lib/sms'
import {
  mpesaConfigured, stkPush, stkQuery, registerC2BUrls, toMsisdn, isValidKenyanMsisdn,
} from '../lib/mpesa'
import { buildRentStatus } from './payments.controller'
import { AuthRequest } from '../types'

const currentMonth = () => new Date().toISOString().slice(0, 7)
const normalizeRef = (s: string) => s.toUpperCase().replace(/[\s\-_/]/g, '')

// A pending STK request older than this with no result is marked as failed
const STK_TIMEOUT_MS = 3 * 60 * 1000
// Don't ask Daraja for a status until the customer has had time to enter their PIN
const STK_QUERY_AFTER_MS = 20 * 1000

// ═══════════════════════════════════════════════════════════════════
// Shared: turn a confirmed M-Pesa transaction into a RentPayment
// ═══════════════════════════════════════════════════════════════════

/**
 * Idempotent: the PENDING/UNMATCHED → COMPLETED switch is a conditional update,
 * so a callback and a status poll arriving together can't record the payment twice.
 */
async function completeTransaction(
  txId: number,
  opts: {
    tenantId: number
    amount: number
    monthPaid: string
    method: 'MPESA_STK' | 'MPESA_PAYBILL'
    receipt?: string | null
    extra?: Prisma.MpesaTransactionUpdateManyMutationInput
  }
) {
  const created = await prisma.$transaction(async tx => {
    const claimed = await tx.mpesaTransaction.updateMany({
      where: { id: txId, status: { in: ['PENDING', 'UNMATCHED'] } },
      data: {
        status: 'COMPLETED',
        tenantId: opts.tenantId,
        amount: opts.amount,
        monthPaid: opts.monthPaid,
        ...(opts.receipt ? { mpesaReceipt: opts.receipt } : {}),
        ...opts.extra,
      },
    })
    if (claimed.count === 0) return null // already processed

    const payment = await tx.rentPayment.create({
      data: {
        tenantId: opts.tenantId,
        amount: opts.amount,
        monthPaid: opts.monthPaid,
        reference: opts.receipt ?? null,
        method: opts.method,
      },
    })
    await tx.mpesaTransaction.update({ where: { id: txId }, data: { paymentId: payment.id } })
    return payment
  })

  if (created) void notifyTenant(opts.tenantId, opts.amount, opts.monthPaid, opts.receipt)
  return created
}

async function notifyTenant(tenantId: number, amount: number, monthPaid: string, receipt?: string | null) {
  try {
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      include: { user: true, house: true },
    })
    if (!tenant) return
    const message = buildMpesaReceiptMessage({
      tenantName: tenant.user.name, houseNumber: tenant.house.houseNumber, amount, monthPaid, receipt,
    })
    const result = await sendSms(tenant.phone, message)
    await prisma.smsReminder.create({
      data: { tenantId, phone: result.phone, message, status: result.success ? 'SENT' : 'FAILED', month: monthPaid },
    })
    await auditLog(
      { userId: tenant.userId, role: 'TENANT', email: tenant.user.email },
      'MPESA_PAYMENT_RECEIVED', 'RentPayment', undefined,
      { details: { amount, monthPaid, receipt }, estateId: tenant.house.estateId }
    )
  } catch (err) {
    console.error('[M-Pesa] Post-payment notification failed:', err)
  }
}

// ═══════════════════════════════════════════════════════════════════
// Authenticated endpoints
// ═══════════════════════════════════════════════════════════════════

const stkSchema = z.object({
  tenantId: z.number().optional(), // managers: who to prompt. Tenants: ignored (always self)
  phone: z.string().min(9).optional(),
  amount: z.number().positive().max(250000).optional(),
  monthPaid: z.string().regex(/^\d{4}-\d{2}$/, 'Format: YYYY-MM').optional(),
})

// POST /mpesa/stk-push — send the M-Pesa PIN prompt to a phone
export async function initiateStkPush(req: AuthRequest, res: Response) {
  if (!mpesaConfigured()) return res.status(503).json({ message: 'M-Pesa is not configured on the server' })
  const parsed = stkSchema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ errors: parsed.error.flatten() })

  try {
    // Work out which tenant is paying
    let tenantId: number
    if (req.user!.role === 'TENANT') {
      const me = await prisma.tenant.findUnique({ where: { userId: req.user!.userId } })
      if (!me) return res.status(404).json({ message: 'Tenant profile not found' })
      tenantId = me.id
    } else {
      if (!parsed.data.tenantId) return res.status(400).json({ message: 'tenantId is required' })
      tenantId = parsed.data.tenantId
    }

    const result = await buildRentStatus(tenantId)
    if (!result) return res.status(404).json({ message: 'Tenant not found' })
    if (req.user!.role !== 'TENANT') {
      const estateId = await resolveEstateScope(req.user!)
      if (estateId && result.tenant.house.estateId !== estateId) {
        return res.status(403).json({ message: 'That tenant is not in your estate' })
      }
    }
    if (result.tenant.status !== 'ACTIVE') {
      return res.status(400).json({ message: 'Tenant is not active' })
    }

    const amount = parsed.data.amount ?? result.status.balance
    if (!amount || amount < 1) return res.status(400).json({ message: 'Nothing to pay — rent for this month is cleared' })

    const msisdn = toMsisdn(parsed.data.phone ?? result.tenant.phone)
    if (!isValidKenyanMsisdn(msisdn)) return res.status(400).json({ message: 'Enter a valid Safaricom number, e.g. 0712345678' })

    const monthPaid = parsed.data.monthPaid ?? currentMonth()
    const accountRef = result.tenant.house.houseNumber

    const response = await stkPush({ phone: msisdn, amount, accountRef, description: `Rent ${monthPaid}` })
    if (response.ResponseCode !== '0' || !response.CheckoutRequestID) {
      return res.status(502).json({
        message: response.errorMessage || response.ResponseDescription || 'M-Pesa did not accept the request',
      })
    }

    const tx = await prisma.mpesaTransaction.create({
      data: {
        type: 'STK',
        tenantId,
        phone: msisdn,
        amount: Math.ceil(amount),
        accountRef,
        monthPaid,
        checkoutRequestId: response.CheckoutRequestID,
        merchantRequestId: response.MerchantRequestID,
      },
    })

    return res.status(201).json({
      id: tx.id,
      status: tx.status,
      message: response.CustomerMessage || 'Check your phone and enter your M-Pesa PIN',
    })
  } catch (e: any) {
    console.error('[M-Pesa] STK push failed:', e)
    return res.status(502).json({ message: e.message || 'Could not reach M-Pesa' })
  }
}

// GET /mpesa/transactions/:id — poll the status of an STK request
export async function getTransactionStatus(req: AuthRequest, res: Response) {
  const tx = await prisma.mpesaTransaction.findUnique({
    where: { id: Number(req.params.id) },
    include: { tenant: { include: { house: true } } },
  })
  if (!tx) return res.status(404).json({ message: 'Transaction not found' })

  // Access: tenants see their own, managers their estate's, admins everything
  if (req.user!.role === 'TENANT') {
    if (tx.tenant?.userId !== req.user!.userId) return res.status(403).json({ message: 'Access denied' })
  } else {
    try {
      const estateId = await resolveEstateScope(req.user!)
      if (estateId && tx.tenant?.house.estateId !== estateId) return res.status(403).json({ message: 'Access denied' })
    } catch (e: any) {
      return res.status(403).json({ message: e.message })
    }
  }

  const fresh = tx.status === 'PENDING' && tx.type === 'STK' ? await resolvePendingStk(tx) : tx
  return res.json({
    id: fresh.id,
    status: fresh.status,
    amount: fresh.amount,
    monthPaid: fresh.monthPaid,
    mpesaReceipt: fresh.mpesaReceipt,
    resultDesc: fresh.resultDesc,
  })
}

/**
 * If Safaricom's callback hasn't arrived (always the case on localhost without a tunnel),
 * ask Daraja directly. Result codes: 0 = paid, 1032 = cancelled by user, 1037 = timeout,
 * 1 = insufficient balance, 2001 = wrong PIN.
 */
async function resolvePendingStk(tx: MpesaTransaction): Promise<MpesaTransaction> {
  const age = Date.now() - tx.createdAt.getTime()
  if (age < STK_QUERY_AFTER_MS || !tx.checkoutRequestId || !tx.tenantId) return tx

  try {
    const q = await stkQuery(tx.checkoutRequestId)
    if (q.ResultCode !== undefined) {
      const code = Number(q.ResultCode)
      if (code === 0) {
        await completeTransaction(tx.id, {
          tenantId: tx.tenantId, amount: tx.amount, monthPaid: tx.monthPaid, method: 'MPESA_STK',
          extra: { resultCode: 0, resultDesc: q.ResultDesc },
        })
      } else {
        await prisma.mpesaTransaction.updateMany({
          where: { id: tx.id, status: 'PENDING' },
          data: { status: 'FAILED', resultCode: code, resultDesc: q.ResultDesc },
        })
      }
    } else if (age > STK_TIMEOUT_MS) {
      // Still "being processed" after 3 minutes — treat as abandoned
      await prisma.mpesaTransaction.updateMany({
        where: { id: tx.id, status: 'PENDING' },
        data: { status: 'FAILED', resultDesc: 'Timed out waiting for M-Pesa confirmation' },
      })
    }
  } catch (err) {
    console.error('[M-Pesa] STK query failed:', err)
  }
  return (await prisma.mpesaTransaction.findUnique({ where: { id: tx.id } }))!
}

// GET /mpesa/transactions?status=UNMATCHED — paybill payments we couldn't match to a house
export async function listTransactions(req: AuthRequest, res: Response) {
  try {
    const estateId = await resolveEstateScope(req.user!)
    const status = req.query.status as string | undefined
    const where: Prisma.MpesaTransactionWhereInput = {
      ...(status ? { status: status as any } : {}),
    }
    // Unmatched payments belong to no estate yet, so only SUPER_ADMIN sees them.
    // Managers see transactions for tenants in their estate.
    if (estateId) where.tenant = { house: { estateId } }

    const txs = await prisma.mpesaTransaction.findMany({
      where,
      include: { tenant: { include: { user: { select: { name: true } }, house: { select: { houseNumber: true } } } } },
      orderBy: { createdAt: 'desc' },
      take: 200,
    })
    return res.json(txs.map(({ rawCallback, ...t }) => t))
  } catch (e: any) {
    return res.status(403).json({ message: e.message })
  }
}

const allocateSchema = z.object({
  tenantId: z.number(),
  monthPaid: z.string().regex(/^\d{4}-\d{2}$/, 'Format: YYYY-MM'),
})

// POST /mpesa/transactions/:id/allocate — assign an unmatched paybill payment to a tenant
export async function allocateTransaction(req: AuthRequest, res: Response) {
  const parsed = allocateSchema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ errors: parsed.error.flatten() })

  const tx = await prisma.mpesaTransaction.findUnique({ where: { id: Number(req.params.id) } })
  if (!tx) return res.status(404).json({ message: 'Transaction not found' })
  if (tx.status !== 'UNMATCHED') return res.status(400).json({ message: 'Only unmatched payments can be allocated' })

  const tenant = await prisma.tenant.findUnique({ where: { id: parsed.data.tenantId } })
  if (!tenant) return res.status(404).json({ message: 'Tenant not found' })

  const payment = await completeTransaction(tx.id, {
    tenantId: tenant.id,
    amount: tx.amount,
    monthPaid: parsed.data.monthPaid,
    method: 'MPESA_PAYBILL',
    receipt: tx.mpesaReceipt,
  })
  if (!payment) return res.status(409).json({ message: 'This payment was already allocated' })
  return res.json({ message: 'Payment allocated', payment })
}

// POST /mpesa/register-c2b — one-off: tell Safaricom where to send paybill payments
export async function registerC2B(_req: AuthRequest, res: Response) {
  if (!mpesaConfigured()) return res.status(503).json({ message: 'M-Pesa is not configured on the server' })
  try {
    const result = await registerC2BUrls()
    return res.json(result)
  } catch (e: any) {
    return res.status(502).json({ message: e.message })
  }
}

// ═══════════════════════════════════════════════════════════════════
// Public Safaricom callbacks — mounted at /api/pay-hooks/*/:secret
// Always answer 200 quickly; Safaricom retries otherwise.
// ═══════════════════════════════════════════════════════════════════

function secretOk(req: Request): boolean {
  const expected = process.env.MPESA_CALLBACK_SECRET
  return Boolean(expected) && req.params.secret === expected
}

const ACK = { ResultCode: 0, ResultDesc: 'Accepted' }

// POST /api/pay-hooks/stk/:secret
export async function stkCallback(req: Request, res: Response) {
  if (!secretOk(req)) return res.status(404).end()
  res.json(ACK)

  try {
    const cb = req.body?.Body?.stkCallback
    if (!cb?.CheckoutRequestID) return
    const tx = await prisma.mpesaTransaction.findUnique({ where: { checkoutRequestId: cb.CheckoutRequestID } })
    if (!tx || !tx.tenantId) return

    const raw = JSON.stringify(req.body)
    const code = Number(cb.ResultCode)
    if (code !== 0) {
      await prisma.mpesaTransaction.updateMany({
        where: { id: tx.id, status: 'PENDING' },
        data: { status: 'FAILED', resultCode: code, resultDesc: cb.ResultDesc, rawCallback: raw },
      })
      return
    }

    const items: { Name: string; Value?: string | number }[] = cb.CallbackMetadata?.Item ?? []
    const get = (n: string) => items.find(i => i.Name === n)?.Value
    const receipt = get('MpesaReceiptNumber') ? String(get('MpesaReceiptNumber')) : null
    const amount = Number(get('Amount') ?? tx.amount)

    const payment = await completeTransaction(tx.id, {
      tenantId: tx.tenantId, amount, monthPaid: tx.monthPaid, method: 'MPESA_STK', receipt,
      extra: { resultCode: 0, resultDesc: cb.ResultDesc, rawCallback: raw },
    })

    // Already completed by a status poll (which has no receipt number) — attach the receipt now
    if (!payment && receipt) {
      const done = await prisma.mpesaTransaction.update({
        where: { id: tx.id },
        data: { mpesaReceipt: receipt, rawCallback: raw },
      })
      if (done.paymentId) {
        await prisma.rentPayment.update({ where: { id: done.paymentId }, data: { reference: receipt } })
      }
    }
  } catch (err) {
    console.error('[M-Pesa] STK callback error:', err)
  }
}

async function findTenantByAccount(billRef: string) {
  const ref = normalizeRef(billRef || '')
  if (!ref) return null
  const tenants = await prisma.tenant.findMany({
    where: { status: 'ACTIVE' },
    include: { house: true },
  })
  const matches = tenants.filter(t => normalizeRef(t.house.houseNumber) === ref)
  // Same house number in two estates → ambiguous; leave for manual allocation
  return matches.length === 1 ? matches[0] : null
}

// POST /api/pay-hooks/c2b/validate/:secret
// Only called if Safaricom has enabled external validation on your paybill.
export async function c2bValidation(req: Request, res: Response) {
  if (!secretOk(req)) return res.status(404).end()
  // Accept everything: a mistyped account number becomes an UNMATCHED payment the
  // manager can allocate, which is better than bouncing a tenant's rent.
  return res.json({ ResultCode: '0', ResultDesc: 'Accepted' })
}

// POST /api/pay-hooks/c2b/confirm/:secret
export async function c2bConfirmation(req: Request, res: Response) {
  if (!secretOk(req)) return res.status(404).end()
  res.json(ACK)

  try {
    const b = req.body ?? {}
    if (!b.TransID) return
    const existing = await prisma.mpesaTransaction.findUnique({ where: { mpesaReceipt: String(b.TransID) } })
    if (existing) return // Safaricom retry

    const tenant = await findTenantByAccount(String(b.BillRefNumber ?? ''))
    const payerName = [b.FirstName, b.MiddleName, b.LastName].filter(Boolean).join(' ') || null
    const amount = Number(b.TransAmount)

    const tx = await prisma.mpesaTransaction.create({
      data: {
        type: 'C2B',
        status: tenant ? 'PENDING' : 'UNMATCHED',
        tenantId: tenant?.id ?? null,
        phone: String(b.MSISDN ?? ''),
        amount,
        accountRef: String(b.BillRefNumber ?? ''),
        monthPaid: currentMonth(),
        mpesaReceipt: String(b.TransID),
        payerName,
        rawCallback: JSON.stringify(b),
      },
    })

    if (tenant) {
      await completeTransaction(tx.id, {
        tenantId: tenant.id, amount, monthPaid: tx.monthPaid, method: 'MPESA_PAYBILL', receipt: tx.mpesaReceipt,
      })
    }
  } catch (err) {
    console.error('[M-Pesa] C2B confirmation error:', err)
  }
}
