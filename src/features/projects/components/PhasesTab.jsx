import { useState } from 'react'
import { ArrowDown, ArrowUp, ChevronDown, Pencil, Plus, Trash2, X } from 'lucide-react'
import Button, { IconButton } from '@/components/ui/Button'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import { RowMenu } from '@/components/ui/DropdownMenu'
import EmptyState, { LoadError } from '@/components/ui/EmptyState'
import Money from '@/components/ui/Money'
import Status from '@/components/ui/Status'
import { TableBones } from '@/components/ui/Table'
import { useToast } from '@/context/ToastContext'
import { useLoad } from '@/hooks/useLoad'
import { count, formatSpan } from '@/lib/format'
import { say } from '@/lib/errors'
import { cn } from '@/lib/cn'
import { addDeliverable, deleteDeliverable, deletePhase, listProjectPhases, PHASE_STATUSES, reorderPhases, updateDeliverable } from '../api'
import PhaseFormModal from './PhaseFormModal'

export default function PhasesTab({ projectId }) {
  const toast = useToast()
  const { data: phases, error, loading, reload, set } = useLoad(`phases:${projectId}`, () => listProjectPhases(projectId))
  const [form, setForm] = useState(null)
  const [removing, setRemoving] = useState(null)
  const [busy, setBusy] = useState(false)
  const [open, setOpen] = useState(null) // the ids that are open; before anybody pressed: the phases under way

  if (error && !phases) return <LoadError error={error} onRetry={reload} what="the phases" />
  if (loading) return <TableBones cols={3} rows={3} />

  const isOpen = p => (open ? open.includes(p.id) : p.status === 'in_progress' || p.status === 'in_review')
  const toggle = p => setOpen(phases.filter(x => (x.id === p.id ? !isOpen(x) : isOpen(x))).map(x => x.id))
  const things = phases.flatMap(p => p.deliverables), done = things.filter(d => d.done).length
  const total = phases.reduce((s, p) => s + Number(p.amount ?? 0), 0)

  async function move(i, by) {
    const next = [...phases]
    next.splice(i + by, 0, ...next.splice(i, 1))
    set(next)
    try { await reorderPhases(next.map(p => p.id)) } catch (err) { toast.error(say(err, 'The order was not saved.')); reload() }
  }
  async function remove() {
    setBusy(true)
    try { await deletePhase(removing.id); toast.success('Phase deleted.'); set(all => all.filter(p => p.id !== removing.id)); setRemoving(null) }
    catch (err) { toast.error(say(err, 'The phase was not deleted.')) }
    finally { setBusy(false) }
  }

  return (
    <>
      {!phases.length ? (
        <EmptyState title="No phases yet" description="Split the work into parts with their own dates, payment and list of things to deliver." action={<Button onClick={() => setForm('new')}>Add phase</Button>} />
      ) : <>
        <div className="mb-2 flex flex-wrap items-center gap-x-5 gap-y-1">
          <p>{things.length ? <><strong className="num font-semibold">{done} of {things.length}</strong> things delivered</> : count(phases.length, 'phase')}</p>
          {total > 0 && <p className="text-soft">Payments: <Money value={total} className="text-ink" /></p>}
          <Button size="sm" variant="ghost" className="ml-auto" leftIcon={<Plus className="h-4 w-4" />} onClick={() => setForm('new')}>Add phase</Button>
        </div>
        <ol className="border-y border-line">
          {phases.map((p, i) => (
            <Phase
              key={p.id} phase={p} n={i + 1} open={isOpen(p)} onToggle={() => toggle(p)}
              onDeliverables={list => set(all => all.map(x => (x.id === p.id ? { ...x, deliverables: list } : x)))}
              menu={[
                { label: 'Edit', icon: Pencil, onClick: () => setForm(p) },
                i > 0 && { label: 'Move up', icon: ArrowUp, onClick: () => move(i, -1) },
                i < phases.length - 1 && { label: 'Move down', icon: ArrowDown, onClick: () => move(i, 1) },
                { label: 'Delete…', icon: Trash2, danger: true, onClick: () => setRemoving(p) }
              ]}
            />
          ))}
        </ol>
      </>}
      <PhaseFormModal open={!!form} onClose={() => setForm(null)} projectId={projectId} phase={form === 'new' ? null : form} onSaved={reload} />
      <ConfirmDialog
        open={!!removing} onClose={() => setRemoving(null)} onConfirm={remove} loading={busy} confirmLabel="Delete phase" title={`Delete “${removing?.name}”?`}
        description={removing?.deliverables.length ? `Its list of ${count(removing.deliverables.length, 'thing')} goes too. This cannot be undone.` : 'This cannot be undone.'}
      />
    </>
  )
}

