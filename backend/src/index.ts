import app from './app'
import cron from 'node-cron'
import { runScheduledReminders } from './controllers/sms.controller'

// Local / long-running server. On Vercel, /api/index.js serves `app` instead
// and Vercel Cron calls /api/cron/rent-reminders.

const PORT = process.env.PORT || 3000

cron.schedule('0 8 25 * *', async () => {
  console.log('[Cron] Triggering monthly rent reminders...')
  await runScheduledReminders()
}, { timezone: 'Africa/Nairobi' })

cron.schedule('0 8 28-31 * *', async () => {
  const today = new Date()
  const lastDay = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate()
  if (today.getDate() === lastDay) {
    console.log('[Cron] Triggering final day rent reminders...')
    await runScheduledReminders()
  }
}, { timezone: 'Africa/Nairobi' })

console.log('[Cron] Rent reminder scheduler started')

app.listen(PORT, () => {
  console.log(`🏠 Smart Estate API running on http://localhost:${PORT}`)
})
