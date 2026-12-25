import { amountInWords } from '@/features/inventory/lib/money'
import { longDate } from '@/features/inventory/lib/viewModel'
import { dayOf } from '@/lib/dates'

/** The letters the PDF's built-in typeface has. Sinhala, Tamil and the like need the print page instead. */
const KNOWN = /^[\n\r\t\x20-\x7e\xa0-\xff–—‘’‚“”„†‡•…‰‹›€™]*$/

/** The invoice as the letterhead drawing code of Inventory wants it, so that both kinds of invoice look the same. */
export function invoiceVM({ invoice, items }) {
  const c = invoice.customer ?? {}, paid = invoice.status === 'paid', tax = Number(invoice.tax_amount) > 0
  const rows = list => list.filter(r => r[1])
  const total = Number(invoice.total)
  return {
    kind: 'invoice',
    docTitle: { draft: 'DRAFT', cancelled: 'CANCELLED' }[invoice.status] ?? 'INVOICE',
    docNo: invoice.invoice_no,
    createdAt: invoice.issue_date,
    info: {
      fromHeading: 'FROM',
      col2: [{ heading: 'BILL TO', strong: c.company || c.name, lines: [c.company && c.name, ...(c.address ?? '').split('\n'), c.phone, c.email].filter(Boolean) }],
      col3: [{ heading: 'INVOICE DETAILS', rows: rows([
        ['Invoice No:', invoice.invoice_no, true],
        ['Invoice date:', longDate(invoice.issue_date), true],
        ['Due date:', !paid && longDate(invoice.due_date), true],
        ['Paid on:', paid && longDate(dayOf(invoice.paid_at)), true],
        ['Currency:', 'Sri Lankan Rupees (Rs.)']
      ]) }]
    },
    heading: invoice.project?.name ?? 'Invoice',
    sections: [{
      plain: true,
      rows: items.map(i => ({ description: i.description, qty: Number(i.quantity), unitPrice: Number(i.unit_price), amount: Number(i.amount) })),
      totalLabel: tax ? 'Subtotal' : 'Total', total: Number(invoice.subtotal),
      more: tax ? [{ label: `Tax, ${Number(invoice.tax_rate)}%`, amount: Number(invoice.tax_amount) }] : []
    }],
    totalDue: { label: paid ? 'TOTAL PAID' : 'TOTAL AMOUNT DUE', amount: total, words: amountInWords(total) },
    payment: paid || invoice.status === 'cancelled' ? null : { dueDate: longDate(invoice.due_date), quoteNo: invoice.invoice_no },
    terms: invoice.notes ? { heading: 'NOTES', bullets: invoice.notes.split('\n').map(x => x.trim()).filter(Boolean) } : null,
    closing: 'This is a computer-generated invoice and does not require a signature.',
    footerThanks: 'Thank you for your business!'
  }
}

/** Saves the PDF. Gives back false when it has letters the PDF cannot show. */
export async function downloadInvoicePdf(data) {
  const vm = invoiceVM(data)
  if (!KNOWN.test(JSON.stringify(vm).replace(/\\n/g, '\n'))) return false
  const { renderPdf } = await import('@/features/inventory/pdf/render.js')
  const { saveBytes } = await import('@/features/inventory/docs')
  saveBytes(await renderPdf(vm), `${vm.docNo}.pdf`)
  return true
}
