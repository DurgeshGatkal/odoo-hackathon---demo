import { Check } from 'lucide-react'
import { motion } from 'motion/react'
import { formatDate } from '../lib/format'
import { STATE_COLOR, STATE_LABEL, STATES, type Complaint } from '../lib/types'
import { STATE_ICON } from './ui'

export function Timeline({ complaint }: { complaint: Complaint }) {
  const current = STATES.indexOf(complaint.state)
  const note = (index: number) => {
    if (index === 0) return formatDate(complaint.create_date)
    if (index === 3 && complaint.resolved_date) return formatDate(complaint.resolved_date)
    return index === current ? 'Now' : ''
  }
  return (
    <ol aria-label="Progress" className="grid gap-y-0 sm:grid-cols-4">
      {STATES.map((state, i) => {
        const done = i < current || complaint.state === 'resolved'
        const reached = i <= current
        const Icon = done ? Check : STATE_ICON[state]
        return (
          <li key={state} aria-current={i === current ? 'step' : undefined} className="relative flex min-h-16 gap-3 sm:min-h-0 sm:flex-col">
            {i < STATES.length - 1 && (
              <span className="absolute bottom-0 left-[1.0625rem] top-9 w-0.5 bg-line sm:bottom-auto sm:left-9 sm:right-0 sm:top-[1.0625rem] sm:h-0.5 sm:w-auto" aria-hidden>
                <motion.span className="block size-full origin-top-left bg-brand" initial={{ scale: 0 }} animate={{ scale: i < current ? 1 : 0 }} transition={{ delay: i * 0.18, duration: 0.3 }} />
              </span>
            )}
            <motion.span initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: i * 0.18, type: 'spring', stiffness: 380, damping: 22 }}
              className={`relative grid size-9 shrink-0 place-items-center rounded-full border-2 ${reached ? 'bg-surface text-ink' : 'border-line bg-surface text-muted'}`}
              style={reached ? { borderColor: STATE_COLOR[state] } : undefined}>
              <Icon className="size-4" strokeWidth={2.5} aria-hidden />
            </motion.span>
            <div className="pb-4 sm:pb-0 sm:pr-3">
              <p className={`text-sm font-semibold ${reached ? '' : 'text-muted'}`}>{STATE_LABEL[state]}</p>
              <p className="text-xs text-muted">{note(i)}</p>
            </div>
          </li>
        )
      })}
    </ol>
  )
}
