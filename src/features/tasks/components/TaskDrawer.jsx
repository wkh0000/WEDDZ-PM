import { useEffect, useRef, useState } from 'react'
import { Archive, ArchiveRestore, Check, ChevronDown, Paperclip, Tags, Trash2, Undo2, X } from 'lucide-react'
import Avatar from '@/components/ui/Avatar'
import Button, { IconButton } from '@/components/ui/Button'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import DateField from '@/components/ui/DateField'
import Drawer from '@/components/ui/Drawer'
import DropdownMenu, { RowMenu } from '@/components/ui/DropdownMenu'
import { LoadError } from '@/components/ui/EmptyState'
import Select from '@/components/ui/Select'
import Spinner from '@/components/ui/Spinner'
import Status from '@/components/ui/Status'
import { useAuth } from '@/context/AuthContext'
import { useToast } from '@/context/ToastContext'
import { useLoad } from '@/hooks/useLoad'
import { formatBytes, formatDateTime } from '@/lib/format'
import { openFile } from '@/lib/openFile'
import { say } from '@/lib/errors'
import { cn } from '@/lib/cn'
import { addCheck, addComment, addFile, deleteCheck, deleteComment, deleteFile, fileUrl, loadTask, setCheck } from '../api'
import { historyWords, PRIORITIES } from '../lib/words'
import PeoplePicker from './PeoplePicker'
import { LabelTag } from './Priority'

/** One task with everything that belongs to it. Changes are saved as they are made. */
export default function TaskDrawer({ task, onClose, ...rest }) {
  // The text fields hand over what is still unsaved when the drawer closes, however it closes.
  const flush = useRef(new Set())
  const close = () => { for (const save of flush.current) save(); onClose() }
  return (
    <Drawer
      open={!!task} onClose={close} width="lg" title={task && (task.archived_at ? 'Archived task' : 'Task')}
      actions={task && <RowMenu items={[
        { label: task.archived_at ? 'Bring back' : 'Archive', icon: task.archived_at ? ArchiveRestore : Archive, onClick: () => rest.onChange(task, { archived_at: task.archived_at ? null : new Date().toISOString() }) },
        { label: 'Delete…', icon: Trash2, danger: true, onClick: () => rest.onDelete(task) }
      ]} />}
    >
      {task && <Body key={task.id} task={task} flush={flush} {...rest} />}
    </Drawer>
  )
}

/** Text that is saved when you leave it, press Enter (one line) or close the drawer. */
function Text({ value, onSave, flush, label, needed, className, placeholder, lines }) {
  const [text, setText] = useState(value ?? '')
  const now = useRef({}); now.current = { text, value, onSave }
  // Somebody else changed it: take that over, unless you are in the middle of your own words.
  const was = useRef(value ?? '')
  useEffect(() => { const before = was.current; was.current = value ?? ''; setText(t => (t === before ? value ?? '' : t)) }, [value])
  const save = useRef(() => { const { text, value, onSave } = now.current, t = text.trim(); if (t !== (value ?? '').trim() && (t || !needed)) onSave(t) }).current
  useEffect(() => { const all = flush.current; all.add(save); return () => all.delete(save) }, [flush, save])
  return (
    <textarea
      aria-label={label} rows={lines ?? 1} value={text} placeholder={placeholder} onChange={e => setText(e.target.value)} onBlur={() => { if (needed && !text.trim()) setText(value ?? ''); else save() }}
      onKeyDown={e => { if (e.key === 'Enter' && !lines) { e.preventDefault(); e.currentTarget.blur() } }}
      className={cn('block w-full resize-none rounded border border-transparent bg-transparent outline-none transition-colors [field-sizing:content] hover:border-line focus:border-accent', className)}
    />
  )
}

