import { Fragment, useState } from 'react'
import { useDraggable, useDroppable } from '@dnd-kit/core'
import { ArrowLeft, ArrowRight, Pencil, Plus, Trash2 } from 'lucide-react'
import { RowMenu } from '@/components/ui/DropdownMenu'
import { cn } from '@/lib/cn'
import AddTask from './AddTask'
import TaskCard from './TaskCard'

const Line = () => <div aria-hidden="true" className="-my-[5px] h-0.5 rounded-full bg-accent" />

/** line: where a dragged card would land: the id of the task below it, 'end', or undefined. */
export default function Column({ column: c, tasks, line, phone, adding, setAdding, people, emptyText, onAdd, onRename, onDelete, onShift, first, last, card }) {
  const [name, setName] = useState(null)
  const drag = useDraggable({ id: `move:${c.id}`, data: { type: 'column', id: c.id }, disabled: phone || name !== null })
  const drop = useDroppable({ id: `column:${c.id}`, data: { type: 'column', id: c.id } })
  function rename(e) {
    e?.preventDefault()
    const next = name?.trim()
    setName(null)
    if (next && next !== c.name) onRename(next)
  }
  return (
    <section
      ref={el => { drag.setNodeRef(el); drop.setNodeRef(el) }} aria-label={c.name}
      className={cn(phone ? 'w-full' : 'flex min-h-full w-[292px] shrink-0 flex-col rounded-lg bg-side px-2 pb-2', drag.isDragging && 'opacity-40')}
    >
      {!phone && (
        <header className="sticky top-0 z-10 -mx-2 flex h-11 items-center gap-1 rounded-t-lg bg-side pl-4 pr-1.5">
          {name !== null ? (
            <form onSubmit={rename} className="flex-1"><input autoFocus aria-label="Name of the column" value={name} onChange={e => setName(e.target.value)} onBlur={rename} onKeyDown={e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setName(null) } }} className="field -ml-2 h-8 px-2 font-semibold" /></form>
          ) : (
            <h2 {...drag.listeners} title="Drag to move this column" className="flex min-w-0 flex-1 cursor-grab select-none items-baseline gap-2 py-2 font-semibold active:cursor-grabbing"><span className="truncate">{c.name}</span><span className="num text-sm font-normal text-soft">{tasks.length}</span></h2>
          )}
          <Menu />
        </header>
      )}
      {phone && <h2 className="sr-only">{c.name}</h2>}
      <div className={cn('space-y-2', !phone && 'flex-1')}>
        {tasks.map(t => <Fragment key={t.id}>{line === t.id && <Line />}<TaskCard task={t} {...card} onOpen={() => card.onOpen(t)} /></Fragment>)}
        {line === 'end' && <Line />}
        {!tasks.length && !adding && line === undefined && <p className="px-2 py-4 text-sm text-soft">{emptyText}</p>}
        {adding ? <AddTask people={people} onAdd={onAdd} onClose={() => setAdding(false)} /> : (
          <button type="button" onClick={() => setAdding(true)} className="btn h-9 w-full justify-start px-2 text-soft hover:bg-well hover:text-ink"><Plus className="h-4 w-4" aria-hidden="true" />Add task</button>
        )}
      </div>
    </section>
  )

  function Menu() {
    return (
      <RowMenu label={`Actions for the column ${c.name}`} items={[
        { label: 'Add task', icon: Plus, onClick: () => setAdding(true) }, { label: 'Rename', icon: Pencil, onClick: () => setName(c.name) },
        !first && { label: 'Move left', icon: ArrowLeft, onClick: () => onShift(-1) }, !last && { label: 'Move right', icon: ArrowRight, onClick: () => onShift(1) },
        { separator: true }, { label: 'Delete…', icon: Trash2, danger: true, onClick: onDelete }
      ]} />
    )
  }
}
