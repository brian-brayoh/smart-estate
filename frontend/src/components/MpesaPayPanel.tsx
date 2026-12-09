import { useEffect, useRef, useState, FormEvent } from 'react'
import { api } from '../lib/api'
import { Button, Input } from './ui'

type Phase = 'form' | 'waiting' | 'success' | 'failed'

interface Props {
  defaultPhone: string
  defaultAmount: number
  /** Managers prompting a tenant pass the tenant id; tenants paying for themselves leave it out */
  tenantId?: number
  title?: string
  onDone?: () => void
  onCancel?: () => void
}

const POLL_MS = 4000
const GIVE_UP_MS = 3.5 * 60 * 1000

export default function MpesaPayPanel({ defaultPhone, defaultAmount, tenantId, title = 'Pay with M-Pesa', onDone, onCancel }: Props) {
  const [phone, setPhone] = useState(defaultPhone)
  const [amount, setAmount] = useState(String(defaultAmount || ''))
  const [phase, setPhase] = useState<Phase>('form')
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const timer = useRef<number | null>(null)

  useEffect(() => () => { if (timer.current) window.clearTimeout(timer.current) }, [])

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setSubmitting(true)
    setMessage('')
    try {
      const { data } = await api.post('/mpesa/stk-push', {
        phone, amount: Number(amount), ...(tenantId ? { tenantId } : {}),
      })
      setPhase('waiting')
      setMessage(data.message)
      poll(data.id, Date.now())
    } catch (err: any) {
      setMessage(err?.response?.data?.message || 'Could not send the M-Pesa prompt')
    } finally {
      setSubmitting(false)
    }
  }

  function poll(id: number, startedAt: number) {
    timer.current = window.setTimeout(async () => {
      try {
        const { data } = await api.get(`/mpesa/transactions/${id}`)
        if (data.status === 'COMPLETED') {
          setPhase('success')
          setMessage(data.mpesaReceipt ? `Payment received. M-Pesa ref ${data.mpesaReceipt}.` : 'Payment received.')
          onDone?.()
          return
        }
        if (data.status === 'FAILED') {
          setPhase('failed')
          setMessage(data.resultDesc || 'The payment was not completed.')
          return
        }
      } catch {
        // network blip — keep polling
      }
      if (Date.now() - startedAt > GIVE_UP_MS) {
        setPhase('failed')
        setMessage('No confirmation from M-Pesa yet. If money left your account, it will show here once confirmed.')
        return
      }
      poll(id, startedAt)
    }, POLL_MS)
  }

  return (
    <div className="card" style={{ marginBottom: 24, borderLeft: '4px solid #16A34A' }}>
      <h3 style={{ fontWeight: 600, marginBottom: 12 }}>{title}</h3>

      {phase === 'form' && (
        <form onSubmit={handleSubmit} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
          <Input label="M-Pesa phone number" value={phone} onChange={e => setPhone(e.target.value)} placeholder="0712345678" required />
          <Input label="Amount (KES)" type="number" min={1} value={amount} onChange={e => setAmount(e.target.value)} required />
          {message && <p style={{ gridColumn: '1 / -1', color: 'var(--danger)', fontSize: 13 }}>{message}</p>}
          <div style={{ gridColumn: '1 / -1', display: 'flex', gap: 10 }}>
            <Button type="submit" variant="success" size="sm" loading={submitting}>Send M-Pesa prompt</Button>
            {onCancel && <Button type="button" variant="secondary" size="sm" onClick={onCancel}>Cancel</Button>}
          </div>
        </form>
      )}

      {phase === 'waiting' && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ width: 22, height: 22, border: '3px solid var(--border)', borderTopColor: '#16A34A', borderRadius: '50%', animation: 'spin 0.7s linear infinite' }} />
          <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
          <div>
            <div style={{ fontWeight: 600 }}>Waiting for M-Pesa…</div>
            <div style={{ fontSize: 13, color: 'var(--text-2)' }}>{message || 'Check the phone and enter the M-Pesa PIN.'}</div>
          </div>
        </div>
      )}

      {(phase === 'success' || phase === 'failed') && (
        <div>
          <p style={{ fontWeight: 600, color: phase === 'success' ? 'var(--success)' : 'var(--danger)', marginBottom: 12 }}>
            {phase === 'success' ? '✓ ' : '✕ '}{message}
          </p>
          <div style={{ display: 'flex', gap: 10 }}>
            {phase === 'failed' && <Button size="sm" onClick={() => { setPhase('form'); setMessage('') }}>Try again</Button>}
            {onCancel && <Button size="sm" variant="secondary" onClick={onCancel}>Close</Button>}
          </div>
        </div>
      )}
    </div>
  )
}
