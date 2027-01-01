import { Link } from 'react-router-dom'
import { Button, buttonClass, EmptyState, errorText, useToast } from '../components/ui'
import { useAuth } from '../lib/auth'
import { useTitle } from '../lib/hooks'

export function NotFound() {
  useTitle('Not available')
  return (
    <>
      <h1 className="sr-only">Page not available</h1>
      <EmptyState title="This page isn’t available" action={<Link to="/app" className={buttonClass()}>Go to CampusFix</Link>}>
        It may have been removed, or your account doesn’t have access to it.
      </EmptyState>
    </>
  )
}

export function NoRole() {
  useTitle('No access yet')
  const { logout } = useAuth()
  const toast = useToast()
  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <h1 className="sr-only">No access yet</h1>
      <EmptyState title="Your account has no CampusFix role yet"
        action={<Button onClick={() => logout().catch((e) => toast(errorText(e)))}>Log out</Button>}>
        Ask an administrator to add you as a student or staff member in Odoo.
      </EmptyState>
    </main>
  )
}
