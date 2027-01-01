import { useQuery } from '@tanstack/react-query'
import { motion } from 'motion/react'
import { Link } from 'react-router-dom'
import { CountUp, EmptyState, ErrorState, PriorityMark, Rise, Skeleton } from '../components/ui'
import { getStats, listComplaints, type StatRow } from '../lib/api'
import { useUser } from '../lib/auth'
import { formatDuration, parseOdooDate, timeAgo } from '../lib/format'
import { useTitle } from '../lib/hooks'
import { STATE_COLOR, STATE_LABEL, STATES, type State } from '../lib/types'

const sum = (rows: StatRow[], state?: State) => rows.reduce((n, r) => n + (!state || r.state === state ? r.count : 0), 0)

export function Dashboard() {
  useTitle('Dashboard')
  const user = useUser()
  const stats = useQuery({ queryKey: ['stats'], queryFn: getStats, refetchInterval: 30_000 })
  const waiting = useQuery({ queryKey: ['complaints', 'waiting'], queryFn: () => listComplaints({ state: 'new' }, 5) })

  if (stats.isPending) return <Skeleton rows={3} className="h-40" />
  if (stats.isError && !stats.data) return <ErrorState error={stats.error} retry={() => void stats.refetch()} />
  const { rows, resolved } = stats.data!
  const total = sum(rows)
  const hours = resolved.map((r) => (parseOdooDate(r.resolved_date).getTime() - parseOdooDate(r.create_date).getTime()) / 3_600_000)
  const average = hours.length ? formatDuration(hours.reduce((a, b) => a + b, 0) / hours.length) : null

  const tiles: [string, number, string][] = [
    ['Open', total - sum(rows, 'resolved'), 'open'],
    ['Waiting for staff', sum(rows, 'new'), 'new'],
    ['In progress', sum(rows, 'in_progress'), 'in_progress'],
    ['Resolved', sum(rows, 'resolved'), 'resolved'],
  ]

  return (
    <>
      <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
      <p className="mt-1 text-muted">Hello {user.name}. {average ? `Recent complaints took ${average} to fix on average.` : 'No complaint has been resolved yet.'}</p>

      <ul className="panel mt-6 grid grid-cols-2 gap-px overflow-hidden bg-line lg:grid-cols-4">
        {tiles.map(([label, value, state]) => (
          <li key={state} className="bg-surface">
            <Link to={`/app/complaints?state=${state}`} className="block p-4 -outline-offset-2 transition-colors hover:bg-sunken sm:p-5">
              <span className="block text-sm text-muted">{label}</span>
              <span className="mt-1 block font-display text-4xl font-bold tabular-nums"><CountUp value={value} /></span>
            </Link>
          </li>
        ))}
      </ul>

      {total === 0 ? <div className="mt-5"><EmptyState title="No complaints yet">Charts appear here after the first report.</EmptyState></div> : (
        <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <CategoryChart rows={rows} />
          <section className="panel p-5 sm:p-6">
            <h2 className="text-xl font-semibold">Needs a staff member</h2>
            {waiting.isPending ? <div className="mt-4"><Skeleton rows={3} className="h-12" /></div> : waiting.isError ? <div className="mt-4"><ErrorState error={waiting.error} retry={() => void waiting.refetch()} /></div> : waiting.data.total === 0
              ? <p className="mt-3 text-muted">Everything has been assigned.</p>
              : (
                <ul className="mt-2 divide-y divide-line">
                  {waiting.data.items.map((item, i) => (
                    <li key={item.id}><Rise index={i}>
                      <Link to={`/app/complaints/${item.id}`} className="group flex items-center justify-between gap-3 py-3">
                        <span className="min-w-0"><span className="block truncate font-semibold group-hover:text-brand">{item.subject}</span>
                          <span className="block truncate text-sm text-muted">{item.location}, {timeAgo(item.create_date)}</span></span>
                        <PriorityMark priority={item.priority} />
                      </Link>
                    </Rise></li>
                  ))}
                </ul>
              )}
          </section>
        </div>
      )}
    </>
  )
}

function CategoryChart({ rows }: { rows: StatRow[] }) {
  const names = new Map(rows.map((r) => [r.category.id, r.category.name]))
  const groups = [...names].map(([id, name]) => {
    const own = rows.filter((r) => r.category.id === id)
    return { id, name, total: sum(own), parts: STATES.map((state) => ({ state, count: sum(own, state) })) }
  }).sort((a, b) => b.total - a.total)
  const max = groups[0].total

  return (
    <section className="panel p-5 sm:p-6">
      <h2 className="text-xl font-semibold">Complaints by category</h2>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted" aria-label="Colours">
        {STATES.map((s) => <li key={s} className="flex items-center gap-1.5"><span className="size-3 rounded-sm" style={{ background: STATE_COLOR[s] }} aria-hidden />{STATE_LABEL[s]}</li>)}
      </ul>
      <ul className="mt-5 space-y-4">
        {groups.map((group, row) => (
          <li key={group.id}>
            <p className="mb-1 text-sm font-semibold">{group.name}</p>
            <div className="flex items-center gap-2">
              <motion.div className="flex h-5 origin-left gap-0.5" style={{ width: `${(group.total / max) * 90}%` }}
                initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 0.6, delay: row * 0.06, ease: [0.2, 0.7, 0.2, 1] }}>
                {group.parts.filter((p) => p.count).map((part) => (
                  <Link key={part.state} to={`/app/complaints?category=${group.id}&state=${part.state}`} aria-label={`${group.name}, ${STATE_LABEL[part.state]}: ${part.count}`}
                    className="group/bar relative min-w-2 transition-opacity last:rounded-r hover:opacity-85" style={{ flexGrow: part.count, background: STATE_COLOR[part.state] }}>
                    <span aria-hidden className="pointer-events-none absolute bottom-full left-0 z-10 mb-1.5 hidden whitespace-nowrap rounded-md bg-ink px-2.5 py-1.5 text-xs font-semibold text-bg group-hover/bar:block group-focus-visible/bar:block">{STATE_LABEL[part.state]}: {part.count}</span>
                  </Link>
                ))}
              </motion.div>
              <span className="text-sm font-semibold tabular-nums">{group.total}</span>
            </div>
          </li>
        ))}
      </ul>
      <details className="mt-5 text-sm">
        <summary className="min-h-11 content-center font-semibold text-brand">Show as a table</summary>
        <div className="overflow-x-auto">
          <table className="mt-1 w-full text-left tabular-nums">
            <thead className="text-muted"><tr><th scope="col" className="py-2 pr-3 font-semibold">Category</th>{STATES.map((s) => <th key={s} scope="col" className="px-2 py-2 text-right font-semibold">{STATE_LABEL[s]}</th>)}</tr></thead>
            <tbody>{groups.map((g) => <tr key={g.id} className="border-t border-line"><th scope="row" className="py-2 pr-3 font-semibold">{g.name}</th>{g.parts.map((p) => <td key={p.state} className="px-2 py-2 text-right">{p.count}</td>)}</tr>)}</tbody>
          </table>
        </div>
      </details>
    </section>
  )
}
