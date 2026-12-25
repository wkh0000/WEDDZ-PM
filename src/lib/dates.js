// Days are kept as 'YYYY-MM-DD' and always mean the day where the user is.
// `new Date().toISOString()` gives the day in London, which in Sri Lanka is yesterday until 5:30 in the morning.
import { formatDate } from './format'

const pad = n => String(n).padStart(2, '0')

export const isoDay = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const today = () => isoDay()
/** Noon, so that adding days can never slip over a clock change. */
export const fromIso = s => { const [y, m, d] = s.slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d, 12) }
/** The local day of a timestamp ('2026-11-04T20:10:00Z' is 5 November in Sri Lanka) or of a plain day. */
export const dayOf = v => (!v ? null : v.length === 10 ? v : isoDay(new Date(v)))
export const addDays = (s, n) => { const d = fromIso(s); d.setDate(d.getDate() + n); return isoDay(d) }
export const daysBetween = (a, b) => Math.round((fromIso(b) - fromIso(a)) / 864e5)

export const monthKey = s => s.slice(0, 7)
export const monthStart = (year, month) => `${year}-${pad(month)}-01`
export const monthEnd = (year, month) => isoDay(new Date(year, month, 0, 12))
export const shiftMonth = ({ year, month }, by) => { const d = new Date(year, month - 1 + by, 1); return { year: d.getFullYear(), month: d.getMonth() + 1 } }
export const thisMonth = () => { const d = new Date(); return { year: d.getFullYear(), month: d.getMonth() + 1 } }

/** "Today", "Tomorrow", "in 3 days", "4 days ago"; further away, the date itself. */
export function nearDay(s, from = today()) {
  if (!s) return '—'
  const n = daysBetween(from, dayOf(s))
  if (n === 0) return 'Today'
  if (n === 1) return 'Tomorrow'
  if (n === -1) return 'Yesterday'
  if (n > 1 && n <= 7) return `in ${n} days`
  if (n < -1 && n >= -7) return `${-n} days ago`
  return formatDate(s)
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']

/** Reads what people type: "4/11/2026" is 4 November, also "4 nov", "4 Nov 26", "today", "2026-11-04". Null when unclear. */
export function readDay(text, now = new Date()) {
  const t = String(text ?? '').trim().toLowerCase()
  if (!t) return null
  if (t === 'today') return isoDay(now)
  if (t === 'tomorrow') return addDays(isoDay(now), 1)
  if (t === 'yesterday') return addDays(isoDay(now), -1)
  let y, m, d, hit
  if ((hit = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/))) [, y, m, d] = hit
  else if ((hit = t.match(/^(\d{1,2})[/.\-\s](\d{1,2})(?:[/.\-\s](\d{2}|\d{4}))?$/))) [, d, m, y] = hit
  else if ((hit = t.match(/^(\d{1,2})(?:st|nd|rd|th)?[\s\-]*([a-z]{3,9})\.?,?[\s\-]*(\d{2}|\d{4})?$/))) { [, d, m, y] = hit; m = MONTHS.indexOf(m.slice(0, 3)) + 1 }
  else if ((hit = t.match(/^([a-z]{3,9})\.?\s*(\d{1,2}),?\s*(\d{2}|\d{4})?$/))) { [, m, d, y] = hit; m = MONTHS.indexOf(m.slice(0, 3)) + 1 }
  else return null
  y = y ? Number(y) : now.getFullYear()
  if (y < 100) y += 2000
  const date = new Date(y, m - 1, Number(d), 12)
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === Number(d) ? isoDay(date) : null
}
