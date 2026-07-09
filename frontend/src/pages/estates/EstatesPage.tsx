import { useEffect, useState, FormEvent } from 'react'
import { api } from '../../lib/api'
import { Estate, Manager } from '../../types'
import { Button, Input, Spinner, EmptyState } from '../../components/ui'

type Tab = 'estates' | 'managers'

export default function EstatesPage() {
  const [tab, setTab] = useState<Tab>('estates')

  return (
    <div>
      <h1 style={{ fontSize: 22, fontWeight: 700, marginBottom: 4 }}>Estates management</h1>
      <p style={{ color: 'var(--text-2)', marginBottom: 24, fontSize: 14 }}>
        Create estates, assign managers, and monitor properties across the system.
      </p>

      {/* Tab bar */}
      <div style={{ display: 'flex', gap: 2, marginBottom: 28, borderBottom: '1px solid var(--border)' }}>
        {(['estates', 'managers'] as Tab[]).map(t => (
          <button
            key={t}
            onClick={() => setTab(t)}
            style={{
              padding: '8px 20px',
              fontWeight: 600,
              fontSize: 14,
              cursor: 'pointer',
              background: 'none',
              border: 'none',
              borderBottom: tab === t ? '2px solid var(--primary)' : '2px solid transparent',
              color: tab === t ? 'var(--primary)' : 'var(--text-2)',
              textTransform: 'capitalize',
              marginBottom: -1,
            }}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === 'estates' ? <EstatesTab /> : <ManagersTab />}
    </div>
  )
}

// ── Estates Tab ───────────────────────────────────────

function EstatesTab() {
  const [estates, setEstates] = useState<Estate[]>([])
  const [managers, setManagers] = useState<Manager[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [editTarget, setEditTarget] = useState<Estate | null>(null)
  const [form, setForm] = useState({ name: '', location: '', managerId: '' })
  const [error, setError] = useState('')
  const [expandedId, setExpandedId] = useState<number | null>(null)
  const [estateDetail, setEstateDetail] = useState<any>(null)
  const [detailLoading, setDetailLoading] = useState(false)

  async function load() {
    try {
      const [e, m] = await Promise.all([api.get('/estates'), api.get('/managers')])
      setEstates(e.data)
      setManagers(m.data)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  function openCreate() {
    setEditTarget(null)
    setForm({ name: '', location: '', managerId: '' })
    setError('')
    setShowForm(true)
  }

  function openEdit(e: Estate) {
    setEditTarget(e)
    setForm({ name: e.name, location: e.location, managerId: e.managerId?.toString() ?? '' })
    setError('')
    setShowForm(true)
  }

  async function handleSubmit(ev: FormEvent) {
    ev.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      const payload = {
        name: form.name,
        location: form.location,
        ...(form.managerId ? { managerId: Number(form.managerId) } : { managerId: null }),
      }
      if (editTarget) {
        await api.patch(`/estates/${editTarget.id}`, payload)
      } else {
        await api.post('/estates', payload)
      }
      setShowForm(false)
      setEditTarget(null)
      load()
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to save estate')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleDelete(id: number) {
    if (!confirm('Delete this estate? This cannot be undone.')) return
    try {
      await api.delete(`/estates/${id}`)
      load()
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Failed to delete estate')
    }
  }

  async function toggleExpand(estate: Estate) {
    if (expandedId === estate.id) {
      setExpandedId(null)
      setEstateDetail(null)
      return
    }
    setExpandedId(estate.id)
    setDetailLoading(true)
    try {
      const { data } = await api.get(`/estates/${estate.id}`)
      setEstateDetail(data)
    } finally {
      setDetailLoading(false)
    }
  }

  // Unassigned managers (no estate yet, or same as editTarget's manager)
  const availableManagers = managers.filter(
    m => !m.estate || (editTarget && m.id === editTarget.managerId)
  )

  if (loading) return <Spinner />

  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <span style={{ color: 'var(--text-2)', fontSize: 14 }}>{estates.length} estate{estates.length !== 1 ? 's' : ''}</span>
        <Button size="sm" onClick={openCreate}>+ New estate</Button>
      </div>

      {/* Create / Edit form */}
      {showForm && (
        <div className="card" style={{ marginBottom: 20, borderColor: 'var(--primary)', borderWidth: 1.5 }}>
          <h3 style={{ fontWeight: 600, marginBottom: 16 }}>
            {editTarget ? `Edit — ${editTarget.name}` : 'Create estate'}
          </h3>
          {error && (
            <div style={{ color: 'var(--danger)', fontSize: 13, marginBottom: 14, padding: '8px 12px', background: '#FEE2E2', borderRadius: 'var(--radius-sm)' }}>
              {error}
            </div>
          )}
          <form onSubmit={handleSubmit} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
            <Input
              label="Estate name"
              value={form.name}
              onChange={e => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. Sunrise Estate"
              required
            />
            <Input
              label="Location"
              value={form.location}
              onChange={e => setForm({ ...form, location: e.target.value })}
              placeholder="e.g. Kasarani, Nairobi"
              required
            />
            <div style={{ gridColumn: '1 / -1' }}>
              <label style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-2)', display: 'block', marginBottom: 6 }}>
                Assign manager <span style={{ color: 'var(--text-3)' }}>(optional)</span>
              </label>
              <select
                value={form.managerId}
                onChange={e => setForm({ ...form, managerId: e.target.value })}
                style={{ padding: '10px 14px', border: '1px solid var(--border)', borderRadius: 'var(--radius)', fontSize: 14, background: 'var(--surface)', color: 'var(--text)', width: '100%' }}
              >
                <option value="">— No manager assigned —</option>
                {availableManagers.map(m => (
                  <option key={m.id} value={m.id}>{m.name} ({m.email})</option>
                ))}
              </select>
              {availableManagers.length === 0 && (
                <p style={{ fontSize: 12, color: 'var(--text-3)', marginTop: 6 }}>
                  All managers are assigned. Create a new manager in the Managers tab first.
                </p>
              )}
            </div>
            <div style={{ gridColumn: '1 / -1', display: 'flex', gap: 10 }}>
              <Button type="submit" loading={submitting} size="sm">
                {editTarget ? 'Save changes' : 'Create estate'}
              </Button>
              <Button type="button" variant="secondary" size="sm" onClick={() => { setShowForm(false); setEditTarget(null) }}>
                Cancel
              </Button>
            </div>
          </form>
        </div>
      )}

      {estates.length === 0 ? (
        <EmptyState
          message="No estates yet. Create your first estate to get started."
          action={<Button onClick={openCreate} size="sm">+ New estate</Button>}
        />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {estates.map(estate => (
            <div key={estate.id} className="card" style={{ padding: 0, overflow: 'hidden' }}>
              {/* Estate header row */}
              <div
                style={{ padding: '16px 20px', display: 'flex', alignItems: 'center', gap: 16, cursor: 'pointer' }}
                onClick={() => toggleExpand(estate)}
              >
                {/* Icon */}
                <div style={{
                  width: 44, height: 44, borderRadius: 10, background: 'var(--primary)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 20, flexShrink: 0,
                }}>
                  🏘
                </div>

                {/* Main info */}
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 700, fontSize: 16 }}>{estate.name}</div>
                  <div style={{ fontSize: 13, color: 'var(--text-2)' }}>📍 {estate.location}</div>
                </div>

                {/* Stats pills */}
                <div style={{ display: 'flex', gap: 8, flexShrink: 0, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                  <StatPill label="Total" value={estate.totalHouses} color="var(--primary)" />
                  <StatPill label="Occupied" value={estate.occupiedHouses} color="var(--success)" />
                  <StatPill label="Vacant" value={estate.vacantHouses} color="var(--text-2)" />
                </div>

                {/* Manager badge */}
                <div style={{ flexShrink: 0, textAlign: 'right', minWidth: 140 }}>
                  {estate.manager ? (
                    <div>
                      <div style={{ fontSize: 12, color: 'var(--text-3)' }}>Manager</div>
                      <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--primary)' }}>{estate.manager.name}</div>
                    </div>
                  ) : (
                    <span style={{ fontSize: 12, color: 'var(--warning)', fontWeight: 500, background: '#FEF3C7', padding: '3px 10px', borderRadius: 20 }}>
                      No manager
                    </span>
                  )}
                </div>

                {/* Actions */}
                <div style={{ display: 'flex', gap: 6, flexShrink: 0 }} onClick={e => e.stopPropagation()}>
                  <Button size="sm" variant="secondary" onClick={() => openEdit(estate)}>Edit</Button>
                  <Button size="sm" variant="danger" onClick={() => handleDelete(estate.id)}>Delete</Button>
                </div>

                {/* Expand chevron */}
                <span style={{ color: 'var(--text-3)', fontSize: 18, flexShrink: 0 }}>
                  {expandedId === estate.id ? '▲' : '▼'}
                </span>
              </div>

              {/* Expanded house list */}
              {expandedId === estate.id && (
                <div style={{ borderTop: '1px solid var(--border)', background: 'var(--bg)', padding: '16px 20px' }}>
                  {detailLoading ? (
                    <Spinner />
                  ) : estateDetail?.houses?.length === 0 ? (
                    <p style={{ color: 'var(--text-2)', fontSize: 14 }}>No houses added to this estate yet.</p>
                  ) : (
                    <>
                      <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-2)', marginBottom: 10 }}>
                        Houses in {estate.name}
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 10 }}>
                        {estateDetail?.houses?.map((house: any) => (
                          <div
                            key={house.id}
                            style={{
                              background: 'var(--surface)', border: '1px solid var(--border)',
                              borderRadius: 'var(--radius)', padding: '12px 14px',
                              borderLeft: `3px solid ${house.status === 'OCCUPIED' ? 'var(--success)' : 'var(--border)'}`,
                            }}
                          >
                            <div style={{ fontWeight: 600 }}>House {house.houseNumber}</div>
                            <div style={{ fontSize: 12, color: 'var(--text-2)' }}>{house.type}</div>
                            <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--primary)', marginTop: 4 }}>
                              KES {house.rent.toLocaleString()}
                            </div>
                            {house.tenant && (
                              <div style={{ fontSize: 12, color: 'var(--success)', marginTop: 4 }}>
                                👤 {house.tenant.user.name}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </>
  )
}

// ── Managers Tab ──────────────────────────────────────

function ManagersTab() {
  const [managers, setManagers] = useState<Manager[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [form, setForm] = useState({ name: '', email: '', password: 'manager123' })
  const [error, setError] = useState('')

  async function load() {
    try {
      const { data } = await api.get('/managers')
      setManagers(data)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  async function handleSubmit(ev: FormEvent) {
    ev.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      await api.post('/managers', form)
      setForm({ name: '', email: '', password: 'manager123' })
      setShowForm(false)
      load()
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to create manager')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleDelete(id: number, name: string) {
    if (!confirm(`Remove manager account for ${name}? This cannot be undone.`)) return
    try {
      await api.delete(`/managers/${id}`)
      load()
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Failed to delete manager')
    }
  }

  if (loading) return <Spinner />

  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <span style={{ color: 'var(--text-2)', fontSize: 14 }}>{managers.length} manager{managers.length !== 1 ? 's' : ''}</span>
        <Button size="sm" onClick={() => { setShowForm(!showForm); setError('') }}>
          {showForm ? 'Cancel' : '+ New manager'}
        </Button>
      </div>

      {showForm && (
        <div className="card" style={{ marginBottom: 20, borderColor: 'var(--primary)', borderWidth: 1.5 }}>
          <h3 style={{ fontWeight: 600, marginBottom: 16 }}>Create manager account</h3>
          {error && (
            <div style={{ color: 'var(--danger)', fontSize: 13, marginBottom: 14, padding: '8px 12px', background: '#FEE2E2', borderRadius: 'var(--radius-sm)' }}>
              {error}
            </div>
          )}
          <form onSubmit={handleSubmit} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
            <Input label="Full name" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Jane Wanjiku" required />
            <Input label="Email" type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} placeholder="jane@estate.co.ke" required />
            <div style={{ gridColumn: '1 / -1' }}>
              <Input
                label="Temporary password"
                type="text"
                value={form.password}
                onChange={e => setForm({ ...form, password: e.target.value })}
              />
              <p style={{ fontSize: 12, color: 'var(--text-3)', marginTop: 6 }}>
                Share this with the manager — they can change it after logging in.
              </p>
            </div>
            <div style={{ gridColumn: '1 / -1', display: 'flex', gap: 10 }}>
              <Button type="submit" loading={submitting} size="sm">Create manager</Button>
              <Button type="button" variant="secondary" size="sm" onClick={() => setShowForm(false)}>Cancel</Button>
            </div>
          </form>
        </div>
      )}

      {managers.length === 0 ? (
        <EmptyState
          message="No managers yet. Create one to assign to an estate."
          action={<Button onClick={() => setShowForm(true)} size="sm">+ New manager</Button>}
        />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {managers.map(m => (
            <div key={m.id} className="card" style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
              <div style={{
                width: 42, height: 42, borderRadius: '50%', background: 'var(--primary)',
                color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontWeight: 700, fontSize: 16, flexShrink: 0,
              }}>
                {m.name[0]}
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 600 }}>{m.name}</div>
                <div style={{ fontSize: 13, color: 'var(--text-2)' }}>{m.email}</div>
              </div>
              <div style={{ flexShrink: 0, textAlign: 'right' }}>
                {m.estate ? (
                  <div>
                    <div style={{ fontSize: 12, color: 'var(--text-3)' }}>Managing</div>
                    <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--primary)' }}>{m.estate.name}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-3)' }}>{m.estate.location}</div>
                  </div>
                ) : (
                  <span style={{ fontSize: 12, color: 'var(--text-3)', fontStyle: 'italic' }}>Not assigned</span>
                )}
              </div>
              <div style={{ flexShrink: 0 }}>
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() => handleDelete(m.id, m.name)}
                  disabled={!!m.estate}
                  style={{ opacity: m.estate ? 0.4 : 1 }}
                >
                  Remove
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  )
}

// ── Tiny stat pill ─────────────────────────────────────
function StatPill({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div style={{ textAlign: 'center', minWidth: 54 }}>
      <div style={{ fontWeight: 700, fontSize: 18, color }}>{value}</div>
      <div style={{ fontSize: 11, color: 'var(--text-3)' }}>{label}</div>
    </div>
  )
}
