import { useEffect, useState, FormEvent } from 'react'
import { api } from '../../lib/api'
import { useAuth } from '../../lib/auth'
import { StaffMember } from '../../types'
import { Button, Input, Select, Spinner, EmptyState } from '../../components/ui'

interface EstateOption { id: number; name: string }

const emptyForm = { name: '', email: '', phone: '', role: 'GUARD', password: '', estateId: '' }

export default function StaffPage() {
  const { user } = useAuth()
  const isAdmin = user?.role === 'SUPER_ADMIN'
  const [staff, setStaff] = useState<StaffMember[]>([])
  const [estates, setEstates] = useState<EstateOption[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState(emptyForm)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  async function load() {
    const [s, e] = await Promise.all([
      api.get('/staff'),
      isAdmin ? api.get('/estates') : Promise.resolve({ data: [] }),
    ])
    setStaff(s.data)
    setEstates(e.data)
  }

  useEffect(() => {
    load().catch(err => setError(err?.response?.data?.message || 'Could not load staff')).finally(() => setLoading(false))
  }, [])

  async function handleCreate(e: FormEvent) {
    e.preventDefault()
    setSubmitting(true)
    setError('')
    try {
      await api.post('/staff', {
        name: form.name,
        email: form.email,
        role: form.role,
        ...(form.phone ? { phone: form.phone } : {}),
        ...(form.password ? { password: form.password } : {}),
        ...(isAdmin && form.estateId ? { estateId: Number(form.estateId) } : {}),
      })
      setForm(emptyForm)
      setShowForm(false)
      await load()
    } catch (err: any) {
      const data = err?.response?.data
      setError(data?.message || Object.values(data?.errors?.fieldErrors ?? {}).flat()[0] as string || 'Failed to add staff member')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleRemove(member: StaffMember) {
    if (!confirm(`Remove ${member.name}? They will no longer be able to log in.`)) return
    try {
      await api.delete(`/staff/${member.id}`)
      await load()
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Failed to remove staff member')
    }
  }

  if (loading) return <Spinner />

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 700 }}>Estate staff</h1>
          <p style={{ color: 'var(--text-2)', fontSize: 14 }}>Guards and caretakers who can log in for this estate</p>
        </div>
        <Button size="sm" onClick={() => setShowForm(!showForm)}>{showForm ? 'Cancel' : '+ Add staff'}</Button>
      </div>

      {error && <p style={{ color: 'var(--danger)', marginBottom: 16 }}>{error}</p>}

      {showForm && (
        <div className="card" style={{ marginBottom: 24 }}>
          <form onSubmit={handleCreate} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
            <Input label="Full name" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required />
            <Input label="Email (login)" type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} required />
            <Input label="Phone" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} placeholder="0712345678" />
            <Select label="Role" value={form.role} onChange={e => setForm({ ...form, role: e.target.value })}>
              <option value="GUARD">Guard</option>
              <option value="CARETAKER">Caretaker</option>
            </Select>
            <Input label="Password" type="password" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} placeholder="Default: staff123" />
            {isAdmin && (
              <Select label="Estate" value={form.estateId} onChange={e => setForm({ ...form, estateId: e.target.value })} required>
                <option value="">Select estate</option>
                {estates.map(es => <option key={es.id} value={es.id}>{es.name}</option>)}
              </Select>
            )}
            <div style={{ gridColumn: '1 / -1' }}>
              <Button type="submit" size="sm" loading={submitting}>Add staff member</Button>
            </div>
          </form>
        </div>
      )}

      {staff.length === 0 ? (
        <EmptyState message="No guards or caretakers yet." />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {staff.map(m => (
            <div key={m.id} className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontWeight: 600, display: 'flex', gap: 8, alignItems: 'center' }}>
                  {m.name}
                  <span className={`badge badge-${m.role.toLowerCase()}`}>{m.role}</span>
                </div>
                <div style={{ fontSize: 13, color: 'var(--text-2)' }}>
                  {m.email}{m.phone ? ` · ${m.phone}` : ''}{isAdmin && m.staffEstate ? ` · ${m.staffEstate.name}` : ''}
                </div>
              </div>
              <Button size="sm" variant="danger" onClick={() => handleRemove(m)}>Remove</Button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
