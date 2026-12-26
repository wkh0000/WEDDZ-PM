import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Check, Copy, Download, Pencil, Printer, Send, Trash2, Undo2 } from 'lucide-react'
import PageHeader from '@/components/layout/PageHeader'
import NotFoundPage from '@/components/NotFoundPage'
import Button from '@/components/ui/Button'
import DetailStrip from '@/components/ui/DetailStrip'
import { RowMenu } from '@/components/ui/DropdownMenu'
import { LoadError } from '@/components/ui/EmptyState'
import Money from '@/components/ui/Money'
import { Table, TableBones, TBody, TD, TH, THead, TR } from '@/components/ui/Table'
import { useToast } from '@/context/ToastContext'
import { useLoad } from '@/hooks/useLoad'
import { useTitle } from '@/hooks/usePage'
import { formatDate, list } from '@/lib/format'
import { dayOf } from '@/lib/dates'
import { isUuid } from '@/lib/slug'
import { say } from '@/lib/errors'
import { getInvoice, getInvoiceByNumber, getStockDocument, listInvoiceItems, setInvoiceStatus } from '../api'
import { DeleteInvoiceDialog, MarkPaidDialog } from '../components/InvoiceDialogs'
import InvoiceFormModal from '../components/InvoiceFormModal'
import { InvoiceStatus, invoiceState } from '../components/InvoiceStatusBadge'
import { downloadInvoicePdf } from '../lib/invoicePdf'

export async function loadInvoice(no) {
  const invoice = isUuid(no) ? await getInvoice(no) : await getInvoiceByNumber(no)
  if (!invoice) return { invoice: null }
  const [items, stock] = await Promise.all([listInvoiceItems(invoice.id), getStockDocument(invoice.id).catch(() => null)])
  return { invoice, items, stock }
}

