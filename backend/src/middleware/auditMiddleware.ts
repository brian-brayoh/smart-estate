import { Response, NextFunction } from 'express'
import { AuthRequest } from '../types'
import { auditLog, AuditAction } from '../lib/audit'

// Map method+path patterns to audit actions
const ROUTE_AUDIT_MAP: { method: string; pattern: RegExp; action: AuditAction; entity: string }[] = [
  { method: 'POST',   pattern: /\/houses$/,                    action: 'CREATE_HOUSE',             entity: 'House' },
  { method: 'PATCH',  pattern: /\/houses\/\d+/,                action: 'UPDATE_HOUSE',             entity: 'House' },
  { method: 'POST',   pattern: /\/tenants$/,                   action: 'CREATE_TENANT',            entity: 'Tenant' },
  { method: 'PATCH',  pattern: /\/tenants\/\d+\/deactivate/,   action: 'DEACTIVATE_TENANT',        entity: 'Tenant' },
  { method: 'PATCH',  pattern: /\/tenants\/\d+\/reactivate/,   action: 'REACTIVATE_TENANT',        entity: 'Tenant' },
  { method: 'PATCH',  pattern: /\/tenants\/\d+\/move-out/,     action: 'MOVE_OUT_TENANT',          entity: 'Tenant' },
  { method: 'PATCH',  pattern: /\/tenants\/\d+\/transfer/,     action: 'TRANSFER_TENANT',          entity: 'Tenant' },
  { method: 'DELETE', pattern: /\/tenants\/\d+/,               action: 'DELETE_TENANT',            entity: 'Tenant' },
  { method: 'POST',   pattern: /\/payments$/,                  action: 'RECORD_PAYMENT',           entity: 'Payment' },
  { method: 'POST',   pattern: /\/maintenance$/,               action: 'SUBMIT_MAINTENANCE',       entity: 'Maintenance' },
  { method: 'PATCH',  pattern: /\/maintenance\/\d+\/status/,   action: 'UPDATE_MAINTENANCE_STATUS',entity: 'Maintenance' },
  { method: 'POST',   pattern: /\/visitors$/,                  action: 'REGISTER_VISITOR',         entity: 'Visitor' },
  { method: 'PATCH',  pattern: /\/visitors\/\d+\/check-in/,    action: 'CHECKIN_VISITOR',          entity: 'Visitor' },
  { method: 'PATCH',  pattern: /\/visitors\/\d+\/check-out/,   action: 'CHECKOUT_VISITOR',         entity: 'Visitor' },
  { method: 'POST',   pattern: /\/notices$/,                   action: 'CREATE_NOTICE',            entity: 'Notice' },
  { method: 'PATCH',  pattern: /\/notices\/\d+$/,              action: 'UPDATE_NOTICE',            entity: 'Notice' },
  { method: 'PATCH',  pattern: /\/notices\/\d+\/pin/,          action: 'PIN_NOTICE',               entity: 'Notice' },
  { method: 'DELETE', pattern: /\/notices\/\d+/,               action: 'DELETE_NOTICE',            entity: 'Notice' },
  { method: 'POST',   pattern: /\/estates$/,                   action: 'CREATE_ESTATE',            entity: 'Estate' },
  { method: 'PATCH',  pattern: /\/estates\/\d+$/,              action: 'UPDATE_ESTATE',            entity: 'Estate' },
  { method: 'DELETE', pattern: /\/estates\/\d+/,               action: 'DELETE_ESTATE',            entity: 'Estate' },
  { method: 'POST',   pattern: /\/managers$/,                  action: 'CREATE_MANAGER',           entity: 'Manager' },
  { method: 'DELETE', pattern: /\/managers\/\d+/,              action: 'DELETE_MANAGER',           entity: 'Manager' },
  { method: 'POST',   pattern: /\/sms\/remind-all/,            action: 'SEND_BULK_SMS',            entity: 'SMS' },
  { method: 'POST',   pattern: /\/sms\/remind\/\d+/,           action: 'SEND_SMS_REMINDER',        entity: 'SMS' },
  { method: 'POST',   pattern: /\/staff$/,                     action: 'CREATE_STAFF',             entity: 'Staff' },
  { method: 'DELETE', pattern: /\/staff\/\d+/,                 action: 'DELETE_STAFF',             entity: 'Staff' },
  { method: 'POST',   pattern: /\/mpesa\/stk-push$/,           action: 'MPESA_STK_PUSH',           entity: 'MpesaTransaction' },
  { method: 'POST',   pattern: /\/mpesa\/transactions\/\d+\/allocate/, action: 'MPESA_ALLOCATE',  entity: 'MpesaTransaction' },
]

export function auditMiddleware(req: AuthRequest, res: Response, next: NextFunction) {
  // NOTE: this middleware runs before `authenticate`, so req.user is not set yet.
  // We check for it inside the response hook instead, once authentication has run.
  const path = req.path
  const method = req.method

  const match = ROUTE_AUDIT_MAP.find(r => r.method === method && r.pattern.test(path))
  if (!match) return next()

  // Extract entity ID from path if present
  const idMatch = path.match(/\/(\d+)/)
  const entityId = idMatch ? idMatch[1] : undefined

  // Hook into response to only log successful actions (2xx)
  const originalJson = res.json.bind(res)
  res.json = function (body) {
    if (req.user && res.statusCode >= 200 && res.statusCode < 300) {
      // Fire and forget — don't await
      auditLog(req.user!, match.action, match.entity, req, {
        entityId,
        details: { method, path, body: typeof body === 'object' ? undefined : body },
      }).catch(console.error)
    }
    return originalJson(body)
  }

  next()
}
