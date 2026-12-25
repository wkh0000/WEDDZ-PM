import { useState } from 'react'
import { SlidersHorizontal } from 'lucide-react'
import Button from '@/components/ui/Button'
import { SearchInput } from '@/components/ui/Input'
import Select from '@/components/ui/Select'
import { cn } from '@/lib/cn'
import { PRIORITIES, VIEWS } from '../lib/words'

export const NO_FILTER = { show: '', person: '', priority: '', label: '', q: '' }

export default function BoardFilters({ value: f, onChange, people, labels }) {
  const [open, setOpen] = useState(false)
  const put = key => e => onChange({ ...f, [key]: e.target.value })
  const n = ['show', 'person', 'priority', 'label'].filter(k => f[k]).length
  const pick = (key, label, all, options) => <Select small hideLabel label={label} value={f[key]} onChange={put(key)} placeholder={all} options={options} wrapClassName="sm:w-40" className={f[key] ? 'border-accent' : undefined} />
  return (
    <div className="mb-3 flex flex-wrap items-center gap-2">
      <SearchInput value={f.q} onChange={q => onChange({ ...f, q })} placeholder="Search tasks" label="Search tasks" className="flex-1 sm:w-56 sm:flex-none" />
      <Button variant="subtle" className="md:hidden" aria-expanded={open} leftIcon={<SlidersHorizontal className="h-4 w-4" />} onClick={() => setOpen(o => !o)}>Filter{n ? ` (${n})` : ''}</Button>
      <div className={cn('grid w-full grid-cols-2 gap-2 md:flex md:w-auto', !open && 'max-md:hidden')}>
        {pick('show', 'Which tasks', 'All tasks', VIEWS)}
        {pick('person', 'Person', 'Everybody', people.map(p => ({ value: p.id, label: p.full_name })))}
        {pick('priority', 'Priority', 'Any priority', PRIORITIES)}
        {labels.length > 0 && pick('label', 'Label', 'Any label', labels.map(l => ({ value: l.id, label: l.name })))}
      </div>
      {(n > 0 || f.q) && <Button size="sm" variant="ghost" onClick={() => onChange(NO_FILTER)}>Show all</Button>}
    </div>
  )
}
