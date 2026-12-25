import { describe, expect, it } from 'vitest'
import { addDays, today } from '@/lib/dates'
import { dueWords, filterTasks, historyWords } from './words'

const task = more => ({ id: Math.random(), title: 'T', assignees: [], labels: [], priority: 'medium', ...more })

describe('tasks in words', () => {
  it('counts days where the user is', () => {
    const now = '2026-11-04'
    expect(dueWords(task({ due_date: '2026-11-03' }), now)).toEqual({ text: '1 day late', tone: 'bad' })
    expect(dueWords(task({ due_date: '2026-11-04' }), now)).toEqual({ text: 'Today', tone: 'warn' })
    expect(dueWords(task({ due_date: '2026-11-07' }), now)).toEqual({ text: 'in 3 days', tone: undefined })
    expect(dueWords(task({ due_date: '2026-10-01', completed_at: 'x' }), now)).toEqual({ text: '1 Oct 2026' })
    expect(dueWords(task(), now)).toBeNull()
  })
  it('shows archived tasks only when asked', () => {
    const list = [task({ id: 1, due_date: addDays(today(), -1) }), task({ id: 2, archived_at: 'x', due_date: addDays(today(), -1) }), task({ id: 3, due_date: today(), assignees: [{ id: 'me' }] })]
    const ids = f => filterTasks(list, f, 'me').map(t => t.id)
    expect(ids({})).toEqual([1, 3])
    expect(ids({ show: 'late' })).toEqual([1])
    expect(ids({ show: 'week' })).toEqual([3])
    expect(ids({ show: 'mine' })).toEqual([3])
    expect(ids({ show: 'archived' })).toEqual([2])
  })
  it('tells the history', () => {
    const ctx = { people: [{ id: 'p', full_name: 'Ruwan' }], columns: [{ id: 'c', name: 'Doing' }] }
    expect(historyWords({ kind: 'moved', payload: { from_column: 'a', to_column: 'c' } }, ctx)).toBe('moved it to Doing')
    expect(historyWords({ kind: 'assigned', payload: { added: ['p'], removed: [] } }, ctx)).toBe('added Ruwan')
    expect(historyWords({ kind: 'updated', payload: { priority: 'high' } }, ctx)).toBe('set the priority to High')
    expect(historyWords({ kind: 'updated', payload: { archived: true } }, ctx)).toBe('archived it')
    expect(historyWords({ kind: 'updated' }, ctx)).toBe('changed something')
  })
})
