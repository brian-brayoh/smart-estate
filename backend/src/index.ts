import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import cron from 'node-cron'
import routes from './routes'
import { runScheduledReminders } from './controllers/sms.controller'

const app = express()
const PORT = process.env.PORT || 3000

app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173', credentials: true }))
app.use(express.json())
app.use('/api', routes)
app.get('/health', (_, res) => res.json({ status: 'ok', timestamp: new Date().toISOString() }))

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