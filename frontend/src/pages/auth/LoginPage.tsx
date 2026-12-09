import { useState, FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../lib/auth'
import { Input, Button } from '../../components/ui'

export default function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await login(email, password)
      navigate('/dashboard')
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Login failed. Check your credentials.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg)', padding: 20 }}>
      <div style={{ width: '100%', maxWidth: 400 }}>
        {/* Brand */}
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <img src="/logo-mark.svg" alt="" width={64} height={64} style={{ marginBottom: 12 }} />
          <h1 style={{ fontSize: 24, fontWeight: 700, color: 'var(--text)', letterSpacing: -0.4 }}>
            Smart <span style={{ color: 'var(--primary)' }}>Estate</span>
          </h1>
          <p style={{ color: 'var(--text-2)', fontSize: 14, marginTop: 4 }}>Sign in to your account</p>
        </div>

        <div className="card" style={{ padding: 28 }}>
          {error && (
            <div style={{ background: '#FEE2E2', border: '1px solid #FCA5A5', borderRadius: 'var(--radius)', padding: '10px 14px', marginBottom: 20, fontSize: 14, color: 'var(--danger)' }}>
              {error}
            </div>
          )}
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <Input label="Email address" id="email" type="email" value={email} onChange={e => setEmail(e.target.value)} required autoFocus />
            <Input label="Password" id="password" type="password" value={password} onChange={e => setPassword(e.target.value)} required />
            <Button type="submit" loading={loading} style={{ marginTop: 8, width: '100%', justifyContent: 'center' }}>
              Sign in
            </Button>
          </form>

          {/* Demo hints */}
          <div style={{ marginTop: 20, paddingTop: 20, borderTop: '1px solid var(--border)', fontSize: 12, color: 'var(--text-3)' }}>
            <div style={{ fontWeight: 600, marginBottom: 6, color: 'var(--text-2)' }}>Demo accounts</div>
            {[
              ['admin@smartestate.co.ke', 'admin123', 'Super Admin'],
              ['manager@smartestate.co.ke', 'manager123', 'Manager'],
              ['brian@example.com', 'tenant123', 'Tenant'],
              ['guard@smartestate.co.ke', 'guard123', 'Guard'],
            ].map(([e, p, label]) => (
              <div key={e} style={{ marginBottom: 4, cursor: 'pointer' }}
                onClick={() => { setEmail(e); setPassword(p) }}
              >
                <span style={{ color: 'var(--primary)', textDecoration: 'underline' }}>{label}</span> — click to fill
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
