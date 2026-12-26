import { forwardRef } from 'react'
import { useDraggable, useDroppable } from '@dnd-kit/core'
import { Archive, ArchiveRestore, ArrowRight, Check, MessageSquare, Paperclip, SquareCheck, Undo2 } from 'lucide-react'
import AvatarGroup from '@/components/ui/AvatarGroup'
import { RowMenu } from '@/components/ui/DropdownMenu'
import { StatusMark } from '@/components/ui/Status'
import { cn } from '@/lib/cn'
import { dueWords } from '../lib/words'
import Priority, { LabelTag } from './Priority'

/** What is on the card. Also what sticks to the mouse while it is dragged. */
export const CardFace = forwardRef(function CardFace({ task: t, small, menu, onOpen, className, ...props }, ref) {
  const due = dueWords(t), done = !!t.completed_at
  const counts = [t.checklist_total > 0 && [SquareCheck, `${t.checklist_done}/${t.checklist_total}`, 'on the checklist'], t.comment_count > 0 && [MessageSquare, t.comment_count, 'comments'], t.attachment_count > 0 && [Paperclip, t.attachment_count, 'files']].filter(Boolean)
  return (
    <article ref={ref} className={cn('group relative rounded-lg border border-line bg-raised text-left', small ? 'px-3 py-2' : 'px-3 py-2.5', className)} {...props}>
      {!small && t.labels.length > 0 && <div className="mb-1 flex flex-wrap gap-x-3 gap-y-0.5 pr-6">{t.labels.map(l => <LabelTag key={l.id} label={l} />)}</div>}
      <h3 className={cn('pr-6 font-medium [overflow-wrap:anywhere]', done && 'text-soft')}>
        <button type="button" onClick={onOpen} className={cn('rounded text-left after:absolute after:inset-0 after:rounded-lg focus-visible:outline-none focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:outline-accent', small && 'line-clamp-2')}>
          {done && <StatusMark mark="done" tone="good" className="mr-1.5 inline align-[-2px]" />}{t.title}{done && <span className="sr-only"> (done)</span>}
        </button>
      </h3>
      <div className="mt-1.5 flex min-h-6 items-center gap-x-3 gap-y-1 text-sm">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-0.5">
          {!done && t.priority !== 'medium' && <Priority value={t.priority} />}
          {due && <span className={cn('num', due.tone === 'bad' ? 'font-medium text-bad' : due.tone === 'warn' ? 'font-medium text-warn' : 'text-soft')}>{due.text}</span>}
          {!small && counts.map(([Icon, n, what]) => <span key={what} className="num inline-flex items-center gap-1 text-soft" title={`${n} ${what}`}><Icon className="h-3.5 w-3.5" aria-hidden="true" />{n}<span className="sr-only"> {what}</span></span>)}
        </div>
        <AvatarGroup items={t.assignees} max={3} />
      </div>
      {menu && <div className="absolute right-1 top-1 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100 has-[[aria-expanded=true]]:opacity-100 [@media(pointer:coarse)]:-right-1 [@media(pointer:coarse)]:-top-1 [@media(pointer:coarse)]:opacity-100">{menu}</div>}
    </article>
  )
})

/** Drag it with the mouse, or hold it with a finger. Everything can also be done from its menu. */
export default function TaskCard({ task: t, small, columns, onOpen, onMove, onDone, onArchive }) {
  const drag = useDraggable({ id: t.id, data: { type: 'task' } })
  const drop = useDroppable({ id: `task:${t.id}`, data: { type: 'task', id: t.id, columnId: t.column_id } })
  return (
    <CardFace
      ref={el => { drag.setNodeRef(el); drop.setNodeRef(el) }} task={t} small={small} onOpen={onOpen} {...drag.listeners}
      className={cn('cursor-pointer select-none transition-[border-color,opacity] hover:border-edge [-webkit-touch-callout:none]', drag.isDragging && 'opacity-35')}
      menu={
        <RowMenu label={`Actions for ${t.title}`} items={[
          t.completed_at ? { label: 'Not done after all', icon: Undo2, onClick: () => onDone(t, false) } : { label: 'Mark as done', icon: Check, onClick: () => onDone(t, true) },
          { label: t.archived_at ? 'Bring back' : 'Archive', icon: t.archived_at ? ArchiveRestore : Archive, onClick: () => onArchive(t, !t.archived_at) },
          columns.length > 1 && { separator: true }, columns.length > 1 && { heading: 'Move to' },
          ...(columns.length > 1 ? columns.filter(c => c.id !== t.column_id).map(c => ({ label: c.name, icon: ArrowRight, onClick: () => onMove(t, c.id) })) : [])
        ]} />
      }
    />
  )
}
