import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Send } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { addComment, listComments } from '../lib/api'
import { htmlToText, linkName, timeAgo } from '../lib/format'
import { Button, ErrorState, errorText, Rise, Skeleton } from './ui'

export function Comments({ complaintId }: { complaintId: number }) {
  const [text, setText] = useState('')
  const queryClient = useQueryClient()
  const key = ['comments', complaintId]
  const comments = useQuery({ queryKey: key, queryFn: () => listComments(complaintId), refetchInterval: 15_000 })
  const send = useMutation({
    mutationFn: () => addComment(complaintId, text.trim()),
    onSuccess: () => { setText(''); return queryClient.invalidateQueries({ queryKey: key }) },
  })
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (text.trim()) send.mutate()
  }
  return (
    <section className="panel p-5 sm:p-6">
      <h2 className="text-xl font-semibold">Comments</h2>
      <div className="mt-4">
        {comments.isPending ? <Skeleton rows={2} className="h-12" /> : comments.isError && !comments.data ? <ErrorState error={comments.error} retry={() => void comments.refetch()} /> : comments.data!.length === 0 ? (
          <p className="text-muted">No comments yet. Ask a question or add a detail.</p>
        ) : (
          <ul className="space-y-4">
            {comments.data!.map((comment) => (
              <li key={comment.id}>
                <Rise>
                  <p className="text-sm"><span className="font-semibold">{linkName(comment.author_id, 'Unknown')}</span> <span className="text-muted">{timeAgo(comment.date)}</span></p>
                  <p className="mt-0.5 whitespace-pre-line break-words">{htmlToText(comment.body)}</p>
                </Rise>
              </li>
            ))}
          </ul>
        )}
      </div>
      <form onSubmit={submit} className="mt-5 flex flex-col gap-2 sm:flex-row sm:items-end">
        <textarea aria-label="Write a comment" placeholder="Write a comment" rows={2} className="field flex-1" value={text} onChange={(e) => setText(e.target.value)} />
        <Button type="submit" variant="secondary" busy={send.isPending} disabled={!text.trim()}><Send className="size-4" aria-hidden />Send</Button>
      </form>
      {send.isError && <p role="alert" className="mt-2 text-sm font-semibold text-danger">{errorText(send.error)}</p>}
    </section>
  )
}