export default function InvoiceDetailPage() {
  const { invoiceNo } = useParams()
  const navigate = useNavigate(), toast = useToast()
  const { data, error, loading, reload } = useLoad(`invoice:${invoiceNo}`, () => loadInvoice(invoiceNo))
  const [form, setForm] = useState(null)
  const [paying, setPaying] = useState(null)
  const [removing, setRemoving] = useState(null)
  const [busy, setBusy] = useState('')
  const i = data?.invoice, stock = data?.stock
  useTitle(i?.invoice_no ?? 'Invoice')
  useEffect(() => { if (i && i.invoice_no !== invoiceNo) navigate(`/invoices/${i.invoice_no}`, { replace: true }) }, [i, invoiceNo, navigate])

  if (error && !data) return <LoadError error={error} onRetry={reload} what="this invoice" />
  if (data && !i) return <NotFoundPage title={`There is no invoice ${invoiceNo}`} to="/invoices" label="See all invoices">Check the number. It may also have been deleted.</NotFoundPage>

  async function setStatus(status, done) {
    setBusy('status')
    try { await setInvoiceStatus(i.id, status); toast.success(done); await reload() }
    catch (err) { toast.error(say(err, 'The status was not changed.')) }
    finally { setBusy('') }
  }
  async function pdf() {
    setBusy('pdf')
    try { if (!(await downloadInvoicePdf(data))) { toast.info('This invoice has Sinhala or Tamil letters. Press Print here and choose “Save as PDF”.'); navigate(`/invoices/${i.invoice_no}/print`) } }
    catch (err) { toast.error(say(err, 'The PDF could not be made.')) }
    finally { setBusy('') }
  }
  const state = i && invoiceState(i), c = i?.customer

  return (
    <>
      <PageHeader
        back={{ to: '/invoices', label: 'Invoices' }} title={i?.invoice_no} status={i && <InvoiceStatus invoice={i} />} loading={loading}
        actions={i && <>
          {!stock && state === 'draft' && <Button leftIcon={<Send className="h-4 w-4" />} loading={busy === 'status'} onClick={() => setStatus('sent', `${i.invoice_no} is marked as sent.`)}>Mark as sent</Button>}
          {!stock && (state === 'sent' || state === 'overdue') && <Button leftIcon={<Check className="h-4 w-4" />} onClick={() => setPaying(i)}>Mark as paid</Button>}
          <Button variant="subtle" leftIcon={<Download className="h-4 w-4" />} loading={busy === 'pdf'} onClick={pdf}>PDF</Button>
          <Button variant="subtle" to={`/invoices/${i.invoice_no}/print`} leftIcon={<Printer className="h-4 w-4" />}>Print</Button>
          <Button variant="subtle" leftIcon={<Pencil className="h-4 w-4" />} onClick={() => setForm({ invoice: i })}>Edit</Button>
          <RowMenu items={[
            !stock && state === 'draft' && { label: 'Mark as paid…', icon: Check, onClick: () => setPaying(i) },
            !stock && i.status === 'paid' && { label: 'Not paid after all', icon: Undo2, onClick: () => setStatus('sent', `${i.invoice_no} is unpaid again.`) },
            { label: 'Make a copy', icon: Copy, onClick: () => setForm({ start: { copyOf: i.id } }) },
            { separator: true },
            { label: 'Delete…', icon: Trash2, danger: true, onClick: () => setRemoving(i) }
          ]} />
        </>}
      />
      {stock && (
        <p className="mb-4 rounded bg-accent-soft px-4 py-2.5">
          {stock.type === 'RECEIPT' ? 'This is the payment on receipt ' : 'This is what is still open on '}
          <Link to={`/inventory/documents?q=${stock.doc_no}`} className="num rounded font-medium text-link underline underline-offset-4">{stock.doc_no}</Link>
          {stock.type === 'RECEIPT' ? '. Inventory made it.' : '. Inventory keeps it up to date: record payments there, so that a receipt is made.'}
        </p>
      )}
      <DetailStrip loading={loading} items={[
        ['Bill to', c && <Link to={`/customers/${c.slug}`} className="text-link hover:underline">{c.company || c.name}</Link>],
        ['Contact', c && <span className="font-normal">{list([c.company && c.name, c.phone?.length > 18 ? c.phone : c.phone?.replaceAll(' ', '\u00a0'), c.address], ', ') || c.email}</span>],
        ['Date', formatDate(i?.issue_date)],
        i?.status === 'paid' ? ['Paid on', formatDate(dayOf(i.paid_at))] : ['Pay by', <span key="due" className={state === 'overdue' ? 'text-bad' : undefined}>{formatDate(i?.due_date)}</span>],
        ['Project', i?.project && <Link to={`/projects/${i.project.slug}`} className="text-link hover:underline">{i.project.name}</Link>]
      ]} />

      <div className="mt-6">
        {loading ? <TableBones cols={4} rows={3} /> : (
          <Table label="Lines">
            <THead><TH>What for</TH><TH align="right">Quantity</TH><TH align="right">Price each (LKR)</TH><TH align="right">Amount (LKR)</TH></THead>
            <TBody>
              {data.items.map(it => (
                <TR key={it.id}>
                  <TD at="title">{it.description}</TD>
                  <TD at="hide" align="right">{Number(it.quantity).toLocaleString('en-LK')}</TD>
                  <TD at="hide" align="right"><Money value={it.unit_price} /></TD>
                  <TD at="value" align="right"><Money value={it.amount} /></TD>
                  {Number(it.quantity) !== 1 && <TD at="break" className="sm:hidden">{Number(it.quantity).toLocaleString('en-LK')} × <Money value={it.unit_price} /></TD>}
                </TR>
              ))}
              {!data.items.length && <TR><TD at="title" className="text-soft">This invoice has no lines.</TD></TR>}
            </TBody>
          </Table>
        )}
        {i && (
          <dl className="ml-auto mt-1 w-full space-y-2 border-t border-ink pt-3 sm:w-80 sm:px-3">
            {Number(i.tax_amount) > 0 && <>
              <div className="flex justify-between"><dt className="text-soft">Subtotal</dt><dd><Money value={i.subtotal} /></dd></div>
              <div className="flex justify-between"><dt className="text-soft">Tax, {Number(i.tax_rate)}%</dt><dd><Money value={i.tax_amount} /></dd></div>
            </>}
            <div className="flex items-baseline justify-between border-b-[3px] border-double border-ink pb-2 text-md font-semibold"><dt>Total</dt><dd className="wide text-lg"><Money value={i.total} /></dd></div>
          </dl>
        )}
        {i?.notes && <div className="mt-6 max-w-read"><h2 className="text-sm text-soft">Notes</h2><p className="mt-0.5 whitespace-pre-wrap">{i.notes}</p></div>}
      </div>

      <InvoiceFormModal open={!!form} onClose={() => setForm(null)} invoice={form?.invoice} start={form?.start} onSaved={saved => form.invoice ? reload() : navigate(`/invoices/${saved.invoice_no}`)} />
      <MarkPaidDialog invoice={paying} onClose={() => setPaying(null)} onDone={reload} />
      <DeleteInvoiceDialog invoice={removing} onClose={() => setRemoving(null)} onDone={() => navigate('/invoices')} />
    </>
  )
}
