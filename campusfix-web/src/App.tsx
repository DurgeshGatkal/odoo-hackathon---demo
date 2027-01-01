import type { ReactNode } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { Layout } from './components/Layout'
import { ErrorState } from './components/ui'
import { useAuth, useUser } from './lib/auth'
import type { Role } from './lib/types'
import { Categories } from './pages/Categories'
import { ComplaintDetail } from './pages/ComplaintDetail'
import { Complaints } from './pages/Complaints'
import { Dashboard } from './pages/Dashboard'
import { Landing } from './pages/Landing'
import { Login } from './pages/Login'
import { NewComplaint } from './pages/NewComplaint'
import { NoRole, NotFound } from './pages/NotFound'

function RequireAuth({ children }: { children: ReactNode }) {
  const { user, status, retry, signedOut } = useAuth()
  const location = useLocation()
  if (status === 'loading') return <p role="status" className="grid min-h-dvh place-items-center text-muted">Loading CampusFix…</p>
  if (status === 'offline') {
    return (
      <main className="grid min-h-dvh place-items-center p-6">
        <ErrorState error={new Error('Cannot reach the server. Check that Odoo is running, then try again.')} retry={retry} />
      </main>
    )
  }
  // After a deliberate logout the next person must not land on this page
  if (!user) return <Navigate to="/login" replace state={signedOut ? null : { from: location.pathname + location.search }} />
  return user.role ? children : <NoRole />
}

/** Keeps menus tidy. The real permission check always happens in Odoo. */
function Only({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const { role } = useUser()
  return role && roles.includes(role) ? children : <NotFound />
}

function Home() {
  return useUser().role === 'admin' ? <Navigate to="/app/dashboard" replace /> : <Navigate to="/app/complaints" replace />
}

export function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />
      <Route path="/app" element={<RequireAuth><Layout /></RequireAuth>}>
        <Route index element={<Home />} />
        <Route path="dashboard" element={<Only roles={['admin']}><Dashboard /></Only>} />
        <Route path="complaints" element={<Complaints />} />
        <Route path="complaints/new" element={<Only roles={['student', 'admin']}><NewComplaint /></Only>} />
        <Route path="complaints/:id" element={<ComplaintDetail />} />
        <Route path="categories" element={<Only roles={['admin']}><Categories /></Only>} />
        <Route path="*" element={<NotFound />} />
      </Route>
      <Route path="*" element={<main className="p-6"><NotFound /></main>} />
    </Routes>
  )
}
