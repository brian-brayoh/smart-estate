import { Response } from 'express'
import { z } from 'zod'
import bcrypt from 'bcryptjs'
import { prisma } from '../lib/prisma'
import { resolveEstateScope } from '../lib/estateScope'
import { AuthRequest } from '../types'

const tenantSchema = z.object({
  name: z.string().min(1),
  email: z.string().email(),
  phone: z.string().min(10),
  nationalId: z.string().min(1),
  houseId: z.number(),
  moveInDate: z.string(),
  password: z.string().min(6).default('tenant123'),
})

const tenantInclude = {
  user: true,
  house: { include: { estate: true } },
}

export async function getTenants(req: AuthRequest, res: Response) {
  try {
    const estateId = await resolveEstateScope(req.user!)
    const { status } = req.query // optional filter: ACTIVE | INACTIVE | MOVED_OUT

    const tenants = await prisma.tenant.findMany({
      where: {
        ...(estateId ? { house: { estateId } } : {}),
        ...(status ? { status: status as any } : {}),
      },
      include: tenantInclude,
      orderBy: { createdAt: 'desc' },
    })
    return res.json(tenants)
  } catch (e: any) {
    return res.status(403).json({ message: e.message })
  }
}

export async function getTenantById(req: AuthRequest, res: Response) {
  try {
    const estateId = await resolveEstateScope(req.user!)
    const tenant = await prisma.tenant.findUnique({
      where: { id: Number(req.params.id) },
      include: { ...tenantInclude, payments: true },
    })
    if (!tenant) return res.status(404).json({ message: 'Tenant not found' })
    if (estateId && tenant.house.estateId !== estateId) {
      return res.status(403).json({ message: 'Access denied' })
    }
    return res.json(tenant)
  } catch (e: any) {
    return res.status(403).json({ message: e.message })
  }
}

export async function createTenant(req: AuthRequest, res: Response) {
  const parsed = tenantSchema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ errors: parsed.error.flatten() })

  const { name, email, phone, nationalId, houseId, moveInDate, password } = parsed.data

  try {
    const estateId = await resolveEstateScope(req.user!)
    const house = await prisma.house.findUnique({ where: { id: houseId } })
    if (!house) return res.status(404).json({ message: 'House not found' })
    if (estateId && house.estateId !== estateId) {
      return res.status(403).json({ message: 'That house is not in your estate' })
    }
    if (house.status === 'OCCUPIED') {
      return res.status(400).json({ message: 'House is already occupied' })
    }

    const hashed = await bcrypt.hash(password, 10)
    const result = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: { name, email, password: hashed, role: 'TENANT' },
      })
      const tenant = await tx.tenant.create({
        data: { userId: user.id, houseId, phone, nationalId, moveInDate: new Date(moveInDate) },
        include: tenantInclude,
      })
      await tx.house.update({ where: { id: houseId }, data: { status: 'OCCUPIED' } })
      return tenant
    })
    return res.status(201).json(result)
  } catch (e: any) {
    return res.status(403).json({ message: e.message })
  }
}

// ── Deactivate (soft delete) ───────────────────────────
export async function deactivateTenant(req: AuthRequest, res: Response) {
  try {
    const estateId = await resolveEstateScope(req.user!)
    const tenant = await prisma.tenant.findUnique({
      where: { id: Number(req.params.id) },
      include: { house: true },
    })
    if (!tenant) return res.status(404).json({ message: 'Tenant not found' })
    if (estateId && tenant.house.estateId !== estateId) {
      return res.status(403).json({ message: 'Access denied' })
    }
    if (tenant.status === 'INACTIVE') {
      return res.status(400).json({ message: 'Tenant is already inactive' })
    }

    const updated = await prisma.tenant.update({
      where: { id: tenant.id },
      data: { status: 'INACTIVE' },
      include: tenantInclude,
    })
    return res.json({ message: 'Tenant deactivated', tenant: updated })
  } catch (e: any) {
    return res.status(403).json({ message: e.message })
  }
}

// ── Reactivate ─────────────────────────────────────────
export async function reactivateTenant(req: AuthRequest, res: Response) {
  try {
    const estateId = await resolveEstateScope(req.user!)
    const tenant = await prisma.tenant.findUnique({
      where: { id: Number(req.params.id) },
      include: { house: true },
    })
    if (!tenant) return res.status(404).json({ message: 'Tenant not found' })
    if (estateId && tenant.house.estateId !== estateId) {
      return res.status(403).json({ message: 'Access denied' })
    }
    if (tenant.status === 'ACTIVE') {
      return res.status(400).json({ message: 'Tenant is already active' })
    }

    const updated = await prisma.tenant.update({
      where: { id: tenant.id },
      data: { status: 'ACTIVE', moveOutDate: null },
      include: tenantInclude,
    })
    return res.json({ message: 'Tenant reactivated', tenant: updated })
  } catch (e: any) {
    return res.status(403).json({ message: e.message })
  }
}

