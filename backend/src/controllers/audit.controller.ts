import { Response } from 'express'
import { prisma } from '../lib/prisma'
import { AuthRequest } from '../types'

async function getManagerEstateId(userId: number): Promise<number | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { estate: { select: { id: true } } },
  })
  return user?.estate?.id ?? null
}

export async function getLogs(req: AuthRequest, res: Response) {
  try {
    const { page = '1', limit = '50', action, userId, entity, from, to } = req.query
    const pageNum  = Math.max(1, Number(page))
    const limitNum = Math.min(100, Math.max(1, Number(limit)))
    const skip     = (pageNum - 1) * limitNum

    // Build scope filter
    let scopeFilter: any = {}
    if (req.user!.role === 'MANAGER') {
      const estateId = await getManagerEstateId(req.user!.userId)
      if (estateId) {
        // Manager sees:
        // 1. Logs tagged with their estate
        // 2. Their own personal logs (login, password change etc.) where estateId is null
        scopeFilter = {
          OR: [
            { estateId },
            { userId: req.user!.userId },
          ],
        }
      } else {
        // Unassigned manager only sees their own logs
        scopeFilter = { userId: req.user!.userId }
      }
    }
    // SUPER_ADMIN: no scope filter — sees everything

    const where: any = {
      ...scopeFilter,
      ...(action ? { action: String(action) } : {}),
      ...(userId ? { userId: Number(userId) } : {}),
      ...(entity ? { entity: String(entity) } : {}),
      ...(from || to ? {
        createdAt: {
          ...(from ? { gte: new Date(String(from)) } : {}),
          ...(to   ? { lte: new Date(new Date(String(to)).setHours(23, 59, 59, 999)) } : {}),
        },
      } : {}),
    }

    const [logs, total] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limitNum,
      }),
      prisma.auditLog.count({ where }),
    ])

    return res.json({
      logs,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        pages: Math.ceil(total / limitNum) || 1,
      },
    })
  } catch (e: any) {
    return res.status(500).json({ message: e.message })
  }
}

export async function getLogStats(req: AuthRequest, res: Response) {
  try {
    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)

    let scopeFilter: any = {}
    if (req.user!.role === 'MANAGER') {
      const estateId = await getManagerEstateId(req.user!.userId)
      if (estateId) {
        scopeFilter = { OR: [{ estateId }, { userId: req.user!.userId }] }
      } else {
        scopeFilter = { userId: req.user!.userId }
      }
    }

    const where: any = { createdAt: { gte: since }, ...scopeFilter }

    const [total, byAction, byUser, byEntity] = await Promise.all([
      prisma.auditLog.count({ where }),
      prisma.auditLog.groupBy({
        by: ['action'], where,
        _count: { action: true },
        orderBy: { _count: { action: 'desc' } },
        take: 10,
      }),
      prisma.auditLog.groupBy({
        by: ['userName', 'userRole'], where,
        _count: { userName: true },
        orderBy: { _count: { userName: 'desc' } },
        take: 10,
      }),
      prisma.auditLog.groupBy({
        by: ['entity'], where,
        _count: { entity: true },
        orderBy: { _count: { entity: 'desc' } },
      }),
    ])

    return res.json({ total, byAction, byUser, byEntity, since })
  } catch (e: any) {
    return res.status(500).json({ message: e.message })
  }
}
