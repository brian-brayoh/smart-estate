import { Response } from 'express'
import { prisma } from '../lib/prisma'
import { resolveEstateScope } from '../lib/estateScope'
import { sendSms, buildReminderMessage, buildThankYouMessage } from '../lib/sms'
import { AuthRequest } from '../types'

const currentMonth = () => new Date().toISOString().slice(0, 7)

// ── Helpers ────────────────────────────────────────────

async function getTenantWithBalance(tenantId: number) {
  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    include: {
      user: true,
      house: { include: { estate: true } },
      payments: { where: { monthPaid: currentMonth() } },
    },
  })
  if (!tenant) return null
  const paid = tenant.payments.reduce((sum, p) => sum + p.amount, 0)
  const balance = Math.max(0, tenant.house.rent - paid)
  return { ...tenant, balance, paidThisMonth: paid }
}

async function logSms(tenantId: number, phone: string, message: string, status: string) {
  await prisma.smsReminder.create({
    data: { tenantId, phone, message, status, month: currentMonth() },
  })
}

// ── Send reminder to one tenant ────────────────────────

export async function sendReminderToTenant(req: AuthRequest, res: Response) {
  const tenantId = Number(req.params.tenantId)

  try {
    const estateId = await resolveEstateScope(req.user!)
    const tenant = await getTenantWithBalance(tenantId)
    if (!tenant) return res.status(404).json({ message: 'Tenant not found' })
    if (estateId && tenant.house.estateId !== estateId) {
      return res.status(403).json({ message: 'Access denied' })
    }

    const isUnpaid = tenant.balance > 0
    const message = isUnpaid
      ? buildReminderMessage({
          tenantName: tenant.user.name,
          houseNumber: tenant.house.houseNumber,
          estateName: tenant.house.estate.name,
          balance: tenant.balance,
          monthPaid: currentMonth(),
        })
      : buildThankYouMessage({
          tenantName: tenant.user.name,
          houseNumber: tenant.house.houseNumber,
          amount: tenant.paidThisMonth,
          monthPaid: currentMonth(),
        })

    const result = await sendSms(tenant.phone, message)
    await logSms(tenantId, result.phone, message, result.success ? 'SENT' : 'FAILED')

    return res.json({
      message: result.success
        ? `SMS sent to ${tenant.user.name} (${result.phone})`
        : `SMS failed: ${result.error}`,
      success: result.success,
    })
  } catch (err: any) {
    return res.status(500).json({ message: err.message })
  }
}

// ── Send reminders to all unpaid tenants in estate ────

export async function sendBulkReminders(req: AuthRequest, res: Response) {
  try {
    const estateId = await resolveEstateScope(req.user!)
    const tenants = await prisma.tenant.findMany({
      where: estateId ? { house: { estateId } } : undefined,
      include: {
        user: true,
        house: { include: { estate: true } },
        payments: { where: { monthPaid: currentMonth() } },
      },
    })

    let sent = 0
    let failed = 0
    const results: any[] = []

    for (const tenant of tenants) {
      const paid = tenant.payments.reduce((sum, p) => sum + p.amount, 0)
      const balance = Math.max(0, tenant.house.rent - paid)
      if (balance === 0) continue // skip paid tenants

      const message = buildReminderMessage({
        tenantName: tenant.user.name,
        houseNumber: tenant.house.houseNumber,
        estateName: tenant.house.estate.name,
        balance,
        monthPaid: currentMonth(),
      })

      const result = await sendSms(tenant.phone, message)
      await logSms(tenant.id, result.phone, message, result.success ? 'SENT' : 'FAILED')

      if (result.success) sent++
      else failed++
      results.push({ tenant: tenant.user.name, phone: result.phone, success: result.success })
    }

    return res.json({ sent, failed, results, month: currentMonth() })
  } catch (err: any) {
    return res.status(500).json({ message: err.message })
  }
}

// ── Get SMS logs ───────────────────────────────────────

export async function getReminderLogs(req: AuthRequest, res: Response) {
  try {
    const estateId = await resolveEstateScope(req.user!)
    const { month } = req.query
    const logs = await prisma.smsReminder.findMany({
      where: {
        ...(month ? { month: String(month) } : {}),
        ...(estateId ? { tenant: { house: { estateId } } } : {}),
      },
      include: {
        tenant: { include: { user: true, house: true } },
      },
      orderBy: { sentAt: 'desc' },
    })
    return res.json(logs)
  } catch (err: any) {
    return res.status(500).json({ message: err.message })
  }
}

// ── Called by cron scheduler ───────────────────────────

export async function runScheduledReminders() {
  try {
    const tenants = await prisma.tenant.findMany({
      where: { status: 'ACTIVE' }, // don't remind tenants who have moved out
      include: {
        user: true,
        house: { include: { estate: true } },
        payments: { where: { monthPaid: currentMonth() } },
      },
    })

    let sent = 0
    let failed = 0

    for (const tenant of tenants) {
      const paid = tenant.payments.reduce((sum, p) => sum + p.amount, 0)
      const balance = Math.max(0, tenant.house.rent - paid)
      if (balance === 0) continue

      const message = buildReminderMessage({
        tenantName: tenant.user.name,
        houseNumber: tenant.house.houseNumber,
        estateName: tenant.house.estate.name,
        balance,
        monthPaid: currentMonth(),
      })

      const result = await sendSms(tenant.phone, message)
      await logSms(tenant.id, result.phone, message, result.success ? 'SENT' : 'FAILED')

      if (result.success) sent++
      else failed++
    }

    console.log(`[SMS Cron] Done — sent: ${sent}, failed: ${failed}`)
    return { sent, failed }
  } catch (err) {
    console.error('[SMS Cron] Error:', err)
    return { sent: 0, failed: 0, error: String(err) }
  }
}
