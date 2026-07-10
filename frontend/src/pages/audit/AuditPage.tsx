import { useEffect, useState } from 'react'
import { api } from '../../lib/api'
import { Spinner, EmptyState } from '../../components/ui'

interface AuditLog {
  id: number
  userId: number
  userName: string
  userEmail: string
  userRole: string
  action: string
  entity: string
  entityId: string | null
  details: string | null
  ipAddress: string | null
  createdAt: string
}

interface Stats {
  total: number
  byAction: { action: string; _count: { action: number } }[]
  byUser: { userName: string; userRole: string; _count: { userName: number } }[]
  byEntity: { entity: string; _count: { entity: number } }[]
}

// Action badge colours
const ACTION_COLOR: Record<string, { bg: string; color: string }> = {
  LOGIN:                    { bg: '#D1FAE5', color: '#065F46' },
  LOGOUT:                   { bg: '#F1F5F9', color: '#64748B' },
  CREATE_TENANT:            { bg: '#DBEAFE', color: '#1E40AF' },
  DELETE_TENANT:            { bg: '#FEE2E2', color: '#991B1B' },
  DEACTIVATE_TENANT:        { bg: '#FEF3C7', color: '#92400E' },
  REACTIVATE_TENANT:        { bg: '#D1FAE5', color: '#065F46' },
  MOVE_OUT_TENANT:          { bg: '#FEF3C7', color: '#92400E' },
  TRANSFER_TENANT:          { bg: '#EDE9FE', color: '#5B21B6' },
  CREATE_HOUSE:             { bg: '#DBEAFE', color: '#1E40AF' },
  UPDATE_HOUSE:             { bg: '#E0F2FE', color: '#0369A1' },
  RECORD_PAYMENT:           { bg: '#D1FAE5', color: '#065F46' },
  SUBMIT_MAINTENANCE:       { bg: '#FEF3C7', color: '#92400E' },
  UPDATE_MAINTENANCE_STATUS:{ bg: '#E0F2FE', color: '#0369A1' },
  REGISTER_VISITOR:         { bg: '#EDE9FE', color: '#5B21B6' },
  CHECKIN_VISITOR:          { bg: '#D1FAE5', color: '#065F46' },
  CHECKOUT_VISITOR:         { bg: '#F1F5F9', color: '#64748B' },
  CREATE_NOTICE:            { bg: '#DBEAFE', color: '#1E40AF' },
  DELETE_NOTICE:            { bg: '#FEE2E2', color: '#991B1B' },
  CREATE_ESTATE:            { bg: '#DBEAFE', color: '#1E40AF' },
  DELETE_ESTATE:            { bg: '#FEE2E2', color: '#991B1B' },
  CREATE_MANAGER:           { bg: '#DBEAFE', color: '#1E40AF' },
  DELETE_MANAGER:           { bg: '#FEE2E2', color: '#991B1B' },
  CHANGE_PASSWORD:          { bg: '#FEF3C7', color: '#92400E' },
  UPDATE_EMAIL:             { bg: '#FEF3C7', color: '#92400E' },
  SEND_SMS_REMINDER:        { bg: '#EDE9FE', color: '#5B21B6' },
  SEND_BULK_SMS:            { bg: '#EDE9FE', color: '#5B21B6' },
}

const ROLE_COLOR: Record<string, string> = {
  SUPER_ADMIN: '#6C3483',
  MANAGER:     '#0D6E6E',
  TENANT:      '#1D4ED8',
  GUARD:       '#D97706',
}

