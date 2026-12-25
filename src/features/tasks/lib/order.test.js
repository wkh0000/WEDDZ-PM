import { describe, expect, it } from 'vitest'
import { inColumn, nextPosition, placeTask, untangle } from './order'

const t = (id, column_id, position, more) => ({ id, column_id, position, created_at: `2026-01-0${position + 1}`, ...more })
const board = [t('a', 'x', 0), t('b', 'x', 1), t('c', 'x', 2), t('d', 'x', 3), t('e', 'y', 0), t('f', 'y', 1)]
const order = (tasks, c) => inColumn(tasks, c).map(x => x.id).join('')

/** The move_task function of the database, old and new version alike. */
function server(tasks, id, column, position) {
  const task = tasks.find(x => x.id === id), from = { ...task }
  const rows = tasks.map(x => ({ ...x }))
  for (const r of rows) if (r.column_id === column && r.position >= position && r.id !== id) r.position++
  if (from.column_id !== column) for (const r of rows) if (r.column_id === from.column_id && r.position > from.position) r.position--
  Object.assign(rows.find(r => r.id === id), { column_id: column, position })
  return rows
}

describe('moving tasks', () => {
  const moves = [['a', 'x', 'd', 'bcad'], ['a', 'x', null, 'bcda'], ['d', 'x', 'a', 'dabc'], ['c', 'x', 'b', 'acbd'], ['b', 'x', 'd', 'acbd']]
  it.each(moves)('%s in %s before %s gives %s', (id, column, before, wanted) => {
    const r = placeTask(board, id, column, before)
    expect(order(r.tasks, column)).toBe(wanted)
    expect(order(server(board, id, column, r.position), column)).toBe(wanted)
  })
  it('moves to another column, to a place or to the end', () => {
    const r = placeTask(board, 'b', 'y', 'f')
    expect([order(r.tasks, 'x'), order(r.tasks, 'y')]).toEqual(['acd', 'ebf'])
    const s = server(board, 'b', 'y', r.position)
    expect([order(s, 'x'), order(s, 'y')]).toEqual(['acd', 'ebf'])
    expect(order(placeTask(board, 'b', 'y', null).tasks, 'y')).toBe('efb')
    expect(order(placeTask(board, 'b', 'empty', null).tasks, 'empty')).toBe('b')
  })
  it('does nothing when the task already is there', () => {
    expect(placeTask(board, 'b', 'x', 'c')).toBeNull()
    expect(placeTask(board, 'd', 'x', null)).toBeNull()
    expect(placeTask(board, 'b', 'x', 'b')).toBeNull()
  })
  it('keeps hidden tasks where they are and appends after them', () => {
    const hidden = [...board, t('h', 'y', 2, { archived_at: '2026-01-01' })]
    expect(nextPosition(hidden, 'y')).toBe(3)
    expect(order(placeTask(hidden, 'a', 'y', null).tasks, 'y')).toBe('efha')
  })
  it('finds positions that were given out twice', () => {
    expect(untangle(board, 'x')).toEqual([])
    expect(untangle([t('a', 'x', 0), t('b', 'x', 1), t('c', 'x', 1), t('d', 'x', 5)], 'x')).toEqual([{ id: 'c', position: 2 }, { id: 'd', position: 3 }])
  })
})
