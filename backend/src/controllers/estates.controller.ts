import { Response } from 'express'
import { z } from 'zod'
import { prisma } from '../lib/prisma'
import { AuthRequest } from '../types'

const estateSchema = z.object({
  name: z.string().min(1),
  location: z.string().min(1),
  managerId: z.number().optional(),
})

export async function getEstates(req: AuthRequest, res: Response) {
  const estates = await prisma.estate.findMany({
    include: {
      manager: { select: { id: true, name: true, email: true } },
      houses: { select: { id: true, status: true } },
    },
    orderBy: { createdAt: 'desc' },
  })

  const result = estates.map(e => ({
    ...e,
    totalHouses: e.houses.length,
    occupiedHouses: e.houses.filter(h => h.status === 'OCCUPIED').length,
    vacantHouses: e.houses.filter(h => h.status === 'VACANT').length,
  }))

  return res.json(result)
}

export async function getEstateById(req: AuthRequest, res: Response) {
  const estate = await prisma.estate.findUnique({
    where: { id: Number(req.params.id) },
    include: {
      manager: { select: { id: true, name: true, email: true } },
      houses: {
        include: { tenant: { include: { user: { select: { name: true, email: true } } } } },
        orderBy: { houseNumber: 'asc' },
      },
    },
  })
  if (!estate) return res.status(404).json({ message: 'Estate not found' })
  return res.json(estate)
}

export async function createEstate(req: AuthRequest, res: Response) {
  const parsed = estateSchema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ errors: parsed.error.flatten() })

  // If assigning a manager, verify the user exists and has MANAGER role
  if (parsed.data.managerId) {
    const mgr = await prisma.user.findUnique({ where: { id: parsed.data.managerId } })
    if (!mgr || mgr.role !== 'MANAGER') {
      return res.status(400).json({ message: 'User is not a manager' })
    }
    // Check manager isn't already assigned
    const existing = await prisma.estate.findUnique({ where: { managerId: parsed.data.managerId } })
    if (existing) {
      return res.status(400).json({ message: 'Manager is already assigned to another estate' })
    }
  }

  const estate = await prisma.estate.create({
    data: parsed.data,
    include: { manager: { select: { id: true, name: true, email: true } } },
  })
  return res.status(201).json(estate)
}

export async function updateEstate(req: AuthRequest, res: Response) {
  const parsed = estateSchema.partial().safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ errors: parsed.error.flatten() })

  if (parsed.data.managerId) {
    const mgr = await prisma.user.findUnique({ where: { id: parsed.data.managerId } })
    if (!mgr || mgr.role !== 'MANAGER') {
      return res.status(400).json({ message: 'User is not a manager' })
    }
  }

  const estate = await prisma.estate.update({
    where: { id: Number(req.params.id) },
    data: parsed.data,
    include: { manager: { select: { id: true, name: true, email: true } } },
  })
  return res.json(estate)
}

export async function deleteEstate(req: AuthRequest, res: Response) {
  const id = Number(req.params.id)
  const estate = await prisma.estate.findUnique({
    where: { id },
    include: { houses: true },
  })
  if (!estate) return res.status(404).json({ message: 'Estate not found' })
  if (estate.houses.length > 0) {
    return res.status(400).json({ message: 'Cannot delete estate with existing houses' })
  }
  await prisma.estate.delete({ where: { id } })
  return res.json({ message: 'Estate deleted' })
}
