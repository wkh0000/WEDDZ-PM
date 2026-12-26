import { useEffect, useRef, useState } from 'react'
import FormModal from '@/components/ui/FormModal'
import Input from '@/components/ui/Input'
import Select from '@/components/ui/Select'
import Textarea from '@/components/ui/Textarea'
import { LoadError } from '@/components/ui/EmptyState'
import { orNull, useForm } from '@/hooks/useForm'
import { useLoad } from '@/hooks/useLoad'
import { useToast } from '@/context/ToastContext'
import { addDays, dayOf, today } from '@/lib/dates'
import { listCustomers } from '@/features/customers/api'
import { listProjects } from '@/features/projects/api'
import { createInvoice, getInvoice, listInvoiceItems, nextInvoiceNumber, paidAt, updateInvoice } from '../api'
import { invoiceTotals } from '../lib/totals'
import InvoiceLineItems, { emptyLine } from './InvoiceLineItems'
import { INVOICE_STATUSES } from './InvoiceStatusBadge'

const formLines = items => items.map(i => ({ description: i.description, quantity: String(Number(i.quantity)), unit_price: String(Number(i.unit_price)), amount: String(Number(i.amount)), minus: Number(i.amount) < 0 }))

/**
 * invoice: the one to change (at least its id), or nothing for a new one.
 * start: what a new one begins with: { customerId, projectId } or { copyOf: id }.
 */
export default function InvoiceFormModal({ open, onClose, invoice, start, onSaved }) {
  const toast = useToast()
  const { data: customers = [] } = useLoad('customers', listCustomers)
  const { data: projects = [] } = useLoad('projects', listProjects)
  const from = invoice?.id ?? start?.copyOf

  // A row of the list does not have everything. The form opens only with the whole invoice in it,
  // because saving a half-filled form would wipe the rest.
  const [got, setGot] = useState({})
  const [turn, setTurn] = useState(0)
  useEffect(() => {
    if (!open || !from) return
    let alive = true
    setGot({})
    Promise.all([getInvoice(from), listInvoiceItems(from)]).then(
      ([full, items]) => alive && setGot(full ? { id: from, full, items } : { error: new Error('This invoice was deleted.') }),
      error => alive && setGot({ error }))
    return () => { alive = false }
  }, [open, from, turn])
  const ready = open && (!from || got.id === from)
  const number = useRef(null)

  const f = useForm(ready, () => {
    number.current = null
    const old = from ? got.full : null, copy = old && !invoice
    const project = projects.find(p => p.id === start?.projectId)
    return {
      customer_id: old?.customer_id ?? start?.customerId ?? project?.customer_id ?? '', project_id: old?.project_id ?? start?.projectId ?? '',
      issue_date: copy || !old ? today() : old.issue_date, due_date: copy || !old ? '' : old.due_date ?? '',
      status: copy || !old ? 'draft' : old.status, paid_on: (!copy && dayOf(old?.paid_at)) || today(),
      tax_rate: String(Number(old?.tax_rate ?? 0)), notes: old?.notes ?? '', items: old ? formLines(got.items) : [emptyLine()]
    }
  })
  const v = f.form

  const save = () => f.submit(
    v => {
      const used = v.items.filter(i => i.description.trim() || Number(i.amount))
      return {
        customer_id: !v.customer_id && 'Who is this invoice for?', issue_date: !v.issue_date && 'Choose the day of the invoice.',
        due_date: v.due_date && v.due_date < v.issue_date && 'This is before the day of the invoice.',
        paid_on: v.status === 'paid' && !v.paid_on && 'When was it paid?', tax_rate: Number(v.tax_rate) > 100 && 'At most 100%.',
        items: !used.length ? 'Add at least one line.' : used.some(i => !i.description.trim()) ? 'Every line needs a few words about what it is for.' : invoiceTotals(used, v.tax_rate).total < 0 && 'The discount is bigger than the invoice.'
      }
    },
    async v => {
      const items = v.items.filter(i => i.description.trim()).map(i => ({ ...i, description: i.description.trim() }))
      const { subtotal, tax, total } = invoiceTotals(items, v.tax_rate)
      const values = {
        customer_id: v.customer_id, project_id: v.project_id || null, issue_date: v.issue_date, due_date: v.due_date || null, status: v.status,
        paid_at: v.status === 'paid' ? paidAt(v.paid_on, invoice && got.full.paid_at) : null, tax_rate: Number(v.tax_rate || 0), tax_amount: tax, subtotal, total, notes: orNull(v.notes)
      }
      if (!invoice) number.current ??= await nextInvoiceNumber() // the same one when saving is tried again
      const saved = invoice ? await updateInvoice({ id: invoice.id, invoice: values, items }) : await createInvoice({ invoice: { invoice_no: number.current, ...values }, items })
      toast.success(invoice ? `${saved.invoice_no} is saved.` : `${saved.invoice_no} is ready.`)
      onSaved?.(saved)
      onClose()
    }, 'The invoice was not saved.')

  const theirs = projects.filter(p => !v.customer_id || p.customer_id === v.customer_id)
  return (
    <FormModal
      open={open} onClose={onClose} form={f} onSubmit={save} width="xl" submitDisabled={!ready}
      title={invoice ? `Edit ${invoice.invoice_no ?? 'invoice'}` : 'New invoice'} description={invoice ? undefined : 'It gets its number when you save it.'} submitLabel={invoice ? 'Save' : 'Create invoice'}
    >
      {got.error && from ? <LoadError error={got.error} what="this invoice" onRetry={() => setTurn(t => t + 1)} />
        : !ready ? <div role="status" aria-label="Loading" className="space-y-4 py-2">{[1, 2, 3, 4].map(i => <span key={i} className="bone h-10 w-full" />)}</div>
        : <>
          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="Customer" placeholder="Choose a customer" options={customers.map(c => ({ value: c.id, label: c.company ? `${c.company} (${c.name})` : c.name }))} {...f.field('customer_id')}
              onChange={e => f.set(x => ({ customer_id: e.target.value, project_id: projects.find(p => p.id === x.project_id)?.customer_id === e.target.value ? x.project_id : '' }))}
            />
            <Select
              label="Project" optional placeholder="None" options={theirs.map(p => ({ value: p.id, label: p.name }))} {...f.field('project_id')}
              onChange={e => f.set(x => ({ project_id: e.target.value, customer_id: x.customer_id || projects.find(p => p.id === e.target.value)?.customer_id || '' }))}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Input label="Date" type="date" required {...f.field('issue_date')} />
            <div>
              <Input label="Pay by" optional type="date" min={v.issue_date} {...f.field('due_date')} />
              {v.issue_date && <div className="mt-1 flex gap-1 text-sm">{[7, 14, 30].map(n => <button key={n} type="button" className="btn h-6 px-1.5 text-sm font-normal text-link hover:bg-accent-soft" onClick={() => f.set({ due_date: addDays(v.issue_date, n) })}>{n} days</button>)}</div>}
            </div>
            <Select label="Status" options={INVOICE_STATUSES} {...f.field('status')} />
            {v.status === 'paid' && <Input label="Paid on" type="date" required max={today()} hint="Cashflow counts it on this day." {...f.field('paid_on')} />}
          </div>
          <InvoiceLineItems items={v.items} onChange={items => f.set({ items })} taxRate={v.tax_rate} onTaxRate={f.field('tax_rate').onChange} error={f.errors.items} />
          <Textarea label="Notes" optional rows={2} hint="Printed at the end of the invoice." {...f.field('notes')} />
        </>}
    </FormModal>
  )
}
