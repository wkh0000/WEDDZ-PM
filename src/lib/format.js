import { format, parseISO } from 'date-fns'

/**
 * Format a numeric value as Sri Lankan Rupees with comma grouping.
 * @example formatLKR(125000)    => "LKR 125,000.00"
 * @example formatLKR(1234.5)    => "LKR 1,234.50"
 * @example formatLKR(null)      => "LKR 0.00"
 */
export function formatLKR(value) {
  const n = Number(value ?? 0)
  if (!Number.isFinite(n)) return 'LKR 0.00'
  return 'LKR ' + n.toLocaleString('en-LK', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })
}

/**
 * Plain comma-grouped number, no currency prefix. For PDF/table amount
 * columns where "LKR" lives in the header instead of every cell.
 * @example formatNumber(125000) => "125,000.00"
 */
export function formatNumber(value) {
  const n = Number(value ?? 0)
  if (!Number.isFinite(n)) return '0.00'
  return n.toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

/**
 * Format a date as "6 May 2026". Accepts ISO string, Date, or null.
 */
export function formatDate(value) {
  if (!value) return '—'
  try {
    const d = typeof value === 'string' ? parseISO(value) : value
    return format(d, 'd MMM yyyy')
  } catch {
    return '—'
  }
}

/**
 * Format a timestamp as "6 May 2026, 14:32".
 */
export function formatDateTime(value) {
  if (!value) return '—'
  try {
    const d = typeof value === 'string' ? parseISO(value) : value
    return format(d, 'd MMM yyyy, HH:mm')
  } catch {
    return '—'
  }
}

/**
 * Format a (year, month) pair as "May 2026".
 */
export function formatMonth(year, month) {
  if (!year || !month) return '—'
  try {
    return format(new Date(year, month - 1, 1), 'MMMM yyyy')
  } catch {
    return '—'
  }
}

const TITLES = /^(mr|mrs|ms|miss|dr|prof|rev|ven|eng|jr|sr|ii|iii|iv)\.?$/i
const letters = new Intl.Segmenter(undefined, { granularity: 'grapheme' })
/** The first letter as a person sees it: "සු" and "👩🏽‍💻" are one each, however many characters they take. */
const firstLetter = word => [...letters.segment(word)].map(x => x.segment).find(x => /[\p{L}\p{N}]/u.test(x)) ?? ''
/** @example initials('Mrs. Chandrani Alwis') => "CA" */
export function initials(name) {
  const words = String(name ?? '').trim().split(/\s+/).filter(w => firstLetter(w)), real = words.filter(w => !TITLES.test(w))
  const use = real.length ? real : words
  return [...new Set([use[0], use.at(-1)])].map(w => (w ? firstLetter(w) : '')).join('').toUpperCase() || '?'
}

/** "1 invoice", "3 invoices". */
export const count = (n, one, many = `${one}s`) => `${n.toLocaleString('en-LK')} ${n === 1 ? one : many}`

/** Joins the parts that exist: list(['Kandy', null, '077…']) => "Kandy, 077…". */
export const list = (parts, sep = ', ') => parts.filter(Boolean).join(sep)

/** 245760 => "240 KB" */
export function formatBytes(n) {
  if (!n) return '0 KB'
  if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} KB`
  return `${(n / 1024 / 1024).toFixed(1).replace(/\.0$/, '')} MB`
}

/** "3 Aug 2026 to 9 Nov 2026", "from 3 Aug 2026", "until 9 Nov 2026" or null */
export function formatSpan(start, end) {
  const day = d => formatDate(d).replaceAll(' ', '\u00a0') // a date never breaks over two lines
  if (start && end) return `${day(start)} to ${day(end)}`
  return start ? `from ${day(start)}` : end ? `until ${day(end)}` : null
}

/** "+94 (0) 11 234 5678 ext. 12" => "tel:+94112345678;ext=12". Of two numbers it calls the first. */
export function telHref(text) {
  const [number, ext] = String(text).split(/[/,;]|\bor\b/i)[0].split(/\s*(?:ext\.?|x)\s*/i)
  const digits = number.replace(/\(0\)/g, '').replace(/(?!^\+)\D/g, '')
  return `tel:${digits}${ext ? `;ext=${ext.replace(/\D/g, '')}` : ''}`
}
/** 1318 => "1,318" */
export const whole = n => (typeof n === 'number' ? n.toLocaleString('en-LK') : n)
