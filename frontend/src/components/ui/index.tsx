import { InputHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react'

// ── Button ─────────────────────────────────────────────
interface BtnProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'success'
  loading?: boolean
  size?: 'sm' | 'md'
}

const btnStyles: Record<string, string> = {
  primary:   'background:var(--primary);color:#fff;',
  secondary: 'background:var(--bg);color:var(--text);border:1px solid var(--border);',
  danger:    'background:var(--danger);color:#fff;',
  success:   'background:var(--success);color:#fff;',
}

export function Button({ variant = 'primary', loading, size = 'md', children, style, ...props }: BtnProps) {
  const pad = size === 'sm' ? '6px 14px' : '10px 20px'
  const fs  = size === 'sm' ? '13px' : '14px'
  return (
    <button
      {...props}
      disabled={loading || props.disabled}
      style={{
        padding: pad, fontSize: fs, fontWeight: 600, borderRadius: 'var(--radius)',
        cursor: loading ? 'not-allowed' : 'pointer', opacity: loading ? 0.7 : 1,
        transition: 'opacity .15s', display: 'inline-flex', alignItems: 'center', gap: 8,
        ...Object.fromEntries(btnStyles[variant].split(';').filter(Boolean).map(s => s.split(':').map(x => x.trim()))),
        ...style as object,
      }}
    >
      {loading ? '...' : children}
    </button>
  )
}

// ── Input ──────────────────────────────────────────────
interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string
  error?: string
}

export function Input({ label, error, id, ...props }: InputProps) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      {label && <label htmlFor={id} style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-2)' }}>{label}</label>}
      <input
        id={id}
        {...props}
        style={{
          padding: '10px 14px', border: `1px solid ${error ? 'var(--danger)' : 'var(--border)'}`,
          borderRadius: 'var(--radius)', fontSize: 14, outline: 'none',
          background: 'var(--surface)', color: 'var(--text)', width: '100%',
          ...props.style,
        }}
        onFocus={e => { e.currentTarget.style.borderColor = 'var(--primary)'; e.currentTarget.style.boxShadow = '0 0 0 3px rgba(13,110,110,.12)' }}
        onBlur={e => { e.currentTarget.style.borderColor = error ? 'var(--danger)' : 'var(--border)'; e.currentTarget.style.boxShadow = 'none' }}
      />
      {error && <span style={{ fontSize: 12, color: 'var(--danger)' }}>{error}</span>}
    </div>
  )
}

// ── Select ─────────────────────────────────────────────
export function Select({ label, id, children, ...props }: { label?: string; id?: string; children: ReactNode } & React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      {label && <label htmlFor={id} style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-2)' }}>{label}</label>}
      <select id={id} {...props} style={{ padding: '10px 14px', border: '1px solid var(--border)', borderRadius: 'var(--radius)', fontSize: 14, background: 'var(--surface)', color: 'var(--text)', width: '100%', ...props.style }}>
        {children}
      </select>
    </div>
  )
}

// ── Textarea ───────────────────────────────────────────
export function Textarea({ label, id, ...props }: { label?: string; id?: string } & React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      {label && <label htmlFor={id} style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-2)' }}>{label}</label>}
      <textarea id={id} rows={4} {...props} style={{ padding: '10px 14px', border: '1px solid var(--border)', borderRadius: 'var(--radius)', fontSize: 14, resize: 'vertical', fontFamily: 'inherit', background: 'var(--surface)', color: 'var(--text)', ...props.style }} />
    </div>
  )
}

// ── StatCard ───────────────────────────────────────────
export function StatCard({ label, value, color = 'var(--primary)', onClick }: { label: string; value: string | number; color?: string; onClick?: () => void }) {
  return (
    <div onClick={onClick} className="card" style={{ cursor: onClick ? 'pointer' : 'default', transition: 'box-shadow .15s' }}
      onMouseEnter={e => onClick && ((e.currentTarget as HTMLElement).style.boxShadow = 'var(--shadow)')}
      onMouseLeave={e => onClick && ((e.currentTarget as HTMLElement).style.boxShadow = '')}
    >
      <div style={{ fontSize: 28, fontWeight: 700, color }}>{value}</div>
      <div style={{ fontSize: 13, color: 'var(--text-2)', marginTop: 4 }}>{label}</div>
    </div>
  )
}

// ── EmptyState ─────────────────────────────────────────
export function EmptyState({ message, action }: { message: string; action?: ReactNode }) {
  return (
    <div style={{ textAlign: 'center', padding: '48px 24px', color: 'var(--text-2)' }}>
      <div style={{ fontSize: 36, marginBottom: 12 }}>📭</div>
      <p style={{ marginBottom: action ? 16 : 0 }}>{message}</p>
      {action}
    </div>
  )
}

// ── Badge ──────────────────────────────────────────────
export function Badge({ label }: { label: string }) {
  return <span className={`badge badge-${label.toLowerCase().replace(' ', '_')}`}>{label.replace('_', ' ')}</span>
}

// ── Spinner ────────────────────────────────────────────
export function Spinner() {
  return (
    <div style={{ display: 'flex', justifyContent: 'center', padding: 40 }}>
      <div style={{ width: 32, height: 32, border: '3px solid var(--border)', borderTopColor: 'var(--primary)', borderRadius: '50%', animation: 'spin 0.7s linear infinite' }} />
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  )
}
