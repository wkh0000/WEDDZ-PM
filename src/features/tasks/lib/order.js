// The order of tasks in a column. Every task has a position; gaps are fine, and hidden tasks (archived or
// filtered out) keep theirs, so moving a card never disturbs what is not on the screen.

const before = (a, b) => a.position - b.position || a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id)

export const inColumn = (tasks, columnId) => tasks.filter(t => t.column_id === columnId).sort(before)
export const nextPosition = (tasks, columnId) => Math.max(-1, ...tasks.filter(t => t.column_id === columnId).map(t => t.position)) + 1

/**
 * Puts a task in front of another one, or at the end when `beforeId` is null. Does on the screen what move_task does
 * in the database. Gives back the new list and the position to send, or null when it already is there.
 */
export function placeTask(tasks, id, columnId, beforeId = null) {
  const task = tasks.find(t => t.id === id)
  if (!task || beforeId === id) return null
  const rest = inColumn(tasks, columnId).filter(t => t.id !== id)
  if (task.column_id === columnId) {
    const after = inColumn(tasks, columnId), next = after[after.findIndex(t => t.id === id) + 1]
    if ((next?.id ?? null) === beforeId) return null
  }
  const target = rest.find(t => t.id === beforeId)
  const position = target ? target.position : nextPosition(rest, columnId)
  const moved = tasks.map(t => {
    if (t.id === id) return { ...t, column_id: columnId, position }
    if (t.column_id === columnId && t.position >= position) return { ...t, position: t.position + 1 }
    if (task.column_id !== columnId && t.column_id === task.column_id && t.position > task.position) return { ...t, position: t.position - 1 }
    return t
  })
  return { tasks: moved, position }
}

/** Two tasks with the same position cannot be told apart by the database. These rows need a new one first: [{ id, position }]. */
export function untangle(tasks, columnId) {
  const list = inColumn(tasks, columnId)
  if (new Set(list.map(t => t.position)).size === list.length) return []
  return list.map((t, i) => ({ id: t.id, position: i })).filter((r, i) => list[i].position !== r.position)
}
