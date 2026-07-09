import { Response } from 'express'
import { z } from 'zod'
import { prisma } from '../lib/prisma'
import { resolveEstateScope } from '../lib/estateScope'
import { AuthRequest } from '../types'

const houseSchema = z.object({
  estateId: z.number(),
  houseNumber: z.string().min(1),
  type: z.string().min(1),
  rent: z.number().positive(),
})

export async function getHouses(req: AuthRequest, res: Response) {
  try {
    const estateId = await resolveEstateScope(req.user!)
    const houses = await prisma.house.findMany({
      where: estateId ? { estateId } : undefined,
      include: { estate: true, tenant: { include: { user: true } } },
      orderBy: { houseNumber: 'asc' },
    })
    return res.json(houses)
  } catch (e: any) {
    return res.status(403).json({ message: e.message })
  }
}

export async function getHouseById(req: AuthRequest, res: Response) {
  try {
    const estateId = await resolveEstateScope(req.user!)
    const house = await prisma.house.findUnique({
      where: { id: Number(req.params.id) },
      include: { estate: true, tenant: { include: { user: true } } },
    })
    if (!house) return res.status(404).json({ message: 'House not found' })
    if (estateId && house.estateId !== estateId) {
      return res.status(403).json({ message: 'Access denied' })
    }
    return res.json(house)
  } catch (e: any) {
    return res.status(403).json({ message: e.message })
  }
}

export async function createHouse(req: AuthRequest, res: Response) {
  const parsed = houseSchema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ errors: parsed.error.flatten() })

  try {
    const estateId = await resolveEstateScope(req.user!)
    // Manager can only add to their own estate
    if (estateId && parsed.data.estateId !== estateId) {
      return res.status(403).json({ message: 'You can only add houses to your own estate' })
    }
    const house = await prisma.house.create({ data: parsed.data })
    return res.status(201).json(house)
  } catch (e: any) {
    return res.status(403).json({ message: e.message })
  }
}

export async function updateHouse(req: AuthRequest, res: Response) {
  try {
    const estateId = await resolveEstateScope(req.user!)
    const existing = await prisma.house.findUnique({ where: { id: Number(req.params.id) } })
    if (!existing) return res.status(404).json({ message: 'House not found' })
    if (estateId && existing.estateId !== estateId) {
      return res.status(403).json({ message: 'Access denied' })
    }
    const house = await prisma.house.update({
      where: { id: Number(req.params.id) },
      data: req.body,
    })
    return res.json(house)
  } catch (e: any) {
    return res.status(403).json({ message: e.message })
  }
}
