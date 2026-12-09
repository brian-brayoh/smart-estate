import { Response } from 'express'
import { z } from 'zod'
import { prisma } from '../lib/prisma'
import { resolveEstateScope } from '../lib/estateScope'
import { AuthRequest } from '../types'

const paymentSchema = z.object({
  tenantId: z.number(),
  amount: z.number().positive(),
  monthPaid: z.string().regex(/^\d{4}-\d{2}$/, 'Format: YYYY-MM'),
  reference: z.string().optional(),
})

export async function getPayments(req: AuthRequest, res: Response) {
  try {
    const estateId = await resolveEstateScope(req.user!)
    const { tenantId } = req.query
    const payments = await prisma.rentPayment.findMany({
      where: {
        ...(tenantId ? { tenantId: Number(tenantId) } : {}),
        ...(estateId ? { tenant: { house: { estateId } } } : {}),
      },
      include: { tenant: { include: { user: true, house: true } } },
      orderBy: { paymentDate: 'desc' },
    })
    return res.json(payments)
  } catch (e: any) {
    return res.status(403).json({ message: e.message })
  }
}

export async function buildRentStatus(tenantId: number) {
  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    include: { house: true, payments: { orderBy: { paymentDate: 'desc' }, take: 12 } },
  })
  if (!tenant) return null
  const monthlyRent = tenant.house.rent
  const currentMonth = new Date().toISOString().slice(0, 7)
  const paidThisMonth = tenant.payments
    .filter(p => p.monthPaid === currentMonth)
    .reduce((sum, p) => sum + p.amount, 0)
  return {
    tenant,
    status: {
      tenantId: tenant.id,
      houseNumber: tenant.house.houseNumber,
      phone: tenant.phone,
      monthlyRent, paidThisMonth,
      balance: Math.max(0, monthlyRent - paidThisMonth),
      currentMonth, history: tenant.payments,
    },
  }
}

export async function getTenantRentStatus(req: AuthRequest, res: Response) {
  try {
    const tenantId = Number(req.params.tenantId)
    const result = await buildRentStatus(tenantId)
    if (!result) return res.status(404).json({ message: 'Tenant not found' })

    // Tenants may only see their own rent status
    if (req.user!.role === 'TENANT') {
      if (result.tenant.userId !== req.user!.userId) return res.status(403).json({ message: 'Access denied' })
      return res.json(result.status)
    }
    if (req.user!.role !== 'SUPER_ADMIN' && req.user!.role !== 'MANAGER') {
      return res.status(403).json({ message: 'Access denied' })
    }
    const estateId = await resolveEstateScope(req.user!)
    if (estateId && result.tenant.house.estateId !== estateId) {
      return res.status(403).json({ message: 'Access denied' })
    }
    return res.json(result.status)
  } catch (e: any) {
    return res.status(403).json({ message: e.message })
  }
}

// GET /payments/my-status — the logged-in tenant's own rent status
export async function getMyRentStatus(req: AuthRequest, res: Response) {
  const tenant = await prisma.tenant.findUnique({ where: { userId: req.user!.userId } })
  if (!tenant) return res.status(404).json({ message: 'Tenant profile not found' })
  const result = await buildRentStatus(tenant.id)
  return res.json(result!.status)
}

export async function recordPayment(req: AuthRequest, res: Response) {
  const parsed = paymentSchema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ errors: parsed.error.flatten() })

  try {
    const estateId = await resolveEstateScope(req.user!)
    if (estateId) {
      const tenant = await prisma.tenant.findUnique({
        where: { id: parsed.data.tenantId },
        include: { house: true },
      })
      if (!tenant || tenant.house.estateId !== estateId) {
        return res.status(403).json({ message: 'That tenant is not in your estate' })
      }
    }
    const payment = await prisma.rentPayment.create({
      data: parsed.data,
      include: { tenant: { include: { user: true } } },
    })
    return res.status(201).json(payment)
  } catch (e: any) {
    return res.status(403).json({ message: e.message })
  }
}
