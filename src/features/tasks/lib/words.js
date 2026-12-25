import { count, formatDate } from '@/lib/format'
import { addDays, daysBetween, nearDay, today } from '@/lib/dates'

export const PRIORITIES = [{ value: 'low', label: 'Low' }, { value: 'medium', label: 'Medium' }, { value: 'high', label: 'High' }, { value: 'urgent', label: 'Urgent' }]
export const priorityName = v => PRIORITIES.find(p => p.value === v)?.label ?? v

/** The day of a task in a few words, and how much it presses: 'bad' is late, 'warn' is today or tomorrow. */
export function dueWords(task, now = today()) {
  if (!task.due_date) return null
  if (task.completed_at) return { text: formatDate(task.due_date) }
  const n = daysBetween(now, task.due_date)
  if (n < 0) return { text: `${count(-n, 'day')} late`, tone: 'bad' }
  return { text: nearDay(task.due_date, now), tone: n <= 1 ? 'warn' : undefined }
}

const has = (t, id) => t.assignees.some(a => a.id === id)
export const VIEWS = [
  { value: 'mine', label: 'My tasks', is: (t, me) => has(t, me) },
  { value: 'nobody', label: 'Nobody’s yet', is: t => !t.assignees.length },
  { value: 'late', label: 'Late', is: t => !t.completed_at && t.due_date && t.due_date < today() },
  { value: 'week', label: 'Due within 7 days', is: t => !t.completed_at && t.due_date && t.due_date >= today() && t.due_date <= addDays(today(), 7) },
  { value: 'done', label: 'Done', is: t => !!t.completed_at },
  { value: 'archived', label: 'Archived', is: t => !!t.archived_at }
]

/** Which tasks to show. Archived ones only when asked for. */
export function filterTasks(tasks, { show, person, priority, label, q }, me) {
  const view = VIEWS.find(v => v.value === show), words = (q ?? '').trim().toLowerCase()
  return tasks.filter(t =>
    !!t.archived_at === (show === 'archived') && (!view || view.is(t, me)) && (!person || has(t, person)) && (!priority || t.priority === priority) &&
    (!label || t.labels.some(l => l.id === label)) && (!words || [t.title, t.description].some(v => v?.toLowerCase().includes(words))))
}

const join = names => names.filter(Boolean).join(' and ')
/** One line of the history in plain words. */
export function historyWords({ kind, payload: p = {} }, { people, columns }) {
  const name = id => people.find(x => x.id === id)?.full_name ?? 'somebody', col = id => columns.find(c => c.id === id)?.name ?? 'another column'
  if (kind === 'created') return 'made this task'
  if (kind === 'commented') return 'wrote a comment'
  if (kind === 'completed') return 'marked it as done'
  if (kind === 'reopened') return 'opened it again'
  if (kind === 'attached') return `added the file ${p.file_name ?? ''}`.trim()
  if (kind === 'labeled') return `gave it the label ${p.name ?? ''}`.trim()
  if (kind === 'unlabeled') return `took off the label ${p.name ?? ''}`.trim()
  if (kind === 'moved') return p.from_column && p.from_column === p.to_column ? 'changed its place in the column' : `moved it to ${col(p.to_column)}`
  if (kind === 'assigned') return join([p.added?.length && `added ${p.added.map(name).join(', ')}`, p.removed?.length && `took off ${p.removed.map(name).join(', ')}`]) || 'changed who does it'
  if ('archived' in p) return p.archived ? 'archived it' : 'brought it back'
  const parts = [
    'title' in p && `renamed it to “${p.title}”`, 'description' in p && 'changed the description', 'priority' in p && `set the priority to ${priorityName(p.priority)}`,
    'due_date' in p && (p.due_date ? `set the day to ${formatDate(p.due_date)}` : 'took the day away'), 'completed_at' in p && (p.completed_at ? 'marked it as done' : 'opened it again')
  ]
  return join(parts) || 'changed something'
}
