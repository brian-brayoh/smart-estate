/**
 * Safaricom Daraja client — STK Push, STK Query and C2B URL registration.
 *
 * Env:
 *   MPESA_ENV               sandbox | production
 *   MPESA_CONSUMER_KEY      from the Daraja app
 *   MPESA_CONSUMER_SECRET   from the Daraja app
 *   MPESA_SHORTCODE         paybill / store number used for STK (sandbox: 174379)
 *   MPESA_PASSKEY           Lipa Na M-Pesa Online passkey
 *   MPESA_TILL_NUMBER       optional — set for Buy Goods tills (STK PartyB becomes the till)
 *   MPESA_C2B_SHORTCODE     paybill tenants pay into manually (defaults to MPESA_SHORTCODE)
 *   MPESA_CALLBACK_BASE_URL public https URL of this API, e.g. https://abc.ngrok-free.app
 *   MPESA_CALLBACK_SECRET   random string put in callback paths so nobody else can post to them
 */

const BASE_URL =
  process.env.MPESA_ENV === 'production'
    ? 'https://api.safaricom.co.ke'
    : 'https://sandbox.safaricom.co.ke'

export function mpesaConfigured(): boolean {
  return Boolean(
    process.env.MPESA_CONSUMER_KEY &&
      process.env.MPESA_CONSUMER_SECRET &&
      process.env.MPESA_SHORTCODE &&
      process.env.MPESA_PASSKEY
  )
}

/** 0712 345 678 / +254712345678 / 712345678 → 254712345678 */
export function toMsisdn(phone: string): string {
  const digits = phone.replace(/\D/g, '')
  if (digits.startsWith('254')) return digits
  if (digits.startsWith('0')) return `254${digits.slice(1)}`
  return `254${digits}`
}

export function isValidKenyanMsisdn(msisdn: string): boolean {
  return /^254(7|1)\d{8}$/.test(msisdn)
}

/** Daraja timestamps are in Kenyan time: YYYYMMDDHHmmss */
function timestamp(): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Nairobi',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
  }).formatToParts(new Date())
  const get = (t: string) => parts.find(p => p.type === t)!.value
  const hour = get('hour') === '24' ? '00' : get('hour')
  return `${get('year')}${get('month')}${get('day')}${hour}${get('minute')}${get('second')}`
}

function stkPassword(ts: string): string {
  return Buffer.from(`${process.env.MPESA_SHORTCODE}${process.env.MPESA_PASSKEY}${ts}`).toString('base64')
}

export function callbackUrl(path: string): string {
  const base = (process.env.MPESA_CALLBACK_BASE_URL || 'https://example.com').replace(/\/$/, '')
  const secret = process.env.MPESA_CALLBACK_SECRET || 'change-me'
  // NB: Daraja rejects callback URLs containing words like "mpesa" or "safaricom",
  // which is why these live under /api/pay-hooks.
  return `${base}/api/pay-hooks/${path}/${secret}`
}

// ── OAuth token (cached until shortly before expiry) ───────────────
let cachedToken: { value: string; expiresAt: number } | null = null

async function getAccessToken(): Promise<string> {
  if (cachedToken && Date.now() < cachedToken.expiresAt) return cachedToken.value
  const auth = Buffer.from(
    `${process.env.MPESA_CONSUMER_KEY}:${process.env.MPESA_CONSUMER_SECRET}`
  ).toString('base64')
  const res = await fetch(`${BASE_URL}/oauth/v1/generate?grant_type=client_credentials`, {
    headers: { Authorization: `Basic ${auth}` },
  })
  if (!res.ok) throw new Error(`M-Pesa auth failed (${res.status})`)
  const data = (await res.json()) as { access_token: string; expires_in: string }
  cachedToken = {
    value: data.access_token,
    expiresAt: Date.now() + (Number(data.expires_in) - 60) * 1000,
  }
  return cachedToken.value
}

async function darajaPost<T>(path: string, body: unknown): Promise<{ ok: boolean; status: number; data: T }> {
  const token = await getAccessToken()
  const res = await fetch(`${BASE_URL}${path}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const data = (await res.json().catch(() => ({}))) as T
  return { ok: res.ok, status: res.status, data }
}

// ── STK Push ───────────────────────────────────────────────────────
export interface StkPushResult {
  MerchantRequestID?: string
  CheckoutRequestID?: string
  ResponseCode?: string
  ResponseDescription?: string
  CustomerMessage?: string
  errorCode?: string
  errorMessage?: string
}

export async function stkPush(params: {
  phone: string        // 2547XXXXXXXX
  amount: number
  accountRef: string   // shown to the customer, max 12 chars
  description: string  // max 13 chars
}): Promise<StkPushResult> {
  const ts = timestamp()
  const till = process.env.MPESA_TILL_NUMBER
  const { data } = await darajaPost<StkPushResult>('/mpesa/stkpush/v1/processrequest', {
    BusinessShortCode: process.env.MPESA_SHORTCODE,
    Password: stkPassword(ts),
    Timestamp: ts,
    TransactionType: till ? 'CustomerBuyGoodsOnline' : 'CustomerPayBillOnline',
    Amount: Math.ceil(params.amount),
    PartyA: params.phone,
    PartyB: till || process.env.MPESA_SHORTCODE,
    PhoneNumber: params.phone,
    CallBackURL: callbackUrl('stk'),
    AccountReference: params.accountRef.slice(0, 12),
    TransactionDesc: params.description.slice(0, 13),
  })
  return data
}

// ── STK Query (used when the callback can't reach us, e.g. local dev) ─
export interface StkQueryResult {
  ResultCode?: string
  ResultDesc?: string
  errorCode?: string
  errorMessage?: string
}

export async function stkQuery(checkoutRequestId: string): Promise<StkQueryResult> {
  const ts = timestamp()
  const { data } = await darajaPost<StkQueryResult>('/mpesa/stkpushquery/v1/query', {
    BusinessShortCode: process.env.MPESA_SHORTCODE,
    Password: stkPassword(ts),
    Timestamp: ts,
    CheckoutRequestID: checkoutRequestId,
  })
  return data
}

// ── C2B URL registration (run once per shortcode) ──────────────────
export async function registerC2BUrls() {
  const { data } = await darajaPost<Record<string, string>>('/mpesa/c2b/v1/registerurl', {
    ShortCode: process.env.MPESA_C2B_SHORTCODE || process.env.MPESA_SHORTCODE,
    ResponseType: 'Completed',
    ConfirmationURL: callbackUrl('c2b/confirm'),
    ValidationURL: callbackUrl('c2b/validate'),
  })
  return data
}
