import { AlertTriangle, CircleCheck, CircleDot, LoaderCircle, Moon, RotateCcw, Sun, UserCheck, Wrench, type LucideIcon } from 'lucide-react'
import { animate, motion, useReducedMotion } from 'motion/react'
import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { PRIORITY_LABEL, STATE_COLOR, STATE_LABEL, type Priority, type State } from '../lib/types'

// ---- Buttons ----

const BUTTON = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-md px-4 text-sm font-semibold transition active:scale-[0.98] disabled:opacity-60 disabled:active:scale-100'
const VARIANT = {
  primary: 'bg-brand text-on-brand hover:bg-brand-hover',
  secondary: 'border border-field bg-surface text-ink hover:bg-sunken',
  danger: 'text-danger hover:bg-danger-soft',
}
export const buttonClass = (variant: keyof typeof VARIANT = 'primary') => `${BUTTON} ${VARIANT[variant]}`

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> { variant?: keyof typeof VARIANT; busy?: boolean }
export function Button({ variant = 'primary', busy, className = '', children, disabled, type = 'button', ...rest }: ButtonProps) {
  return (
    <button type={type} className={`${buttonClass(variant)} ${className}`} disabled={disabled || busy} aria-busy={busy || undefined} {...rest}>
      {busy && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  )
}

// ---- Form field ----

export function Field({ label, error, hint, children }: {
  label: string; error?: string; hint?: string
  children: (props: { id: string; 'aria-invalid'?: boolean; 'aria-describedby'?: string }) => ReactNode
}) {
  const id = useId()
  const note = error ?? hint
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">{label}</label>
      {children({ id, 'aria-invalid': error ? true : undefined, 'aria-describedby': note ? `${id}-note` : undefined })}
      {note && <p id={`${id}-note`} className={`mt-1.5 text-sm ${error ? 'text-danger' : 'text-muted'}`}>{note}</p>}
    </div>
  )
}

// ---- Status and priority ----

export const STATE_ICON: Record<State, LucideIcon> = { new: CircleDot, assigned: UserCheck, in_progress: Wrench, resolved: CircleCheck }

export function StatusBadge({ state }: { state: State }) {
  const Icon = STATE_ICON[state]
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-line bg-surface px-2.5 py-1 text-xs font-semibold text-ink">
      <Icon className="size-3.5" style={{ color: STATE_COLOR[state] }} strokeWidth={2.5} aria-hidden />
      {STATE_LABEL[state]}
    </span>
  )
}

export function PriorityMark({ priority }: { priority: Priority }) {
  const level = Number(priority)
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-sm text-muted">
      <span className="flex items-end gap-0.5" aria-hidden>
        {[0, 1, 2].map((i) => <span key={i} className={`w-1 rounded-sm ${i <= level ? 'bg-ink' : 'bg-line'}`} style={{ height: 5 + i * 3 }} />)}
      </span>
      {PRIORITY_LABEL[priority]}
    </span>
  )
}

// ---- Loading, empty and error states ----

export function Skeleton({ rows = 4, className = 'h-20' }: { rows?: number; className?: string }) {
  return (
    <div className="space-y-3" role="status" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => <div key={i} className={`animate-pulse rounded-lg bg-sunken ${className}`} />)}
    </div>
  )
}

export function EmptyState({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="panel flex flex-col items-center px-6 py-14 text-center">
      <h2 className="text-xl font-semibold">{title}</h2>
      <p className="mt-2 max-w-md text-muted">{children}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export function ErrorState({ error, retry }: { error: unknown; retry?: () => void }) {
  return (
    <div role="alert" className="panel flex flex-col items-start gap-3 p-5 sm:flex-row sm:items-center">
      <AlertTriangle className="size-5 shrink-0 text-danger" aria-hidden />
      <p className="flex-1">{errorText(error)}</p>
      {retry && <Button variant="secondary" onClick={retry}><RotateCcw className="size-4" aria-hidden />Try again</Button>}
    </div>
  )
}

export const errorText = (error: unknown) => (error instanceof Error ? error.message : 'Something went wrong.')

// ---- Toasts ----

const ToastContext = createContext<(message: string) => void>(() => {})
export const useToast = () => useContext(ToastContext)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{ id: number; message: string } | null>(null)
  const show = useCallback((message: string) => setToast({ id: Date.now(), message }), [])
  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), 4000)
    return () => clearTimeout(timer)
  }, [toast])
  return (
    <ToastContext value={show}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-4 bottom-24 z-50 flex justify-center lg:bottom-8">
        {toast && (
          <motion.p key={toast.id} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }}
            className="flex items-center gap-2 rounded-md bg-ink px-4 py-3 text-sm font-semibold text-bg shadow-lg">
            <CircleCheck className="size-4" aria-hidden />{toast.message}
          </motion.p>
        )}
      </div>
    </ToastContext>
  )
}

// ---- Motion helpers ----

/** Enters with a small rise. `index` staggers items in a list. */
export function Rise({ children, index = 0, className }: { children: ReactNode; index?: number; className?: string }) {
  return (
    <motion.div className={className} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: Math.min(index, 10) * 0.045, ease: [0.2, 0.7, 0.2, 1] }}>
      {children}
    </motion.div>
  )
}

export function CountUp({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null)
  const previous = useRef(0)
  const reduced = useReducedMotion()
  useEffect(() => {
    const node = ref.current
    if (!node) return
    if (reduced) {
      node.textContent = String(value)
      return
    }
    const controls = animate(previous.current, value, {
      duration: 0.8, ease: 'easeOut',
      onUpdate: (n) => { node.textContent = String(Math.round(n)) },
    })
    previous.current = value
    return () => { controls.stop(); node.textContent = String(value) }
  }, [value, reduced])
  return <><span ref={ref} aria-hidden>{0}</span><span className="sr-only">{value}</span></>
}

// ---- Brand and theme ----

export function Logo({ to = '/' }: { to?: string }) {
  return (
    <Link to={to} className="inline-flex items-center gap-2 font-display text-xl font-bold tracking-tight">
      <img src="/favicon.svg" alt="" className="size-8" />CampusFix
    </Link>
  )
}

export function ThemeToggle() {
  const [dark, setDark] = useState(() => document.documentElement.dataset.theme === 'dark')
  const toggle = () => {
    const theme = dark ? 'light' : 'dark'
    document.documentElement.dataset.theme = theme
    try { localStorage.setItem('campusfix-theme', theme) } catch { /* storage blocked: lasts for this visit */ }
    setDark(!dark)
  }
  return (
    <button type="button" onClick={toggle} aria-label={dark ? 'Use light theme' : 'Use dark theme'}
      className="grid size-11 place-items-center rounded-md text-muted transition hover:bg-sunken hover:text-ink">
      {dark ? <Sun className="size-5" aria-hidden /> : <Moon className="size-5" aria-hidden />}
    </button>
  )
}
