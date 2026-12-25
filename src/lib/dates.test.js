import { describe, expect, it } from 'vitest'
import { addDays, dayOf, daysBetween, isoDay, monthEnd, readDay, shiftMonth } from './dates'

describe('days', () => {
  it('reads what people type, day first', () => {
    const now = new Date(2026, 10, 4, 2)
    const cases = { '4/11/2026': '2026-11-04', '4-11-26': '2026-11-04', '4.11': '2026-11-04', '4 nov': '2026-11-04', '4 November 2026': '2026-11-04', '4th Nov 26': '2026-11-04', 'nov 4, 2026': '2026-11-04', '2026-11-04': '2026-11-04', today: '2026-11-04', Tomorrow: '2026-11-05', yesterday: '2026-11-03' }
    for (const [text, day] of Object.entries(cases)) expect(readDay(text, now), text).toBe(day)
    for (const bad of ['', 'soon', '31/2/2026', '13/13/2026', '4 xyz', '2026-13-01']) expect(readDay(bad, now), bad).toBeNull()
  })
  it('counts days and months without slipping', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29')
    expect(daysBetween('2026-10-20', '2026-11-04')).toBe(15)
    expect(monthEnd(2027, 2)).toBe('2027-02-28')
    expect(shiftMonth({ year: 2026, month: 1 }, -1)).toEqual({ year: 2025, month: 12 })
  })
  it('uses the day where the user is', () => {
    const early = new Date(2026, 10, 4, 0, 30)
    expect(isoDay(early)).toBe('2026-11-04')
    expect(dayOf(early.toISOString())).toBe('2026-11-04')
    expect(dayOf('2026-11-04')).toBe('2026-11-04')
    expect(dayOf(null)).toBeNull()
  })
})
