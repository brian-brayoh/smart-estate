import { useEffect, useState, FormEvent } from 'react'
import { useAuth } from '../../lib/auth'
import { api } from '../../lib/api'
import { Button, Input, Textarea, Select, Spinner, EmptyState } from '../../components/ui'

interface Notice {
  id: number
  title: string
  body: string
  category: string
  pinned: boolean
  expiresAt: string | null
  createdAt: string
  author: { name: string; role: string }
  estate: { name: string }
}

const CATEGORY_META: Record<string, { icon: string; color: string; bg: string }> = {
  GENERAL:     { icon: '📢', color: '#1D4ED8', bg: '#DBEAFE' },
  WATER:       { icon: '💧', color: '#0369A1', bg: '#E0F2FE' },
  ELECTRICITY: { icon: '⚡', color: '#92400E', bg: '#FEF3C7' },
  MAINTENANCE: { icon: '🔧', color: '#065F46', bg: '#D1FAE5' },
  MEETING:     { icon: '📅', color: '#5B21B6', bg: '#EDE9FE' },
  SECURITY:    { icon: '🔒', color: '#991B1B', bg: '#FEE2E2' },
  EMERGENCY:   { icon: '🚨', color: '#ffffff', bg: '#DC2626' },
}

export default function NoticeBoardPage() {
  const { user } = useAuth()
  const isManager = user?.role === 'MANAGER' || user?.role === 'SUPER_ADMIN'

  const [notices, setNotices] = useState<Notice[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [editNotice, setEditNotice] = useState<Notice | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [filterCategory, setFilterCategory] = useState('ALL')
  const [form, setForm] = useState({
    title: '', body: '', category: 'GENERAL', pinned: false, expiresAt: '',
  })

  async function load() {
    try {
      const { data } = await api.get('/notices')
      setNotices(data)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  function openCreate() {
    setEditNotice(null)
    setForm({ title: '', body: '', category: 'GENERAL', pinned: false, expiresAt: '' })
    setShowForm(true)
  }

  function openEdit(n: Notice) {
    setEditNotice(n)
    setForm({
      title: n.title,
      body: n.body,
      category: n.category,
      pinned: n.pinned,
      expiresAt: n.expiresAt ? n.expiresAt.slice(0, 10) : '',
    })
    setShowForm(true)
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setSubmitting(true)
    try {
      const payload = { ...form, expiresAt: form.expiresAt || null }
      if (editNotice) {
        await api.patch(`/notices/${editNotice.id}`, payload)
      } else {
        await api.post('/notices', payload)
      }
      setShowForm(false)
      setEditNotice(null)
      load()
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Failed to save notice')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleDelete(id: number) {
    if (!confirm('Delete this notice?')) return
    try {
      await api.delete(`/notices/${id}`)
      load()
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Failed to delete')
    }
  }

  async function handlePin(id: number) {
    try {
      await api.patch(`/notices/${id}/pin`)
      load()
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Failed to pin')
    }
  }

  const filtered = filterCategory === 'ALL'
    ? notices
    : notices.filter(n => n.category === filterCategory)

  const pinned = filtered.filter(n => n.pinned)
  const unpinned = filtered.filter(n => !n.pinned)

  if (loading) return <Spinner />

  return (
    <div>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 700 }}>Notice Board</h1>
          <p style={{ color: 'var(--text-2)', fontSize: 14 }}>
            {notices.length} active notice{notices.length !== 1 ? 's' : ''} for your estate
          </p>
        </div>
        {isManager && (
          <Button size="sm" onClick={openCreate}>
            {showForm ? 'Cancel' : '+ Post notice'}
          </Button>
        )}
      </div>

      {/* Post / Edit form */}
      {showForm && isManager && (
        <div className="card" style={{ marginBottom: 24, borderColor: 'var(--primary)', borderWidth: 1.5 }}>
          <h3 style={{ fontWeight: 600, marginBottom: 16 }}>
            {editNotice ? 'Edit notice' : 'Post a notice'}
          </h3>
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <Input
              label="Title"
              value={form.title}
              onChange={e => setForm({ ...form, title: e.target.value })}
              placeholder="e.g. Water outage scheduled for Friday"
              required
            />
            <Textarea
              label="Message"
              value={form.body}
              onChange={e => setForm({ ...form, body: e.target.value })}
              placeholder="Full details of the announcement..."
              required
            />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
              <Select
                label="Category"
                value={form.category}
                onChange={e => setForm({ ...form, category: e.target.value })}
              >
                {Object.entries(CATEGORY_META).map(([key, val]) => (
                  <option key={key} value={key}>{val.icon} {key.charAt(0) + key.slice(1).toLowerCase()}</option>
                ))}
              </Select>
              <Input
                label="Expires on (optional)"
                type="date"
                value={form.expiresAt}
                onChange={e => setForm({ ...form, expiresAt: e.target.value })}
              />
            </div>

            {/* Pin toggle */}
            <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', fontSize: 14 }}>
              <input
                type="checkbox"
                checked={form.pinned}
                onChange={e => setForm({ ...form, pinned: e.target.checked })}
                style={{ width: 16, height: 16 }}
              />
              <span>📌 Pin this notice to the top</span>
            </label>

            <div style={{ display: 'flex', gap: 10 }}>
              <Button type="submit" loading={submitting} size="sm">
                {editNotice ? 'Save changes' : 'Post notice'}
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => { setShowForm(false); setEditNotice(null) }}
              >
                Cancel
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Category filter */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 20 }}>
        {['ALL', ...Object.keys(CATEGORY_META)].map(cat => {
          const meta = cat === 'ALL' ? null : CATEGORY_META[cat]
          const isActive = filterCategory === cat
          return (
            <button
              key={cat}
              onClick={() => setFilterCategory(cat)}
              style={{
                padding: '5px 12px', borderRadius: 20, fontSize: 12, fontWeight: 600,
                cursor: 'pointer', border: '1px solid',
                background: isActive ? (meta?.bg || 'var(--primary)') : 'transparent',
                color: isActive ? (meta?.color || '#fff') : 'var(--text-2)',
                borderColor: isActive ? (meta?.color || 'var(--primary)') : 'var(--border)',
              }}
            >
              {meta ? `${meta.icon} ` : ''}{cat.charAt(0) + cat.slice(1).toLowerCase()}
            </button>
          )
        })}
      </div>

      {/* Notices */}
      {filtered.length === 0 ? (
        <EmptyState
          message="No notices yet."
          action={isManager ? <Button onClick={openCreate} size="sm">Post first notice</Button> : undefined}
        />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {/* Pinned first */}
          {pinned.length > 0 && (
            <>
              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-3)', letterSpacing: '.05em' }}>
                📌 PINNED
              </div>
              {pinned.map(n => (
                <NoticeCard
                  key={n.id}
                  notice={n}
                  isManager={isManager}
                  onEdit={() => openEdit(n)}
                  onDelete={() => handleDelete(n.id)}
                  onPin={() => handlePin(n.id)}
                />
              ))}
              {unpinned.length > 0 && (
                <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-3)', letterSpacing: '.05em', marginTop: 8 }}>
                  ALL NOTICES
                </div>
              )}
            </>
          )}
          {unpinned.map(n => (
            <NoticeCard
              key={n.id}
              notice={n}
              isManager={isManager}
              onEdit={() => openEdit(n)}
              onDelete={() => handleDelete(n.id)}
              onPin={() => handlePin(n.id)}
            />
          ))}
        </div>
      )}
    </div>
  )
}

