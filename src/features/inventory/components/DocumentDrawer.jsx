import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, Download, FileUp, RefreshCw, Undo2 } from 'lucide-react'
import Button from '@/components/ui/Button'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import DetailStrip from '@/components/ui/DetailStrip'
import Drawer from '@/components/ui/Drawer'
import { LoadError } from '@/components/ui/EmptyState'
import Money from '@/components/ui/Money'
import { TableBones } from '@/components/ui/Table'
import { useToast } from '@/context/ToastContext'
import { useLoad } from '@/hooks/useLoad'
import { count, formatDate, formatLKR, list } from '@/lib/format'
import { say } from '@/lib/errors'
import { getDocument, listDocumentVersions, setChequeStatus } from '../api'
import { groupInvoiceLines, invoiceBalance, replacementChain } from '../lib/stock'
import { attachOriginal, downloadDocument, downloadVersion, regenerateDocument } from '../docs'
import { useInventory } from '../pages/InventoryLayout'
import { DocumentStatus, KINDS } from './DocumentStatus'

const METHODS = { cash: 'cash', bank_transfer: 'bank transfer', cheque: 'cheque' }

/** What a document says, without opening the PDF, and everything that can be done with it. */
export default function DocumentDrawer({ doc, ...rest }) {
  return (
    <Drawer open={!!doc} onClose={rest.onClose} width="lg" title={doc && <span className="num">{doc.doc_no}</span>}>
      {doc && <Body key={doc.id} doc={doc} {...rest} />}
    </Drawer>
  )
}

