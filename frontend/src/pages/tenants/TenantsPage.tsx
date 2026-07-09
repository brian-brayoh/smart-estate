import { useEffect, useState, FormEvent } from 'react'
import { api } from '../../lib/api'
import { Tenant, House } from '../../types'
import { Button, Input, Select, Spinner, EmptyState, Badge } from '../../components/ui'

type StatusFilter = 'ALL' | 'ACTIVE' | 'INACTIVE' | 'MOVED_OUT'

export default function TenantsPage() {
  const [tenants, setTenants] = useState<Tenant[]>([])
  const [houses, setHouses] = useState<House[]>([])
  const [allHouses, setAllHouses] = useState<(House & { estate?: any })[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [filter, setFilter] = useState<StatusFilter>('ACTIVE')
  const [actionId, setActionId] = useState<number | null>(null)
  const [transferTenant, setTransferTenant] = useState<Tenant | null>(null)
  const [selectedNewHouse, setSelectedNewHouse] = useState('')
  const [transferring, setTransferring] = useState(false)
  const [form, setForm] = useState({
    name: '', email: '', phone: '', nationalId: '', houseId: '',
    moveInDate: new Date().toISOString().slice(0, 10),
  })
  const [error, setError] = useState('')

  async function load() {
    try {
      const [t, h] = await Promise.all([api.get('/tenants'), api.get('/houses')])
      setTenants(t.data)
      setAllHouses(h.data)
      setHouses(h.data.filter((h: House) => h.status === 'VACANT'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      await api.post('/tenants', { ...form, houseId: Number(form.houseId) })
      setForm({ name: '', email: '', phone: '', nationalId: '', houseId: '', moveInDate: new Date().toISOString().slice(0, 10) })
      setShowForm(false)
      load()
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to register tenant')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleAction(tenantId: number, action: 'deactivate' | 'reactivate' | 'move-out' | 'delete') {
    const confirmMessages: Record<string, string> = {
      'deactivate': 'Deactivate this tenant? They will lose system access.',
      'reactivate': 'Reactivate this tenant?',
      'move-out': 'Mark this tenant as moved out? The house will be freed up.',
      'delete': 'Permanently delete this tenant and all their records? This cannot be undone.',
    }
    if (!confirm(confirmMessages[action])) return
    setActionId(tenantId)
    try {
      if (action === 'delete') {
        await api.delete(`/tenants/${tenantId}`)
      } else {
        await api.patch(`/tenants/${tenantId}/${action}`)
      }
      load()
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Action failed')
    } finally {
      setActionId(null)
    }
  }

  async function handleTransfer() {
    if (!transferTenant || !selectedNewHouse) return
    setTransferring(true)
    try {
      const { data } = await api.patch(`/tenants/${transferTenant.id}/transfer`, {
        newHouseId: Number(selectedNewHouse),
      })
      alert(data.message)
      setTransferTenant(null)
      setSelectedNewHouse('')
      load()
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Transfer failed')
    } finally {
      setTransferring(false)
    }
  }

  const vacantHousesInEstate = transferTenant
    ? allHouses.filter(h =>
        h.status === 'VACANT' &&
        (h as any).estateId === (transferTenant.house as any)?.estateId &&
        h.id !== transferTenant.houseId
      )
    : []

  const filtered = filter === 'ALL' ? tenants : tenants.filter(t => (t as any).status === filter)

  const counts = {
    ALL: tenants.length,
    ACTIVE: tenants.filter(t => (t as any).status === 'ACTIVE').length,
    INACTIVE: tenants.filter(t => (t as any).status === 'INACTIVE').length,
    MOVED_OUT: tenants.filter(t => (t as any).status === 'MOVED_OUT').length,
  }

  if (loading) return <Spinner />

  return (
    <div>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 700 }}>Tenants</h1>
          <p style={{ color: 'var(--text-2)', fontSize: 14 }}>
            {counts.ACTIVE} active · {counts.INACTIVE} inactive · {counts.MOVED_OUT} moved out
          </p>
        </div>
        <Button size="sm" onClick={() => { setShowForm(!showForm); setError('') }}>
          {showForm ? 'Cancel' : '+ Add tenant'}
        </Button>
      </div>

      {/* Add tenant form */}
      {showForm && (
        <div className="card" style={{ marginBottom: 20 }}>
          <h3 style={{ fontWeight: 600, marginBottom: 16 }}>Register tenant</h3>
          {error && (
            <div style={{ color: 'var(--danger)', fontSize: 13, marginBottom: 14, padding: '8px 12px', background: '#FEE2E2', borderRadius: 6 }}>
              {error}
            </div>
          )}
          <form onSubmit={handleSubmit} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
            <Input label="Full name" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required />
            <Input label="Email" type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} required />
            <Input label="Phone" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} placeholder="07XXXXXXXX" required />
            <Input label="National ID" value={form.nationalId} onChange={e => setForm({ ...form, nationalId: e.target.value })} required />
            <Select label="Assign house" value={form.houseId} onChange={e => setForm({ ...form, houseId: e.target.value })} required>
              <option value="">Select a vacant house</option>
              {houses.map(h => (
                <option key={h.id} value={h.id}>
                  House {h.houseNumber} — {h.type} (KES {h.rent.toLocaleString()})
                </option>
              ))}
            </Select>
            <Input label="Move-in date" type="date" value={form.moveInDate} onChange={e => setForm({ ...form, moveInDate: e.target.value })} required />
            <div style={{ gridColumn: '1 / -1' }}>
              <Button type="submit" loading={submitting} size="sm">Register tenant</Button>
              <p style={{ fontSize: 12, color: 'var(--text-3)', marginTop: 8 }}>
                Default password: <code>tenant123</code>
              </p>
            </div>
          </form>
        </div>
      )}

      {/* Transfer modal */}
      {transferTenant && (
        <div style={{
          position: 'fixed', inset: 0, background: 'rgba(0,0,0,.45)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          zIndex: 1000, padding: 20,
        }}>
          <div className="card" style={{ width: '100%', maxWidth: 440, padding: 28 }}>
            <h3 style={{ fontWeight: 700, fontSize: 17, marginBottom: 4 }}>Transfer tenant</h3>
            <p style={{ color: 'var(--text-2)', fontSize: 13, marginBottom: 20 }}>
              Moving <strong>{transferTenant.user?.name}</strong> from{' '}
              <strong>House {transferTenant.house?.houseNumber}</strong> to another house in the same estate.
            </p>

            {vacantHousesInEstate.length === 0 ? (
              <div style={{ padding: 16, background: '#FEF3C7', borderRadius: 'var(--radius)', color: '#92400E', fontSize: 14, marginBottom: 20 }}>
                ⚠️ No vacant houses available in this estate for transfer.
              </div>
            ) : (
              <div style={{ marginBottom: 20 }}>
                <label style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-2)', display: 'block', marginBottom: 6 }}>
                  Select new house
                </label>
                <select
                  value={selectedNewHouse}
                  onChange={e => setSelectedNewHouse(e.target.value)}
                  style={{
                    width: '100%', padding: '10px 14px',
                    border: '1px solid var(--border)', borderRadius: 'var(--radius)',
                    fontSize: 14, background: 'var(--surface)', color: 'var(--text)',
                  }}
                >
                  <option value="">— Select a house —</option>
                  {vacantHousesInEstate.map(h => (
                    <option key={h.id} value={h.id}>
                      House {h.houseNumber} · {h.type} · KES {h.rent.toLocaleString()}/mo
                    </option>
                  ))}
                </select>
              </div>
            )}

            {selectedNewHouse && (() => {
              const newHouse = vacantHousesInEstate.find(h => h.id === Number(selectedNewHouse))
              const diff = (newHouse?.rent ?? 0) - (transferTenant.house?.rent ?? 0)
              if (diff === 0) return null
              return (
                <div style={{
                  padding: '10px 14px', borderRadius: 'var(--radius)', marginBottom: 16,
                  background: diff > 0 ? '#FEE2E2' : '#D1FAE5',
                  color: diff > 0 ? 'var(--danger)' : 'var(--success)', fontSize: 13,
                }}>
                  {diff > 0 ? '📈' : '📉'} New rent is{' '}
                  <strong>KES {Math.abs(diff).toLocaleString()} {diff > 0 ? 'more' : 'less'}</strong> per month.
                </div>
              )
            })()}

            <div style={{ display: 'flex', gap: 10 }}>
              <Button
                onClick={handleTransfer}
                loading={transferring}
                disabled={!selectedNewHouse || vacantHousesInEstate.length === 0}
                style={{ flex: 1 }}
              >
                Confirm transfer
              </Button>
              <Button
                variant="secondary"
                onClick={() => { setTransferTenant(null); setSelectedNewHouse('') }}
                style={{ flex: 1 }}
              >
                Cancel
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Status filter tabs */}
      <div style={{ display: 'flex', gap: 2, marginBottom: 20, borderBottom: '1px solid var(--border)' }}>
        {(['ACTIVE', 'INACTIVE', 'MOVED_OUT', 'ALL'] as StatusFilter[]).map(s => (
          <button key={s} onClick={() => setFilter(s)} style={{
            padding: '7px 16px', fontWeight: 600, fontSize: 13, cursor: 'pointer',
            background: 'none', border: 'none', marginBottom: -1,
            borderBottom: filter === s ? '2px solid var(--primary)' : '2px solid transparent',
            color: filter === s ? 'var(--primary)' : 'var(--text-2)',
          }}>
            {s === 'MOVED_OUT' ? 'Moved out' : s.charAt(0) + s.slice(1).toLowerCase()}
            <span style={{ marginLeft: 6, fontSize: 11, color: filter === s ? 'var(--primary)' : 'var(--text-3)' }}>
              ({counts[s]})
            </span>
          </button>
        ))}
      </div>

      {/* Tenant list */}
      {filtered.length === 0 ? (
        <EmptyState
          message={`No ${filter.toLowerCase().replace('_', ' ')} tenants.`}
          action={filter === 'ACTIVE'
            ? <Button onClick={() => setShowForm(true)} size="sm">Register first tenant</Button>
            : undefined}
        />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {filtered.map(t => (
            <TenantRow
              key={t.id}
              tenant={t}
              actionLoading={actionId === t.id}
              onAction={handleAction}
              onTransfer={() => { setTransferTenant(t); setSelectedNewHouse('') }}
            />
          ))}
        </div>
      )}
    </div>
  )
}

