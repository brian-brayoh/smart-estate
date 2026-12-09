import { useEffect, useState, FormEvent } from 'react'
import { useAuth } from '../../lib/auth'
import { api } from '../../lib/api'
import { RentStatus, Tenant, RentPayment, MpesaTransaction, PaymentMethod } from '../../types'
import { Button, Input, Select, Spinner, StatCard, Badge } from '../../components/ui'
import MpesaPayPanel from '../../components/MpesaPayPanel'

const thisMonth = () => new Date().toISOString().slice(0, 7)

function MethodBadge({ method }: { method?: PaymentMethod }) {
  if (!method || method === 'MANUAL') return <Badge label="MANUAL" />
  return <span className="badge badge-mpesa">{method === 'MPESA_STK' ? 'M-PESA' : 'PAYBILL'}</span>
}

export default function RentPage() {
  const { user } = useAuth()
  const isManager = user?.role === 'MANAGER' || user?.role === 'SUPER_ADMIN'
  const isAdmin = user?.role === 'SUPER_ADMIN'
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Tenant view
  const [rentStatus, setRentStatus] = useState<RentStatus | null>(null)
  const [showPay, setShowPay] = useState(false)

  // Manager view
  const [tenants, setTenants] = useState<Tenant[]>([])
  const [payments, setPayments] = useState<RentPayment[]>([])
  const [unmatched, setUnmatched] = useState<MpesaTransaction[]>([])
  const [form, setForm] = useState({ tenantId: '', amount: '', monthPaid: thisMonth(), reference: '' })
  const [submitting, setSubmitting] = useState(false)
  const [mode, setMode] = useState<'none' | 'record' | 'prompt'>('none')
  const [promptTenantId, setPromptTenantId] = useState('')
  const [allocating, setAllocating] = useState<Record<number, { tenantId: string; monthPaid: string }>>({})

  async function loadTenantView() {
    const { data } = await api.get('/payments/my-status')
    setRentStatus(data)
  }

  async function loadManagerView() {
    const [t, p, u] = await Promise.all([
      api.get('/tenants', { params: { status: 'ACTIVE' } }),
      api.get('/payments'),
      isAdmin ? api.get('/mpesa/transactions', { params: { status: 'UNMATCHED' } }) : Promise.resolve({ data: [] }),
    ])
    setTenants(t.data)
    setPayments(p.data)
    setUnmatched(u.data)
  }

  useEffect(() => {
    (isManager ? loadManagerView() : loadTenantView())
      .catch(err => setError(err?.response?.data?.message || 'Could not load rent details'))
      .finally(() => setLoading(false))
  }, [])

  async function handleRecord(e: FormEvent) {
    e.preventDefault()
    setSubmitting(true)
    try {
      await api.post('/payments', { ...form, tenantId: Number(form.tenantId), amount: Number(form.amount) })
      setForm({ tenantId: '', amount: '', monthPaid: thisMonth(), reference: '' })
      setMode('none')
      await loadManagerView()
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Failed to record payment')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleAllocate(txId: number) {
    const a = allocating[txId]
    if (!a?.tenantId) return alert('Choose a tenant first')
    try {
      await api.post(`/mpesa/transactions/${txId}/allocate`, { tenantId: Number(a.tenantId), monthPaid: a.monthPaid })
      await loadManagerView()
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Failed to allocate payment')
    }
  }

  if (loading) return <Spinner />
  if (error) return <p style={{ color: 'var(--danger)' }}>{error}</p>

  // ── Tenant View ───────────────────────────────────────
  if (!isManager && rentStatus) {
    const balance = rentStatus.balance
    return (
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
          <h1 style={{ fontSize: 22, fontWeight: 700 }}>My rent</h1>
          {!showPay && (
            <Button variant="success" size="sm" onClick={() => setShowPay(true)}>
              Pay with M-Pesa
            </Button>
          )}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 14, marginBottom: 28 }}>
          <StatCard label="Monthly rent" value={`KES ${rentStatus.monthlyRent.toLocaleString()}`} />
          <StatCard label="Paid this month" value={`KES ${rentStatus.paidThisMonth.toLocaleString()}`} color="var(--success)" />
          <StatCard label="Balance" value={`KES ${balance.toLocaleString()}`} color={balance > 0 ? 'var(--danger)' : 'var(--success)'} />
        </div>

        {showPay && (
          <MpesaPayPanel
            defaultPhone={rentStatus.phone}
            defaultAmount={balance > 0 ? balance : rentStatus.monthlyRent}
            title={`Pay rent for house ${rentStatus.houseNumber}`}
            onDone={() => loadTenantView()}
            onCancel={() => setShowPay(false)}
          />
        )}

        <p style={{ fontSize: 13, color: 'var(--text-2)', marginBottom: 20 }}>
          You can also pay through the paybill — use <strong>{rentStatus.houseNumber}</strong> as the account number and it will show here automatically.
        </p>

        <h2 style={{ fontSize: 16, fontWeight: 600, marginBottom: 14 }}>Payment history</h2>
        {rentStatus.history.length === 0 ? (
          <p style={{ color: 'var(--text-2)' }}>No payments recorded yet.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {rentStatus.history.map(p => (
              <div key={p.id} className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontWeight: 600 }}>KES {p.amount.toLocaleString()}</div>
                  <div style={{ fontSize: 13, color: 'var(--text-2)' }}>{p.monthPaid} · {new Date(p.paymentDate).toLocaleDateString('en-KE')}</div>
                </div>
                <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
                  <MethodBadge method={p.method} />
                  {p.reference && <div style={{ fontSize: 12, color: 'var(--text-3)', fontFamily: 'monospace' }}>Ref: {p.reference}</div>}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    )
  }

  // ── Manager / Admin View ──────────────────────────────
  const promptTenant = tenants.find(t => String(t.id) === promptTenantId)

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24, gap: 12, flexWrap: 'wrap' }}>
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 700 }}>Rent payments</h1>
          <p style={{ color: 'var(--text-2)', fontSize: 14 }}>{payments.length} payments recorded</p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <Button size="sm" variant="success" onClick={() => { setMode(mode === 'prompt' ? 'none' : 'prompt'); setPromptTenantId('') }}>
            {mode === 'prompt' ? 'Cancel' : 'Request via M-Pesa'}
          </Button>
          <Button size="sm" onClick={() => setMode(mode === 'record' ? 'none' : 'record')}>
            {mode === 'record' ? 'Cancel' : '+ Record payment'}
          </Button>
        </div>
      </div>

      {mode === 'prompt' && (
        <div className="card" style={{ marginBottom: 16 }}>
          <Select label="Send an M-Pesa prompt to" value={promptTenantId} onChange={e => setPromptTenantId(e.target.value)}>
            <option value="">Select tenant</option>
            {tenants.map(t => <option key={t.id} value={t.id}>{t.user.name} — House {t.house?.houseNumber}</option>)}
          </Select>
        </div>
      )}
      {mode === 'prompt' && promptTenant && (
        <MpesaPayPanel
          key={promptTenant.id}
          tenantId={promptTenant.id}
          defaultPhone={promptTenant.phone}
          defaultAmount={promptTenant.house?.rent ?? 0}
          title={`M-Pesa prompt to ${promptTenant.user.name}`}
          onDone={() => loadManagerView()}
          onCancel={() => { setMode('none'); setPromptTenantId('') }}
        />
      )}

      {mode === 'record' && (
        <div className="card" style={{ marginBottom: 24 }}>
          <h3 style={{ fontWeight: 600, marginBottom: 16 }}>Record a payment</h3>
          <form onSubmit={handleRecord} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
            <Select label="Tenant" value={form.tenantId} onChange={e => setForm({ ...form, tenantId: e.target.value })} required>
              <option value="">Select tenant</option>
              {tenants.map(t => <option key={t.id} value={t.id}>{t.user.name} — House {t.house?.houseNumber}</option>)}
            </Select>
            <Input label="Amount (KES)" type="number" value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })} required />
            <Input label="Month (YYYY-MM)" value={form.monthPaid} onChange={e => setForm({ ...form, monthPaid: e.target.value })} placeholder="2025-07" required />
            <Input label="Reference (optional)" value={form.reference} onChange={e => setForm({ ...form, reference: e.target.value })} placeholder="Receipt / bank ref" />
            <div style={{ gridColumn: '1 / -1' }}>
              <Button type="submit" loading={submitting} size="sm">Record payment</Button>
            </div>
          </form>
        </div>
      )}

      {isAdmin && unmatched.length > 0 && (
        <div style={{ marginBottom: 28 }}>
          <h2 style={{ fontSize: 16, fontWeight: 600, marginBottom: 6 }}>Unmatched paybill payments ({unmatched.length})</h2>
          <p style={{ fontSize: 13, color: 'var(--text-2)', marginBottom: 12 }}>
            The account number didn't match a house. Assign each one to the right tenant.
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {unmatched.map(tx => {
              const a = allocating[tx.id] ?? { tenantId: '', monthPaid: tx.monthPaid }
              const set = (patch: Partial<typeof a>) => setAllocating({ ...allocating, [tx.id]: { ...a, ...patch } })
              return (
                <div key={tx.id} className="card" style={{ display: 'grid', gridTemplateColumns: '1.3fr 1.5fr 0.8fr auto', gap: 12, alignItems: 'end' }}>
                  <div>
                    <div style={{ fontWeight: 700 }}>KES {tx.amount.toLocaleString()}</div>
                    <div style={{ fontSize: 13, color: 'var(--text-2)' }}>
                      {tx.payerName || 'Unknown payer'} · acc "{tx.accountRef || '—'}"
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-3)', fontFamily: 'monospace' }}>
                      {tx.mpesaReceipt} · {new Date(tx.createdAt).toLocaleString('en-KE')}
                    </div>
                  </div>
                  <Select label="Tenant" value={a.tenantId} onChange={e => set({ tenantId: e.target.value })}>
                    <option value="">Select tenant</option>
                    {tenants.map(t => <option key={t.id} value={t.id}>{t.user.name} — {t.house?.houseNumber}</option>)}
                  </Select>
                  <Input label="Month" value={a.monthPaid} onChange={e => set({ monthPaid: e.target.value })} />
                  <Button size="sm" onClick={() => handleAllocate(tx.id)}>Allocate</Button>
                </div>
              )
            })}
          </div>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {payments.map(p => (
          <div key={p.id} className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontWeight: 600 }}>{(p as any).tenant?.user?.name}</div>
              <div style={{ fontSize: 13, color: 'var(--text-2)' }}>
                House {(p as any).tenant?.house?.houseNumber} · {p.monthPaid}
                {p.reference && <span style={{ fontFamily: 'monospace', marginLeft: 8, color: 'var(--text-3)' }}>{p.reference}</span>}
              </div>
            </div>
            <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
              <div style={{ fontWeight: 700, color: 'var(--success)', fontSize: 16 }}>KES {p.amount.toLocaleString()}</div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <MethodBadge method={p.method} />
                <span style={{ fontSize: 12, color: 'var(--text-3)' }}>{new Date(p.paymentDate).toLocaleDateString('en-KE')}</span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
