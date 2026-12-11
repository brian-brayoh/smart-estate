import { useState, FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { Input, Button } from './ui'

// Demo logins are only shown in local development, or when VITE_SHOW_DEMO=true
// is set for a demo deployment. Never on the live site.
const SHOW_DEMO = import.meta.env.DEV || import.meta.env.VITE_SHOW_DEMO === 'true'

const DEMO_ACCOUNTS: [string, string, string][] = [
  ['Super Admin', 'admin@smartestate.co.ke', 'admin123'],
  ['Manager', 'manager@smartestate.co.ke', 'manager123'],
  ['Tenant', 'brian@example.com', 'tenant123'],
  ['Guard', 'guard@smartestate.co.ke', 'guard123'],
]

export default function LoginForm({ autoFocus = true }: { autoFocus?: boolean }) {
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
    <div>
      <h2 id="signin-title" style={{ fontSize: 26, fontWeight: 800, letterSpacing: -0.6, color: 'var(--text)', margin: 0 }}>Welcome back</h2>
      <p style={{ color: 'var(--text-2)', fontSize: 15, marginTop: 6 }}>Sign in to manage your estate.</p>

      {error && (
        <div role="alert" style={{ background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: 'var(--radius)', padding: '11px 14px', marginTop: 22, fontSize: 14, color: '#B91C1C' }}>
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 18, marginTop: 26 }}>
        <Input
          label="Email address" id="email" type="email" autoComplete="email" placeholder="you@example.com"
          value={email} onChange={e => setEmail(e.target.value)} required autoFocus={autoFocus}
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
        <div style={{ marginTop: 26, paddingTop: 20, borderTop: '1px dashed var(--border)' }}>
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
  )
}
