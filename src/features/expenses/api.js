import { supabase } from '@/lib/supabase'
import { fetchAll } from '@/lib/fetchAll'
import { monthEnd, monthStart } from '@/lib/dates'

const ok = ({ data, error }) => { if (error) throw error; return data }

// The same list as the `expense_category` type in the database. A new one needs
// `alter type expense_category add value '…'`, see supabase/migrations/011_add_expense_categories.sql.
export const EXPENSE_CATEGORIES = ['Software', 'Hardware', 'Travel', 'Subcontractor', 'Marketing', 'Salary', 'Food', 'Office', 'Other']

export const listMonthExpenses = ({ year, month }) => fetchAll(() => supabase
  .from('expenses')
  .select('id, description, amount, category, expense_date, project_id, salary_id, receipt_url, notes, created_at, project:projects(id,slug,name)')
  .gte('expense_date', monthStart(year, month)).lte('expense_date', monthEnd(year, month))
  .order('expense_date', { ascending: false }).order('created_at', { ascending: false }).order('id'))

/** What people wrote before, newest first: typing it again is quicker with a suggestion. */
export async function recentDescriptions() {
  const rows = ok(await supabase.from('expenses').select('description, category').is('salary_id', null).neq('category', 'Salary').order('created_at', { ascending: false }).limit(200))
  const newest = new Map()
  for (const r of rows) { const key = r.description.trim().toLowerCase(); if (!newest.has(key)) newest.set(key, r) }
  return [...newest.values()].slice(0, 60)
}

const BUCKET = 'invoice-receipts'
const removeReceipt = path => path && supabase.storage.from(BUCKET).remove([path]).catch(() => {})

async function putReceipt(file) {
  const { data: { user } } = await supabase.auth.getUser()
  const path = `expenses/${user.id}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`
  const { error } = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type || 'application/octet-stream', upsert: false })
  if (error) throw error
  return path
}

/** receipt: a File puts it there, null takes the old one away, undefined leaves it as it is. */
export async function saveExpense(before, values, receipt) {
  const path = receipt ? await putReceipt(receipt) : undefined
  const row = { ...values, ...(receipt !== undefined && { receipt_url: path ?? null }) }
  try {
    const { data: { user } } = await supabase.auth.getUser()
    const saved = ok(before
      ? await supabase.from('expenses').update(row).eq('id', before.id).select().single()
      : await supabase.from('expenses').insert({ ...row, created_by: user?.id }).select().single())
    if (before && receipt !== undefined) await removeReceipt(before.receipt_url)
    return saved
  } catch (err) { await removeReceipt(path); throw err }
}

export async function deleteExpense(expense) {
  ok(await supabase.from('expenses').delete().eq('id', expense.id))
  await removeReceipt(expense.receipt_url)
}

export const getReceiptUrl = async path => ok(await supabase.storage.from(BUCKET).createSignedUrl(path, 3600)).signedUrl