export default function AuditPage() {
  const [logs, setLogs] = useState<AuditLog[]>([])
  const [stats, setStats] = useState<Stats | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [tab, setTab] = useState<'logs' | 'stats'>('logs')
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const LIMIT = 25

  // Filters
  const [filterAction, setFilterAction]   = useState('')
  const [filterEntity, setFilterEntity]   = useState('')
  const [filterFrom,   setFilterFrom]     = useState('')
  const [filterTo,     setFilterTo]       = useState('')

  async function loadLogs(p = 1) {
    setLoading(true)
    setError('')
    try {
      const params = new URLSearchParams({
        page: String(p), limit: String(LIMIT),
        ...(filterAction ? { action: filterAction } : {}),
        ...(filterEntity ? { entity: filterEntity } : {}),
        ...(filterFrom   ? { from:   filterFrom   } : {}),
        ...(filterTo     ? { to:     filterTo     } : {}),
      })
      const { data } = await api.get(`/audit?${params}`)
      setLogs(data.logs)
      setTotal(data.pagination.total)
      setTotalPages(data.pagination.pages)
      setPage(p)
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to load audit logs. Make sure the database migration has been run: npx prisma migrate dev')
    } finally {
      setLoading(false)
    }
  }

  async function loadStats() {
    try {
      const { data } = await api.get('/audit/stats')
      setStats(data)
    } catch { /* ignore */ }
  }

  useEffect(() => { loadLogs(1); loadStats() }, [])

  function applyFilters() { loadLogs(1) }
  function clearFilters() {
    setFilterAction(''); setFilterEntity(''); setFilterFrom(''); setFilterTo('')
    setTimeout(() => loadLogs(1), 50)
  }

  function formatAction(action: string) {
    return action.replace(/_/g, ' ')
  }

  function timeAgo(dateStr: string) {
    const diff = Date.now() - new Date(dateStr).getTime()
    const mins = Math.floor(diff / 60000)
    const hrs  = Math.floor(mins / 60)
    const days = Math.floor(hrs / 24)
    if (days > 0) return `${days}d ago`
    if (hrs > 0)  return `${hrs}h ago`
    if (mins > 0) return `${mins}m ago`
    return 'just now'
  }

  const uniqueActions = [...new Set(logs.map(l => l.action))]
  const uniqueEntities = [...new Set(logs.map(l => l.entity))]

  return (
    <div>
      {/* Header */}
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: 22, fontWeight: 700, marginBottom: 4 }}>Audit Logs</h1>
        <p style={{ color: 'var(--text-2)', fontSize: 14 }}>
          Complete history of all actions taken in the system · {total.toLocaleString()} total records
        </p>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 2, marginBottom: 24, borderBottom: '1px solid var(--border)' }}>
        {(['logs', 'stats'] as const).map(t => (
          <button key={t} onClick={() => setTab(t)} style={{
            padding: '8px 20px', fontWeight: 600, fontSize: 14, cursor: 'pointer',
            background: 'none', border: 'none', marginBottom: -1,
            borderBottom: tab === t ? '2px solid var(--primary)' : '2px solid transparent',
            color: tab === t ? 'var(--primary)' : 'var(--text-2)',
            textTransform: 'capitalize',
          }}>
            {t === 'logs' ? `Activity log (${total})` : 'Statistics'}
          </button>
        ))}
      </div>

      {/* ── Stats tab ── */}
      {tab === 'stats' && stats && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 12 }}>
            <StatBox label="Total actions (30d)" value={stats.total} color="var(--primary)" />
            <StatBox label="Action types" value={stats.byAction.length} color="var(--info)" />
            <StatBox label="Active users" value={stats.byUser.length} color="var(--success)" />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            {/* Top actions */}
            <div className="card">
              <div style={{ fontWeight: 600, marginBottom: 14 }}>Top actions</div>
              {stats.byAction.map(a => (
                <div key={a.action} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <ActionBadge action={a.action} />
                  <span style={{ fontWeight: 700, fontSize: 14 }}>{a._count.action}</span>
                </div>
              ))}
            </div>

            {/* Top users */}
            <div className="card">
              <div style={{ fontWeight: 600, marginBottom: 14 }}>Most active users</div>
              {stats.byUser.map((u, i) => (
                <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div style={{
                      width: 28, height: 28, borderRadius: '50%', flexShrink: 0,
                      background: ROLE_COLOR[u.userRole] || 'var(--primary)',
                      color: '#fff', display: 'flex', alignItems: 'center',
                      justifyContent: 'center', fontSize: 12, fontWeight: 700,
                    }}>
                      {u.userName[0]}
                    </div>
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 600 }}>{u.userName}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-3)' }}>{u.userRole.replace('_', ' ')}</div>
                    </div>
                  </div>
                  <span style={{ fontWeight: 700, fontSize: 14 }}>{u._count.userName}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── Logs tab ── */}
      {tab === 'logs' && (
        <>
          {/* Filters */}
          <div className="card" style={{ marginBottom: 20, padding: '14px 16px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 10, alignItems: 'flex-end' }}>
              <div>
                <label style={{ fontSize: 12, color: 'var(--text-2)', display: 'block', marginBottom: 4 }}>Action</label>
                <select value={filterAction} onChange={e => setFilterAction(e.target.value)}
                  style={{ width: '100%', padding: '7px 10px', border: '1px solid var(--border)', borderRadius: 6, fontSize: 13, background: 'var(--surface)' }}>
                  <option value="">All actions</option>
                  {Object.keys(ACTION_COLOR).map(a => <option key={a} value={a}>{formatAction(a)}</option>)}
                </select>
              </div>
              <div>
                <label style={{ fontSize: 12, color: 'var(--text-2)', display: 'block', marginBottom: 4 }}>Entity</label>
                <select value={filterEntity} onChange={e => setFilterEntity(e.target.value)}
                  style={{ width: '100%', padding: '7px 10px', border: '1px solid var(--border)', borderRadius: 6, fontSize: 13, background: 'var(--surface)' }}>
                  <option value="">All entities</option>
                  {['Auth','Tenant','House','Payment','Maintenance','Visitor','Notice','Estate','Manager','SMS'].map(e => (
                    <option key={e} value={e}>{e}</option>
                  ))}
                </select>
              </div>
              <div>
                <label style={{ fontSize: 12, color: 'var(--text-2)', display: 'block', marginBottom: 4 }}>From date</label>
                <input type="date" value={filterFrom} onChange={e => setFilterFrom(e.target.value)}
                  style={{ width: '100%', padding: '7px 10px', border: '1px solid var(--border)', borderRadius: 6, fontSize: 13 }} />
              </div>
              <div>
                <label style={{ fontSize: 12, color: 'var(--text-2)', display: 'block', marginBottom: 4 }}>To date</label>
                <input type="date" value={filterTo} onChange={e => setFilterTo(e.target.value)}
                  style={{ width: '100%', padding: '7px 10px', border: '1px solid var(--border)', borderRadius: 6, fontSize: 13 }} />
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button onClick={applyFilters} style={{ padding: '7px 16px', background: 'var(--primary)', color: '#fff', border: 'none', borderRadius: 6, fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
                  Filter
                </button>
                <button onClick={clearFilters} style={{ padding: '7px 12px', background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: 6, fontSize: 13, cursor: 'pointer' }}>
                  Clear
                </button>
              </div>
            </div>
          </div>

          {loading ? <Spinner /> : error ? (
            <div style={{ padding: '20px 24px', background: '#FEE2E2', border: '1px solid #FCA5A5', borderRadius: 'var(--radius-lg)', color: 'var(--danger)' }}>
              <div style={{ fontWeight: 600, marginBottom: 6 }}>⚠️ Could not load audit logs</div>
              <div style={{ fontSize: 13 }}>{error}</div>
              <div style={{ fontSize: 13, marginTop: 10, color: '#92400E' }}>
                Run this in your backend terminal:
                <code style={{ display: 'block', marginTop: 6, padding: '8px 12px', background: '#FEF3C7', borderRadius: 6, fontFamily: 'monospace' }}>
                  npx prisma migrate dev --name add_audit_logs
                </code>
              </div>
            </div>
          ) : logs.length === 0 ? (
            <EmptyState message="No audit logs found." />
          ) : (
            <>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {logs.map(log => (
                  <div key={log.id} className="card" style={{ display: 'flex', alignItems: 'flex-start', gap: 12, padding: '12px 16px' }}>
                    {/* User avatar */}
                    <div style={{
                      width: 36, height: 36, borderRadius: '50%', flexShrink: 0,
                      background: ROLE_COLOR[log.userRole] || 'var(--primary)',
                      color: '#fff', display: 'flex', alignItems: 'center',
                      justifyContent: 'center', fontSize: 14, fontWeight: 700,
                    }}>
                      {log.userName[0]}
                    </div>

                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 3 }}>
                        <span style={{ fontWeight: 600, fontSize: 13 }}>{log.userName}</span>
                        <span style={{ fontSize: 11, color: ROLE_COLOR[log.userRole], fontWeight: 500 }}>
                          {log.userRole.replace('_', ' ')}
                        </span>
                        <ActionBadge action={log.action} />
                        <span style={{ fontSize: 12, color: 'var(--text-3)', background: 'var(--bg)', padding: '1px 8px', borderRadius: 10, border: '1px solid var(--border)' }}>
                          {log.entity}{log.entityId ? ` #${log.entityId}` : ''}
                        </span>
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-3)' }}>
                        {log.userEmail}
                        {log.ipAddress && <span> · IP: {log.ipAddress}</span>}
                      </div>
                    </div>

                    <div style={{ textAlign: 'right', flexShrink: 0 }}>
                      <div style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-2)' }}>
                        {new Date(log.createdAt).toLocaleDateString('en-KE', { day: 'numeric', month: 'short', year: 'numeric' })}
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--text-3)' }}>
                        {new Date(log.createdAt).toLocaleTimeString('en-KE', { hour: '2-digit', minute: '2-digit' })} · {timeAgo(log.createdAt)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 10, marginTop: 20 }}>
                  <button
                    onClick={() => loadLogs(page - 1)}
                    disabled={page === 1}
                    style={{ padding: '6px 14px', border: '1px solid var(--border)', borderRadius: 6, background: 'var(--surface)', cursor: page === 1 ? 'not-allowed' : 'pointer', opacity: page === 1 ? 0.4 : 1, fontSize: 13 }}
                  >
                    ← Prev
                  </button>
                  <span style={{ fontSize: 13, color: 'var(--text-2)' }}>
                    Page {page} of {totalPages} · {total} records
                  </span>
                  <button
                    onClick={() => loadLogs(page + 1)}
                    disabled={page === totalPages}
                    style={{ padding: '6px 14px', border: '1px solid var(--border)', borderRadius: 6, background: 'var(--surface)', cursor: page === totalPages ? 'not-allowed' : 'pointer', opacity: page === totalPages ? 0.4 : 1, fontSize: 13 }}
                  >
                    Next →
                  </button>
                </div>
              )}
            </>
          )}
        </>
      )}
    </div>
  )
}

function ActionBadge({ action }: { action: string }) {
  const style = ACTION_COLOR[action] || { bg: '#F1F5F9', color: '#64748B' }
  return (
    <span style={{
      fontSize: 11, fontWeight: 600, padding: '2px 8px', borderRadius: 10,
      background: style.bg, color: style.color,
    }}>
      {action.replace(/_/g, ' ')}
    </span>
  )
}

function StatBox({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="card">
      <div style={{ fontSize: 28, fontWeight: 700, color }}>{value.toLocaleString()}</div>
      <div style={{ fontSize: 13, color: 'var(--text-2)', marginTop: 4 }}>{label}</div>
    </div>
  )
}
