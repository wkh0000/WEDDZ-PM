import { supabase } from '@/lib/supabase'
import { fetchAll } from '@/lib/fetchAll'
import { allMonths, loadLedger } from '@/features/insights/ledger'
import { round2 } from '@/features/inventory/lib/money'

const counted = table => supabase.from(table).select('id', { count: 'exact', head: true }).then(({ count, error }) => { if (error) throw error; return count ?? 0 })
const sum = (list, key) => round2(list.reduce((s, x) => s + Number(x[key] ?? 0), 0))

/** Everything on the page from one reading of the data, so that all its parts add up to the same totals. */
export async function loadReports() {
  const [ledger, salaries, advances, employees, invoices, customers, projects] = await Promise.all([
    loadLedger(),
    fetchAll(() => supabase.from('salaries').select('employee_id, amount, bonus, deductions, net_amount, status, period_year, period_month').order('id')),
    fetchAll(() => supabase.from('salary_advances').select('employee_id, amount, status').order('id')),
    fetchAll(() => supabase.from('employees').select('id, slug, full_name, role, active').order('id')),
    counted('invoices'), counted('customers'), counted('projects')
  ])
  const open = advances.filter(a => a.status === 'outstanding'), out = ledger.entries.filter(e => e.way === 'out')

  const people = employees.map(e => {
    const mine = salaries.filter(s => s.employee_id === e.id), paid = mine.filter(s => s.status === 'paid')
    const last = paid.map(s => s.period_year * 100 + s.period_month).sort((a, b) => b - a)[0]
    return {
      ...e, months: paid.length, base: sum(paid, 'amount'), bonus: sum(paid, 'bonus'), off: sum(paid, 'deductions'), net: sum(paid, 'net_amount'),
      average: paid.length ? round2(sum(paid, 'net_amount') / paid.length) : 0, advance: sum(open.filter(a => a.employee_id === e.id), 'amount'),
      last: last ? { year: Math.floor(last / 100), month: last % 100 } : null
    }
  }).sort((a, b) => b.net - a.net)

  const kinds = [...new Set(out.map(e => e.kind))].map(kind => {
    const list = out.filter(e => e.kind === kind), total = sum(list, 'amount')
    return { kind, count: list.length, total, average: round2(total / list.length), share: ledger.moneyOut ? total / ledger.moneyOut * 100 : 0 }
  }).sort((a, b) => b.total - a.total)

  return {
    ledger, people, kinds, months: allMonths(ledger),
    paidOut: sum(salaries.filter(s => s.status === 'paid'), 'net_amount'), toPay: sum(salaries.filter(s => s.status === 'pending'), 'net_amount'), advances: sum(open, 'amount'),
    counts: { customers, projects, employees: employees.length, working: employees.filter(e => e.active).length, invoices, paidInvoices: ledger.entries.length - out.length, expenses: out.length }
  }
}