function Body({ task: t, columns, people, labels, flush, onChange, onPeople, onLabel, onMove, onLabels }) {
  const { profile } = useAuth()
  const toast = useToast()
  const { data, error, set, reload } = useLoad(`task:${t.id}`, () => loadTask(t.id))
  const [asking, setAsking] = useState(null)
  const [busy, setBusy] = useState(false)
  const [history, setHistory] = useState(false)
  const done = !!t.completed_at
  // The board behind shows how many there are.
  const put = (key, list) => { set(d => ({ ...d, [key]: list })); onChange(t, null, key === 'checklist' ? { checklist_total: list.length, checklist_done: list.filter(i => i.done).length } : { [key === 'comments' ? 'comment_count' : 'attachment_count']: list.length }) }
  const attempt = async (work, failed) => { try { await work() } catch (err) { toast.error(say(err, failed)); reload() } }
  async function sure() {
    setBusy(true)
    const { kind, it } = asking
    await attempt(async () => {
      if (kind === 'file') { await deleteFile(it); put('files', data.files.filter(f => f.id !== it.id)) } else { await deleteComment(it.id); put('comments', data.comments.filter(c => c.id !== it.id)) }
    }, 'It was not deleted.')
    setBusy(false); setAsking(null)
  }

  return (
    <div className="space-y-7 px-5 pb-8 pt-4">
      <div>
        <Text label="Title" needed value={t.title} flush={flush} onSave={title => onChange(t, { title })} className="wide -mx-2 w-[calc(100%+16px)] px-2 py-1 text-xl font-semibold" />
        <div className="mt-2 flex flex-wrap items-center gap-2">
          {done
            ? <><Status mark="done" tone="good">Done</Status><Button size="sm" variant="quiet" leftIcon={<Undo2 className="h-4 w-4" />} onClick={() => onChange(t, { completed_at: null })}>Not done after all</Button></>
            : <Button size="sm" leftIcon={<Check className="h-4 w-4" />} onClick={() => onChange(t, { completed_at: new Date().toISOString() })}>Mark as done</Button>}
        </div>
      </div>

      <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
        <Select label="Column" value={t.column_id} onChange={e => onMove(t, e.target.value)} options={columns.map(c => ({ value: c.id, label: c.name }))} />
        <div><div className="mb-1 text-sm font-medium">Who does it</div><PeoplePicker value={t.assignees} people={people} onChange={v => onPeople(t, v)} /></div>
        <Select label="Priority" value={t.priority} onChange={e => onChange(t, { priority: e.target.value })} options={PRIORITIES} />
        <DateField label="Due" value={t.due_date ?? ''} onChange={e => onChange(t, { due_date: e.target.value || null })} placeholder="No day yet" />
        <div className="sm:col-span-2">
          <div className="mb-1 text-sm font-medium">Labels</div>
          <DropdownMenu
            align="left" width={232} block
            trigger={<button type="button" className="field field-h flex min-h-10 flex-wrap items-center gap-x-4 gap-y-1 px-3 py-1.5 text-left">{t.labels.length ? t.labels.map(l => <LabelTag key={l.id} label={l} className="text-base text-ink" />) : <span className="text-soft">None</span>}<ChevronDown className="ml-auto h-4 w-4 text-soft" aria-hidden="true" /></button>}
            items={[
              ...labels.map(l => { const on = t.labels.some(x => x.id === l.id); return { label: l.name, keep: true, checked: on, picture: <i className="h-2.5 w-2.5 rounded-[2px]" style={{ background: l.color }} />, onClick: () => onLabel(t, l, !on) } }),
              labels.length > 0 && { separator: true }, { label: labels.length ? 'Change the labels…' : 'Make a label…', icon: Tags, onClick: onLabels }
            ]}
          />
        </div>
      </div>

      <section aria-label="Description">
        <h3 className="mb-1 text-sm font-medium">Description</h3>
        <Text label="Description" lines={3} value={t.description ?? ''} flush={flush} onSave={description => onChange(t, { description: description || null })} placeholder="What does somebody need to know to do this?" className="border-line px-3 py-2 hover:border-edge" />
      </section>

      {error && !data ? <LoadError error={error} onRetry={reload} what="the rest of this task" className="py-6" /> : !data ? <div className="flex justify-center py-6 text-soft"><Spinner /></div> : <>
        <Checklist list={data.checklist} taskId={t.id} put={l => put('checklist', l)} attempt={attempt} />
        <Files list={data.files} taskId={t.id} put={l => put('files', l)} attempt={attempt} onRemove={it => setAsking({ kind: 'file', it })} />
        <Comments list={data.comments} me={profile} taskId={t.id} put={l => put('comments', l)} attempt={attempt} onRemove={it => setAsking({ kind: 'comment', it })} />
        <section>
          <button type="button" aria-expanded={history} onClick={() => { setHistory(h => !h); if (!history) reload() }} className="btn -ml-2 h-8 px-2 text-sm text-soft hover:bg-well hover:text-ink">History<ChevronDown className={cn('h-4 w-4 transition-transform duration-200 motion-reduce:transition-none', history && 'rotate-180')} aria-hidden="true" /></button>
          {history && <ol className="mt-1 space-y-1.5 text-sm">{data.history.map(h => <li key={h.id} className="flex flex-wrap gap-x-2"><span><span className="font-medium">{h.actor?.full_name ?? 'Somebody who left'}</span> {historyWords(h, { people, columns })}</span><time dateTime={h.created_at} className="num text-soft">{formatDateTime(h.created_at)}</time></li>)}</ol>}
        </section>
      </>}
      <ConfirmDialog
        open={!!asking} onClose={() => setAsking(null)} onConfirm={sure} loading={busy} confirmLabel={asking?.kind === 'file' ? 'Delete file' : 'Delete comment'}
        title={asking?.kind === 'file' ? `Delete ${asking.it.file_name}?` : 'Delete your comment?'} description="This cannot be undone."
      />
    </div>
  )
}

