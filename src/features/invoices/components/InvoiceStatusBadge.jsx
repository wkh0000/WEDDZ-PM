import Status from '@/components/ui/Status'
import { today } from '@/lib/dates'

const looks = {
  draft:     ['open', 'plain', 'Draft'],
  sent:      ['half', 'blue', 'Sent'],
  paid:      ['done', 'good', 'Paid'],
  overdue:   ['late', 'bad', 'Overdue'],
  cancelled: ['stop', 'plain', 'Cancelled']
}

/** What an invoice is today: one that was sent and is past its day is overdue, whether or not somebody marked it. */
export const invoiceState = i => (i.status === 'sent' && i.due_date && i.due_date < today() ? 'overdue' : i.status)
export const isUnpaid = i => i.status === 'sent' || i.status === 'overdue'

export function InvoiceStatus({ invoice, className }) {
  const [mark, tone, label] = looks[invoiceState(invoice)] ?? ['open', 'plain', invoice.status ?? 'Unknown']
  return <Status mark={mark} tone={tone} className={className}>{label}</Status>
}

export const INVOICE_STATUSES = Object.entries(looks).map(([value, [, , label]]) => ({ value, label }))
