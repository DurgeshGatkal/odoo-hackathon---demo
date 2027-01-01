import { ClipboardList, LayoutDashboard, LogOut, Plus, Tags, type LucideIcon } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth, useUser } from '../lib/auth'
import type { Role } from '../lib/types'
import { errorText, Logo, ThemeToggle, useToast } from './ui'

interface Item { to: string; label: string; icon: LucideIcon; roles: Role[]; end?: boolean }
const ITEMS: Item[] = [
  { to: '/app/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['admin'] },
  { to: '/app/complaints', label: 'Complaints', icon: ClipboardList, roles: ['student', 'staff', 'admin'], end: true },
  { to: '/app/complaints/new', label: 'Report', icon: Plus, roles: ['student', 'admin'] },
  { to: '/app/categories', label: 'Categories', icon: Tags, roles: ['admin'] },
]
const ROLE_LABEL: Record<Role, string> = { student: 'Student', staff: 'Staff', admin: 'Administrator' }

export function Layout() {
  const user = useUser()
  const { logout } = useAuth()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const toast = useToast()
  const [leaving, setLeaving] = useState(false)
  const main = useRef<HTMLElement>(null)
  const firstPage = useRef(pathname)
  const items = ITEMS.filter((item) => item.roles.includes(user.role!))

  // Start each page at the top, and tell screen readers the page changed
  useEffect(() => {
    if (firstPage.current === pathname) return
    firstPage.current = ''
    window.scrollTo(0, 0)
    main.current?.focus({ preventScroll: true })
  }, [pathname])

  const leave = async () => {
    setLeaving(true)
    try {
      await logout()
      navigate('/login', { replace: true })
    } catch (error) {
      toast(errorText(error))
      setLeaving(false)
    }
  }

  return (
    <div className="lg:grid lg:grid-cols-[15rem_1fr]">
      <a href="#main" className="sr-only z-50 rounded-md bg-ink px-4 py-3 text-bg focus:not-sr-only focus:fixed focus:left-3 focus:top-3">Skip to content</a>
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-surface px-4 py-2 lg:h-dvh lg:flex-col lg:items-stretch lg:justify-start lg:border-b-0 lg:border-r lg:p-4">
        <div className="lg:px-2 lg:py-3"><Logo to="/app" /></div>
        <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 flex justify-around border-t border-line bg-surface px-2 pb-[max(0.25rem,env(safe-area-inset-bottom))] pt-1 lg:static lg:mt-6 lg:flex-col lg:justify-start lg:gap-1 lg:border-0 lg:p-0">
          {items.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end}
              className={({ isActive }) => `relative flex min-h-12 flex-1 flex-col items-center justify-center gap-0.5 rounded-md text-xs font-semibold transition-colors lg:min-h-11 lg:flex-none lg:flex-row lg:justify-start lg:gap-3 lg:px-3 lg:text-sm ${isActive ? 'text-brand' : 'text-muted hover:text-ink'}`}>
              {({ isActive }) => (
                <>
                  {isActive && <motion.span layoutId="nav" className="absolute inset-0 rounded-md bg-brand-soft" transition={{ type: 'spring', stiffness: 420, damping: 36 }} />}
                  <Icon className="relative size-5" aria-hidden /><span className="relative">{label}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="flex items-center gap-1 lg:mt-auto lg:flex-wrap lg:border-t lg:border-line lg:pt-4">
          <div className="hidden w-full min-w-0 px-2 pb-2 lg:block">
            <p className="truncate text-sm font-semibold">{user.name}</p>
            <p className="text-xs text-muted">{ROLE_LABEL[user.role!]}</p>
          </div>
          <ThemeToggle />
          <button type="button" onClick={leave} disabled={leaving} aria-label="Log out"
            className="grid size-11 place-items-center rounded-md text-muted transition hover:bg-sunken hover:text-ink disabled:opacity-60">
            <LogOut className="size-5" aria-hidden />
          </button>
        </div>
      </header>
      <main id="main" ref={main} tabIndex={-1} className="mx-auto w-full min-w-0 max-w-6xl px-4 pb-28 pt-6 outline-none sm:px-6 lg:px-10 lg:pb-14 lg:pt-10">
        <motion.div key={pathname} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.28, ease: 'easeOut' }}>
          <Outlet />
        </motion.div>
      </main>
    </div>
  )
}
