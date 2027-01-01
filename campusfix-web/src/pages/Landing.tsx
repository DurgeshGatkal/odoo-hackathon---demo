import { useQuery } from '@tanstack/react-query'
import { ArrowRight, CircleCheck } from 'lucide-react'
import { motion } from 'motion/react'
import { Link } from 'react-router-dom'
import { CampusBackdrop } from '../components/CampusBackdrop'
import { buttonClass, Logo, STATE_ICON, ThemeToggle } from '../components/ui'
import { listPublicResolved } from '../lib/api'
import { useAuth } from '../lib/auth'
import { useTitle } from '../lib/hooks'
import { STATE_COLOR, STATE_LABEL, STATES, type State } from '../lib/types'

const STEP_TEXT: Record<State, string> = {
  new: 'You describe the problem and where it is. It gets a reference number straight away.',
  assigned: 'An administrator picks the staff member who will handle it.',
  in_progress: 'The work has started. You can ask questions in the comments.',
  resolved: 'Staff write down what they fixed, and you can read it.',
}

export function Landing() {
  useTitle('Report a campus problem')
  const { user } = useAuth()
  const resolved = useQuery({ queryKey: ['public'], queryFn: listPublicResolved })

  return (
    <>
      <main>
      <div className="relative isolate flex min-h-[min(44rem,92dvh)] flex-col overflow-hidden border-b border-line">
        <CampusBackdrop />
        <header className="relative mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <Logo />
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link to={user ? '/app' : '/login'} className={buttonClass('secondary')}>{user ? 'Open CampusFix' : 'Log in'}</Link>
          </div>
        </header>
        <section className="relative mx-auto flex w-full max-w-6xl flex-1 items-center px-4 pb-16 pt-6 sm:px-6">
          <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: [0.2, 0.7, 0.2, 1] }}
            className="max-w-xl rounded-lg border border-line bg-surface p-6 sm:p-9">
            <h1 className="text-4xl font-bold leading-[1.08] tracking-tight sm:text-5xl">Broken on campus? Get it fixed.</h1>
            <p className="mt-4 text-lg text-muted">Report a dead light, a leaking tap or bad Wi-Fi, then follow it until someone has repaired it.</p>
            <Link to={user ? '/app' : '/login'} className={`${buttonClass()} mt-7 text-base`}>
              {user ? 'Go to my complaints' : 'Report a problem'}<ArrowRight className="size-4" aria-hidden />
            </Link>
          </motion.div>
        </section>
      </div>

      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <h2 className="text-3xl font-bold tracking-tight">What happens to your report</h2>
        <ol className="mt-8 grid gap-x-8 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
          {STATES.map((state, i) => {
            const Icon = STATE_ICON[state]
            return (
              <motion.li key={state} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.3 }}
                transition={{ delay: i * 0.12, duration: 0.45 }} className="border-t-4 pt-4" style={{ borderColor: STATE_COLOR[state] }}>
                <h3 className="flex items-center gap-2 text-lg font-semibold"><Icon className="size-5" aria-hidden />{STATE_LABEL[state]}</h3>
                <p className="mt-2 text-muted">{STEP_TEXT[state]}</p>
              </motion.li>
            )
          })}
        </ol>
      </section>

      {!!resolved.data?.length && (
        <section className="border-t border-line bg-surface">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
            <h2 className="text-3xl font-bold tracking-tight">Recently fixed</h2>
            <ul className="mt-6 divide-y divide-line border-y border-line">
              {resolved.data.slice(0, 6).map((item) => (
                <li key={item.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-4">
                  <CircleCheck className="size-5 text-st-resolved" aria-hidden />
                  <span className="min-w-0 flex-1 break-words font-semibold">{item.subject}</span>
                  <span className="w-full pl-9 text-sm text-muted sm:w-auto sm:pl-0">{item.category}, {item.location}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
      </main>
      <footer className="mx-auto max-w-6xl px-4 py-8 text-sm text-muted sm:px-6">CampusFix runs on Odoo 20.</footer>
    </>
  )
}
