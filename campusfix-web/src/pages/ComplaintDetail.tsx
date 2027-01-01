import { useQuery } from '@tanstack/react-query'
import { ArrowLeft } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Comments } from '../components/Comments'
import { ComplaintActions } from '../components/ComplaintActions'
import { Timeline } from '../components/Timeline'
import { ErrorState, PriorityMark, Skeleton, StatusBadge } from '../components/ui'
import { getComplaint } from '../lib/api'
import { useUser } from '../lib/auth'
import { linkName } from '../lib/format'
import { useTitle } from '../lib/hooks'
import { NotFound } from './NotFound'

export function ComplaintDetail() {
  const { id = '' } = useParams()
  return /^\d{1,9}$/.test(id) ? <Detail key={id} id={Number(id)} /> : <NotFound />
}

function Detail({ id }: { id: number }) {
  const role = useUser().role!
  const query = useQuery({ queryKey: ['complaint', id], queryFn: () => getComplaint(id), refetchInterval: 30_000 })
  const item = query.data
  useTitle(item ? `${item.name} ${item.subject}` : 'Complaint')

  if (query.isPending) return <Skeleton rows={3} className="h-36" />
  if (query.isError && !item) return <ErrorState error={query.error} retry={() => void query.refetch()} />
  if (!item) return <NotFound />

  return (
    <>
      <Link to="/app/complaints" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-brand hover:underline"><ArrowLeft className="size-4" aria-hidden />All complaints</Link>
      <div className="mt-1 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-muted">{item.name}</p>
          <h1 className="break-words text-3xl font-bold tracking-tight">{item.subject}</h1>
        </div>
        <StatusBadge state={item.state} />
      </div>

      <div className="mt-6 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-5">
          <section className="panel p-5 sm:p-6"><h2 className="sr-only">Progress</h2><Timeline complaint={item} /></section>
          <section className="panel p-5 sm:p-6">
            <h2 className="text-xl font-semibold">Details</h2>
            <p className="mt-2 whitespace-pre-line break-words">{item.description}</p>
            {item.resolution_note && (
              <div className="mt-5 border-t border-line pt-5">
                <h3 className="font-semibold">What was fixed</h3>
                <p className="mt-1 whitespace-pre-line break-words">{item.resolution_note}</p>
              </div>
            )}
          </section>
          <div className="hidden lg:block"><Comments complaintId={id} /></div>
        </div>
        <aside className="min-w-0 space-y-5">
          {/* The key resets the form when the complaint moves on */}
          <ComplaintActions key={`${item.state}-${item.assigned_to && item.assigned_to[0]}`} complaint={item} role={role} />
          <dl className="panel divide-y divide-line px-5">
            <Fact label="Location">{item.location}</Fact>
            <Fact label="Category">{linkName(item.category_id)}</Fact>
            <Fact label="Priority"><PriorityMark priority={item.priority} /></Fact>
            <Fact label="Reported by">{linkName(item.requester_id)}</Fact>
            <Fact label="Assigned to">{linkName(item.assigned_to, 'No one yet')}</Fact>
          </dl>
        </aside>
        <div className="min-w-0 lg:hidden"><Comments complaintId={id} /></div>
      </div>
    </>
  )
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-4 py-3 text-sm">
      <dt className="text-muted">{label}</dt><dd className="min-w-0 break-words text-right font-semibold">{children}</dd>
    </div>
  )
}
