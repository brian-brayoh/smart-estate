import { useEffect, useState, FormEvent } from 'react'
import { useAuth } from '../../lib/auth'
import { api } from '../../lib/api'
import { Visitor } from '../../types'
import { Button, Input, Spinner, EmptyState, Badge } from '../../components/ui'

export default function VisitorsPage() {
  const { user } = useAuth()
  const [visitors, setVisitors] = useState<Visitor[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [form, setForm] = useState({ visitorName: '', phone: '', visitDate: new Date().toISOString().slice(0, 10), expectedTime: '14:00' })

  const isGuard = user?.role === 'GUARD'
  const isManager = user?.role === 'MANAGER' || user?.role === 'SUPER_ADMIN'
  const isTenant = user?.role === 'TENANT'

  const endpoint = isGuard || isManager ? '/visitors/today' : '/visitors/my'

  async function load() {
    try {
      const { data } = await api.get(endpoint)
      setVisitors(data)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setSubmitting(true)
    try {
      await api.post('/visitors', form)
      setForm({ visitorName: '', phone: '', visitDate: new Date().toISOString().slice(0, 10), expectedTime: '14:00' })
      setShowForm(false)
      load()
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Failed to register visitor')
    } finally {
      setSubmitting(false)
    }
  }

  async function checkIn(id: number) {
    await api.patch(`/visitors/${id}/check-in`)
    load()
  }

  async function checkOut(id: number) {
    await api.patch(`/visitors/${id}/check-out`)
    load()
  }

  if (loading) return <Spinner />

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 700 }}>Visitors</h1>
          <p style={{ color: 'var(--text-2)', fontSize: 14 }}>
            {isGuard || isManager ? "Today's expected visitors" : 'Your registered visitors'}
          </p>
        </div>
        {isTenant && (
          <Button onClick={() => setShowForm(!showForm)} size="sm">
            {showForm ? 'Cancel' : '+ Register visitor'}
          </Button>
        )}
      </div>

      {showForm && (
        <div className="card" style={{ marginBottom: 24 }}>
          <h3 style={{ fontWeight: 600, marginBottom: 16 }}>Register a visitor</h3>
          <form onSubmit={handleSubmit} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
            <Input label="Visitor name" value={form.visitorName} onChange={e => setForm({ ...form, visitorName: e.target.value })} placeholder="Full name" required />
            <Input label="Phone number" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} placeholder="07XXXXXXXX" required />
            <Input label="Visit date" type="date" value={form.visitDate} onChange={e => setForm({ ...form, visitDate: e.target.value })} required />
            <Input label="Expected time" type="time" value={form.expectedTime} onChange={e => setForm({ ...form, expectedTime: e.target.value })} required />
            <div style={{ gridColumn: '1 / -1' }}>
              <Button type="submit" loading={submitting} size="sm">Register visitor</Button>
            </div>
          </form>
        </div>
      )}

      {visitors.length === 0 ? (
        <EmptyState message="No visitors registered." action={isTenant ? <Button onClick={() => setShowForm(true)} size="sm">Register first visitor</Button> : undefined} />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {visitors.map(v => (
            <div key={v.id} className="card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                  <span style={{ fontWeight: 600 }}>{v.visitorName}</span>
                  <Badge label={v.status} />
                </div>
                <div style={{ fontSize: 13, color: 'var(--text-2)' }}>
                  📞 {v.phone}
                  {(isGuard || isManager) && v.tenant && <span> · 🏠 {v.tenant.house?.houseNumber} · {v.tenant.user.name}</span>}
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-3)', marginTop: 3 }}>
                  {new Date(v.visitDate).toLocaleDateString('en-KE')} at {v.expectedTime}
                  {v.checkIn && ` · In: ${new Date(v.checkIn).toLocaleTimeString('en-KE', { hour: '2-digit', minute: '2-digit' })}`}
                  {v.checkOut && ` · Out: ${new Date(v.checkOut).toLocaleTimeString('en-KE', { hour: '2-digit', minute: '2-digit' })}`}
                </div>
              </div>
              {isGuard && (
                <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
                  {v.status === 'EXPECTED' && <Button size="sm" variant="success" onClick={() => checkIn(v.id)}>Check in</Button>}
                  {v.status === 'CHECKED_IN' && <Button size="sm" variant="danger" onClick={() => checkOut(v.id)}>Check out</Button>}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
