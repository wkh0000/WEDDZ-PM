import { describe, expect, it, vi } from 'vitest'
vi.mock('@/lib/supabase', () => ({ supabase: {} }))
import { allMonths, buildLedger, byCustomer, byProject, lastMonths } from './ledger'

const c = { id: 'c1', slug: 'a', name: 'A', company: 'A Ltd' }
const invoices = [
  { id: '1', invoice_no: 'INV-1', total: '1000.10', paid_at: '2025-01-10T06:00:00Z', issue_date: '2025-01-01', project_id: 'p1', customer: c },
  { id: '2', invoice_no: 'INV-2', total: '500.20', paid_at: null, issue_date: '2026-11-05', project_id: null, customer: c },
  { id: '3', invoice_no: 'INV-3', total: '250', paid_at: '2026-12-02T06:00:00Z', issue_date: '2026-11-30', project_id: 'p1', customer: { id: 'c2', slug: 'b', name: 'B' } }
]
const expenses = [
  { id: '1', description: 'Rent', category: 'Office', amount: '300.30', expense_date: '2026-11-05', project_id: null, salary_id: null },
  { id: '2', description: 'Salary', category: 'Salary', amount: '100', expense_date: '2026-12-01', project_id: 'p1', salary_id: 's' }
]
const ledger = buildLedger(invoices, expenses)

describe('ledger', () => {
  it('adds up to the cent and ends at in minus out', () => {
    expect(ledger.moneyIn).toBe(1750.3)
    expect(ledger.moneyOut).toBe(400.3)
    expect(ledger.balance).toBe(1350)
    expect(ledger.entries[0].balance).toBe(1350)
  })
  it('puts a paid invoice without a day on its own date, before the costs of that day', () => {
    expect(ledger.entries.map(e => e.id)).toEqual(['i3', 'e2', 'e1', 'i2', 'i1'])
  })
  it('starts the year chart from what was there before, so it ends at the same balance as Cashflow', () => {
    const months = lastMonths(ledger, 12, { year: 2026, month: 12 })
    expect(months).toHaveLength(12)
    expect(months[0]).toMatchObject({ key: '2026-01', in: 0, out: 0, balance: 1000.1 })
    expect(months.at(-1)).toMatchObject({ key: '2026-12', in: 250, out: 100, balance: ledger.balance })
  })
  it('gives the same totals by month, customer and project', () => {
    const months = allMonths(ledger)
    expect(months.map(m => m.key)).toEqual(['2026-12', '2026-11', '2025-01'])
    expect(months.reduce((s, m) => s + m.in - m.out, 0)).toBeCloseTo(ledger.balance, 2)
    expect(months[0].salaries).toBe(100)
    expect(byCustomer(ledger).map(x => [x.label, x.value])).toEqual([['A Ltd', 1500.3], ['B', 250]])
    expect(byProject(ledger, [{ id: 'p1' }, { id: 'p2' }])).toMatchObject([{ id: 'p1', in: 1250.1, out: 100, left: 1150.1 }, { id: 'p2', left: 0 }])
  })
})
