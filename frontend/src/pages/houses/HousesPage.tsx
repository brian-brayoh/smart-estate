import { useEffect, useState, FormEvent } from 'react'
import { api } from '../../lib/api'
import { useAuth } from '../../lib/auth'
import { House } from '../../types'
import { Button, Input, Select, Spinner, EmptyState, Badge } from '../../components/ui'

interface EstateGroup {
  id: number
  name: string
  location: string
  manager: string
  houses: (House & { estate?: any; tenant?: any })[]
}

export default function HousesPage() {
  const { user } = useAuth()
  const isAdmin = user?.role === 'SUPER_ADMIN'

  const [houses, setHouses] = useState<(House & { estate?: any; tenant?: any })[]>([])
  const [estateGroups, setEstateGroups] = useState<EstateGroup[]>([])
  const [estateId, setEstateId] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [form, setForm] = useState({ houseNumber: '', type: '1 Bedroom', rent: '' })
  const [error, setError] = useState('')
  const [selectedEstate, setSelectedEstate] = useState<number | 'ALL'>('ALL')

  async function load() {
    try {
      const { data } = await api.get('/houses')
      setHouses(data)

      if (isAdmin) {
        // Group houses by estate
        const estatesRes = await api.get('/estates')
        const groups: EstateGroup[] = estatesRes.data.map((estate: any) => ({
          id: estate.id,
          name: estate.name,
          location: estate.location,
          manager: estate.manager?.name || '—',
          houses: data.filter((h: any) => h.estateId === estate.id),
        }))
        setEstateGroups(groups)
      } else {
        // Manager: resolve their estate
        if (data.length > 0) {
          setEstateId(data[0].estateId)
        } else {
          try {
            const estatesRes = await api.get('/auth/my-estate')
            if (estatesRes.data?.id) setEstateId(estatesRes.data.id)
          } catch { /* unassigned */ }
        }
      }
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    const targetEstateId = isAdmin ? (selectedEstate === 'ALL' ? null : selectedEstate) : estateId
    if (!targetEstateId) {
      setError(isAdmin ? 'Select an estate first.' : 'You are not assigned to any estate.')
      return
    }
    setSubmitting(true)
    try {
      await api.post('/houses', { estateId: targetEstateId, houseNumber: form.houseNumber, type: form.type, rent: Number(form.rent) })
      setForm({ houseNumber: '', type: '1 Bedroom', rent: '' })
      setShowForm(false)
      load()
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to create house')
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) return <Spinner />

  const totalOccupied = houses.filter(h => h.status === 'OCCUPIED').length

  return (
    <div>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 700 }}>Houses</h1>
          <p style={{ color: 'var(--text-2)', fontSize: 14 }}>
            {totalOccupied} occupied · {houses.length - totalOccupied} vacant
            {isAdmin && ` · ${estateGroups.length} estates`}
          </p>
        </div>
        <Button size="sm" onClick={() => { setShowForm(!showForm); setError('') }}>
          {showForm ? 'Cancel' : '+ Add house'}
        </Button>
      </div>

      {/* Add house form */}
      {showForm && (
        <div className="card" style={{ marginBottom: 24 }}>
          <h3 style={{ fontWeight: 600, marginBottom: 16 }}>Add a house</h3>
          {error && <div style={{ color: 'var(--danger)', fontSize: 13, marginBottom: 14, padding: '8px 12px', background: '#FEE2E2', borderRadius: 6 }}>{error}</div>}
          <form onSubmit={handleSubmit} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
            {/* Admin picks estate, manager doesn't need to */}
            {isAdmin && (
              <div style={{ gridColumn: '1 / -1' }}>
                <Select
                  label="Estate"
                  value={selectedEstate}
                  onChange={e => setSelectedEstate(Number(e.target.value))}
                  required
                >
                  <option value="ALL">Select estate</option>
                  {estateGroups.map(eg => (
                    <option key={eg.id} value={eg.id}>{eg.name} — {eg.location}</option>
                  ))}
                </Select>
              </div>
            )}
            <Input label="House number" value={form.houseNumber} onChange={e => setForm({ ...form, houseNumber: e.target.value })} placeholder="e.g. A101" required />
            <Select label="Type" value={form.type} onChange={e => setForm({ ...form, type: e.target.value })}>
              {['Bedsitter', '1 Bedroom', '2 Bedroom', '3 Bedroom'].map(t => <option key={t}>{t}</option>)}
            </Select>
            <Input label="Monthly rent (KES)" type="number" value={form.rent} onChange={e => setForm({ ...form, rent: e.target.value })} placeholder="e.g. 18000" required />
            <div style={{ display: 'flex', alignItems: 'flex-end' }}>
              <Button type="submit" loading={submitting} size="sm">Add house</Button>
            </div>
          </form>
        </div>
      )}

      {/* ── Super Admin view — grouped by estate ── */}
      {isAdmin && (
        <>
          {estateGroups.length === 0 ? (
            <EmptyState message="No estates yet. Create an estate first." />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
              {estateGroups.map(group => (
                <div key={group.id}>
                  {/* Estate header */}
                  <div style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    padding: '12px 16px', background: 'var(--primary)', borderRadius: 'var(--radius-lg)',
                    marginBottom: 12,
                  }}>
                    <div>
                      <div style={{ color: '#fff', fontWeight: 700, fontSize: 16 }}>🏘 {group.name}</div>
                      <div style={{ color: 'rgba(255,255,255,.65)', fontSize: 13 }}>
                        📍 {group.location} · Manager: {group.manager}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 16, textAlign: 'center' }}>
                      <div>
                        <div style={{ color: '#fff', fontWeight: 700, fontSize: 18 }}>{group.houses.length}</div>
                        <div style={{ color: 'rgba(255,255,255,.6)', fontSize: 11 }}>Total</div>
                      </div>
                      <div>
                        <div style={{ color: '#6EE7B7', fontWeight: 700, fontSize: 18 }}>
                          {group.houses.filter(h => h.status === 'OCCUPIED').length}
                        </div>
                        <div style={{ color: 'rgba(255,255,255,.6)', fontSize: 11 }}>Occupied</div>
                      </div>
                      <div>
                        <div style={{ color: '#FCD34D', fontWeight: 700, fontSize: 18 }}>
                          {group.houses.filter(h => h.status === 'VACANT').length}
                        </div>
                        <div style={{ color: 'rgba(255,255,255,.6)', fontSize: 11 }}>Vacant</div>
                      </div>
                    </div>
                  </div>

                  {/* Houses grid for this estate */}
                  {group.houses.length === 0 ? (
                    <div style={{ padding: '16px 20px', color: 'var(--text-3)', fontSize: 14, fontStyle: 'italic' }}>
                      No houses added to this estate yet.
                    </div>
                  ) : (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))', gap: 10 }}>
                      {group.houses.map(h => <HouseCard key={h.id} house={h} />)}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* ── Manager view — flat grid ── */}
      {!isAdmin && (
        houses.length === 0 ? (
          <EmptyState message="No houses in your estate yet." action={<Button onClick={() => setShowForm(true)} size="sm">+ Add house</Button>} />
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))', gap: 12 }}>
            {houses.map(h => <HouseCard key={h.id} house={h} />)}
          </div>
        )
      )}
    </div>
  )
}

function HouseCard({ house }: { house: House & { estate?: any; tenant?: any } }) {
  const isOccupied = house.status === 'OCCUPIED'
  return (
    <div className="card" style={{ borderLeft: `3px solid ${isOccupied ? 'var(--success)' : 'var(--border)'}` }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 6 }}>
        <span style={{ fontWeight: 700, fontSize: 15 }}>House {house.houseNumber}</span>
        <Badge label={house.status} />
      </div>
      <div style={{ fontSize: 13, color: 'var(--text-2)' }}>{house.type}</div>
      <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--primary)', marginTop: 8 }}>
        KES {house.rent.toLocaleString()}
        <span style={{ fontSize: 12, fontWeight: 400, color: 'var(--text-3)' }}>/mo</span>
      </div>
      {house.tenant && (
        <div style={{ fontSize: 12, color: 'var(--success)', marginTop: 6, display: 'flex', alignItems: 'center', gap: 4 }}>
          <span>👤</span> {house.tenant.user?.name}
        </div>
      )}
    </div>
  )
}
