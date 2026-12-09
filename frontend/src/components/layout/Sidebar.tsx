import { NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../../lib/auth'

const links: Record<string, { path: string; label: string; icon: string }[]> = {
  SUPER_ADMIN: [
    { path: '/dashboard', label: 'Overview', icon: '🏠' },
    { path: '/estates', label: 'Estates', icon: '🏘' },
    { path: '/houses', label: 'Houses', icon: '🏢' },
    { path: '/tenants', label: 'Tenants', icon: '👤' },
    { path: '/rent', label: 'Rent & M-Pesa', icon: '💳' },
    { path: '/staff', label: 'Staff', icon: '🛡' },
    { path: '/maintenance', label: 'Maintenance', icon: '🔧' },
    { path: '/visitors', label: 'Visitors', icon: '👥' },
    { path: '/notices', label: 'Notice Board', icon: '📢' },
    { path: '/reminders', label: 'SMS Reminders', icon: '📱' },
    { path: '/audit', label: 'Audit Logs', icon: '🗂' },
  ],
  MANAGER: [
    { path: '/dashboard', label: 'Dashboard', icon: '🏠' },
    { path: '/houses', label: 'Houses', icon: '🏢' },
    { path: '/tenants', label: 'Tenants', icon: '👤' },
    { path: '/rent', label: 'Rent', icon: '💳' },
    { path: '/staff', label: 'Staff', icon: '🛡' },
    { path: '/maintenance', label: 'Maintenance', icon: '🔧' },
    { path: '/visitors', label: 'Visitors', icon: '👥' },
    { path: '/notices', label: 'Notice Board', icon: '📢' },
    { path: '/reminders', label: 'SMS Reminders', icon: '📱' },
    { path: '/audit', label: 'Audit Logs', icon: '🗂' },
  ],
  TENANT: [
    { path: '/dashboard', label: 'My Home', icon: '🏠' },
    { path: '/rent', label: 'Rent', icon: '💳' },
    { path: '/maintenance', label: 'Maintenance', icon: '🔧' },
    { path: '/visitors', label: 'My Visitors', icon: '👥' },
    { path: '/notices', label: 'Notice Board', icon: '📢' },
  ],
  GUARD: [
    { path: '/visitors', label: 'Visitors', icon: '👥' },
    { path: '/notices', label: 'Notice Board', icon: '📢' },
  ],
  CARETAKER: [
    { path: '/notices', label: 'Notice Board', icon: '📢' },
  ],
}

export default function Sidebar() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const navItems = links[user?.role ?? 'TENANT'] ?? []

  function handleLogout() {
    logout()
    navigate('/login')
  }

  return (
    <aside style={{
      width: 220, minHeight: '100vh', background: 'var(--primary-dark)',
      display: 'flex', flexDirection: 'column', position: 'fixed', top: 0, left: 0,
    }}>
      {/* Logo */}
      <div style={{ padding: '24px 20px', borderBottom: '1px solid rgba(255,255,255,.1)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <img src="/logo-mark-white.svg" alt="" width={32} height={32} />
          <div style={{ color: '#fff', fontWeight: 700, fontSize: 18, letterSpacing: -0.3 }}>
            Smart <span style={{ color: 'var(--accent)' }}>Estate</span>
          </div>
        </div>
        <div style={{ color: 'rgba(255,255,255,.5)', fontSize: 12, marginTop: 8, paddingLeft: 42 }}>
          {user?.role?.replace('_', ' ')}
        </div>
      </div>

      {/* Nav links */}
      <nav style={{ flex: 1, padding: '12px 0' }}>
        {navItems.map(item => (
          <NavLink
            key={item.path}
            to={item.path}
            style={({ isActive }) => ({
              display: 'flex', alignItems: 'center', gap: 10, padding: '10px 20px',
              color: isActive ? '#fff' : 'rgba(255,255,255,.6)',
              background: isActive ? 'rgba(255,255,255,.12)' : 'transparent',
              fontSize: 14, fontWeight: isActive ? 600 : 400,
              borderLeft: isActive ? '3px solid var(--accent)' : '3px solid transparent',
              transition: 'all .15s',
            })}
          >
            <span>{item.icon}</span>
            {item.label}
          </NavLink>
        ))}
      </nav>

      {/* User + profile + logout */}
      <div style={{ padding: '16px 20px', borderTop: '1px solid rgba(255,255,255,.1)' }}>
        {/* Avatar row */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
          <div style={{
            width: 32, height: 32, borderRadius: '50%',
            background: 'rgba(255,255,255,.15)',
            color: '#fff', display: 'flex', alignItems: 'center',
            justifyContent: 'center', fontWeight: 700, fontSize: 14, flexShrink: 0,
          }}>
            {user?.name?.[0]?.toUpperCase() ?? '?'}
          </div>
          <div style={{ overflow: 'hidden' }}>
            <div style={{ color: '#fff', fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {user?.name}
            </div>
            <div style={{ color: 'rgba(255,255,255,.45)', fontSize: 11 }}>
              {user?.role?.replace('_', ' ')}
            </div>
          </div>
        </div>

        {/* Profile link */}
        <button
          onClick={() => navigate('/profile')}
          style={{
            display: 'block', width: '100%', textAlign: 'left',
            color: 'rgba(255,255,255,.6)', fontSize: 13, cursor: 'pointer',
            background: 'none', border: 'none', padding: '4px 0', marginBottom: 4,
          }}
        >
          ⚙ Profile &amp; password
        </button>

        <button onClick={handleLogout} style={{
          display: 'block', width: '100%', textAlign: 'left',
          color: 'rgba(255,255,255,.5)', fontSize: 13, cursor: 'pointer',
          background: 'none', border: 'none', padding: '4px 0',
        }}>
          → Sign out
        </button>
      </div>
    </aside>
  )
}
