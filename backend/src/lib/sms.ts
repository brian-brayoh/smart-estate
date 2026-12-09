import AfricasTalking from 'africastalking'

const at = AfricasTalking({
  username: process.env.AT_USERNAME || 'sandbox',
  apiKey: process.env.AT_API_KEY || '',
})

const sms = at.SMS

function normalizePhone(phone: string): string {
  const cleaned = phone.replace(/\s+/g, '').replace(/-/g, '')
  if (cleaned.startsWith('+254')) return cleaned
  if (cleaned.startsWith('254')) return `+${cleaned}`
  if (cleaned.startsWith('0')) return `+254${cleaned.slice(1)}`
  return `+254${cleaned}`
}

export interface SmsSendResult {
  phone: string
  success: boolean
  messageId?: string
  error?: string
}

export async function sendSms(phone: string, message: string): Promise<SmsSendResult> {
  const normalized = normalizePhone(phone)
  try {
    const response = await sms.send({
      to: [normalized],
      message,
      from: process.env.AT_SENDER_ID || 'AFRICASTALKING',
    })
    const recipient = response.SMSMessageData?.Recipients?.[0]
    const success = recipient?.status === 'Success' || recipient?.statusCode === 101
    return { phone: normalized, success, messageId: recipient?.messageId, error: success ? undefined : recipient?.status }
  } catch (err: any) {
    return { phone: normalized, success: false, error: err?.message || 'SMS send failed' }
  }
}

export function buildReminderMessage(params: {
  tenantName: string; houseNumber: string; estateName: string
  balance: number; monthPaid: string; managerPhone?: string
}): string {
  const { tenantName, houseNumber, estateName, balance, monthPaid, managerPhone } = params
  const firstName = tenantName.split(' ')[0]
  return `Dear ${firstName}, this is a reminder that your rent of KES ${balance.toLocaleString()} for house ${houseNumber} at ${estateName} is due for ${monthPaid}. Please pay promptly to avoid inconvenience.` + (managerPhone ? ` Contact: ${managerPhone}` : '')
}

export function buildThankYouMessage(params: {
  tenantName: string; houseNumber: string; amount: number; monthPaid: string
}): string {
  const { tenantName, houseNumber, amount, monthPaid } = params
  const firstName = tenantName.split(' ')[0]
  return `Dear ${firstName}, thank you for paying your rent of KES ${amount.toLocaleString()} for house ${houseNumber} for ${monthPaid}. Payment received. - Smart Estate`
}

export function buildMpesaReceiptMessage(params: {
  tenantName: string; houseNumber: string; amount: number; monthPaid: string; receipt?: string | null
}): string {
  const { tenantName, houseNumber, amount, monthPaid, receipt } = params
  const firstName = tenantName.split(' ')[0]
  return `Dear ${firstName}, we have received KES ${amount.toLocaleString()} via M-Pesa${receipt ? ` (${receipt})` : ''} for house ${houseNumber}, rent for ${monthPaid}. Thank you. - Smart Estate`
}
