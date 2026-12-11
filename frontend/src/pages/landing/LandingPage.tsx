import { useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import LoginForm from '../../components/LoginForm'

const NAV = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'houses', label: 'Houses' },
  { id: 'tenants', label: 'Tenants' },
  { id: 'rent', label: 'Rent' },
  { id: 'visitors', label: 'Visitors' },
]

const SECTIONS = [
  {
    id: 'dashboard', eyebrow: 'Dashboard', title: 'The whole estate at a glance',
    text: 'Occupied and vacant houses, active tenants, repairs waiting and visitors expected today, on one screen the moment you sign in.',
    img: '/screens/dashboard.jpg', alt: 'Manager dashboard with estate totals and recent notices',
  },
  {
    id: 'houses', eyebrow: 'Houses', title: 'Every unit, its rent and its status',
    text: 'Add houses with their type and monthly rent. Occupancy updates itself as tenants move in and out.',
    img: '/screens/houses.jpg', alt: 'Houses page listing units with rent and occupancy',
  },
  {
    id: 'tenants', eyebrow: 'Tenants', title: 'Tenants with their own login',
    text: 'Add a tenant and they can sign in straight away. Transfer them to another unit or record a move-out in one click.',
    img: '/screens/tenants.jpg', alt: 'Tenants page with contacts, houses and actions',
  },
  {
    id: 'rent', eyebrow: 'Rent', title: 'Rent that records itself',
    text: 'Tenants pay with an M-Pesa prompt or through the paybill with their house number. Each payment is recorded and receipted by SMS.',
    img: '/screens/rent.jpg', alt: 'Tenant rent page with balance and Pay with M-Pesa',
  },
  {
    id: 'visitors', eyebrow: 'Visitors', title: 'The gate knows who to expect',
    text: 'Tenants register visitors ahead of time, and guards check them in and out with one tap.',
    img: '/screens/visitors.jpg', alt: 'Guard view of expected visitors with check-in buttons',
  },
]

const BULLETS = [
  'Rent paid by M-Pesa, recorded automatically',
  'SMS receipts and rent reminders',
  'Visitor check-in at the gate',
  'Maintenance requests tracked to done',
]

function Badge({ label, bg, color }: { label: string; bg: string; color: string }) {
  return <span style={{ fontSize: 12, fontWeight: 600, padding: '3px 10px', borderRadius: 99, background: bg, color }}>{label}</span>
}

