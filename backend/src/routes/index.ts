import { Router } from 'express'
import { authenticate, authorize } from '../middleware/auth'
import { auditMiddleware } from '../middleware/auditMiddleware'
import * as authCtrl from '../controllers/auth.controller'
import * as housesCtrl from '../controllers/houses.controller'
import * as tenantsCtrl from '../controllers/tenants.controller'
import * as paymentsCtrl from '../controllers/payments.controller'
import * as maintenanceCtrl from '../controllers/maintenance.controller'
import * as visitorsCtrl from '../controllers/visitors.controller'
import * as estatesCtrl from '../controllers/estates.controller'
import * as managersCtrl from '../controllers/managers.controller'
import * as smsCtrl from '../controllers/sms.controller'
import * as noticesCtrl from '../controllers/notices.controller'
import * as auditCtrl from '../controllers/audit.controller'
import * as staffCtrl from '../controllers/staff.controller'
import * as mpesaCtrl from '../controllers/mpesa.controller'

const router = Router()

// Apply audit middleware to all authenticated routes
router.use(auditMiddleware)

// ── Auth ──────────────────────────────────────────────
router.post('/auth/login', authCtrl.login)
router.get('/auth/me', authenticate, authCtrl.me)
router.get('/auth/my-estate', authenticate, authCtrl.myEstate)
router.post('/auth/change-password', authenticate, authCtrl.changePassword)
router.post('/auth/update-email', authenticate, authCtrl.updateEmail)

// ── Houses ────────────────────────────────────────────
router.get('/houses', authenticate, authorize('SUPER_ADMIN', 'MANAGER'), housesCtrl.getHouses)
router.get('/houses/:id', authenticate, authorize('SUPER_ADMIN', 'MANAGER'), housesCtrl.getHouseById)
router.post('/houses', authenticate, authorize('SUPER_ADMIN', 'MANAGER'), housesCtrl.createHouse)
router.patch('/houses/:id', authenticate, authorize('SUPER_ADMIN', 'MANAGER'), housesCtrl.updateHouse)

// ── Tenants ───────────────────────────────────────────
router.get('/tenants', authenticate, authorize('SUPER_ADMIN', 'MANAGER'), tenantsCtrl.getTenants)
router.get('/tenants/:id', authenticate, authorize('SUPER_ADMIN', 'MANAGER'), tenantsCtrl.getTenantById)
router.post('/tenants', authenticate, authorize('SUPER_ADMIN', 'MANAGER'), tenantsCtrl.createTenant)
router.patch('/tenants/:id/deactivate', authenticate, authorize('SUPER_ADMIN', 'MANAGER'), tenantsCtrl.deactivateTenant)
router.patch('/tenants/:id/reactivate', authenticate, authorize('SUPER_ADMIN', 'MANAGER'), tenantsCtrl.reactivateTenant)
router.patch('/tenants/:id/move-out', authenticate, authorize('SUPER_ADMIN', 'MANAGER'), tenantsCtrl.markMovedOut)
router.patch('/tenants/:id/transfer', authenticate, authorize('SUPER_ADMIN', 'MANAGER'), tenantsCtrl.transferHouse)
router.delete('/tenants/:id', authenticate, authorize('SUPER_ADMIN', 'MANAGER'), tenantsCtrl.deleteTenant)

// ── Rent Payments ─────────────────────────────────────
router.get('/payments', authenticate, authorize('SUPER_ADMIN', 'MANAGER'), paymentsCtrl.getPayments)
router.post('/payments', authenticate, authorize('SUPER_ADMIN', 'MANAGER'), paymentsCtrl.recordPayment)
router.get('/payments/my-status', authenticate, authorize('TENANT'), paymentsCtrl.getMyRentStatus)
router.get('/payments/status/:tenantId', authenticate, paymentsCtrl.getTenantRentStatus)

// ── M-Pesa ────────────────────────────────────────────
router.post('/mpesa/stk-push', authenticate, authorize('TENANT', 'MANAGER', 'SUPER_ADMIN'), mpesaCtrl.initiateStkPush)
router.get('/mpesa/transactions', authenticate, authorize('MANAGER', 'SUPER_ADMIN'), mpesaCtrl.listTransactions)
router.get('/mpesa/transactions/:id', authenticate, mpesaCtrl.getTransactionStatus)
router.post('/mpesa/transactions/:id/allocate', authenticate, authorize('SUPER_ADMIN'), mpesaCtrl.allocateTransaction)
router.post('/mpesa/register-c2b', authenticate, authorize('SUPER_ADMIN'), mpesaCtrl.registerC2B)

