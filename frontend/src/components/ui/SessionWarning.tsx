interface Props {
  secondsLeft: number
  onStay: () => void
  onLogout: () => void
}

export function SessionWarning({ secondsLeft, onStay, onLogout }: Props) {
  const mins = Math.floor(secondsLeft / 60)
  const secs = secondsLeft % 60
  const timeStr = mins > 0
    ? `${mins}:${String(secs).padStart(2, '0')}`
    : `${secs}s`

  const pct = (secondsLeft / 120) * 100

  return (
    <div style={{
      position: 'fixed', inset: 0, background: 'rgba(0,0,0,.55)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      zIndex: 9999, padding: 20,
    }}>
      <div style={{
        background: '#fff', borderRadius: 14, padding: 32,
        maxWidth: 400, width: '100%', textAlign: 'center',
        boxShadow: '0 20px 60px rgba(0,0,0,.25)',
      }}>
        {/* Icon */}
        <div style={{ fontSize: 44, marginBottom: 12 }}>⏱</div>

        <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 8, color: '#1A1A2E' }}>
          Session expiring soon
        </h2>
        <p style={{ fontSize: 14, color: '#64748B', marginBottom: 24, lineHeight: 1.6 }}>
          You've been inactive for a while. You'll be signed out automatically to keep your account secure.
        </p>

        {/* Countdown */}
        <div style={{ marginBottom: 24 }}>
          <div style={{ fontSize: 36, fontWeight: 700, color: secondsLeft <= 30 ? '#DC2626' : '#0D6E6E', marginBottom: 8 }}>
            {timeStr}
          </div>
          {/* Progress bar */}
          <div style={{ height: 6, background: '#E2E8F0', borderRadius: 4, overflow: 'hidden' }}>
            <div style={{
              height: '100%', borderRadius: 4,
              width: `${pct}%`,
              background: secondsLeft <= 30 ? '#DC2626' : '#0D6E6E',
              transition: 'width 1s linear, background .3s',
            }} />
          </div>
        </div>

        {/* Buttons */}
        <div style={{ display: 'flex', gap: 10 }}>
          <button
            onClick={onStay}
            style={{
              flex: 1, padding: '12px 0', borderRadius: 10,
              background: '#0D6E6E', color: '#fff',
              border: 'none', fontWeight: 700, fontSize: 14, cursor: 'pointer',
            }}
          >
            Stay logged in
          </button>
          <button
            onClick={onLogout}
            style={{
              flex: 1, padding: '12px 0', borderRadius: 10,
              background: '#F1F5F9', color: '#64748B',
              border: 'none', fontWeight: 600, fontSize: 14, cursor: 'pointer',
            }}
          >
            Sign out now
          </button>
        </div>
      </div>
    </div>
  )
}