export default function LandingPage({ signInOpen = false }: { signInOpen?: boolean }) {
  const navigate = useNavigate()
  const panelRef = useRef<HTMLDivElement>(null)

  const openSignIn = () => navigate('/login')
  const closeSignIn = () => navigate('/')

  // Escape closes the sign-in panel; lock page scroll while it is open
  useEffect(() => {
    if (!signInOpen) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') closeSignIn() }
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = '' }
  }, [signInOpen])

  function scrollTo(id: string) {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <div className="lp">
      {/* ── Header ── */}
      <header className="lp-header">
        <div className="lp-wrap lp-header-row">
          <a href="/" aria-label="Smart Estate home" onClick={e => { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }) }}>
            <img src="/logo-horizontal.svg" alt="Smart Estate" style={{ height: 38, width: 'auto', display: 'block' }} />
          </a>
          <nav className="lp-nav" aria-label="Sections">
            {NAV.map(n => (
              <a key={n.id} href={`#${n.id}`} onClick={e => { e.preventDefault(); scrollTo(n.id) }}>{n.label}</a>
            ))}
          </nav>
          <button className="lp-btn" onClick={openSignIn}>Sign in</button>
        </div>
      </header>

      {/* ── Hero ── */}
      <section className="lp-wrap lp-hero">
        <div>
          <h1 className="lp-h1">Run your estate<br />from <span style={{ color: 'var(--primary)' }}>one place.</span></h1>
          <p className="lp-lead">Houses, tenants, rent, visitors and maintenance for landlords, managers, tenants and guards.</p>
          <ul className="lp-bullets">
            {BULLETS.map(b => (
              <li key={b}>
                <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--primary)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
                {b}
              </li>
            ))}
          </ul>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 32 }}>
            <button className="lp-btn lp-btn-lg" onClick={openSignIn}>Sign in to your estate</button>
            <a className="lp-btn lp-btn-lg lp-btn-ghost" href="#dashboard" onClick={e => { e.preventDefault(); scrollTo('dashboard') }}>See how it works</a>
          </div>
        </div>

        <div className="lp-cards" aria-label="Example activity">
          <div className="lp-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 14, color: 'var(--text-2)' }}>Rent · House B12 · December 2026</span>
              <Badge label="Paid" bg="#DCFCE7" color="#166534" />
            </div>
            <div style={{ fontSize: 34, fontWeight: 800, letterSpacing: -1, marginTop: 6, color: 'var(--text)' }}>KES 18,000</div>
            <div style={{ fontSize: 14, color: 'var(--text-2)', marginTop: 2 }}>M-Pesa STK push · receipt sent by SMS</div>
          </div>
          <div className="lp-cards-row">
            <div className="lp-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 14, color: 'var(--text-2)' }}>Visitor</span>
                <Badge label="Expected" bg="#DBEAFE" color="#1E40AF" />
              </div>
              <div style={{ fontWeight: 700, marginTop: 8, color: 'var(--text)' }}>Gate check-in</div>
            </div>
            <div className="lp-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 14, color: 'var(--text-2)' }}>Maintenance</span>
                <Badge label="Pending" bg="#FEF3C7" color="#92400E" />
              </div>
              <div style={{ fontWeight: 700, marginTop: 8, color: 'var(--text)' }}>Leaking tap, A04</div>
            </div>
          </div>
          <div className="lp-sms">Smart Estate: Rent of KES 18,000 for House B12 received. Thank you.</div>
        </div>
      </section>

      {/* ── Feature sections ── */}
      {SECTIONS.map((s, i) => (
        <section key={s.id} id={s.id} className={`lp-feature ${i % 2 ? 'lp-feature-alt' : ''}`}>
          <div className="lp-wrap lp-feature-row">
            <div className="lp-feature-text">
              <div className="lp-eyebrow">{s.eyebrow}</div>
              <h2 className="lp-h2">{s.title}</h2>
              <p className="lp-lead" style={{ marginTop: 12 }}>{s.text}</p>
            </div>
            <img className="lp-shot" src={s.img} alt={s.alt} loading="lazy" width={1500} height={781} />
          </div>
        </section>
      ))}

      {/* ── Call to action + footer ── */}
      <section className="lp-cta">
        <div className="lp-wrap" style={{ textAlign: 'center' }}>
          <h2 className="lp-h2" style={{ color: '#fff' }}>Bring your estate onto Smart Estate</h2>
          <p style={{ color: 'rgba(255,255,255,.75)', fontSize: 17, marginTop: 10 }}>Already set up? Sign in. New estate? Talk to BMM Creations.</p>
          <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap', marginTop: 26 }}>
            <button className="lp-btn lp-btn-lg lp-btn-amber" onClick={openSignIn}>Sign in</button>
            <a className="lp-btn lp-btn-lg lp-btn-outline-light" href="https://bmmcreations.co.ke" target="_blank" rel="noopener noreferrer">Contact BMM Creations</a>
          </div>
        </div>
      </section>
      <footer className="lp-footer">
        <div className="lp-wrap" style={{ display: 'flex', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
          <span>© {new Date().getFullYear()} Smart Estate</span>
          <span>A <a href="https://bmmcreations.co.ke" target="_blank" rel="noopener noreferrer">BMM Creations</a> product</span>
        </div>
      </footer>

      {/* ── Sign-in panel ── */}
      {signInOpen && (
        <div className="lp-overlay" onMouseDown={e => { if (e.target === e.currentTarget) closeSignIn() }}>
          <div className="lp-panel" ref={panelRef} role="dialog" aria-modal="true" aria-labelledby="signin-title">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 36 }}>
              <img src="/logo-horizontal.svg" alt="Smart Estate" style={{ height: 34, width: 'auto' }} />
              <button className="lp-close" onClick={closeSignIn} aria-label="Close sign in">
                <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
              </button>
            </div>
            <LoginForm />
          </div>
        </div>
      )}
    </div>
  )
}
