import { Response } from 'express'
import { z } from 'zod'
import bcrypt from 'bcryptjs'
import { prisma } from '../lib/prisma'
import { AuthRequest } from '../types'

const createManagerSchema = z.object({
  name: z.string().min(1),
  email: z.string().email(),
  password: z.string().min(6).default('manager123'),
})

export async function getManagers(req: AuthRequest, res: Response) {
  const managers = await prisma.user.findMany({
    where: { role: 'MANAGER' },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      createdAt: true,
      estate: { select: { id: true, name: true, location: true } },
    },
    orderBy: { createdAt: 'desc' },
  })
  return res.json(managers)
}

export async function createManager(req: AuthRequest, res: Response) {
  const parsed = createManagerSchema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ errors: parsed.error.flatten() })

  const exists = await prisma.user.findUnique({ where: { email: parsed.data.email } })
  if (exists) return res.status(400).json({ message: 'Email already in use' })

  const hashed = await bcrypt.hash(parsed.data.password, 10)
  const manager = await prisma.user.create({
    data: { name: parsed.data.name, email: parsed.data.email, password: hashed, role: 'MANAGER' },
    select: { id: true, name: true, email: true, role: true, createdAt: true },
  })
  return res.status(201).json(manager)
}

export async function deleteManager(req: AuthRequest, res: Response) {
  const id = Number(req.params.id)
  const manager = await prisma.user.findUnique({
    where: { id },
    include: { estate: true },
  })
  if (!manager) return res.status(404).json({ message: 'Manager not found' })
  if (manager.estate) {
    return res.status(400).json({ message: 'Unassign manager from estate before deleting' })
  }
  await prisma.user.delete({ where: { id } })
  return res.json({ message: 'Manager deleted' })
}
