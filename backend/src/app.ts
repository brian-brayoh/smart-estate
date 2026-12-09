import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import routes from './routes'
import { runScheduledReminders } from './controllers/sms.controller'

/**
 * The Express app without app.listen() or in-process cron, so it can run both
 * locally (src/index.ts) and as a Vercel serverless function (/api/index.js).
 */
const app = express()

app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173', credentials: true }))
app.use(express.json())

app.get('/health', (_, res) => res.json({ status: 'ok', timestamp: new Date().toISOString() }))
app.get('/api/health', (_, res) => res.json({ status: 'ok', timestamp: new Date().toISOString() }))

/**
 * Rent reminders, called daily by Vercel Cron (see vercel.json) on the 25th–31st.
 * Sends on the 25th and on the last day of the month (Nairobi time).
 * Vercel sends "Authorization: Bearer <CRON_SECRET>" when CRON_SECRET is set.
 */
app.get('/api/cron/rent-reminders', async (req, res) => {
  const secret = process.env.CRON_SECRET
  if (!secret || req.headers.authorization !== `Bearer ${secret}`) {
    return res.status(401).json({ message: 'Unauthorized' })
  }

  const nairobi = new Date(new Date().toLocaleString('en-US', { timeZone: 'Africa/Nairobi' }))
  const day = nairobi.getDate()
  const lastDay = new Date(nairobi.getFullYear(), nairobi.getMonth() + 1, 0).getDate()
  const force = req.query.force === '1'

  if (!force && day !== 25 && day !== lastDay) {
    return res.json({ skipped: true, reason: `Day ${day} is not a reminder day` })
  }
  const result = await runScheduledReminders()
  return res.json({ ran: true, day, ...result })
})

app.use('/api', routes)

export default app
