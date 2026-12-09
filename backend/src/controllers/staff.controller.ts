import { Response } from 'express'
import { z } from 'zod'
import bcrypt from 'bcryptjs'
import { randomBytes } from 'crypto'
import { prisma } from '../lib/prisma'
import { resolveEstateScope } from '../lib/estateScope'
import { AuthRequest } from '../types'

// Estate staff = GUARD and CARETAKER accounts attached to one estate.

const createStaffSchema = z.object({
  name: z.string().min(1),
  email: z.string().email(),
  phone: z.string().min(10).optional(),
  role: z.enum(['GUARD', 'CARETAKER']),
  password: z.string().min(6).default('staff123'),
  estateId: z.number().optional(), // SUPER_ADMIN only
})

const staffSelect = {
  id: true, name: true, email: true, phone: true, role: true, createdAt: true,
  staffEstate: { select: { id: true, name: true } },
} as const

export async function getStaff(req: AuthRequest, res: Response) {
  try {
    const estateId = await resolveEstateScope(req.user!)
    const staff = await prisma.user.findMany({
      where: {
        role: { in: ['GUARD', 'CARETAKER'] },
        ...(estateId ? { staffEstateId: estateId } : {}),
      },
      select: staffSelect,
      orderBy: { createdAt: 'desc' },
    })
    return res.json(staff)
  } catch (e: any) {
    return res.status(403).json({ message: e.message })
  }
}

export async function createStaff(req: AuthRequest, res: Response) {
  const parsed = createStaffSchema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ errors: parsed.error.flatten() })

  try {
    const scope = await resolveEstateScope(req.user!)
    const estateId = scope ?? parsed.data.estateId
    if (!estateId) return res.status(400).json({ message: 'estateId is required' })

    const exists = await prisma.user.findUnique({ where: { email: parsed.data.email } })
    if (exists) return res.status(400).json({ message: 'Email already in use' })

    const staff = await prisma.user.create({
      data: {
        name: parsed.data.name,
        email: parsed.data.email,
        phone: parsed.data.phone,
        role: parsed.data.role,
        password: await bcrypt.hash(parsed.data.password, 10),
        staffEstateId: estateId,
      },
      select: staffSelect,
    })
    return res.status(201).json(staff)
  } catch (e: any) {
    return res.status(403).json({ message: e.message })
  }
}

export async function deleteStaff(req: AuthRequest, res: Response) {
  try {
    const estateId = await resolveEstateScope(req.user!)
    const staff = await prisma.user.findUnique({ where: { id: Number(req.params.id) } })
    if (!staff || !['GUARD', 'CARETAKER'].includes(staff.role)) {
      return res.status(404).json({ message: 'Staff member not found' })
    }
    if (estateId && staff.staffEstateId !== estateId) {
      return res.status(403).json({ message: 'Access denied' })
    }
    // Audit logs reference the user, so a staff member with history is deactivated
    // (detached from the estate, password scrambled) instead of deleted.
    const logs = await prisma.auditLog.count({ where: { userId: staff.id } })
    if (logs > 0) {
      await prisma.user.update({
        where: { id: staff.id },
        data: { staffEstateId: null, password: await bcrypt.hash(randomBytes(24).toString('hex'), 10) },
      })
      return res.json({ message: 'Staff member removed from estate and login disabled' })
    }
    await prisma.user.delete({ where: { id: staff.id } })
    return res.json({ message: 'Staff member deleted' })
  } catch (e: any) {
    return res.status(403).json({ message: e.message })
  }
}
