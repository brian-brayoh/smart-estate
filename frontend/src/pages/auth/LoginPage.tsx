import { useState, FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../lib/auth'
import { Input, Button } from '../../components/ui'

// Demo logins are only shown in local development, or when VITE_SHOW_DEMO=true
// is set for a demo deployment. Never on the live site.
const SHOW_DEMO = import.meta.env.DEV || import.meta.env.VITE_SHOW_DEMO === 'true'

const DEMO_ACCOUNTS: [string, string, string][] = [
  ['Super Admin', 'admin@smartestate.co.ke', 'admin123'],
  ['Manager', 'manager@smartestate.co.ke', 'manager123'],
  ['Tenant', 'brian@example.com', 'tenant123'],
  ['Guard', 'guard@smartestate.co.ke', 'guard123'],
]

const FEATURES = [
  { title: 'Rent through M-Pesa', text: 'Payments are recorded and receipted automatically.', icon: 'M6 2h12a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM11 18h2' },
  { title: 'Visitors at the gate', text: 'Guards check expected visitors in and out.', icon: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z' },
  { title: 'Repairs and notices', text: 'Requests tracked to done, updates in one place.', icon: 'M3 11l18-5v12L3 14v-3zM11.6 16.8a3 3 0 1 1-5.8-1.6' },
]

export default function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await login(email.trim(), password)
      navigate('/dashboard')
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Login failed. Check your email and password.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="login-shell">
      {/* ── Brand panel (hidden on small screens) ── */}
      <aside className="login-brand">
        <svg aria-hidden="true" className="login-brand-art" viewBox="0 0 760 620">
          <path d="M40 300 L300 70 L560 300 V600 H40 Z" fill="none" stroke="#fff" strokeWidth="26" strokeLinejoin="round" />
          <path d="M430 186 L560 70 L740 230 V600 H600" fill="none" stroke="#fff" strokeWidth="26" strokeLinejoin="round" />
        </svg>

        <img src="/logo-horizontal-white.svg" alt="Smart Estate" style={{ height: 44, width: 'auto', position: 'relative', alignSelf: 'flex-start' }} />

        <div style={{ position: 'relative' }}>
          <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: 1.6, color: 'var(--accent)', marginBottom: 14 }}>
            PROPERTY MANAGEMENT FOR KENYAN ESTATES
          </div>
          <h2 style={{ fontSize: 40, lineHeight: 1.1, fontWeight: 800, letterSpacing: -1.2, color: '#fff', margin: 0 }}>
            Your whole estate,<br />in <span style={{ color: 'var(--accent)' }}>one place.</span>
          </h2>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 18, marginTop: 36 }}>
            {FEATURES.map(f => (
              <div key={f.title} style={{ display: 'flex', gap: 14, alignItems: 'flex-start' }}>
                <div style={{ width: 40, height: 40, flexShrink: 0, borderRadius: 10, background: 'rgba(245,166,35,.15)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#F5A623" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={f.icon} /></svg>
                </div>
                <div>
                  <div style={{ color: '#fff', fontWeight: 600, fontSize: 15 }}>{f.title}</div>
                  <div style={{ color: 'rgba(255,255,255,.65)', fontSize: 14, marginTop: 2 }}>{f.text}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div style={{ position: 'relative', fontSize: 13, color: 'rgba(255,255,255,.55)' }}>
          A{' '}
          <a
            href="https://bmmcreations.co.ke"
            target="_blank"
            rel="noopener noreferrer"
            style={{ color: '#fff', fontWeight: 600, textDecoration: 'underline', textUnderlineOffset: 3, textDecorationColor: 'rgba(255,255,255,.35)' }}
          >
            BMM Creations
          </a>{' '}
          product
        </div>
      </aside>

      {/* ── Sign-in form ── */}
      <main className="login-main">
        <div style={{ width: '100%', maxWidth: 380 }}>
          <img src="/logo-horizontal.svg" alt="Smart Estate" className="login-mobile-logo" />

          <h1 style={{ fontSize: 28, fontWeight: 800, letterSpacing: -0.6, color: 'var(--text)', margin: 0 }}>Welcome back</h1>
          <p style={{ color: 'var(--text-2)', fontSize: 15, marginTop: 6 }}>Sign in to manage your estate.</p>

          {error && (
            <div role="alert" style={{ background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: 'var(--radius)', padding: '11px 14px', marginTop: 24, fontSize: 14, color: '#B91C1C' }}>
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 18, marginTop: 28 }}>
            <Input
              label="Email address" id="email" type="email" autoComplete="email" placeholder="you@example.com"
              value={email} onChange={e => setEmail(e.target.value)} required autoFocus
              style={{ padding: '12px 14px', fontSize: 15 }}
            />

            <div style={{ position: 'relative' }}>
              <Input
                label="Password" id="password" type={showPassword ? 'text' : 'password'} autoComplete="current-password"
                value={password} onChange={e => setPassword(e.target.value)} required
                style={{ padding: '12px 64px 12px 14px', fontSize: 15 }}
              />
              <button
                type="button"
                onClick={() => setShowPassword(s => !s)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                style={{ position: 'absolute', right: 6, bottom: 6, height: 34, padding: '0 10px', border: 'none', background: 'transparent', color: 'var(--primary)', fontSize: 13, fontWeight: 600, cursor: 'pointer', borderRadius: 6 }}
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>

            <Button type="submit" loading={loading} style={{ marginTop: 6, width: '100%', justifyContent: 'center', padding: '13px 18px', fontSize: 15 }}>
              Sign in
            </Button>
          </form>

          <p style={{ fontSize: 13, color: 'var(--text-2)', marginTop: 20, lineHeight: 1.5 }}>
            Forgot your password or don't have an account? Contact your estate manager.
          </p>

          {SHOW_DEMO && (
            <div style={{ marginTop: 28, paddingTop: 20, borderTop: '1px dashed var(--border)' }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-2)', marginBottom: 10 }}>Demo accounts (development only)</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {DEMO_ACCOUNTS.map(([label, e, p]) => (
                  <button
                    key={e} type="button"
                    onClick={() => { setEmail(e); setPassword(p) }}
                    style={{ border: '1px solid var(--border)', background: 'var(--surface)', borderRadius: 99, padding: '6px 12px', fontSize: 12, fontWeight: 500, color: 'var(--primary)', cursor: 'pointer' }}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
