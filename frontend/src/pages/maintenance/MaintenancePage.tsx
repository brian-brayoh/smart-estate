import { useEffect, useState, FormEvent } from 'react'
import { useAuth } from '../../lib/auth'
import { api } from '../../lib/api'
import { MaintenanceRequest } from '../../types'
import { Button, Input, Textarea, Select, Spinner, EmptyState, Badge } from '../../components/ui'

export default function MaintenancePage() {
  const { user } = useAuth()
  const [requests, setRequests] = useState<MaintenanceRequest[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [form, setForm] = useState({ title: '', description: '', priority: 'MEDIUM' })

  const isManager = user?.role === 'MANAGER' || user?.role === 'SUPER_ADMIN'
  const endpoint = isManager ? '/maintenance' : '/maintenance/my'

  async function load() {
    try {
      const { data } = await api.get(endpoint)
      setRequests(data)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setSubmitting(true)
    try {
      await api.post('/maintenance', form)
      setForm({ title: '', description: '', priority: 'MEDIUM' })
      setShowForm(false)
      load()
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Failed to submit')
    } finally {
      setSubmitting(false)
    }
  }

  async function updateStatus(id: number, status: string) {
    await api.patch(`/maintenance/${id}/status`, { status })
    load()
  }

  if (loading) return <Spinner />

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 700 }}>Maintenance</h1>
          <p style={{ color: 'var(--text-2)', fontSize: 14 }}>{isManager ? 'All requests across the estate' : 'Your submitted requests'}</p>
        </div>
        {!isManager && (
          <Button onClick={() => setShowForm(!showForm)} size="sm">
            {showForm ? 'Cancel' : '+ Report issue'}
          </Button>
        )}
      </div>

      {showForm && (
        <div className="card" style={{ marginBottom: 24 }}>
          <h3 style={{ fontWeight: 600, marginBottom: 16 }}>Report an issue</h3>
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <Input label="Title" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="e.g. Leaking tap" required />
            <Textarea label="Description" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} placeholder="Describe the issue..." required />
            <Select label="Priority" value={form.priority} onChange={e => setForm({ ...form, priority: e.target.value })}>
              <option value="LOW">Low</option>
              <option value="MEDIUM">Medium</option>
              <option value="HIGH">High</option>
            </Select>
            <Button type="submit" loading={submitting} size="sm" style={{ alignSelf: 'flex-start' }}>
              Submit request
            </Button>
          </form>
        </div>
      )}

      {requests.length === 0 ? (
        <EmptyState message="No maintenance requests yet." action={!isManager ? <Button onClick={() => setShowForm(true)} size="sm">Report your first issue</Button> : undefined} />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {requests.map(r => (
            <div key={r.id} className="card" style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16 }}>
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                  <span style={{ fontWeight: 600 }}>{r.title}</span>
                  <Badge label={r.priority} />
                  <Badge label={r.status} />
                </div>
                <p style={{ fontSize: 14, color: 'var(--text-2)', marginBottom: 6 }}>{r.description}</p>
                <div style={{ fontSize: 12, color: 'var(--text-3)' }}>
                  {isManager && r.tenant && <span>House {r.house?.houseNumber} · {r.tenant.user.name} · </span>}
                  {new Date(r.createdAt).toLocaleDateString('en-KE')}
                </div>
              </div>
              {isManager && r.status !== 'COMPLETED' && (
                <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
                  {r.status === 'PENDING' && (
                    <Button size="sm" variant="secondary" onClick={() => updateStatus(r.id, 'ASSIGNED')}>Assign</Button>
                  )}
                  <Button size="sm" variant="success" onClick={() => updateStatus(r.id, 'COMPLETED')}>Complete</Button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
