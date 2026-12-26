import { useState } from 'react'
import Avatar from '@/components/ui/Avatar'
import Button from '@/components/ui/Button'
import EmptyState, { LoadError } from '@/components/ui/EmptyState'
import { TableBones } from '@/components/ui/Table'
import Textarea from '@/components/ui/Textarea'
import { useToast } from '@/context/ToastContext'
import { useLoad } from '@/hooks/useLoad'
import { formatDateTime } from '@/lib/format'
import { say } from '@/lib/errors'
import { addProjectUpdate, listProjectUpdates } from '../api'

/** What happened in the project, newest first. Entries stay as they were written. */
export default function ProjectUpdatesLog({ projectId }) {
  const toast = useToast()
  const { data: updates, error, loading, reload } = useLoad(`updates:${projectId}`, () => listProjectUpdates(projectId))
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)

  async function post(e) {
    e.preventDefault()
    if (!text.trim() || busy) return
    setBusy(true)
    try { await addProjectUpdate(projectId, text.trim()); setText(''); await reload() }
    catch (err) { toast.error(say(err, 'The update was not posted.')) }
    finally { setBusy(false) }
  }

  return (
    <div className="max-w-2xl">
      <form onSubmit={post} className="mb-7">
        <Textarea
          label="What is new?" placeholder="Branch 4 is live. Branch 5 needs a second power point." value={text} onChange={e => setText(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) post(e) }}
        />
        <div className="mt-2 flex items-center gap-3">
          <Button type="submit" disabled={!text.trim()} loading={busy}>Post update</Button>
          <span className="text-sm text-soft">Your team sees it. It cannot be changed afterwards.</span>
        </div>
      </form>
      {error && !updates ? <LoadError error={error} onRetry={reload} what="the updates" />
        : loading ? <TableBones cols={1} rows={3} />
        : !updates.length ? <EmptyState title="No updates yet" description="Write down what changed, so nobody has to ask." className="py-8" />
        : (
          <ol className="space-y-6">
            {updates.map(u => (
              <li key={u.id} className="flex gap-3">
                <Avatar name={u.author?.full_name} src={u.author?.avatar_url} size="sm" />
                <div className="min-w-0">
                  <p className="text-sm"><span className="font-semibold">{u.author ? u.author.full_name || 'No name yet' : 'Somebody who left'}</span> <time dateTime={u.created_at} className="num ml-1.5 text-soft">{formatDateTime(u.created_at)}</time></p>
                  <p className="mt-1 whitespace-pre-wrap">{u.body}</p>
                </div>
              </li>
            ))}
          </ol>
        )}
    </div>
  )
}
