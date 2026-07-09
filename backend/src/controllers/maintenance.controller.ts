import { Response } from 'express'
import { z } from 'zod'
import { prisma } from '../lib/prisma'
import { resolveEstateScope } from '../lib/estateScope'
import { AuthRequest } from '../types'

const createSchema = z.object({
  title: z.string().min(1),
  description: z.string().min(1),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH']).default('MEDIUM'),
})

const statusSchema = z.object({
  status: z.enum(['PENDING', 'ASSIGNED', 'COMPLETED']),
})

export async function getRequests(req: AuthRequest, res: Response) {
  try {
    const estateId = await resolveEstateScope(req.user!)
    const requests = await prisma.maintenance.findMany({
      where: estateId ? { house: { estateId } } : undefined,
      include: { tenant: { include: { user: true } }, house: true },
      orderBy: { createdAt: 'desc' },
    })
    return res.json(requests)
  } catch (e: any) {
    return res.status(403).json({ message: e.message })
  }
}

export async function getMyRequests(req: AuthRequest, res: Response) {
  const tenant = await prisma.tenant.findUnique({ where: { userId: req.user!.userId } })
  if (!tenant) return res.status(404).json({ message: 'Tenant profile not found' })
  const requests = await prisma.maintenance.findMany({
    where: { tenantId: tenant.id },
    include: { house: true },
    orderBy: { createdAt: 'desc' },
  })
  return res.json(requests)
}

export async function createRequest(req: AuthRequest, res: Response) {
  const parsed = createSchema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ errors: parsed.error.flatten() })
  const tenant = await prisma.tenant.findUnique({ where: { userId: req.user!.userId } })
  if (!tenant) return res.status(404).json({ message: 'Tenant profile not found' })
  const request = await prisma.maintenance.create({
    data: { ...parsed.data, tenantId: tenant.id, houseId: tenant.houseId },
    include: { house: true },
  })
  return res.status(201).json(request)
}

export async function updateStatus(req: AuthRequest, res: Response) {
  const parsed = statusSchema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ errors: parsed.error.flatten() })

  try {
    const estateId = await resolveEstateScope(req.user!)
    const existing = await prisma.maintenance.findUnique({
      where: { id: Number(req.params.id) },
      include: { house: true },
    })
    if (!existing) return res.status(404).json({ message: 'Request not found' })
    if (estateId && existing.house.estateId !== estateId) {
      return res.status(403).json({ message: 'Access denied' })
    }
    const request = await prisma.maintenance.update({
      where: { id: Number(req.params.id) },
      data: { status: parsed.data.status },
      include: { tenant: { include: { user: true } }, house: true },
    })
    return res.json(request)
  } catch (e: any) {
    return res.status(403).json({ message: e.message })
  }
}
