import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../lib/auth'
import { api } from '../../lib/api'
import { StatCard, Spinner } from '../../components/ui'

// ── Types ──────────────────────────────────────────────
interface EstateStats {
  id: number
  name: string
  location: string
  manager: string
  totalHouses: number
  occupied: number
  vacant: number
  tenants: number
  pendingMaintenance: number
  visitorsToday: number
}

export default function DashboardPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [stats, setStats] = useState<any>(null)
  const [estateStats, setEstateStats] = useState<EstateStats[]>([])
  const [firstName, setFirstName] = useState('')
  const [loading, setLoading] = useState(true)
  const [notices, setNotices] = useState<any[]>([])

  useEffect(() => {
    if (!user) return

    // Resolve first name directly from /auth/me to avoid any stale state
    api.get('/auth/me').then(r => {
      const name: string = r.data?.name || ''
      setFirstName(name.split(' ')[0] || name)
    }).catch(() => {
      setFirstName(user.name?.split(' ')[0] || '')
    })

    load()

    // Load notices for all roles
    api.get('/notices').then(r => setNotices(r.data.slice(0, 3))).catch(() => {})
  }, [user])

  async function load() {
    if (!user) return
    setLoading(true)
    try {
      if (user.role === 'SUPER_ADMIN') {
        await loadAdminStats()
      } else if (user.role === 'MANAGER') {
        await loadManagerStats()
      } else if (user.role === 'TENANT') {
        await loadTenantStats()
      }
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }

  // ── Super Admin: one card per estate ──────────────────
  async function loadAdminStats() {
    const today = new Date()
    today.setHours(0, 0, 0, 0)

    const [estatesRes, housesRes, tenantsRes, maintenanceRes, visitorsRes] = await Promise.all([
      api.get('/estates'),
      api.get('/houses'),
      api.get('/tenants'),
      api.get('/maintenance'),
      api.get('/visitors/today'),
    ])

    const estates: EstateStats[] = estatesRes.data.map((estate: any) => {
      const estateHouses = housesRes.data.filter((h: any) => h.estateId === estate.id)
      const estateTenants = tenantsRes.data.filter((t: any) => t.house?.estateId === estate.id)
      const estateMaintenance = maintenanceRes.data.filter(
        (m: any) => m.house?.estateId === estate.id && m.status === 'PENDING'
      )
      const estateVisitors = visitorsRes.data.filter(
        (v: any) => v.tenant?.house?.estateId === estate.id
      )

      return {
        id: estate.id,
        name: estate.name,
        location: estate.location,
        manager: estate.manager?.name || '—',
        totalHouses: estateHouses.length,
        occupied: estateHouses.filter((h: any) => h.status === 'OCCUPIED').length,
        vacant: estateHouses.filter((h: any) => h.status === 'VACANT').length,
        tenants: estateTenants.length,
        pendingMaintenance: estateMaintenance.length,
        visitorsToday: estateVisitors.length,
      }
    })

    setEstateStats(estates)

    // Totals for the summary row
    setStats({
      totalEstates: estates.length,
      totalHouses: housesRes.data.length,
      totalTenants: tenantsRes.data.length,
      pendingMaintenance: maintenanceRes.data.filter((m: any) => m.status === 'PENDING').length,
    })
  }

  // ── Manager: their estate only ────────────────────────
  async function loadManagerStats() {
    const [estateRes, houses, tenants, maintenance, visitors] = await Promise.all([
      api.get('/auth/my-estate').catch(() => ({ data: null })),
      api.get('/houses'),
      api.get('/tenants'),
      api.get('/maintenance'),
      api.get('/visitors/today'),
    ])

    const estateName = estateRes.data?.name || ''
    const estateLocation = estateRes.data?.location || ''

    setStats({
      estateName,
      estateLocation,
      totalHouses: houses.data.length,
      occupied: houses.data.filter((h: any) => h.status === 'OCCUPIED').length,
      vacant: houses.data.filter((h: any) => h.status === 'VACANT').length,
      totalTenants: tenants.data.length,
      pendingMaintenance: maintenance.data.filter((m: any) => m.status === 'PENDING').length,
      visitorsToday: visitors.data.length,
    })
  }

  // ── Tenant ────────────────────────────────────────────
  async function loadTenantStats() {
    const [maintenance, visitors] = await Promise.all([
      api.get('/maintenance/my'),
      api.get('/visitors/my'),
    ])
    const todayStr = new Date().toISOString().slice(0, 10)
    setStats({
      openRequests: maintenance.data.filter((m: any) => m.status !== 'COMPLETED').length,
      visitorsToday: visitors.data.filter((v: any) => v.visitDate.startsWith(todayStr)).length,
      totalRequests: maintenance.data.length,
    })
  }

  if (loading) return <Spinner />

  return (
    <div>
      {/* ── Header ── */}
      <div style={{ marginBottom: 28 }}>
        <h1 style={{ fontSize: 22, fontWeight: 700, marginBottom: 4 }}>
          Welcome back, {firstName || '…'}
        </h1>
        <p style={{ color: 'var(--text-2)', fontSize: 14 }}>
          {new Date().toLocaleDateString('en-KE', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
        </p>
      </div>

      {/* ── Super Admin view ── */}
      {user?.role === 'SUPER_ADMIN' && stats && (
        <>
          {/* System-wide summary */}
          <div style={{ marginBottom: 28 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
              <span style={{ fontWeight: 700, fontSize: 16 }}>System overview</span>
              <span style={{ fontSize: 12, color: 'var(--text-3)', background: 'var(--bg)', border: '1px solid var(--border)', padding: '2px 8px', borderRadius: 12 }}>
                {stats.totalEstates} estate{stats.totalEstates !== 1 ? 's' : ''}
              </span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 12 }}>
              <StatCard label="Total estates" value={stats.totalEstates} color="var(--primary)" onClick={() => navigate('/estates')} />
              <StatCard label="Total houses" value={stats.totalHouses} color="var(--info)" onClick={() => navigate('/houses')} />
              <StatCard label="Total tenants" value={stats.totalTenants} color="var(--success)" onClick={() => navigate('/tenants')} />
              <StatCard label="Pending maintenance" value={stats.pendingMaintenance} color="var(--warning)" onClick={() => navigate('/maintenance')} />
            </div>
          </div>

          {/* Per-estate breakdown */}
          <div style={{ marginBottom: 14 }}>
            <span style={{ fontWeight: 700, fontSize: 16 }}>Breakdown by estate</span>
          </div>

          {estateStats.length === 0 ? (
            <div className="card" style={{ textAlign: 'center', padding: '32px 24px', color: 'var(--text-2)' }}>
              <div style={{ fontSize: 32, marginBottom: 10 }}>🏘</div>
              <p>No estates yet.</p>
              <button onClick={() => navigate('/estates')} style={{ marginTop: 12, padding: '8px 18px', background: 'var(--primary)', color: '#fff', border: 'none', borderRadius: 'var(--radius)', fontWeight: 600, cursor: 'pointer', fontSize: 13 }}>
                + Create first estate
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {estateStats.map(estate => (
                <div key={estate.id} className="card" style={{ padding: 0, overflow: 'hidden' }}>
                  {/* Estate header */}
                  <div style={{ padding: '14px 20px', background: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div>
                      <div style={{ color: '#fff', fontWeight: 700, fontSize: 16 }}>{estate.name}</div>
                      <div style={{ color: 'rgba(255,255,255,.65)', fontSize: 13 }}>📍 {estate.location}</div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ color: 'rgba(255,255,255,.65)', fontSize: 11 }}>Manager</div>
                      <div style={{ color: '#fff', fontWeight: 600, fontSize: 13 }}>{estate.manager}</div>
                    </div>
                  </div>

                  {/* Estate stats grid */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', borderBottom: '1px solid var(--border)' }}>
                    <EstateStat label="Total houses" value={estate.totalHouses} border />
                    <EstateStat label="Occupied" value={estate.occupied} color="var(--success)" border />
                    <EstateStat label="Vacant" value={estate.vacant} color="var(--text-2)" />
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)' }}>
                    <EstateStat label="Tenants" value={estate.tenants} color="var(--info)" border />
                    <EstateStat label="Pending issues" value={estate.pendingMaintenance} color={estate.pendingMaintenance > 0 ? 'var(--warning)' : 'var(--text-2)'} border />
                    <EstateStat label="Visitors today" value={estate.visitorsToday} color="var(--accent)" />
                  </div>

                  {/* Occupancy bar */}
                  <div style={{ padding: '10px 20px', borderTop: '1px solid var(--border)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--text-3)', marginBottom: 5 }}>
                      <span>Occupancy</span>
                      <span>{estate.totalHouses > 0 ? Math.round((estate.occupied / estate.totalHouses) * 100) : 0}%</span>
                    </div>
                    <div style={{ height: 6, background: 'var(--bg)', borderRadius: 4, overflow: 'hidden' }}>
                      <div style={{
                        height: '100%',
                        width: estate.totalHouses > 0 ? `${(estate.occupied / estate.totalHouses) * 100}%` : '0%',
                        background: 'var(--success)',
                        borderRadius: 4,
                        transition: 'width .4s',
                      }} />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Quick actions */}
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 24 }}>
            {[
              { label: '+ New estate', path: '/estates' },
              { label: 'View all houses', path: '/houses' },
              { label: 'View maintenance', path: '/maintenance' },
            ].map(a => (
              <button key={a.path} onClick={() => navigate(a.path)} style={{
                padding: '9px 18px', background: 'var(--surface)', border: '1px solid var(--border)',
                borderRadius: 'var(--radius)', fontSize: 13, fontWeight: 600, cursor: 'pointer', color: 'var(--primary)',
              }}>
                {a.label}
              </button>
            ))}
          </div>
        </>
      )}

      {/* ── Manager view ── */}
      {user?.role === 'MANAGER' && stats && (
        <>
          {stats.estateName && (
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: 'var(--primary)', color: '#fff', fontSize: 12, fontWeight: 600, padding: '4px 12px', borderRadius: 20, marginBottom: 20 }}>
              🏘 {stats.estateName} {stats.estateLocation && <span style={{ opacity: 0.7 }}>· {stats.estateLocation}</span>}
            </div>
          )}
          {!stats.estateName && (
            <div style={{ padding: '12px 16px', background: '#FEF3C7', border: '1px solid #FCD34D', borderRadius: 'var(--radius)', marginBottom: 20, fontSize: 14, color: '#92400E' }}>
              ⚠️ You are not assigned to any estate yet. Contact the Super Admin.
            </div>
          )}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 14, marginBottom: 28 }}>
            <StatCard label="Total houses" value={stats.totalHouses} onClick={() => navigate('/houses')} />
            <StatCard label="Occupied" value={stats.occupied} color="var(--success)" onClick={() => navigate('/houses')} />
            <StatCard label="Vacant" value={stats.vacant} color="var(--text-2)" onClick={() => navigate('/houses')} />
            <StatCard label="Tenants" value={stats.totalTenants} color="var(--info)" onClick={() => navigate('/tenants')} />
            <StatCard label="Pending maintenance" value={stats.pendingMaintenance} color="var(--warning)" onClick={() => navigate('/maintenance')} />
            <StatCard label="Visitors today" value={stats.visitorsToday} color="var(--accent)" onClick={() => navigate('/visitors')} />
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            {[
              { label: '+ Add house', path: '/houses' },
              { label: '+ Add tenant', path: '/tenants' },
              { label: 'Record payment', path: '/rent' },
              { label: 'View maintenance', path: '/maintenance' },
            ].map(a => (
              <button key={a.path} onClick={() => navigate(a.path)} style={{
                padding: '9px 18px', background: 'var(--surface)', border: '1px solid var(--border)',
                borderRadius: 'var(--radius)', fontSize: 13, fontWeight: 600, cursor: 'pointer', color: 'var(--primary)',
              }}>
                {a.label}
              </button>
            ))}
          </div>

          {/* Notices preview for manager */}
          {notices.length > 0 && (
            <div style={{ marginTop: 28 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <span style={{ fontWeight: 700, fontSize: 16 }}>📢 Recent notices</span>
                <button onClick={() => navigate('/notices')} style={{ fontSize: 13, color: 'var(--primary)', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 600 }}>
                  Manage →
                </button>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {notices.map((n: any) => (
                  <NoticePreview key={n.id} notice={n} onClick={() => navigate('/notices')} />
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {/* ── Tenant view ── */}
      {user?.role === 'TENANT' && stats && (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 14, marginBottom: 28 }}>
            <StatCard label="Open requests" value={stats.openRequests} color="var(--warning)" onClick={() => navigate('/maintenance')} />
            <StatCard label="Visitors today" value={stats.visitorsToday} color="var(--accent)" onClick={() => navigate('/visitors')} />
            <StatCard label="Total requests" value={stats.totalRequests} color="var(--text-2)" onClick={() => navigate('/maintenance')} />
          </div>

          {/* Notices preview */}
          {notices.length > 0 && (
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <span style={{ fontWeight: 700, fontSize: 16 }}>📢 Latest notices</span>
                <button onClick={() => navigate('/notices')} style={{ fontSize: 13, color: 'var(--primary)', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 600 }}>
                  View all →
                </button>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {notices.map((n: any) => (
                  <NoticePreview key={n.id} notice={n} onClick={() => navigate('/notices')} />
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {/* ── Guard view ── */}
      {user?.role === 'GUARD' && (
        <div>
          <p style={{ color: 'var(--text-2)', marginBottom: 16 }}>Go to Visitors to check people in and out.</p>
          <button onClick={() => navigate('/visitors')} style={{ padding: '10px 20px', background: 'var(--primary)', color: '#fff', border: 'none', borderRadius: 'var(--radius)', fontWeight: 600, cursor: 'pointer', fontSize: 14 }}>
            View today's visitors →
          </button>
        </div>
      )}
    </div>
  )
}

// ── Small cell inside the estate card ─────────────────
function EstateStat({ label, value, color = 'var(--text)', border }: {
  label: string; value: number; color?: string; border?: boolean
}) {
  return (
    <div style={{
      padding: '12px 20px',
      borderRight: border ? '1px solid var(--border)' : undefined,
    }}>
      <div style={{ fontSize: 20, fontWeight: 700, color }}>{value}</div>
      <div style={{ fontSize: 12, color: 'var(--text-3)', marginTop: 2 }}>{label}</div>
    </div>
  )
}

// ── Notice preview tile ────────────────────────────────
const NOTICE_COLORS: Record<string, { icon: string; color: string; bg: string }> = {
  GENERAL:     { icon: '📢', color: '#1D4ED8', bg: '#DBEAFE' },
  WATER:       { icon: '💧', color: '#0369A1', bg: '#E0F2FE' },
  ELECTRICITY: { icon: '⚡', color: '#92400E', bg: '#FEF3C7' },
  MAINTENANCE: { icon: '🔧', color: '#065F46', bg: '#D1FAE5' },
  MEETING:     { icon: '📅', color: '#5B21B6', bg: '#EDE9FE' },
  SECURITY:    { icon: '🔒', color: '#991B1B', bg: '#FEE2E2' },
  EMERGENCY:   { icon: '🚨', color: '#ffffff', bg: '#DC2626' },
}

function NoticePreview({ notice, onClick }: { notice: any; onClick: () => void }) {
  const meta = NOTICE_COLORS[notice.category] || NOTICE_COLORS.GENERAL
  return (
    <div
      onClick={onClick}
      className="card"
      style={{ display: 'flex', alignItems: 'flex-start', gap: 12, cursor: 'pointer', padding: '12px 16px', borderLeft: `3px solid ${meta.color}` }}
    >
      <div style={{ width: 30, height: 30, borderRadius: 6, background: meta.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16, flexShrink: 0 }}>
        {meta.icon}
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {notice.pinned && <span style={{ fontSize: 11 }}>📌</span>}
          <span style={{ fontWeight: 600, fontSize: 14 }}>{notice.title}</span>
        </div>
        <p style={{ fontSize: 13, color: 'var(--text-2)', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {notice.body}
        </p>
        <span style={{ fontSize: 11, color: 'var(--text-3)' }}>
          {new Date(notice.createdAt).toLocaleDateString('en-KE', { day: 'numeric', month: 'short' })}
        </span>
      </div>
    </div>
  )
}