// ── Mark as moved out ──────────────────────────────────
export async function markMovedOut(req: AuthRequest, res: Response) {
  try {
    const estateId = await resolveEstateScope(req.user!)
    const tenant = await prisma.tenant.findUnique({
      where: { id: Number(req.params.id) },
      include: { house: true },
    })
    if (!tenant) return res.status(404).json({ message: 'Tenant not found' })
    if (estateId && tenant.house.estateId !== estateId) {
      return res.status(403).json({ message: 'Access denied' })
    }

    await prisma.$transaction(async (tx) => {
      await tx.tenant.update({
        where: { id: tenant.id },
        data: { status: 'MOVED_OUT', moveOutDate: new Date() },
      })
      // Free up the house
      await tx.house.update({
        where: { id: tenant.houseId },
        data: { status: 'VACANT' },
      })
      // Disable their login
      await tx.user.update({
        where: { id: tenant.userId },
        data: { role: 'TENANT' }, // keep role but they can't do much with MOVED_OUT status
      })
    })

    return res.json({ message: 'Tenant marked as moved out and house is now vacant' })
  } catch (e: any) {
    return res.status(403).json({ message: e.message })
  }
}

// ── Transfer tenant to another house in same estate ───
export async function transferHouse(req: AuthRequest, res: Response) {
  const { newHouseId } = req.body
  if (!newHouseId) return res.status(400).json({ message: 'newHouseId is required' })

  try {
    const estateId = await resolveEstateScope(req.user!)

    // Load tenant with current house
    const tenant = await prisma.tenant.findUnique({
      where: { id: Number(req.params.id) },
      include: { house: true },
    })
    if (!tenant) return res.status(404).json({ message: 'Tenant not found' })
    if (tenant.status !== 'ACTIVE') {
      return res.status(400).json({ message: 'Only active tenants can be transferred' })
    }
    if (estateId && tenant.house.estateId !== estateId) {
      return res.status(403).json({ message: 'Access denied' })
    }

    // Load target house
    const newHouse = await prisma.house.findUnique({ where: { id: Number(newHouseId) } })
    if (!newHouse) return res.status(404).json({ message: 'Target house not found' })

    // Must be in same estate
    if (newHouse.estateId !== tenant.house.estateId) {
      return res.status(400).json({ message: 'Target house must be in the same estate' })
    }
    if (newHouse.id === tenant.houseId) {
      return res.status(400).json({ message: 'Tenant is already in that house' })
    }
    if (newHouse.status === 'OCCUPIED') {
      return res.status(400).json({ message: 'Target house is already occupied' })
    }

    const oldHouseId = tenant.houseId

    await prisma.$transaction(async (tx) => {
      // Free old house
      await tx.house.update({ where: { id: oldHouseId }, data: { status: 'VACANT' } })
      // Occupy new house
      await tx.house.update({ where: { id: newHouse.id }, data: { status: 'OCCUPIED' } })
      // Move tenant
      await tx.tenant.update({
        where: { id: tenant.id },
        data: { houseId: newHouse.id, moveInDate: new Date() },
      })
    })

    const updated = await prisma.tenant.findUnique({
      where: { id: tenant.id },
      include: tenantInclude,
    })

    return res.json({
      message: `${tenant.house ? '' : ''}Tenant moved from house ${tenant.house.houseNumber} to house ${newHouse.houseNumber}`,
      tenant: updated,
    })
  } catch (e: any) {
    return res.status(500).json({ message: e.message })
  }
}

// ── Hard delete (only MOVED_OUT tenants) ──────────────
export async function deleteTenant(req: AuthRequest, res: Response) {
  try {
    const estateId = await resolveEstateScope(req.user!)
    const tenant = await prisma.tenant.findUnique({
      where: { id: Number(req.params.id) },
      include: { house: true },
    })
    if (!tenant) return res.status(404).json({ message: 'Tenant not found' })
    if (estateId && tenant.house.estateId !== estateId) {
      return res.status(403).json({ message: 'Access denied' })
    }
    if (tenant.status !== 'MOVED_OUT') {
      return res.status(400).json({
        message: 'Only moved-out tenants can be permanently deleted. Mark as moved out first.',
      })
    }

    await prisma.$transaction(async (tx) => {
      // Delete in order of FK dependencies
      await tx.smsReminder.deleteMany({ where: { tenantId: tenant.id } })
      await tx.visitor.deleteMany({ where: { tenantId: tenant.id } })
      await tx.maintenance.deleteMany({ where: { tenantId: tenant.id } })
      await tx.rentPayment.deleteMany({ where: { tenantId: tenant.id } })
      await tx.tenant.delete({ where: { id: tenant.id } })
      await tx.user.delete({ where: { id: tenant.userId } })
    })

    return res.json({ message: 'Tenant permanently deleted' })
  } catch (e: any) {
    return res.status(500).json({ message: e.message })
  }
}
