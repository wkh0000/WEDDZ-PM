import { Link, useParams } from 'react-router-dom'
import { ChevronLeft, Printer } from 'lucide-react'
import NotFoundPage from '@/components/NotFoundPage'
import Button from '@/components/ui/Button'
import { LoadError } from '@/components/ui/EmptyState'
import { BANK_LINES, COMPANY, FOOTER_ADDRESS, FOOTER_CONTACT } from '@/features/inventory/pdf/letterhead'
import { LOGO_PNG } from '@/features/inventory/pdf/logo'
import { amountInWords } from '@/features/inventory/lib/money'
import { longDate } from '@/features/inventory/lib/viewModel'
import { useLoad } from '@/hooks/useLoad'
import { useTitle } from '@/hooks/usePage'
import { dayOf } from '@/lib/dates'
import { formatNumber } from '@/lib/format'
import { loadInvoice } from './InvoiceDetailPage'
import './print.css'

const TITLE = { draft: 'Draft', cancelled: 'Cancelled' }

/** The invoice on the company's letterhead, one A4 page wide. Paper is white in the dark theme too. */
export default function InvoicePrintPage() {
  const { invoiceNo } = useParams()
  const { data, error, loading, reload } = useLoad(`invoice:${invoiceNo}`, () => loadInvoice(invoiceNo))
  const i = data?.invoice
  useTitle(i?.invoice_no ?? 'Print')
  if (error && !data) return <LoadError error={error} onRetry={reload} what="this invoice" />
  if (loading) return null
  if (!i) return <NotFoundPage title={`There is no invoice ${invoiceNo}`} to="/invoices" label="See all invoices">Check the number. It may also have been deleted.</NotFoundPage>

  const c = i.customer ?? {}, paid = i.status === 'paid', tax = Number(i.tax_amount) > 0
  const lines = [c.company && c.name, ...(c.address ?? '').split('\n'), c.phone, c.email].filter(Boolean)
  return (
    <main className="paper-desk">
      <div className="no-print px-safe mx-auto flex max-w-[820px] items-center justify-between gap-3 py-4 [--px:12px]">
        <Link to={`/invoices/${i.invoice_no}`} className="inline-flex items-center gap-1 rounded font-medium text-soft hover:text-ink"><ChevronLeft className="h-4 w-4" aria-hidden="true" />{i.invoice_no}</Link>
        <Button leftIcon={<Printer className="h-4 w-4" />} onClick={() => window.print()}>Print or save as PDF</Button>
      </div>
      <article className="paper">
        <header className="paper-band">
          <img src={LOGO_PNG} alt="WEDDZ IT" width="222" height="47" />
          <div className="text-right"><h1>{TITLE[i.status] ?? 'Invoice'}</h1><p>{i.invoice_no}</p></div>
        </header>
        <div className="paper-strip">
          <section><h2>From</h2><strong>{COMPANY.name}</strong>{COMPANY.lines.map(l => <span key={l}>{l}</span>)}</section>
          <section><h2>Bill to</h2><strong>{c.company || c.name}</strong>{lines.map(l => <span key={l}>{l}</span>)}</section>
          <section>
            <h2>Invoice details</h2>
            <span>Invoice no: <b>{i.invoice_no}</b></span>
            <span>Invoice date: <b>{longDate(i.issue_date)}</b></span>
            {paid ? <span>Paid on: <b>{longDate(dayOf(i.paid_at))}</b></span> : i.due_date && <span>Due date: <b>{longDate(i.due_date)}</b></span>}
            {i.project && <span>Project: {i.project.name}</span>}
          </section>
        </div>
        <div className="paper-body">
          <table>
            <thead><tr><th>Description</th><th>Qty</th><th>Unit price</th><th>Amount (Rs.)</th></tr></thead>
            <tbody>
              {data.items.map(it => <tr key={it.id}><td>{it.description}</td><td>{Number(it.quantity).toLocaleString('en-LK')}</td><td>{formatNumber(it.unit_price)}</td><td>{formatNumber(it.amount)}</td></tr>)}
            </tbody>
            {tax && <tfoot><tr><td colSpan="3">Subtotal</td><td>{formatNumber(i.subtotal)}</td></tr><tr><td colSpan="3">Tax, {Number(i.tax_rate)}%</td><td>{formatNumber(i.tax_amount)}</td></tr></tfoot>}
          </table>
          <div className="paper-total">
            <div><h2>{paid ? 'Total paid' : 'Total amount due'}</h2><b>Rs. {formatNumber(i.total)}</b></div>
            <p>{amountInWords(i.total)}</p>
          </div>
          <div className="paper-boxes">
            {!paid && i.status !== 'cancelled' && (
              <section>
                <h2>Payment details</h2>
                {i.due_date && <p>Payment due on or before <b>{longDate(i.due_date)}</b></p>}
                <p>Please quote <b>{i.invoice_no}</b> with your payment</p>
                <hr />
                {BANK_LINES.map((segments, n) => <p key={n}>{segments.map(([t, bold], k) => bold ? <b key={k}>{t}</b> : <span key={k}>{t}</span>)}</p>)}
              </section>
            )}
            {i.notes && <section><h2>Notes</h2><p className="whitespace-pre-wrap">{i.notes}</p></section>}
          </div>
          <p className="paper-end">This is a computer-generated invoice and does not require a signature.</p>
        </div>
        <footer className="paper-foot"><b>Thank you for your business!</b><span>{FOOTER_CONTACT}</span><span>{FOOTER_ADDRESS}</span></footer>
      </article>
    </main>
  )
}
