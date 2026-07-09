import { Outlet, useNavigate } from 'react-router-dom'
import Sidebar from './Sidebar'
import { SessionWarning } from '../ui/SessionWarning'
import { useInactivityTimeout } from '../../hooks/useInactivityTimeout'
import { useAuth } from '../../lib/auth'

export default function AppShell() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  function handleLogout() {
    logout()
    navigate('/login')
  }

  const { warningVisible, secondsLeft, stayLoggedIn } = useInactivityTimeout({
    onLogout: handleLogout,
    enabled: !!user,
  })

  return (
    <div style={{ display: 'flex' }}>
      <Sidebar />
      <main style={{ marginLeft: 220, flex: 1, minHeight: '100vh', padding: '32px 28px', maxWidth: 1100 }}>
        <Outlet />
      </main>

      {warningVisible && (
        <SessionWarning
          secondsLeft={secondsLeft}
          onStay={stayLoggedIn}
          onLogout={handleLogout}
        />
      )}
    </div>
  )
}