function Body({ doc: d, invoices, payments, onPay, onChanged, onOpen }) {
  const toast = useToast()
  const { clients, locations, can } = useInventory()
  const { data, error, reload } = useLoad(`inv-doc:${d.id}`, async () => { const [full, versions] = await Promise.all([getDocument(d.id), listDocumentVersions(d.id)]); return { full, versions } })
  const [busy, setBusy] = useState('')
  const [bounced, setBounced] = useState(false)
  const file = useRef(null)
  const client = clients.find(c => c.id === d.client_id), sites = d.site_ids.map(id => locations.find(l => l.id === id)?.name).filter(Boolean)
  const payment = payments.find(p => p.receipt_id === d.id), invoice = payment && invoices.find(i => i.id === payment.invoice_id)
  const chain = d.type === 'INVOICE' ? replacementChain(d.id, invoices) : new Set(), paid = payments.filter(p => chain.has(p.invoice_id))
  const balance = d.type === 'INVOICE' && d.status !== 'replaced' && d.status !== 'cancelled' ? invoiceBalance(d, invoices, payments) : null
  const other = id => invoices.find(i => i.id === id), open = x => <button type="button" className="num rounded font-medium text-link hover:underline" onClick={() => onOpen(x.id)}>{x.doc_no}</button>

  async function run(key, work, failed) { setBusy(key); try { await work(); await Promise.all([reload(), onChanged()]) } catch (err) { toast.error(say(err, failed)) } finally { setBusy('') } }
  const cheque = status => run(status, async () => { await setChequeStatus(payment.id, status); toast.success(status === 'cleared' ? 'The cheque is cleared.' : 'The invoice is open again.'); setBounced(false) }, 'The cheque was not changed.')
  const ctx = { clients, locations }

  return (
    <div className="space-y-7 px-5 pb-8 pt-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="mr-auto"><DocumentStatus doc={d} payment={payment} /></span>
        {can.finance && d.type === 'INVOICE' && d.status === 'open' && <Button onClick={() => onPay(d)}>Record a payment</Button>}
        {can.finance && payment?.method === 'cheque' && payment.cheque_status === 'pending' && <><Button leftIcon={<Check className="h-4 w-4" />} loading={busy === 'cleared'} onClick={() => cheque('cleared')}>Cheque cleared</Button><Button variant="danger" onClick={() => setBounced(true)}>It bounced</Button></>}
        {can.finance && payment?.method === 'cheque' && payment.cheque_status === 'bounced' && <Button variant="subtle" leftIcon={<Undo2 className="h-4 w-4" />} loading={busy === 'cleared'} onClick={() => cheque('cleared')}>Cleared after all</Button>}
        <Button variant="subtle" leftIcon={<Download className="h-4 w-4" />} loading={busy === 'pdf'} onClick={() => run('pdf', () => downloadDocument(d, ctx), 'The PDF did not open.')}>PDF</Button>
      </div>
      <DetailStrip items={[
        ['Kind', KINDS[d.type]], ['Date', formatDate(d.doc_date)], d.type === 'INVOICE' && ['Pay by', formatDate(d.due_date)], ['Client', client?.company || client?.contact_name], sites.length > 0 && ['Place', list(sites)],
        d.type === 'RECEIPT' && invoice && ['For', open(invoice)], payment && ['Paid by', list([METHODS[payment.method] ?? 'not written down', payment.cheque_no && `no. ${payment.cheque_no}`])]
      ]} />

      {d.type === 'RECEIPT' && <div className="grand-total flex justify-between pt-3 text-md font-semibold"><span>Received</span><Money value={d.total} /></div>}
      {error && !data ? <LoadError error={error} onRetry={reload} what="this document" className="py-6" /> : !data ? <TableBones cols={2} rows={4} /> : <>
        {d.type === 'DELIVERY_NOTE' && <section><h3 className="mb-1 font-semibold">Delivered</h3><ul className="divide-y divide-line border-y border-line">{data.full.lines.map((l, i) => <li key={i} className="flex justify-between gap-4 py-2"><span>{l.name}{(l.serials ?? []).length > 0 && <span className="num block text-sm text-soft">Serial {l.serials.join(', ')}</span>}</span><span className="num font-medium">{l.qty}</span></li>)}</ul></section>}
        {d.type === 'INVOICE' && (
          <section className="space-y-5">
            {groupInvoiceLines(data.full.lines).map(g => (
              <div key={g.key}>
                <h3 className="font-semibold">{g.label}{g.dn_no && <span className="num ml-2 text-sm font-normal text-soft">{g.dn_no}</span>}</h3>
                <ul className="divide-y divide-line">{g.lines.map((l, i) => <li key={i} className="flex justify-between gap-4 py-1.5"><span className="min-w-0">{Number(l.qty) !== 1 && <span className="num text-soft">{l.qty} × </span>}{l.description}</span>{l.is_free ? <span className="text-soft">Free</span> : <Money value={l.amount} />}</li>)}</ul>
              </div>
            ))}
            <dl className="space-y-1.5 border-t border-ink pt-2">
              <div className="flex justify-between font-semibold"><dt>Total</dt><dd><Money value={d.total} /></dd></div>
              {paid.map(p => <div key={p.id} className="flex justify-between text-soft"><dt>{formatDate(p.paid_on)}, <span className="num">{p.receipt?.doc_no}</span>{p.cheque_status === 'pending' && ', cheque not cleared'}{p.cheque_status === 'bounced' && ', bounced'}</dt><dd className={p.cheque_status === 'bounced' ? 'line-through' : undefined}><Money value={-p.amount} /></dd></div>)}
              {balance !== null && <div className="grand-total flex justify-between pt-1.5 text-md font-semibold"><dt>{balance > 0 ? 'Still to be paid' : 'Nothing left to pay'}</dt><dd><Money value={balance} /></dd></div>}
            </dl>
            {d.replaced_by_id && other(d.replaced_by_id) && <p>Replaced by {open(other(d.replaced_by_id))}. What was paid counts there.</p>}
            {d.replaces_ids?.length > 0 && <p>It replaces {d.replaces_ids.map(other).filter(Boolean).map((x, i) => <span key={x.id}>{i > 0 && ', '}{open(x)}</span>)}.</p>}
          </section>
        )}
        <section>
          <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-semibold">Stored PDFs</h3>
            <div className="flex gap-1">
              <Button size="sm" variant="ghost" leftIcon={<RefreshCw className="h-4 w-4" />} loading={busy === 'again'} onClick={() => run('again', async () => { const { changed } = await regenerateDocument(d, ctx); toast.info(changed ? 'A new PDF is stored.' : 'Nothing has changed, so the stored PDF stays.') }, 'The PDF was not made.')}>Make again</Button>
              <Button size="sm" variant="ghost" leftIcon={<FileUp className="h-4 w-4" />} loading={busy === 'attach'} onClick={() => file.current.click()}>Add signed copy</Button>
              <input ref={file} type="file" accept="application/pdf" className="sr-only" tabIndex={-1} aria-label="Signed copy as a PDF" onChange={e => { const f = e.target.files[0]; e.target.value = ''; if (f) run('attach', async () => { await attachOriginal(d, f); toast.success('The copy is stored. “PDF” now opens this one.') }, 'The copy was not stored.') }} />
            </div>
          </div>
          {data.versions.length ? <ul className="divide-y divide-line border-y border-line">{data.versions.map((v, i) => <li key={v.id} className="flex items-center gap-3 py-1.5"><button type="button" className="rounded text-link hover:underline" onClick={() => downloadVersion(v, d.doc_no).catch(err => toast.error(say(err, 'The PDF did not open.')))}>{v.source === 'original' ? 'Added copy' : 'Made here'}</button><span className="num text-soft">{formatDate(v.created_at)}</span>{i === 0 && <span className="ml-auto text-sm text-soft">the latest of {count(data.versions.length, 'copy', 'copies')}</span>}</li>)}</ul> : <p className="text-soft">None yet. The first one is made when you press PDF.</p>}
        </section>
        {can.finance && d.type === 'INVOICE' && d.status === 'open' && <p className="text-sm text-soft">Something wrong on it? An issued invoice stays as it is. <Link to={`/inventory/invoices/new?replaces=${d.id}`} className="rounded text-link underline underline-offset-4">Make a new one that replaces it</Link>; what was paid moves over.</p>}
      </>}
      <ConfirmDialog open={bounced} onClose={() => setBounced(false)} title="Did the cheque bounce?" description={payment && `${formatLKR(payment.amount)} are taken out of Cashflow, and ${invoice?.doc_no ?? 'the invoice'} is open again.`} confirmLabel="Yes, it bounced" loading={busy === 'bounced'} onConfirm={() => cheque('bounced')} />
    </div>
  )
}
