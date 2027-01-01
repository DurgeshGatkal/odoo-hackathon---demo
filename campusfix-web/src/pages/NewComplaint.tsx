import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Button, buttonClass, ErrorState, errorText, Field, PriorityMark, useToast } from '../components/ui'
import { createComplaint, listCategories } from '../lib/api'
import { useTitle } from '../lib/hooks'
import type { Priority } from '../lib/types'

const EMPTY = { subject: '', category: '', location: '', description: '', priority: '1' as Priority }
type Errors = Partial<Record<keyof typeof EMPTY, string>>

function validate(form: typeof EMPTY): Errors {
  const errors: Errors = {}
  if (form.subject.trim().length < 5) errors.subject = 'Write at least 5 characters.'
  if (!form.category) errors.category = 'Choose a category.'
  if (!form.location.trim()) errors.location = 'Say where the problem is.'
  if (!form.description.trim()) errors.description = 'Describe the problem.'
  return errors
}

export function NewComplaint() {
  useTitle('Report a problem')
  const navigate = useNavigate()
  const toast = useToast()
  const queryClient = useQueryClient()
  const formRef = useRef<HTMLFormElement>(null)
  const [form, setForm] = useState(EMPTY)
  const [errors, setErrors] = useState<Errors>({})
  const categories = useQuery({ queryKey: ['categories'], queryFn: listCategories })
  const create = useMutation({
    mutationFn: () => createComplaint({
      subject: form.subject.trim(), description: form.description.trim(), location: form.location.trim(),
      category_id: Number(form.category), priority: form.priority,
    }),
    onSuccess: (id) => {
      void queryClient.invalidateQueries()
      toast('Complaint sent')
      navigate(`/app/complaints/${id}`, { replace: true })
    },
  })

  const set = (key: keyof typeof EMPTY, value: string) => {
    setForm((old) => ({ ...old, [key]: value }))
    setErrors((old) => ({ ...old, [key]: undefined }))
  }
  const submit = (event: FormEvent) => {
    event.preventDefault()
    const found = validate(form)
    setErrors(found)
    const first = Object.keys(found)[0]
    if (first) formRef.current?.querySelector<HTMLElement>(`[name=${first}]`)?.focus()
    else create.mutate()
  }

  return (
    <div className="max-w-2xl">
      <h1 className="text-3xl font-bold tracking-tight">Report a problem</h1>
      <p className="mt-1 text-muted">Clear details help staff fix it on the first visit.</p>
      {categories.isError && <div className="mt-5"><ErrorState error={categories.error} retry={() => void categories.refetch()} /></div>}
      <form ref={formRef} onSubmit={submit} noValidate className="panel mt-6 space-y-5 p-5 sm:p-7">
        <Field label="What is wrong?" error={errors.subject}>
          {(p) => <input {...p} name="subject" className="field" maxLength={120} placeholder="Ceiling fan does not start" value={form.subject} onChange={(e) => set('subject', e.target.value)} />}
        </Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Category" error={errors.category}>
            {(p) => (
              <select {...p} name="category" className="field" disabled={categories.isPending} value={form.category} onChange={(e) => set('category', e.target.value)}>
                <option value="">{categories.isPending ? 'Loading…' : 'Choose one'}</option>
                {categories.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            )}
          </Field>
          <Field label="Where is it?" error={errors.location}>
            {(p) => <input {...p} name="location" className="field" maxLength={120} placeholder="Block B, Room 101" value={form.location} onChange={(e) => set('location', e.target.value)} />}
          </Field>
        </div>
        <Field label="Details" error={errors.description} hint="When did it start? Is anyone at risk?">
          {(p) => <textarea {...p} name="description" rows={5} className="field" value={form.description} onChange={(e) => set('description', e.target.value)} />}
        </Field>
        <fieldset>
          <legend className="mb-1.5 text-sm font-semibold">How urgent is it?</legend>
          <div className="grid grid-cols-3 gap-2">
            {(['0', '1', '2'] as Priority[]).map((value) => (
              <label key={value} className="flex min-h-12 cursor-pointer items-center justify-center rounded-md border border-field transition-colors has-checked:border-brand has-checked:bg-brand-soft has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand">
                <input type="radio" name="priority" value={value} checked={form.priority === value} onChange={() => set('priority', value)} className="sr-only" />
                <PriorityMark priority={value} />
              </label>
            ))}
          </div>
        </fieldset>
        {create.isError && <p role="alert" className="rounded-md bg-danger-soft px-3 py-2.5 text-sm font-semibold text-danger">{errorText(create.error)}</p>}
        <div className="flex flex-wrap gap-3">
          <Button type="submit" busy={create.isPending}>Send complaint</Button>
          <Link to="/app/complaints" className={buttonClass('secondary')}>Cancel</Link>
        </div>
      </form>
    </div>
  )
}
