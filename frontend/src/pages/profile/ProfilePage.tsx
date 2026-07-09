import { useState, FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../lib/auth'
import { api } from '../../lib/api'
import { Input, Button } from '../../components/ui'

type Step = 'idle' | 'loading' | 'success' | 'error'

export default function ProfilePage() {
  const { user, logout, refreshUser } = useAuth()
  const navigate = useNavigate()

  // ── Password state ────────────────────────────────────
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [pwStep, setPwStep] = useState<Step>('idle')
  const [pwMessage, setPwMessage] = useState('')

  // ── Email state ───────────────────────────────────────
  const [newEmail, setNewEmail] = useState('')
  const [emailPassword, setEmailPassword] = useState('')
  const [emailStep, setEmailStep] = useState<Step>('idle')
  const [emailMessage, setEmailMessage] = useState('')

  const roleLabel: Record<string, string> = {
    SUPER_ADMIN: 'Super Admin',
    MANAGER: 'Property Manager',
    TENANT: 'Tenant',
    GUARD: 'Security Guard',
  }

  const roleColor: Record<string, string> = {
    SUPER_ADMIN: '#6C3483',
    MANAGER: 'var(--primary)',
    TENANT: 'var(--info)',
    GUARD: 'var(--warning)',
  }

  // ── Change password ───────────────────────────────────
  async function handleChangePassword(e: FormEvent) {
    e.preventDefault()
    setPwStep('loading')
    setPwMessage('')
    try {
      await api.post('/auth/change-password', { currentPassword, newPassword, confirmPassword })
      setPwStep('success')
      setPwMessage('Password changed successfully. Signing you out now…')
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setTimeout(() => { logout(); navigate('/login') }, 3000)
    } catch (err: any) {
      setPwStep('error')
      setPwMessage(err?.response?.data?.message || 'Failed to change password.')
    }
  }

  // ── Update email ──────────────────────────────────────
  async function handleUpdateEmail(e: FormEvent) {
    e.preventDefault()
    setEmailStep('loading')
    setEmailMessage('')
    try {
      const { data } = await api.post('/auth/update-email', { newEmail, password: emailPassword })
      // Save the fresh token issued with the new email
      localStorage.setItem('token', data.token)
      setEmailStep('success')
      setEmailMessage(`Email updated to ${data.user.email}. Your session has been refreshed.`)
      setNewEmail('')
      setEmailPassword('')
      // Refresh user context so sidebar shows new email immediately
      await refreshUser()
    } catch (err: any) {
      setEmailStep('error')
      setEmailMessage(err?.response?.data?.message || 'Failed to update email.')
    }
  }

  // ── Password strength ─────────────────────────────────
  function passwordStrength(pw: string): { label: string; color: string; width: string } {
    if (pw.length === 0) return { label: '', color: 'var(--border)', width: '0%' }
    if (pw.length < 6) return { label: 'Too short', color: 'var(--danger)', width: '25%' }
    if (pw.length < 8) return { label: 'Weak', color: 'var(--warning)', width: '50%' }
    if (!/[A-Z]/.test(pw) || !/[0-9]/.test(pw)) return { label: 'Fair', color: 'var(--accent)', width: '70%' }
    return { label: 'Strong', color: 'var(--success)', width: '100%' }
  }

  const strength = passwordStrength(newPassword)
  const color = roleColor[user?.role ?? 'TENANT']

  return (
    <div style={{ maxWidth: 520 }}>
      <h1 style={{ fontSize: 22, fontWeight: 700, marginBottom: 4 }}>My profile</h1>
      <p style={{ color: 'var(--text-2)', fontSize: 14, marginBottom: 28 }}>
        Manage your account details, email and password.
      </p>

      {/* ── Account info card ── */}
      <div className="card" style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <div style={{
            width: 56, height: 56, borderRadius: '50%', background: color,
            color: '#fff', display: 'flex', alignItems: 'center',
            justifyContent: 'center', fontWeight: 700, fontSize: 22, flexShrink: 0,
          }}>
            {user?.name?.[0]?.toUpperCase() ?? '?'}
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 700, fontSize: 17 }}>{user?.name}</div>
            <div style={{ fontSize: 13, color: 'var(--text-2)', marginTop: 2 }}>{user?.email}</div>
            <div style={{ marginTop: 6 }}>
              <span style={{
                fontSize: 11, fontWeight: 600, padding: '2px 10px', borderRadius: 20,
                background: color + '18', color, border: `1px solid ${color}40`,
                display: 'inline-block',
              }}>
                {roleLabel[user?.role ?? ''] ?? user?.role}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* ── Update email card ── */}
      <div className="card" style={{ marginBottom: 16 }}>
        <h2 style={{ fontSize: 16, fontWeight: 600, marginBottom: 4 }}>Update email address</h2>
        <p style={{ fontSize: 13, color: 'var(--text-2)', marginBottom: 20 }}>
          Current: <strong>{user?.email}</strong>. Your password is required to confirm the change.
        </p>

        {emailStep === 'success' && (
          <Banner type="success" message={emailMessage} />
        )}
        {emailStep === 'error' && (
          <Banner type="error" message={emailMessage} />
        )}

        <form onSubmit={handleUpdateEmail} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <Input
            label="New email address"
            id="newEmail"
            type="email"
            value={newEmail}
            onChange={e => setNewEmail(e.target.value)}
            placeholder="yourname@example.com"
            required
            disabled={emailStep === 'loading'}
          />
          <Input
            label="Confirm with your password"
            id="emailPassword"
            type="password"
            value={emailPassword}
            onChange={e => setEmailPassword(e.target.value)}
            placeholder="Enter your current password"
            required
            disabled={emailStep === 'loading'}
          />
          <Button
            type="submit"
            loading={emailStep === 'loading'}
            disabled={!newEmail || !emailPassword}
            style={{ marginTop: 4 }}
          >
            Update email
          </Button>
        </form>
      </div>

      {/* ── Change password card ── */}
      <div className="card">
        <h2 style={{ fontSize: 16, fontWeight: 600, marginBottom: 4 }}>Change password</h2>
        <p style={{ fontSize: 13, color: 'var(--text-2)', marginBottom: 20 }}>
          After changing your password you will be signed out automatically.
        </p>

        {pwStep === 'success' && <Banner type="success" message={pwMessage} />}
        {pwStep === 'error' && <Banner type="error" message={pwMessage} />}

        <form onSubmit={handleChangePassword} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <Input
            label="Current password"
            id="current"
            type="password"
            value={currentPassword}
            onChange={e => setCurrentPassword(e.target.value)}
            placeholder="Enter your current password"
            required
            disabled={pwStep === 'success'}
          />
          <div>
            <Input
              label="New password"
              id="new"
              type="password"
              value={newPassword}
              onChange={e => setNewPassword(e.target.value)}
              placeholder="At least 6 characters"
              required
              disabled={pwStep === 'success'}
            />
            {newPassword.length > 0 && (
              <div style={{ marginTop: 8 }}>
                <div style={{ height: 4, background: 'var(--border)', borderRadius: 4, overflow: 'hidden' }}>
                  <div style={{ height: '100%', width: strength.width, background: strength.color, borderRadius: 4, transition: 'width .3s, background .3s' }} />
                </div>
                <div style={{ fontSize: 11, color: strength.color, marginTop: 4, fontWeight: 500 }}>{strength.label}</div>
              </div>
            )}
          </div>
          <div>
            <Input
              label="Confirm new password"
              id="confirm"
              type="password"
              value={confirmPassword}
              onChange={e => setConfirmPassword(e.target.value)}
              placeholder="Re-enter your new password"
              required
              disabled={pwStep === 'success'}
            />
            {confirmPassword.length > 0 && (
              <div style={{ fontSize: 11, marginTop: 4, fontWeight: 500, color: newPassword === confirmPassword ? 'var(--success)' : 'var(--danger)' }}>
                {newPassword === confirmPassword ? '✓ Passwords match' : '✗ Passwords do not match'}
              </div>
            )}
          </div>
          <Button
            type="submit"
            loading={pwStep === 'loading'}
            disabled={pwStep === 'success' || newPassword !== confirmPassword || newPassword.length < 6}
            style={{ marginTop: 4 }}
          >
            Change password
          </Button>
        </form>
      </div>
    </div>
  )
}

// ── Shared banner ─────────────────────────────────────
function Banner({ type, message }: { type: 'success' | 'error'; message: string }) {
  const isSuccess = type === 'success'
  return (
    <div style={{
      padding: '12px 14px', borderRadius: 'var(--radius)', marginBottom: 16,
      background: isSuccess ? '#D1FAE5' : '#FEE2E2',
      border: `1px solid ${isSuccess ? '#6EE7B7' : '#FCA5A5'}`,
      color: isSuccess ? '#065F46' : 'var(--danger)',
      fontSize: 14, display: 'flex', gap: 8, alignItems: 'flex-start',
    }}>
      <span>{isSuccess ? '✅' : '⚠️'}</span>
      <span>{message}</span>
    </div>
  )
}
