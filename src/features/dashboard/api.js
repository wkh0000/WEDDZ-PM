import { supabase } from '@/lib/supabase'
import { fetchAll } from '@/lib/fetchAll'
import { addDays, monthEnd, monthStart, thisMonth, today } from '@/lib/dates'

const rows = ({ data, error }) => { if (error) throw error; return data }
const counted = ({ count, error }) => { if (error) throw error; return count ?? 0 }
const sum = (list, key) => list.reduce((s, r) => s + Number(r[key] ?? 0), 0)

export async function loadDashboard() {
  const { year, month } = thisMonth(), now = today()
  const [customers, activeProjects, unpaid, spent, projects, due] = await Promise.all([
    supabase.from('customers').select('id', { count: 'exact', head: true }).then(counted),
    supabase.from('projects').select('id', { count: 'exact', head: true }).eq('status', 'active').then(counted),
    fetchAll(() => supabase.from('invoices').select('id,total').in('status', ['sent', 'overdue']).order('id')),
    fetchAll(() => supabase.from('expenses').select('id,amount').gte('expense_date', monthStart(year, month)).lte('expense_date', monthEnd(year, month)).order('id')),
    supabase.from('projects').select('id,slug,name,status,budget,customer:customers(name,company)').order('updated_at', { ascending: false }).limit(6).then(rows),
    supabase.from('invoices').select('id,invoice_no,status,total,due_date,customer:customers(name,company)').in('status', ['sent', 'overdue', 'draft']).gte('due_date', now).lte('due_date', addDays(now, 14)).order('due_date').then(rows)
  ])
  return { customers, activeProjects, unpaidTotal: sum(unpaid, 'total'), unpaidCount: unpaid.length, spent: sum(spent, 'amount'), projects, due }
}