function Checklist({ list, taskId, put, attempt }) {
  const [text, setText] = useState('')
  const done = list.filter(i => i.done).length
  function add(e) {
    e.preventDefault()
    const body = text.trim()
    if (body) attempt(async () => { put([...list, await addCheck(taskId, body, list)]); setText('') }, 'It was not added.')
  }
  return (
    <section aria-label="Checklist">
      <h3 className="mb-1 flex items-baseline gap-2 text-sm font-medium">Checklist{list.length > 0 && <span className="num font-normal text-soft">{done} of {list.length}</span>}</h3>
      <ul>
        {list.map(i => (
          <li key={i.id} className="group flex items-start gap-1">
            <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-2.5 py-1.5"><input type="checkbox" className="tick mt-px" checked={i.done} onChange={() => { put(list.map(x => (x.id === i.id ? { ...x, done: !x.done } : x))); attempt(() => setCheck(i.id, !i.done), 'It was not saved.') }} /><span className={cn('min-w-0 break-words', i.done && 'text-soft')}>{i.body}</span></label>
            <IconButton icon={X} size="sm" label={`Take “${i.body}” off the list`} className="mt-0.5 opacity-0 focus-visible:opacity-100 group-hover:opacity-100 [@media(pointer:coarse)]:opacity-100" onClick={() => { put(list.filter(x => x.id !== i.id)); attempt(() => deleteCheck(i.id), 'It was not removed.') }} />
          </li>
        ))}
      </ul>
      <form onSubmit={add} className="mt-1 flex gap-2"><input value={text} onChange={e => setText(e.target.value)} aria-label="Next step" placeholder="Next step" className="field field-h h-9 px-3" /><Button type="submit" variant="subtle" disabled={!text.trim()}>Add</Button></form>
    </section>
  )
}

function Files({ list, taskId, put, attempt, onRemove }) {
  const input = useRef(null), toast = useToast()
  const [busy, setBusy] = useState(false)
  async function add(files) {
    setBusy(true)
    let all = list
    for (const f of files) {
      if (f.size > 10 * 1024 * 1024) toast.error(`“${f.name}” is ${formatBytes(f.size)}. The most is 10 MB.`)
      else await attempt(async () => { all = [...all, await addFile(taskId, f)]; put(all) }, `“${f.name}” was not added.`)
    }
    setBusy(false)
  }
  return (
    <section aria-label="Files" onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); add([...e.dataTransfer.files]) }}>
      <div className="flex items-center justify-between"><h3 className="text-sm font-medium">Files</h3><Button size="sm" variant="ghost" loading={busy} leftIcon={<Paperclip className="h-4 w-4" />} onClick={() => input.current.click()}>Add a file</Button></div>
      <input ref={input} type="file" multiple className="sr-only" tabIndex={-1} aria-label="Files to add" onChange={e => { add([...e.target.files]); e.target.value = '' }} />
      {list.length > 0 && (
        <ul className="mt-1 divide-y divide-line border-y border-line">
          {list.map(f => (
            <li key={f.id} className="flex items-center gap-3 py-1">
              <button type="button" className="min-w-0 flex-1 truncate rounded text-left text-link hover:underline" onClick={() => attempt(() => openFile(() => fileUrl(f.storage_path)), 'The file did not open.')}>{f.file_name}</button>
              <span className="num text-sm text-soft">{formatBytes(f.size_bytes)}</span>
              <IconButton icon={Trash2} label={`Delete ${f.file_name}`} onClick={() => onRemove(f)} />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function Comments({ list, me, taskId, put, attempt, onRemove }) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  async function send(e) {
    e.preventDefault()
    if (!text.trim() || busy) return
    setBusy(true)
    await attempt(async () => { put([...list, await addComment(taskId, text.trim())]); setText('') }, 'The comment was not sent.')
    setBusy(false)
  }
  return (
    <section aria-label="Comments">
      <h3 className="mb-2 text-sm font-medium">Comments</h3>
      <ol className="space-y-4">
        {list.map(c => (
          <li key={c.id} className="flex gap-3">
            <Avatar name={c.author?.full_name} src={c.author?.avatar_url} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="text-sm"><span className="font-semibold">{c.author ? c.author.full_name || 'No name yet' : 'Somebody who left'}</span> <time dateTime={c.created_at} className="num ml-1 text-soft">{formatDateTime(c.created_at)}</time></p>
              <p className="mt-0.5 whitespace-pre-wrap">{c.body}</p>
            </div>
            {c.author_id === me?.id && <IconButton icon={Trash2} size="sm" label="Delete your comment" onClick={() => onRemove(c)} />}
          </li>
        ))}
      </ol>
      <form onSubmit={send} className={cn(list.length > 0 && 'mt-4')}>
        <textarea value={text} onChange={e => setText(e.target.value)} rows={2} aria-label="Your comment" placeholder="Write a comment" onKeyDown={e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) send(e) }} className="field block resize-y px-3 py-2 [field-sizing:content]" />
        {text.trim() && <Button type="submit" size="sm" className="mt-2" loading={busy}>Send</Button>}
      </form>
    </section>
  )
}
