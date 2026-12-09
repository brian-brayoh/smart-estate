import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './lib/auth'
import './index.css'

import LoginPage from './pages/auth/LoginPage'
import AppShell from './components/layout/AppShell'
import DashboardPage from './pages/dashboard/DashboardPage'
import HousesPage from './pages/houses/HousesPage'
import TenantsPage from './pages/tenants/TenantsPage'
import RentPage from './pages/rent/RentPage'
import MaintenancePage from './pages/maintenance/MaintenancePage'
import VisitorsPage from './pages/visitors/VisitorsPage'
import EstatesPage from './pages/estates/EstatesPage'
import ProfilePage from './pages/profile/ProfilePage'
import RemindersPage from './pages/reminders/RemindersPage'
import NoticeBoardPage from './pages/notices/NoticeBoardPage'
import AuditPage from './pages/audit/AuditPage'
import StaffPage from './pages/staff/StaffPage'

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth()
  if (loading) return <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>Loading...</div>
  if (!user) return <Navigate to="/login" replace />
  return <>{children}</>
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/" element={<ProtectedRoute><AppShell /></ProtectedRoute>}>
            <Route index element={<Navigate to="/dashboard" replace />} />
            <Route path="dashboard" element={<DashboardPage />} />
            <Route path="estates" element={<EstatesPage />} />
            <Route path="profile" element={<ProfilePage />} />
            <Route path="reminders" element={<RemindersPage />} />
            <Route path="notices" element={<NoticeBoardPage />} />
            <Route path="audit" element={<AuditPage />} />
            <Route path="houses" element={<HousesPage />} />
            <Route path="tenants" element={<TenantsPage />} />
            <Route path="rent" element={<RentPage />} />
            <Route path="maintenance" element={<MaintenancePage />} />
            <Route path="visitors" element={<VisitorsPage />} />
            <Route path="staff" element={<StaffPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
)
