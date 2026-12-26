import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import Button, { IconButton } from '@/components/ui/Button'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import Modal from '@/components/ui/Modal'
import { useToast } from '@/context/ToastContext'
import { count } from '@/lib/format'
import { say } from '@/lib/errors'
import { createLabel, deleteLabel, updateLabel } from '../api'

const COLORS = [['#D92D3A', 'Red'], ['#C2620E', 'Orange'], ['#B7791F', 'Yellow'], ['#0E8A5F', 'Green'], ['#0E8A8A', 'Teal'], ['#2B6CE0', 'Blue'], ['#7A4FD0', 'Purple'], ['#5B6475', 'Grey']]

export default function LabelsModal({ open, onClose, projectId, labels, tasks, onChange }) {
  const toast = useToast()
  const [name, setName] = useState('')
  const [color, setColor] = useState(COLORS[5][0])
  const [busy, setBusy] = useState(false)
  const [removing, setRemoving] = useState(null)
  async function add(e) {
    e.preventDefault()
    if (!name.trim() || busy) return
    setBusy(true)
    try { const l = await createLabel(projectId, name.trim(), color); onChange([...labels, l].sort((a, b) => a.name.localeCompare(b.name))); setName('') }
    catch (err) { toast.error(say(err, 'The label was not added.')) }
    finally { setBusy(false) }
  }
  /** The name in the list is a field: change it and leave it. */
  async function rename(l, e) {
    const next = e.target.value.trim()
    if (!next || next === l.name) { e.target.value = l.name; return }
    try { await updateLabel(l.id, { name: next }); onChange(labels.map(x => (x.id === l.id ? { ...x, name: next } : x))) }
    catch (err) { e.target.value = l.name; toast.error(say(err, 'The label was not renamed.')) }
  }
  async function remove() {
    setBusy(true)
    try { await deleteLabel(removing.id); onChange(labels.filter(l => l.id !== removing.id)); setRemoving(null) }
    catch (err) { toast.error(say(err, 'The label was not deleted.')) }
    finally { setBusy(false) }
  }
  const used = removing && tasks.filter(t => t.labels.some(l => l.id === removing.id)).length
  return (
    <>
      <Modal open={open} onClose={onClose} title="Labels" description="For sorting the tasks of this project your own way." width="sm">
        {labels.length > 0 && (
          <ul className="mb-5 divide-y divide-line border-y border-line">
            {labels.map(l => <li key={l.id} className="flex items-center gap-2 py-1"><i className="h-3 w-3 shrink-0 rounded-[3px]" style={{ background: l.color }} /><input defaultValue={l.name} aria-label={`Name of the label ${l.name}`} onBlur={e => rename(l, e)} onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur() }} className="h-8 min-w-0 flex-1 rounded border border-transparent bg-transparent px-1.5 outline-none transition-colors hover:border-line focus:border-accent" /><IconButton icon={Trash2} label={`Delete ${l.name}`} onClick={() => setRemoving(l)} /></li>)}
          </ul>
        )}
        <form onSubmit={add}>
          <label className="mb-1 block text-sm font-medium" htmlFor="new-label">New label</label>
          <div className="flex gap-2"><input id="new-label" value={name} onChange={e => setName(e.target.value)} placeholder="Hardware" className="field field-h h-10 px-3" /><Button type="submit" className="h-10" disabled={!name.trim()} loading={busy}>Add</Button></div>
          <div role="radiogroup" aria-label="Colour" className="mt-3 flex flex-wrap gap-1.5">
            {COLORS.map(([c, n]) => <label key={c} title={n} className="relative grid h-8 w-8 cursor-pointer place-content-center rounded-full has-[:checked]:ring-2 has-[:checked]:ring-ink has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent"><input type="radio" name="label-color" checked={color === c} onChange={() => setColor(c)} aria-label={n} className="absolute inset-0 cursor-pointer opacity-0" /><i className="h-6 w-6 rounded-full" style={{ background: c }} /></label>)}
          </div>
        </form>
      </Modal>
      <ConfirmDialog open={!!removing} onClose={() => setRemoving(null)} onConfirm={remove} loading={busy} title={`Delete the label ${removing?.name}?`} description={used ? `It comes off ${count(used, 'task')}. The tasks stay.` : 'No task has it.'} confirmLabel="Delete label" />
    </>
  )
}
