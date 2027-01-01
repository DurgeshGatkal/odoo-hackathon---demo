import { useState, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { motion } from 'motion/react'
import { CampusBackdrop } from '../components/CampusBackdrop'
import { Button, errorText, Field, Logo, ThemeToggle } from '../components/ui'
import { useAuth } from '../lib/auth'
import { useTitle } from '../lib/hooks'

const SHOW_DEMO = import.meta.env.DEV || import.meta.env.VITE_SHOW_DEMO === 'true'
const DEMO = [['Student', 'student@campusfix.test'], ['Staff', 'staff@campusfix.test'], ['Admin', 'admin@campusfix.test']]

export function Login() {
  useTitle('Log in')
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (user && !busy) return <Navigate to="/app" replace />

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      const samePerson = await login(email.trim(), password)
      const from = (location.state as { from?: string } | null)?.from
      navigate(samePerson && from ? from : '/app', { replace: true })
    } catch (e) {
      setError(errorText(e))
      setBusy(false)
    }
  }

  return (
    <div className="relative isolate flex min-h-dvh flex-col overflow-hidden">
      <CampusBackdrop />
      <header className="relative flex items-center justify-between px-4 py-4 sm:px-6"><Logo /><ThemeToggle /></header>
      <main className="relative grid flex-1 place-items-center px-4 pb-16">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45 }}
          className="panel w-full max-w-sm p-6 sm:p-8">
          <h1 className="text-3xl font-bold tracking-tight">Log in</h1>
          <p className="mt-1 text-muted">Use your campus account.</p>
          <form onSubmit={submit} className="mt-6 space-y-4">
            <Field label="Email">
              {(props) => <input {...props} className="field" type="text" inputMode="email" autoComplete="username" autoCapitalize="none" required value={email} onChange={(e) => setEmail(e.target.value)} />}
            </Field>
            <Field label="Password">
              {(props) => <input {...props} className="field" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />}
            </Field>
            {error && <p role="alert" className="rounded-md bg-danger-soft px-3 py-2.5 text-sm font-semibold text-danger">{error}</p>}
            <Button type="submit" busy={busy} className="w-full">Log in</Button>
          </form>
          {SHOW_DEMO && (
            <div className="mt-6 border-t border-line pt-4">
              <p className="text-sm text-muted">Fill in a demo account:</p>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {DEMO.map(([label, login]) => (
                  <Button key={login} variant="secondary" className="px-2" onClick={() => { setEmail(login); setPassword('campusfix-demo'); setError('') }}>{label}</Button>
                ))}
              </div>
            </div>
          )}
        </motion.div>
      </main>
    </div>
  )
}