function Phase({ phase: p, n, open, onToggle, onDeliverables, menu }) {
  const toast = useToast()
  const [text, setText] = useState('')
  const [adding, setAdding] = useState(false)
  const s = PHASE_STATUSES.find(x => x.value === p.status) ?? PHASE_STATUSES[0]
  const list = p.deliverables, done = list.filter(d => d.done).length

  /** Shows it at once and puts it back when the server says no. */
  async function change(next, save, failed) {
    onDeliverables(next)
    try { await save() } catch (err) { onDeliverables(list); toast.error(say(err, failed)) }
  }
  async function add(e) {
    e.preventDefault()
    if (!text.trim() || adding) return
    setAdding(true)
    try { onDeliverables([...list, await addDeliverable(p.id, text.trim())]); setText('') }
    catch (err) { toast.error(say(err, 'It was not added.')) }
    finally { setAdding(false) }
  }

  return (
    <li className="border-b border-line last:border-b-0">
      <div className="flex items-start gap-1 py-1">
        <h2 className="min-w-0 flex-1">
          <button type="button" aria-expanded={open} onClick={onToggle} className="group grid w-full select-text grid-cols-[1.75rem_minmax(0,1fr)_1.25rem] items-start gap-x-2 rounded py-2.5 pl-1 text-left sm:grid-cols-[1.75rem_minmax(0,1fr)_auto_1.25rem] sm:gap-x-4">
            <span className="wide num text-md font-semibold leading-5 text-soft">{n}</span>
            <span className="min-w-0">
              <span className="block font-semibold">{p.name}</span>
              <span className="mt-0.5 flex flex-wrap gap-x-4 text-sm text-soft">
                <Status mark={s.mark} tone={s.tone}>{s.label}</Status>
                {list.length > 0 && <span className="num">{done} of {list.length} delivered</span>}
                {formatSpan(p.start_date, p.end_date) && <span className="num">{formatSpan(p.start_date, p.end_date)}</span>}
              </span>
            </span>
            {p.amount != null && <span className="max-sm:order-last max-sm:col-start-2">{<Money value={p.amount} />}</span>}
            <ChevronDown className={cn('h-5 w-5 text-soft transition-transform duration-200 group-hover:text-ink motion-reduce:transition-none sm:col-start-4', open && 'rotate-180')} aria-hidden="true" />
          </button>
        </h2>
        <div className="pt-1.5"><RowMenu label={`Actions for ${p.name}`} items={menu} /></div>
      </div>
      <div className="unfold" data-open={open}>
        <div>
          <div className="space-y-3 pb-5 pl-10 pr-2 sm:pl-12">
            {p.description && <p className="max-w-read whitespace-pre-wrap">{p.description}</p>}
            <ul>
              {list.map(d => (
                <li key={d.id} className="group flex items-start gap-1">
                  <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-2.5 py-1.5">
                    <input type="checkbox" className="tick mt-px" checked={d.done} onChange={() => change(list.map(x => (x.id === d.id ? { ...x, done: !x.done } : x)), () => updateDeliverable(d.id, { done: !d.done }), 'It was not saved.')} />
                    <span className="min-w-0"><span className={cn(d.done && 'text-soft')}>{d.body}</span>{d.verification && <span className="block text-sm text-soft">Ready when: {d.verification}</span>}</span>
                  </label>
                  <IconButton icon={X} size="sm" label={`Take “${d.body}” off the list`} className="mt-0.5 opacity-0 focus-visible:opacity-100 group-hover:opacity-100 [@media(pointer:coarse)]:opacity-100" onClick={() => change(list.filter(x => x.id !== d.id), () => deleteDeliverable(d.id), 'It was not removed.')} />
                </li>
              ))}
            </ul>
            <form onSubmit={add} className="flex max-w-lg items-center gap-2">
              <input value={text} onChange={e => setText(e.target.value)} aria-label={`Something to deliver in ${p.name}`} placeholder="Something to deliver" className="field h-9 px-3" />
              <Button type="submit" size="sm" variant="subtle" className="h-9" disabled={!text.trim()} loading={adding}>Add</Button>
            </form>
            {p.notes && <p className="max-w-read whitespace-pre-wrap border-l-2 border-line pl-3 text-soft">{p.notes}</p>}
          </div>
        </div>
      </div>
    </li>
  )
}
