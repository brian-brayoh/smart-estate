import { Response } from 'express'
import { z } from 'zod'
import { prisma } from '../lib/prisma'
import { resolveEstateScope } from '../lib/estateScope'
import { AuthRequest } from '../types'

const createSchema = z.object({
  visitorName: z.string().min(1),
  phone: z.string().min(10),
  visitDate: z.string(),
  expectedTime: z.string(),
})

export async function getTodaysVisitors(req: AuthRequest, res: Response) {
  try {
    const estateId = await resolveEstateScope(req.user!)
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const tomorrow = new Date(today)
    tomorrow.setDate(tomorrow.getDate() + 1)

    const visitors = await prisma.visitor.findMany({
      where: {
        visitDate: { gte: today, lt: tomorrow },
        ...(estateId ? { tenant: { house: { estateId } } } : {}),
      },
      include: { tenant: { include: { user: true, house: true } } },
      orderBy: { expectedTime: 'asc' },
    })
    return res.json(visitors)
  } catch (e: any) {
    return res.status(403).json({ message: e.message })
  }
}

export async function getMyVisitors(req: AuthRequest, res: Response) {
  const tenant = await prisma.tenant.findUnique({ where: { userId: req.user!.userId } })
  if (!tenant) return res.status(404).json({ message: 'Tenant profile not found' })
  const visitors = await prisma.visitor.findMany({
    where: { tenantId: tenant.id },
    orderBy: { visitDate: 'desc' },
  })
  return res.json(visitors)
}

export async function registerVisitor(req: AuthRequest, res: Response) {
  const parsed = createSchema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ errors: parsed.error.flatten() })
  const tenant = await prisma.tenant.findUnique({ where: { userId: req.user!.userId } })
  if (!tenant) return res.status(404).json({ message: 'Tenant profile not found' })
  const visitor = await prisma.visitor.create({
    data: { ...parsed.data, tenantId: tenant.id, visitDate: new Date(parsed.data.visitDate) },
    include: { tenant: { include: { user: true, house: true } } },
  })
  return res.status(201).json(visitor)
}

export async function checkIn(req: AuthRequest, res: Response) {
  const visitor = await prisma.visitor.update({
    where: { id: Number(req.params.id) },
    data: { status: 'CHECKED_IN', checkIn: new Date() },
  })
  return res.json(visitor)
}

export async function checkOut(req: AuthRequest, res: Response) {
  const visitor = await prisma.visitor.update({
    where: { id: Number(req.params.id) },
    data: { status: 'CHECKED_OUT', checkOut: new Date() },
  })
  return res.json(visitor)
}
