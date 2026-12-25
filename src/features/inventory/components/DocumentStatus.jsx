import Status from '@/components/ui/Status'
import { today } from '@/lib/dates'

export const KINDS = { INVOICE: 'Invoice', RECEIPT: 'Receipt', DELIVERY_NOTE: 'Delivery note', QUOTATION: 'Quotation' }
const looks = { open: ['half', 'blue', 'To be paid'], late: ['late', 'bad', 'Overdue'], paid: ['done', 'good', 'Paid'], replaced: ['stop', 'plain', 'Replaced'], cancelled: ['stop', 'plain', 'Cancelled'], pending: ['half', 'warn', 'Cheque not cleared'], bounced: ['late', 'bad', 'Cheque bounced'], issued: ['done', 'plain', 'Issued'] }

/** What a document is today. payment: the one a receipt stands for. */
export const documentState = (d, payment) => (d.type === 'RECEIPT' && ['pending', 'bounced'].includes(payment?.cheque_status) ? payment.cheque_status : d.type === 'INVOICE' && d.status === 'open' && d.due_date && d.due_date < today() ? 'late' : d.status)

export function DocumentStatus({ doc, payment }) {
  const [mark, tone, label] = looks[documentState(doc, payment)] ?? ['open', 'plain', doc.status]
  return <Status mark={mark} tone={tone} className="whitespace-normal">{label}</Status>
}
