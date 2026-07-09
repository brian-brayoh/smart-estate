import { useEffect, useState } from 'react'
import { api } from '../../lib/api'
import { Tenant } from '../../types'
import { Button, Spinner, EmptyState, Badge } from '../../components/ui'

interface ReminderLog {
  id: number
  phone: string
  message: string
  status: string
  month: string
  sentAt: string
  tenant: { user: { name: string }; house: { houseNumber: string } }
}

interface TenantBalance extends Tenant {
  balance: number
  paidThisMonth: number
}

export default function RemindersPage() {
  const [tenants, setTenants] = useState<TenantBalance[]>([])
  const [logs, setLogs] = useState<ReminderLog[]>([])
  const [loading, setLoading] = useState(true)
  const [bulkSending, setBulkSending] = useState(false)
  const [sendingId, setSendingId] = useState<number | null>(null)
  const [bulkResult, setBulkResult] = useState<any>(null)
  const [tab, setTab] = useState<'send' | 'logs'>('send')

  const currentMonth = new Date().toISOString().slice(0, 7)

  useEffect(() => { loadAll() }, [])

  async function loadAll() {
    setLoading(true)
    try {
      const [tenantsRes, logsRes] = await Promise.all([
        api.get('/tenants'),
        api.get(`/sms/logs?month=${currentMonth}`),
      ])

      // For each tenant fetch their rent status
      const withBalances = await Promise.all(
        tenantsRes.data.map(async (t: Tenant) => {
          try {
            const { data } = await api.get(`/payments/status/${t.id}`)
            return { ...t, balance: data.balance, paidThisMonth: data.paidThisMonth }
          } catch {
            return { ...t, balance: 0, paidThisMonth: 0 }
          }
        })
      )

      setTenants(withBalances)
      setLogs(logsRes.data)
    } finally {
      setLoading(false)
    }
  }

  async function sendToOne(tenantId: number) {
    setSendingId(tenantId)
    try {
      const { data } = await api.post(`/sms/remind/${tenantId}`)
      alert(data.message)
      loadAll()
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Failed to send SMS')
    } finally {
      setSendingId(null)
    }
  }

  async function sendToAll() {
    if (!confirm(`Send SMS reminders to all tenants with unpaid rent for ${currentMonth}?`)) return
    setBulkSending(true)
    setBulkResult(null)
    try {
      const { data } = await api.post('/sms/remind-all')
      setBulkResult(data)
      loadAll()
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Failed to send bulk reminders')
    } finally {
      setBulkSending(false)
    }
  }

  const unpaidTenants = tenants.filter(t => t.balance > 0)
  const paidTenants = tenants.filter(t => t.balance === 0)

  if (loading) return <Spinner />

  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: 22, fontWeight: 700, marginBottom: 4 }}>SMS Reminders</h1>
        <p style={{ color: 'var(--text-2)', fontSize: 14 }}>
          Send rent reminders to tenants via SMS · {currentMonth}
        </p>
      </div>

      {/* Summary strip */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12, marginBottom: 24 }}>
        <SummaryCard label="Total tenants" value={tenants.length} color="var(--primary)" />
        <SummaryCard label="Unpaid this month" value={unpaidTenants.length} color="var(--danger)" />
        <SummaryCard label="Fully paid" value={paidTenants.length} color="var(--success)" />
      </div>

      {/* Bulk send button */}
      {unpaidTenants.length > 0 && (
        <div style={{
          marginBottom: 24, padding: '16px 20px',
          background: '#FEF3C7', border: '1px solid #FCD34D',
          borderRadius: 'var(--radius-lg)', display: 'flex',
          alignItems: 'center', justifyContent: 'space-between', gap: 16,
        }}>
          <div>
            <div style={{ fontWeight: 600, color: '#92400E' }}>
              {unpaidTenants.length} tenant{unpaidTenants.length !== 1 ? 's' : ''} haven't paid for {currentMonth}
            </div>
            <div style={{ fontSize: 13, color: '#B45309', marginTop: 2 }}>
              Total outstanding: KES {unpaidTenants.reduce((s, t) => s + t.balance, 0).toLocaleString()}
            </div>
          </div>
          <Button
            variant="primary"
            size="sm"
            loading={bulkSending}
            onClick={sendToAll}
            style={{ background: '#D97706', flexShrink: 0 }}
          >
            📱 Send all reminders
          </Button>
        </div>
      )}

      {/* Bulk result */}
      {bulkResult && (
        <div style={{
          marginBottom: 20, padding: '14px 18px',
          background: '#D1FAE5', border: '1px solid #6EE7B7',
          borderRadius: 'var(--radius)', color: '#065F46', fontSize: 14,
        }}>
          ✅ Sent <strong>{bulkResult.sent}</strong> SMS · Failed <strong>{bulkResult.failed}</strong>
        </div>
      )}

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 2, marginBottom: 20, borderBottom: '1px solid var(--border)' }}>
        {(['send', 'logs'] as const).map(t => (
          <button key={t} onClick={() => setTab(t)} style={{
            padding: '8px 20px', fontWeight: 600, fontSize: 14, cursor: 'pointer',
            background: 'none', border: 'none',
            borderBottom: tab === t ? '2px solid var(--primary)' : '2px solid transparent',
            color: tab === t ? 'var(--primary)' : 'var(--text-2)', marginBottom: -1,
            textTransform: 'capitalize',
          }}>
            {t === 'send' ? `Send reminders (${unpaidTenants.length})` : `Logs (${logs.length})`}
          </button>
        ))}
      </div>

      {/* ── Send tab ── */}
      {tab === 'send' && (
        <>
          {unpaidTenants.length === 0 ? (
            <EmptyState message={`All tenants have paid their rent for ${currentMonth} 🎉`} />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {unpaidTenants.map(t => (
                <div key={t.id} className="card" style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                  {/* Avatar */}
                  <div style={{
                    width: 40, height: 40, borderRadius: '50%',
                    background: 'var(--danger)', color: '#fff',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontWeight: 700, flexShrink: 0,
                  }}>
                    {t.user?.name?.[0]}
                  </div>

                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 600 }}>{t.user?.name}</div>
                    <div style={{ fontSize: 13, color: 'var(--text-2)' }}>
                      📞 {t.phone} · House {t.house?.houseNumber}
                    </div>
                  </div>

                  {/* Balance */}
                  <div style={{ textAlign: 'right', flexShrink: 0 }}>
                    <div style={{ fontWeight: 700, color: 'var(--danger)', fontSize: 16 }}>
                      KES {t.balance.toLocaleString()}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-3)' }}>outstanding</div>
                  </div>

                  {/* Send button */}
                  <Button
                    size="sm"
                    variant="secondary"
                    loading={sendingId === t.id}
                    onClick={() => sendToOne(t.id)}
                    style={{ flexShrink: 0 }}
                  >
                    📱 Remind
                  </Button>
                </div>
              ))}
            </div>
          )}

          {/* Paid tenants section */}
          {paidTenants.length > 0 && (
            <div style={{ marginTop: 28 }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-2)', marginBottom: 10 }}>
                ✅ Paid tenants ({paidTenants.length})
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {paidTenants.map(t => (
                  <div key={t.id} className="card" style={{ display: 'flex', alignItems: 'center', gap: 14, opacity: 0.7 }}>
                    <div style={{
                      width: 36, height: 36, borderRadius: '50%',
                      background: 'var(--success)', color: '#fff',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontWeight: 700, fontSize: 14, flexShrink: 0,
                    }}>
                      {t.user?.name?.[0]}
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 600, fontSize: 14 }}>{t.user?.name}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-2)' }}>House {t.house?.houseNumber}</div>
                    </div>
                    <div style={{ fontWeight: 600, color: 'var(--success)', fontSize: 14 }}>
                      KES {t.paidThisMonth.toLocaleString()} paid
                    </div>
                    <Button size="sm" variant="secondary" onClick={() => sendToOne(t.id)} loading={sendingId === t.id}>
                      Send thank you
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {/* ── Logs tab ── */}
      {tab === 'logs' && (
        <>
          {logs.length === 0 ? (
            <EmptyState message={`No SMS reminders sent for ${currentMonth} yet.`} />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {logs.map(log => (
                <div key={log.id} className="card" style={{ display: 'flex', alignItems: 'flex-start', gap: 14 }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                      <span style={{ fontWeight: 600 }}>{log.tenant?.user?.name}</span>
                      <span style={{ fontSize: 12, color: 'var(--text-3)' }}>House {log.tenant?.house?.houseNumber}</span>
                      <Badge label={log.status} />
                    </div>
                    <div style={{ fontSize: 13, color: 'var(--text-2)', marginBottom: 4 }}>{log.message}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-3)' }}>
                      📞 {log.phone} · {new Date(log.sentAt).toLocaleString('en-KE')}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}

function SummaryCard({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="card">
      <div style={{ fontSize: 26, fontWeight: 700, color }}>{value}</div>
      <div style={{ fontSize: 13, color: 'var(--text-2)', marginTop: 4 }}>{label}</div>
    </div>
  )
}
