import { supabase } from '@/lib/supabase'
import { fetchAll } from '@/lib/fetchAll'
import { dayOf, fromIso, today } from '@/lib/dates'

const ok = ({ data, error }) => { if (error) throw error; return data }
const FULL = '*, customer:customers(id,slug,name,company,email,phone,address), project:projects(id,slug,name)'

export const listInvoices = () => fetchAll(() => supabase
  .from('invoices')
  .select('id, invoice_no, status, total, issue_date, due_date, paid_at, customer:customers(id,slug,name,company), project:projects(id,slug,name)')
  .order('created_at', { ascending: false }).order('id'))

export const getInvoice = async id => ok(await supabase.from('invoices').select(FULL).eq('id', id).maybeSingle())
/** Invoice numbers are unique and safe in an address, so pages are found by them. Null when there is none. */
export const getInvoiceByNumber = async no => ok(await supabase.from('invoices').select(FULL).eq('invoice_no', no).maybeSingle())
export const listInvoiceItems = async id => ok(await supabase.from('invoice_items').select('*').eq('invoice_id', id).order('position'))

/** The Inventory document an invoice comes from: an open balance (INVOICE) or a payment (RECEIPT). Usually none. */
export async function getStockDocument(invoiceId) {
  const list = ok(await supabase.from('inv_documents').select('id,doc_no,type').eq('pm_invoice_id', invoiceId).order('seq', { ascending: false }).limit(1))
  return list[0] ?? null
}

/** Uses up a number, so ask only when an invoice is really being saved. */
export const nextInvoiceNumber = async () => ok(await supabase.rpc('next_invoice_number'))

/**
 * The moment an invoice counts as paid, from the day somebody chose. Cashflow and the reports go by it,
 * so a paid invoice always has one. A day that did not change keeps its exact time.
 */
export function paidAt(day, before) {
  if (before && dayOf(before) === day) return before
  return day === today() ? new Date().toISOString() : fromIso(day).toISOString()
}

const lines = (invoice_id, items) => items.map((i, position) => ({
  invoice_id, position, description: i.description, quantity: Number(i.quantity), unit_price: Number(i.unit_price), amount: Number(i.amount)
}))

export async function createInvoice({ invoice, items }) {
  const { data: { user } } = await supabase.auth.getUser()
  const created = ok(await supabase.from('invoices').insert({ ...invoice, created_by: user?.id }).select().single())
  const { error } = await supabase.from('invoice_items').insert(lines(created.id, items))
  if (error) { await supabase.from('invoices').delete().eq('id', created.id); throw error } // never an invoice without its lines
  return created
}

/** The new lines go in before the old ones go out: a dropped connection can never leave an invoice without lines. */
export async function updateInvoice({ id, invoice, items }) {
  const old = ok(await supabase.from('invoice_items').select('id').eq('invoice_id', id)).map(r => r.id)
  const fresh = ok(await supabase.from('invoice_items').insert(lines(id, items)).select('id')).map(r => r.id)
  try {
    const saved = ok(await supabase.from('invoices').update(invoice).eq('id', id).select().single())
    if (old.length) ok(await supabase.from('invoice_items').delete().in('id', old))
    return saved
  } catch (err) {
    await supabase.from('invoice_items').delete().in('id', fresh)
    throw err
  }
}

export const deleteInvoice = async id => ok(await supabase.from('invoices').delete().eq('id', id))

export const setInvoiceStatus = async (id, status, day = today()) =>
  ok(await supabase.from('invoices').update({ status, paid_at: status === 'paid' ? paidAt(day) : null }).eq('id', id).select().single())