// Safaricom callbacks — public, protected by the secret in the path.
// (Daraja rejects callback URLs that contain "mpesa", hence "pay-hooks".)
router.post('/pay-hooks/stk/:secret', mpesaCtrl.stkCallback)
router.post('/pay-hooks/c2b/validate/:secret', mpesaCtrl.c2bValidation)
router.post('/pay-hooks/c2b/confirm/:secret', mpesaCtrl.c2bConfirmation)

// ── Estate staff (guards, caretakers) ─────────────────
router.get('/staff', authenticate, authorize('SUPER_ADMIN', 'MANAGER'), staffCtrl.getStaff)
router.post('/staff', authenticate, authorize('SUPER_ADMIN', 'MANAGER'), staffCtrl.createStaff)
router.delete('/staff/:id', authenticate, authorize('SUPER_ADMIN', 'MANAGER'), staffCtrl.deleteStaff)

// ── Maintenance ───────────────────────────────────────
router.get('/maintenance', authenticate, authorize('SUPER_ADMIN', 'MANAGER'), maintenanceCtrl.getRequests)
router.get('/maintenance/my', authenticate, authorize('TENANT'), maintenanceCtrl.getMyRequests)
router.post('/maintenance', authenticate, authorize('TENANT'), maintenanceCtrl.createRequest)
router.patch('/maintenance/:id/status', authenticate, authorize('SUPER_ADMIN', 'MANAGER'), maintenanceCtrl.updateStatus)

// ── Visitors ──────────────────────────────────────────
router.get('/visitors/today', authenticate, authorize('GUARD', 'MANAGER', 'SUPER_ADMIN'), visitorsCtrl.getTodaysVisitors)
router.get('/visitors/my', authenticate, authorize('TENANT'), visitorsCtrl.getMyVisitors)
router.post('/visitors', authenticate, authorize('TENANT'), visitorsCtrl.registerVisitor)
router.patch('/visitors/:id/check-in', authenticate, authorize('GUARD'), visitorsCtrl.checkIn)
router.patch('/visitors/:id/check-out', authenticate, authorize('GUARD'), visitorsCtrl.checkOut)

// ── Estates ───────────────────────────────────────────
router.get('/estates', authenticate, authorize('SUPER_ADMIN'), estatesCtrl.getEstates)
router.get('/estates/:id', authenticate, authorize('SUPER_ADMIN'), estatesCtrl.getEstateById)
router.post('/estates', authenticate, authorize('SUPER_ADMIN'), estatesCtrl.createEstate)
router.patch('/estates/:id', authenticate, authorize('SUPER_ADMIN'), estatesCtrl.updateEstate)
router.delete('/estates/:id', authenticate, authorize('SUPER_ADMIN'), estatesCtrl.deleteEstate)

// ── Managers ──────────────────────────────────────────
router.get('/managers', authenticate, authorize('SUPER_ADMIN'), managersCtrl.getManagers)
router.post('/managers', authenticate, authorize('SUPER_ADMIN'), managersCtrl.createManager)
router.delete('/managers/:id', authenticate, authorize('SUPER_ADMIN'), managersCtrl.deleteManager)

// ── SMS Reminders ─────────────────────────────────────
router.post('/sms/remind/:tenantId', authenticate, authorize('SUPER_ADMIN', 'MANAGER'), smsCtrl.sendReminderToTenant)
router.post('/sms/remind-all', authenticate, authorize('SUPER_ADMIN', 'MANAGER'), smsCtrl.sendBulkReminders)
router.get('/sms/logs', authenticate, authorize('SUPER_ADMIN', 'MANAGER'), smsCtrl.getReminderLogs)

// ── Notices ───────────────────────────────────────────
router.get('/notices', authenticate, noticesCtrl.getNotices)
router.post('/notices', authenticate, authorize('SUPER_ADMIN', 'MANAGER'), noticesCtrl.createNotice)
router.patch('/notices/:id', authenticate, authorize('SUPER_ADMIN', 'MANAGER'), noticesCtrl.updateNotice)
router.patch('/notices/:id/pin', authenticate, authorize('SUPER_ADMIN', 'MANAGER'), noticesCtrl.togglePin)
router.delete('/notices/:id', authenticate, authorize('SUPER_ADMIN', 'MANAGER'), noticesCtrl.deleteNotice)

// ── Audit Logs ────────────────────────────────────────
router.get('/audit', authenticate, authorize('SUPER_ADMIN', 'MANAGER'), auditCtrl.getLogs)
router.get('/audit/stats', authenticate, authorize('SUPER_ADMIN', 'MANAGER'), auditCtrl.getLogStats)

export default router
