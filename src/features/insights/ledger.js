// Where all money figures come from: Cashflow, Insights and Reports read the same list, so they always agree.
// Money comes in when an invoice is paid and goes out with every expense (salaries and advances are expenses too).
import { supabase } from '@/lib/supabase'
import { fetchAll } from '@/lib/fetchAll'
import { dayOf, monthKey, shiftMonth, thisMonth } from '@/lib/dates'
import { round2 } from '@/features/inventory/lib/money'

export async function loadLedger() {
  const [invoices, expenses] = await Promise.all([
    fetchAll(() => supabase.from('invoices').select('id, invoice_no, total, paid_at, issue_date, project_id, customer:customers(id,slug,name,company)').eq('status', 'paid').order('id')),
    fetchAll(() => supabase.from('expenses').select('id, description, category, amount, expense_date, project_id, salary_id').order('id'))
  ])
  return buildLedger(invoices, expenses)
}

/** Every movement, newest first, each with the balance after it. An invoice counts on the day it was paid. */
export function buildLedger(invoices, expenses) {
  const entries = [
    ...invoices.map(i => ({
      id: `i${i.id}`, day: dayOf(i.paid_at) ?? i.issue_date, way: 'in', amount: Number(i.total ?? 0), what: i.customer?.company || i.customer?.name || 'Customer',
      note: i.invoice_no, kind: 'Invoice', to: `/invoices/${i.invoice_no}`, project: i.project_id, customer: i.customer
    })),
    ...expenses.map(e => ({
      id: `e${e.id}`, day: e.expense_date, way: 'out', amount: Number(e.amount ?? 0), what: e.description, note: e.category, kind: e.category, salary: !!e.salary_id,
      to: `/expenses?month=${monthKey(e.expense_date)}&category=${encodeURIComponent(e.category)}`, project: e.project_id
    }))
  ]
  // On the same day what came in counts first.
  entries.sort((a, b) => a.day.localeCompare(b.day) || (a.way === b.way ? 0 : a.way === 'in' ? -1 : 1) || a.id.localeCompare(b.id))
  let balance = 0
  for (const e of entries) { balance = round2(balance + (e.way === 'in' ? e.amount : -e.amount)); e.balance = balance }
  return { entries: entries.reverse(), moneyIn: total(entries, 'in'), moneyOut: total(entries, 'out'), balance }
}

export const total = (entries, way) => round2(entries.reduce((s, e) => s + (!way || e.way === way ? e.amount : 0), 0))

/** The last `n` months, oldest first, with the balance at the end of each. The last one is still running. */
export function lastMonths(ledger, n = 12, now = thisMonth()) {
  const keys = Array.from({ length: n }, (_, i) => { const m = shiftMonth(now, i - n + 1); return `${m.year}-${String(m.month).padStart(2, '0')}` })
  const months = new Map(keys.map(key => [key, { key, in: 0, out: 0 }]))
  let before = 0
  for (const e of ledger.entries) {
    const key = monthKey(e.day), m = months.get(key)
    if (m) m[e.way] = round2(m[e.way] + e.amount)
    else if (key < keys[0]) before += e.way === 'in' ? e.amount : -e.amount
  }
  let balance = before
  return keys.map(k => { const m = months.get(k); balance = round2(balance + m.in - m.out); return { ...m, balance } })
}

/** Every month with a movement, newest first. */
export function allMonths(ledger) {
  const months = new Map()
  for (const e of ledger.entries) {
    const key = monthKey(e.day), m = months.get(key) ?? { key, in: 0, out: 0, salaries: 0 }
    m[e.way] = round2(m[e.way] + e.amount)
    if (e.kind === 'Salary') m.salaries = round2(m.salaries + e.amount)
    months.set(key, m)
  }
  return [...months.values()].sort((a, b) => b.key.localeCompare(a.key))
}

export function byCustomer(ledger) {
  const all = new Map()
  for (const e of ledger.entries) {
    if (e.way !== 'in' || !e.customer) continue
    const c = all.get(e.customer.id) ?? { key: e.customer.id, label: e.what, to: `/customers/${e.customer.slug}`, value: 0 }
    c.value = round2(c.value + e.amount)
    all.set(e.customer.id, c)
  }
  return [...all.values()].sort((a, b) => b.value - a.value)
}

/** For each project what came in and went out for it. */
export function byProject(ledger, projects) {
  const sums = new Map()
  for (const e of ledger.entries) if (e.project) { const s = sums.get(e.project) ?? { in: 0, out: 0 }; s[e.way] = round2(s[e.way] + e.amount); sums.set(e.project, s) }
  return projects.map(p => ({ ...p, in: 0, out: 0, ...sums.get(p.id) })).map(p => ({ ...p, left: round2(p.in - p.out) })).sort((a, b) => b.left - a.left)
}
