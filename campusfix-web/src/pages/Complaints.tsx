import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { MapPin, Plus, Search } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Button, buttonClass, EmptyState, ErrorState, PriorityMark, Rise, Skeleton, StatusBadge } from '../components/ui'
import { listCategories, listComplaints } from '../lib/api'
import { useUser } from '../lib/auth'
import { linkName, timeAgo } from '../lib/format'
import { useDebounced, useTitle } from '../lib/hooks'
import { PRIORITY_LABEL, STATE_LABEL, STATES, type Complaint, type Role } from '../lib/types'

const PAGE = 20
const TITLE: Record<Role, string> = { student: 'My complaints', staff: 'Assigned to me', admin: 'All complaints' }
const TABS = [['', 'All'], ['open', 'Open'], ...STATES.map((s) => [s, STATE_LABEL[s]])]

export function Complaints() {
  const role = useUser().role!
  useTitle(TITLE[role])
  const [params, setParams] = useSearchParams()
  const [text, setText] = useState(params.get('q') ?? '')
  const [limit, setLimit] = useState(PAGE)
  const q = useDebounced(text)
  const filters = { state: params.get('state') ?? '', category: params.get('category') ?? '', priority: params.get('priority') ?? '', q }

  const setFilter = (key: string, value: string) => {
    setLimit(PAGE)
    setParams((old) => {
      const next = new URLSearchParams(old)
      if (value) next.set(key, value)
      else next.delete(key)
      return next
    }, { replace: true })
  }
  useEffect(() => {
    if (q !== (params.get('q') ?? '')) setFilter('q', q)
    // Only typing should update the address
  }, [q])

  const categories = useQuery({ queryKey: ['categories'], queryFn: listCategories })
  const list = useQuery({
    queryKey: ['complaints', filters, limit],
    queryFn: () => listComplaints(filters, limit),
    placeholderData: keepPreviousData,
  })
  const filtered = Object.values(filters).some(Boolean)
  const canReport = role !== 'staff'
  const reset = () => { setText(''); setLimit(PAGE); setParams({}, { replace: true }) }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold tracking-tight">{TITLE[role]}</h1>
        {canReport && <Link to="/app/complaints/new" className={buttonClass()}><Plus className="size-4" aria-hidden />Report a problem</Link>}
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-[1fr_auto_auto]">
        <div className="relative col-span-2 sm:col-span-1">
          <Search className="pointer-events-none absolute left-3 top-3.5 size-4 text-muted" aria-hidden />
          <input type="search" aria-label="Search complaints" placeholder="Subject, place or reference" className="field pl-9" value={text} onChange={(e) => { setText(e.target.value); setLimit(PAGE) }} />
        </div>
        <select aria-label="Category" className="field sm:w-44" value={filters.category} onChange={(e) => setFilter('category', e.target.value)}>
          <option value="">All categories</option>
          {categories.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select aria-label="Priority" className="field sm:w-40" value={filters.priority} onChange={(e) => setFilter('priority', e.target.value)}>
          <option value="">Any priority</option>
          {Object.entries(PRIORITY_LABEL).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </div>

      <div role="group" aria-label="Status" className="-mx-4 mt-3 flex gap-1 overflow-x-auto px-4 py-1 sm:mx-0 sm:px-0">
        {TABS.map(([value, label]) => (
          <button key={value} type="button" aria-pressed={filters.state === value} onClick={() => setFilter('state', value)}
            className="min-h-11 shrink-0 rounded-md px-3.5 text-sm font-semibold text-muted transition-colors hover:text-ink aria-pressed:bg-ink aria-pressed:text-bg">
            {label}
          </button>
        ))}
      </div>

      <div className="mt-4" aria-busy={list.isFetching}>
        {list.isPending ? <Skeleton /> : list.isError ? <ErrorState error={list.error} retry={() => void list.refetch()} /> : list.data.total === 0 ? (
          filtered
            ? <EmptyState title="No matches" action={<Button variant="secondary" onClick={reset}>Clear filters</Button>}>No complaint fits this search and these filters.</EmptyState>
            : canReport
              ? <EmptyState title="Nothing reported yet" action={<Link to="/app/complaints/new" className={buttonClass()}>Report a problem</Link>}>When you report a problem, you can follow its progress here.</EmptyState>
              : <EmptyState title="No work assigned">Complaints appear here when an administrator assigns them to you.</EmptyState>
        ) : (
          <>
            <p role="status" className="mb-3 text-sm text-muted">{list.data.total === 1 ? '1 complaint' : `${list.data.total} complaints`}</p>
            <ul className="space-y-2.5">
              {list.data.items.map((item, i) => <li key={item.id}><Rise index={i % PAGE}><Row item={item} role={role} /></Rise></li>)}
            </ul>
            {list.data.items.length < list.data.total && (
              <div className="mt-5 text-center"><Button variant="secondary" busy={list.isFetching} onClick={() => setLimit(limit + PAGE)}>Show more</Button></div>
            )}
          </>
        )}
      </div>
    </>
  )
}

function Row({ item, role }: { item: Complaint; role: Role }) {
  const person = role === 'student' ? (item.assigned_to ? `With ${linkName(item.assigned_to)}` : 'Waiting for staff') : `From ${linkName(item.requester_id)}`
  return (
    <Link to={`/app/complaints/${item.id}`} className="panel group grid gap-x-6 gap-y-2 p-4 transition hover:border-brand sm:grid-cols-[1fr_auto] sm:items-center">
      <div className="min-w-0">
        <p className="break-words font-semibold group-hover:text-brand">{item.subject}</p>
        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
          <span>{item.name}</span><span>{linkName(item.category_id)}</span>
          <span className="inline-flex min-w-0 items-center gap-1"><MapPin className="size-3.5 shrink-0" aria-hidden /><span className="break-words">{item.location}</span></span>
          <span>{person}</span><span>{timeAgo(item.create_date)}</span>
        </p>
      </div>
      <div className="flex items-center gap-4"><PriorityMark priority={item.priority} /><StatusBadge state={item.state} /></div>
    </Link>
  )
}