function TenantRow({ tenant, actionLoading, onAction, onTransfer }: {
  tenant: Tenant & { status?: string; moveOutDate?: string }
  actionLoading: boolean
  onAction: (id: number, action: any) => void
  onTransfer: () => void
}) {
  const status = (tenant as any).status || 'ACTIVE'
  const isActive = status === 'ACTIVE'
  const isInactive = status === 'INACTIVE'
  const isMovedOut = status === 'MOVED_OUT'
  const avatarColor = isActive ? 'var(--primary)' : isInactive ? 'var(--warning)' : 'var(--text-3)'

  return (
    <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 14, opacity: isMovedOut ? 0.65 : 1 }}>
      <div style={{
        width: 42, height: 42, borderRadius: '50%', background: avatarColor,
        color: '#fff', display: 'flex', alignItems: 'center',
        justifyContent: 'center', fontWeight: 700, flexShrink: 0,
      }}>
        {tenant.user?.name[0]}
      </div>

      <div style={{ flex: 1 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontWeight: 600 }}>{tenant.user?.name}</span>
          <Badge label={status} />
        </div>
        <div style={{ fontSize: 13, color: 'var(--text-2)' }}>
          {tenant.user?.email} · {tenant.phone}
        </div>
      </div>

      <div style={{ textAlign: 'right', flexShrink: 0 }}>
        <div style={{ fontWeight: 600, color: 'var(--primary)' }}>House {tenant.house?.houseNumber}</div>
        <div style={{ fontSize: 12, color: 'var(--text-3)' }}>
          {isMovedOut && (tenant as any).moveOutDate
            ? `Moved out ${new Date((tenant as any).moveOutDate).toLocaleDateString('en-KE')}`
            : `Since ${new Date(tenant.moveInDate).toLocaleDateString('en-KE')}`}
        </div>
      </div>

      <div style={{ display: 'flex', gap: 6, flexShrink: 0, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
        {isActive && (
          <>
            <Button size="sm" variant="secondary" onClick={onTransfer}>🔄 Transfer</Button>
            <Button size="sm" variant="secondary" loading={actionLoading} onClick={() => onAction(tenant.id, 'deactivate')}>Deactivate</Button>
            <Button size="sm" variant="danger" loading={actionLoading} onClick={() => onAction(tenant.id, 'move-out')}>Move out</Button>
          </>
        )}
        {isInactive && (
          <>
            <Button size="sm" variant="success" loading={actionLoading} onClick={() => onAction(tenant.id, 'reactivate')}>Reactivate</Button>
            <Button size="sm" variant="danger" loading={actionLoading} onClick={() => onAction(tenant.id, 'move-out')}>Move out</Button>
          </>
        )}
        {isMovedOut && (
          <Button size="sm" variant="danger" loading={actionLoading} onClick={() => onAction(tenant.id, 'delete')}>Delete</Button>
        )}
      </div>
    </div>
  )
}
