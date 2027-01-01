import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Button, ErrorState, errorText, Rise, Skeleton, useToast } from '../components/ui'
import { createCategory, deleteCategory, listCategories, renameCategory } from '../lib/api'
import { useTitle } from '../lib/hooks'
import type { Category } from '../lib/types'

function useSave<T>(run: (value: T) => Promise<unknown>, message: string, done?: () => void) {
  const queryClient = useQueryClient()
  const toast = useToast()
  return useMutation({
    mutationFn: run,
    onSuccess: () => { toast(message); done?.(); return queryClient.invalidateQueries() },
  })
}
const Problem = ({ error }: { error: unknown }) => error != null && <p role="alert" className="mt-2 text-sm font-semibold text-danger">{errorText(error)}</p>

export function Categories() {
  useTitle('Categories')
  const [name, setName] = useState('')
  const list = useQuery({ queryKey: ['categories'], queryFn: listCategories })
  const add = useSave(createCategory, 'Category added', () => setName(''))
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (name.trim()) add.mutate(name.trim())
  }
  return (
    <div className="max-w-2xl">
      <h1 className="text-3xl font-bold tracking-tight">Categories</h1>
      <p className="mt-1 text-muted">Students choose one of these when they report a problem.</p>
      <form onSubmit={submit} className="mt-6 flex gap-2">
        <input aria-label="New category name" placeholder="New category name" className="field flex-1" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
        <Button type="submit" busy={add.isPending} disabled={!name.trim()}><Plus className="size-4" aria-hidden />Add</Button>
      </form>
      <Problem error={add.error} />
      <div className="mt-5">
        {list.isPending ? <Skeleton className="h-14" /> : list.isError ? <ErrorState error={list.error} retry={() => void list.refetch()} /> : list.data.length === 0
          ? <p className="text-muted">No categories yet. Add the first one above.</p>
          : <ul className="panel divide-y divide-line">{list.data.map((c, i) => <li key={c.id} className="px-4 py-2"><Rise index={i}><Row category={c} /></Rise></li>)}</ul>}
      </div>
    </div>
  )
}

function Row({ category }: { category: Category }) {
  const [mode, setMode] = useState<'view' | 'edit' | 'delete'>('view')
  const [name, setName] = useState(category.name)
  const close = () => setMode('view')
  const rename = useSave((value: string) => renameCategory(category.id, value), 'Category renamed', close)
  const remove = useSave(() => deleteCategory(category.id), 'Category deleted')
  const submit = (event: FormEvent) => {
    event.preventDefault()
    const value = name.trim()
    if (!value) return
    if (value === category.name) close()
    else rename.mutate(value)
  }

  if (mode === 'edit') {
    return (
      <form onSubmit={submit}>
        <div className="flex flex-wrap gap-2">
          <input autoFocus aria-label={`New name for ${category.name}`} className="field min-w-40 flex-1" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') close() }} />
          <Button type="submit" busy={rename.isPending} disabled={!name.trim()}>Save</Button>
          <Button variant="secondary" onClick={close}>Cancel</Button>
        </div>
        <Problem error={rename.error} />
      </form>
    )
  }
  return (
    <div>
      <div className="flex min-h-11 flex-wrap items-center gap-1">
        <span className="min-w-0 flex-1 break-words font-semibold">{category.name}</span>
        {mode === 'delete' ? (
          <>
            <Button variant="danger" autoFocus busy={remove.isPending} onClick={() => remove.mutate(undefined)}>Delete {category.name}</Button>
            <Button variant="secondary" onClick={() => { remove.reset(); close() }}>Keep</Button>
          </>
        ) : (
          <>
            <button type="button" aria-label={`Rename ${category.name}`} className="grid size-11 place-items-center rounded-md text-muted hover:bg-sunken hover:text-ink" onClick={() => { setName(category.name); rename.reset(); setMode('edit') }}><Pencil className="size-4" aria-hidden /></button>
            <button type="button" aria-label={`Delete ${category.name}`} className="grid size-11 place-items-center rounded-md text-muted hover:bg-danger-soft hover:text-danger" onClick={() => setMode('delete')}><Trash2 className="size-4" aria-hidden /></button>
          </>
        )}
      </div>
      <Problem error={remove.error} />
    </div>
  )
}
