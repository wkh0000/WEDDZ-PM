import { useRef, useState } from 'react'
import Button from '@/components/ui/Button'
import DateField from '@/components/ui/DateField'
import Select from '@/components/ui/Select'
import { PRIORITIES } from '../lib/words'
import PeoplePicker from './PeoplePicker'

/** Stays open after each task, so that several can be written down one after the other. */
export default function AddTask({ people, onAdd, onClose }) {
  const box = useRef(null)
  const [title, setTitle] = useState('')
  const [more, setMore] = useState({ priority: 'medium', due_date: '', people: [] })
  const [busy, setBusy] = useState(false)
  async function add(e) {
    e.preventDefault()
    if (!title.trim() || busy) return box.current?.focus()
    setBusy(true)
    if (await onAdd({ title: title.trim(), priority: more.priority, due_date: more.due_date || null, people: more.people })) setTitle('')
    setBusy(false)
    box.current?.focus()
  }
  return (
    <form onSubmit={add} onKeyDown={e => { if (e.key === 'Escape' && !e.defaultPrevented) { e.preventDefault(); onClose() } }} className="space-y-2 rounded-lg border border-accent bg-raised p-2">
      <textarea
        ref={box} autoFocus rows={2} value={title} onChange={e => setTitle(e.target.value)} aria-label="New task" placeholder="What has to be done?"
        onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) add(e) }} className="block w-full resize-none bg-transparent px-1 pt-0.5 outline-none [field-sizing:content]"
      />
      <div className="grid grid-cols-2 gap-2">
        <Select small hideLabel label="Priority" value={more.priority} onChange={e => setMore(m => ({ ...m, priority: e.target.value }))} options={PRIORITIES} />
        <DateField hideLabel label="Due" placeholder="Due" className="h-9" value={more.due_date} onChange={e => setMore(m => ({ ...m, due_date: e.target.value }))} />
      </div>
      <PeoplePicker small people={people} value={more.people} onChange={v => setMore(m => ({ ...m, people: v }))} />
      <div className="flex gap-2">
        <Button type="submit" size="sm" loading={busy} disabled={!title.trim()}>Add task</Button>
        <Button size="sm" variant="quiet" onClick={onClose}>Close</Button>
      </div>
    </form>
  )
}