function NoticeCard({ notice, isManager, onEdit, onDelete, onPin }: {
  notice: Notice
  isManager: boolean
  onEdit: () => void
  onDelete: () => void
  onPin: () => void
}) {
  const meta = CATEGORY_META[notice.category] || CATEGORY_META.GENERAL
  const isExpiringSoon = notice.expiresAt &&
    new Date(notice.expiresAt).getTime() - Date.now() < 2 * 24 * 60 * 60 * 1000

  return (
    <div className="card" style={{
      borderLeft: `4px solid ${meta.color}`,
      ...(notice.pinned ? { boxShadow: '0 2px 8px rgba(0,0,0,.1)' } : {}),
    }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
        {/* Category icon */}
        <div style={{
          width: 36, height: 36, borderRadius: 8, flexShrink: 0,
          background: meta.bg, display: 'flex', alignItems: 'center',
          justifyContent: 'center', fontSize: 18,
        }}>
          {meta.icon}
        </div>

        <div style={{ flex: 1 }}>
          {/* Title row */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4, flexWrap: 'wrap' }}>
            <span style={{ fontWeight: 700, fontSize: 15 }}>{notice.title}</span>
            {notice.pinned && (
              <span style={{ fontSize: 11, color: 'var(--text-3)' }}>📌 Pinned</span>
            )}
            <span style={{
              fontSize: 11, fontWeight: 600, padding: '2px 8px', borderRadius: 12,
              background: meta.bg, color: meta.color,
            }}>
              {notice.category.charAt(0) + notice.category.slice(1).toLowerCase()}
            </span>
            {notice.category === 'EMERGENCY' && (
              <span style={{ fontSize: 11, fontWeight: 700, color: '#DC2626', animation: 'pulse 1s infinite' }}>
                ⚠️ URGENT
              </span>
            )}
          </div>

          {/* Body */}
          <p style={{ fontSize: 14, color: 'var(--text-2)', lineHeight: 1.6, marginBottom: 8 }}>
            {notice.body}
          </p>

          {/* Footer */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 12, color: 'var(--text-3)' }}>
              Posted by <strong>{notice.author?.name}</strong> ·{' '}
              {new Date(notice.createdAt).toLocaleDateString('en-KE', { day: 'numeric', month: 'short', year: 'numeric' })}
            </span>
            {notice.expiresAt && (
              <span style={{
                fontSize: 12, fontWeight: 500,
                color: isExpiringSoon ? 'var(--warning)' : 'var(--text-3)',
              }}>
                {isExpiringSoon ? '⏰ ' : ''}Expires {new Date(notice.expiresAt).toLocaleDateString('en-KE')}
              </span>
            )}
          </div>
        </div>

        {/* Manager actions */}
        {isManager && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flexShrink: 0 }}>
            <button
              onClick={onPin}
              title={notice.pinned ? 'Unpin' : 'Pin to top'}
              style={{
                padding: '4px 8px', fontSize: 12, cursor: 'pointer',
                background: notice.pinned ? 'var(--bg)' : 'var(--primary)',
                color: notice.pinned ? 'var(--text-2)' : '#fff',
                border: '1px solid var(--border)', borderRadius: 6,
              }}
            >
              {notice.pinned ? 'Unpin' : '📌 Pin'}
            </button>
            <button
              onClick={onEdit}
              style={{ padding: '4px 8px', fontSize: 12, cursor: 'pointer', background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: 6, color: 'var(--text)' }}
            >
              Edit
            </button>
            <button
              onClick={onDelete}
              style={{ padding: '4px 8px', fontSize: 12, cursor: 'pointer', background: '#FEE2E2', border: '1px solid #FCA5A5', borderRadius: 6, color: 'var(--danger)' }}
            >
              Delete
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
