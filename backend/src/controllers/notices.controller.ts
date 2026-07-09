import { Response } from 'express'
import { z } from 'zod'
import { prisma } from '../lib/prisma'
import { resolveEstateScope } from '../lib/estateScope'
import { AuthRequest } from '../types'

const noticeSchema = z.object({
  title: z.string().min(1, 'Title is required'),
  body: z.string().min(1, 'Body is required'),
  category: z.enum(['GENERAL', 'WATER', 'ELECTRICITY', 'MAINTENANCE', 'MEETING', 'SECURITY', 'EMERGENCY']).default('GENERAL'),
  pinned: z.boolean().default(false),
  expiresAt: z.string().optional().nullable(),
})

const noticeInclude = {
  author: { select: { id: true, name: true, role: true } },
  estate: { select: { id: true, name: true } },
}

export async function getNotices(req: AuthRequest, res: Response) {
  try {
    const estateId = await resolveEstateScope(req.user!)

    // For tenant — resolve their estate from their house
    let scopedEstateId = estateId
    if (req.user!.role === 'TENANT') {
      const tenant = await prisma.tenant.findUnique({
        where: { userId: req.user!.userId },
        include: { house: true },
      })
      if (!tenant) return res.status(404).json({ message: 'Tenant profile not found' })
      scopedEstateId = tenant.house.estateId
    }

    const now = new Date()
    const notices = await prisma.notice.findMany({
      where: {
        ...(scopedEstateId ? { estateId: scopedEstateId } : {}),
        OR: [
          { expiresAt: null },
          { expiresAt: { gte: now } },
        ],
      },
      include: noticeInclude,
      orderBy: [
        { pinned: 'desc' },
        { createdAt: 'desc' },
      ],
    })
    return res.json(notices)
  } catch (e: any) {
    return res.status(403).json({ message: e.message })
  }
}

export async function createNotice(req: AuthRequest, res: Response) {
  const parsed = noticeSchema.safeParse(req.body)
  if (!parsed.success) {
    const msg = Object.values(parsed.error.flatten().fieldErrors)[0]?.[0] || 'Invalid input'
    return res.status(400).json({ message: msg })
  }

  try {
    const estateId = await resolveEstateScope(req.user!)
    if (!estateId) return res.status(400).json({ message: 'Super Admin must specify an estateId' })

    const notice = await prisma.notice.create({
      data: {
        title: parsed.data.title,
        body: parsed.data.body,
        category: parsed.data.category,
        pinned: parsed.data.pinned,
        expiresAt: parsed.data.expiresAt ? new Date(parsed.data.expiresAt) : null,
        estateId,
        authorId: req.user!.userId,
      },
      include: noticeInclude,
    })
    return res.status(201).json(notice)
  } catch (e: any) {
    return res.status(403).json({ message: e.message })
  }
}

export async function updateNotice(req: AuthRequest, res: Response) {
  const parsed = noticeSchema.partial().safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ errors: parsed.error.flatten() })

  try {
    const estateId = await resolveEstateScope(req.user!)
    const existing = await prisma.notice.findUnique({ where: { id: Number(req.params.id) } })
    if (!existing) return res.status(404).json({ message: 'Notice not found' })
    if (estateId && existing.estateId !== estateId) {
      return res.status(403).json({ message: 'Access denied' })
    }

    const notice = await prisma.notice.update({
      where: { id: Number(req.params.id) },
      data: {
        ...parsed.data,
        expiresAt: parsed.data.expiresAt ? new Date(parsed.data.expiresAt) : null,
      },
      include: noticeInclude,
    })
    return res.json(notice)
  } catch (e: any) {
    return res.status(403).json({ message: e.message })
  }
}

export async function deleteNotice(req: AuthRequest, res: Response) {
  try {
    const estateId = await resolveEstateScope(req.user!)
    const existing = await prisma.notice.findUnique({ where: { id: Number(req.params.id) } })
    if (!existing) return res.status(404).json({ message: 'Notice not found' })
    if (estateId && existing.estateId !== estateId) {
      return res.status(403).json({ message: 'Access denied' })
    }
    await prisma.notice.delete({ where: { id: Number(req.params.id) } })
    return res.json({ message: 'Notice deleted' })
  } catch (e: any) {
    return res.status(403).json({ message: e.message })
  }
}

export async function togglePin(req: AuthRequest, res: Response) {
  try {
    const estateId = await resolveEstateScope(req.user!)
    const existing = await prisma.notice.findUnique({ where: { id: Number(req.params.id) } })
    if (!existing) return res.status(404).json({ message: 'Notice not found' })
    if (estateId && existing.estateId !== estateId) {
      return res.status(403).json({ message: 'Access denied' })
    }
    const notice = await prisma.notice.update({
      where: { id: Number(req.params.id) },
      data: { pinned: !existing.pinned },
      include: noticeInclude,
    })
    return res.json(notice)
  } catch (e: any) {
    return res.status(403).json({ message: e.message })
  }
}
