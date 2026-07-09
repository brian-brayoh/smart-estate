import { useEffect, useState, FormEvent } from 'react'
import { useAuth } from '../../lib/auth'
import { api } from '../../lib/api'
import { RentStatus, Tenant, RentPayment } from '../../types'
import { Button, Input, Select, Spinner, StatCard } from '../../components/ui'

export default function RentPage() {
  const { user } = useAuth()
  const isManager = user?.role === 'MANAGER' || user?.role === 'SUPER_ADMIN'
  const [loading, setLoading] = useState(true)

  // Tenant view
  const [rentStatus, setRentStatus] = useState<RentStatus | null>(null)

  // Manager view
  const [tenants, setTenants] = useState<Tenant[]>([])
  const [payments, setPayments] = useState<RentPayment[]>([])
  const [form, setForm] = useState({ tenantId: '', amount: '', monthPaid: new Date().toISOString().slice(0, 7), reference: '' })
  const [submitting, setSubmitting] = useState(false)
  const [showForm, setShowForm] = useState(false)

  useEffect(() => {
    async function load() {
      try {
        if (isManager) {
          const [t, p] = await Promise.all([api.get('/tenants'), api.get('/payments')])
          setTenants(t.data)
          setPayments(p.data)
        } else {
          // Get tenant id from user
          const tenantRes = await api.get('/tenants')
          const myTenant = tenantRes.data.find((t: Tenant) => t.userId === user?.id)
          if (myTenant) {
            const { data } = await api.get(`/payments/status/${myTenant.id}`)
            setRentStatus(data)
          }
        }
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  async function handleRecord(e: FormEvent) {
    e.preventDefault()
    setSubmitting(true)
    try {
      await api.post('/payments', { ...form, tenantId: Number(form.tenantId), amount: Number(form.amount) })
      setForm({ tenantId: '', amount: '', monthPaid: new Date().toISOString().slice(0, 7), reference: '' })
      setShowForm(false)
      const { data } = await api.get('/payments')
      setPayments(data)
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Failed to record payment')
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) return <Spinner />

  // ── Tenant View ───────────────────────────────────────
  if (!isManager && rentStatus) {
    const balance = rentStatus.balance
    return (
      <div>
        <h1 style={{ fontSize: 22, fontWeight: 700, marginBottom: 24 }}>My rent</h1>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 14, marginBottom: 28 }}>
          <StatCard label="Monthly rent" value={`KES ${rentStatus.monthlyRent.toLocaleString()}`} />
          <StatCard label="Paid this month" value={`KES ${rentStatus.paidThisMonth.toLocaleString()}`} color="var(--success)" />
          <StatCard label="Balance" value={`KES ${balance.toLocaleString()}`} color={balance > 0 ? 'var(--danger)' : 'var(--success)'} />
        </div>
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
                {p.reference && <div style={{ fontSize: 12, color: 'var(--text-3)', fontFamily: 'monospace' }}>Ref: {p.reference}</div>}
              </div>
            ))}
          </div>
        )}
      </div>
    )
  }

  // ── Manager View ──────────────────────────────────────
  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 700 }}>Rent payments</h1>
          <p style={{ color: 'var(--text-2)', fontSize: 14 }}>{payments.length} payments recorded</p>
        </div>
        <Button size="sm" onClick={() => setShowForm(!showForm)}>
          {showForm ? 'Cancel' : '+ Record payment'}
        </Button>
      </div>

      {showForm && (
        <div className="card" style={{ marginBottom: 24 }}>
          <h3 style={{ fontWeight: 600, marginBottom: 16 }}>Record a payment</h3>
          <form onSubmit={handleRecord} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
            <Select label="Tenant" value={form.tenantId} onChange={e => setForm({ ...form, tenantId: e.target.value })} required>
              <option value="">Select tenant</option>
              {tenants.map(t => <option key={t.id} value={t.id}>{t.user.name} — House {t.house?.houseNumber}</option>)}
            </Select>
            <Input label="Amount (KES)" type="number" value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })} required />
            <Input label="Month (YYYY-MM)" value={form.monthPaid} onChange={e => setForm({ ...form, monthPaid: e.target.value })} placeholder="2025-07" required />
            <Input label="Reference (optional)" value={form.reference} onChange={e => setForm({ ...form, reference: e.target.value })} placeholder="M-Pesa ref" />
            <div style={{ gridColumn: '1 / -1' }}>
              <Button type="submit" loading={submitting} size="sm">Record payment</Button>
            </div>
          </form>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {payments.map(p => (
          <div key={p.id} className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontWeight: 600 }}>{(p as any).tenant?.user?.name}</div>
              <div style={{ fontSize: 13, color: 'var(--text-2)' }}>
                House {(p as any).tenant?.house?.houseNumber} · {p.monthPaid}
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontWeight: 700, color: 'var(--success)', fontSize: 16 }}>KES {p.amount.toLocaleString()}</div>
              <div style={{ fontSize: 12, color: 'var(--text-3)' }}>{new Date(p.paymentDate).toLocaleDateString('en-KE')}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
