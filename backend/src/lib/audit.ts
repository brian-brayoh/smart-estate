import { prisma } from './prisma'
import { JwtPayload } from '../types'
import { Request } from 'express'

export type AuditAction =
  | 'LOGIN' | 'LOGOUT' | 'CHANGE_PASSWORD' | 'UPDATE_EMAIL'
  | 'CREATE_ESTATE' | 'UPDATE_ESTATE' | 'DELETE_ESTATE'
  | 'CREATE_HOUSE' | 'UPDATE_HOUSE'
  | 'CREATE_TENANT' | 'DEACTIVATE_TENANT' | 'REACTIVATE_TENANT'
  | 'MOVE_OUT_TENANT' | 'DELETE_TENANT' | 'TRANSFER_TENANT'
  | 'RECORD_PAYMENT'
  | 'SUBMIT_MAINTENANCE' | 'UPDATE_MAINTENANCE_STATUS'
  | 'REGISTER_VISITOR' | 'CHECKIN_VISITOR' | 'CHECKOUT_VISITOR'
  | 'CREATE_NOTICE' | 'UPDATE_NOTICE' | 'DELETE_NOTICE' | 'PIN_NOTICE'
  | 'CREATE_MANAGER' | 'DELETE_MANAGER'
  | 'SEND_SMS_REMINDER' | 'SEND_BULK_SMS'
  | 'CREATE_STAFF' | 'DELETE_STAFF'
  | 'MPESA_STK_PUSH' | 'MPESA_PAYMENT_RECEIVED' | 'MPESA_ALLOCATE'

export async function auditLog(
  user: JwtPayload,
  action: AuditAction,
  entity: string,
  req?: Request,
  options?: {
    entityId?: string | number
    details?: Record<string, any>
    estateId?: number
  }
) {
  try {
    const dbUser = await prisma.user.findUnique({
      where: { id: user.userId },
      select: { name: true, email: true, role: true, estate: { select: { id: true } } },
    })
    if (!dbUser) return

    // Auto-resolve estateId from user's estate if not provided
    const estateId = options?.estateId ?? dbUser.estate?.id ?? null

    await prisma.auditLog.create({
      data: {
        userId:    user.userId,
        userEmail: dbUser.email,
        userName:  dbUser.name,
        userRole:  dbUser.role,
        action,
        entity,
        entityId:  options?.entityId ? String(options.entityId) : null,
        details:   options?.details  ? JSON.stringify(options.details) : null,
        ipAddress: req
          ? ((req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() || req.socket.remoteAddress || null)
          : null,
        estateId,
      },
    })
  } catch (err) {
    console.error('[Audit] Failed to log:', err)
  }
}
