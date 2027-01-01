import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Play } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { assignComplaint, listStaff, resolveComplaint, startComplaint } from '../lib/api'
import type { Complaint, Role } from '../lib/types'
import { Button, ErrorState, errorText, Field, useToast } from './ui'

function useAction(run: () => Promise<unknown>, message: string) {
  const queryClient = useQueryClient()
  const toast = useToast()
  return useMutation({
    mutationFn: run,
    onSuccess: () => toast(message),
    // Also refresh after a refusal: someone else may have moved it already
    onSettled: () => queryClient.invalidateQueries(),
  })
}

function Panel({ title, error, children }: { title: string; error: unknown; children: ReactNode }) {
  return (
    <section className="panel border-l-4 border-l-brand p-5">
      <h2 className="text-lg font-semibold">{title}</h2>
      <div className="mt-3 space-y-3">{children}</div>
      {error != null && <p role="alert" className="mt-3 rounded-md bg-danger-soft px-3 py-2.5 text-sm font-semibold text-danger">{errorText(error)}</p>}
    </section>
  )
}

/** The next step this person can take. Odoo checks the permission again. */
export function ComplaintActions({ complaint, role }: { complaint: Complaint; role: Role }) {
  if (role === 'student' || complaint.state === 'resolved') return null
  return (
    <>
      {complaint.state === 'assigned' && <Start complaint={complaint} />}
      {complaint.state === 'in_progress' && <Resolve complaint={complaint} />}
      {role === 'admin' && <Assign complaint={complaint} />}
    </>
  )
}

function Assign({ complaint }: { complaint: Complaint }) {
  const current = complaint.assigned_to ? String(complaint.assigned_to[0]) : ''
  const [picked, setPicked] = useState(current)
  const staff = useQuery({ queryKey: ['staff'], queryFn: listStaff })
  const isNew = complaint.state === 'new'
  const action = useAction(() => assignComplaint(complaint, Number(picked)), isNew ? 'Complaint assigned' : 'Staff member changed')
  return (
    <Panel title={isNew ? 'Assign this complaint' : 'Change staff member'} error={action.error}>
      {staff.isError ? <ErrorState error={staff.error} retry={() => void staff.refetch()} /> : (
        <Field label="Staff member" hint={staff.data?.length === 0 ? 'No one has the Staff role in Odoo yet.' : undefined}>
          {(p) => (
            <select {...p} className="field" disabled={staff.isPending} value={picked} onChange={(e) => setPicked(e.target.value)}>
              <option value="">{staff.isPending ? 'Loading…' : 'Choose a person'}</option>
              {staff.data?.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          )}
        </Field>
      )}
      <Button variant={isNew ? 'primary' : 'secondary'} className="w-full" busy={action.isPending} disabled={!picked || (!isNew && picked === current)} onClick={() => action.mutate()}>
        {isNew ? 'Assign' : 'Change'}
      </Button>
    </Panel>
  )
}

function Start({ complaint }: { complaint: Complaint }) {
  const action = useAction(() => startComplaint(complaint.id), 'Work started')
  return (
    <Panel title="Ready to start?" error={action.error}>
      <p className="text-muted">The student will see that work is in progress.</p>
      <Button className="w-full" busy={action.isPending} onClick={() => action.mutate()}><Play className="size-4" aria-hidden />Start work</Button>
    </Panel>
  )
}

function Resolve({ complaint }: { complaint: Complaint }) {
  const [note, setNote] = useState(complaint.resolution_note || '')
  const action = useAction(() => resolveComplaint(complaint.id, note.trim()), 'Complaint resolved')
  return (
    <Panel title="Finish the work" error={action.error}>
      <Field label="What did you fix?" hint="Anyone can read this note once the complaint is resolved.">
        {(p) => <textarea {...p} rows={4} className="field" value={note} onChange={(e) => setNote(e.target.value)} />}
      </Field>
      <Button className="w-full" busy={action.isPending} disabled={!note.trim()} onClick={() => action.mutate()}>Mark as resolved</Button>
    </Panel>
  )
}
