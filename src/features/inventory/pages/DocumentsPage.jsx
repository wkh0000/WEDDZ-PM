import { useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { FileDown, Plus, Truck } from 'lucide-react'
import PageHeader from '@/components/layout/PageHeader'
import Button from '@/components/ui/Button'
import DownloadPdfButton from '@/components/ui/DownloadPdfButton'
import { RowMenu } from '@/components/ui/DropdownMenu'
import EmptyState, { LoadError } from '@/components/ui/EmptyState'
import { SearchInput } from '@/components/ui/Input'
import Money from '@/components/ui/Money'
import Select from '@/components/ui/Select'
import Stats from '@/components/ui/Stats'
import { Segmented } from '@/components/ui/Tabs'
import { ShowMore, Table, TableBones, TBody, TD, TH, THead, TR } from '@/components/ui/Table'
import { useToast } from '@/context/ToastContext'
import { useLoad } from '@/hooks/useLoad'
import { useMore } from '@/hooks/useMore'
import { useTitle, useUrlState } from '@/hooks/usePage'
import { count, formatDate, formatLKR, formatNumber, list } from '@/lib/format'
import { say } from '@/lib/errors'
import { listDocuments, listPayments } from '../api'
import { invoiceBalance } from '../lib/stock'
import { downloadDocument } from '../docs'
import DeliverModal from '../components/DeliverModal'
import DocumentDrawer from '../components/DocumentDrawer'
import { DocumentStatus, documentState, KINDS } from '../components/DocumentStatus'
import RecordPaymentModal from '../components/RecordPaymentModal'
import { useInventory } from './InventoryLayout'

export default function DocumentsPage() {
  const toast = useToast(), navigate = useNavigate()
  const { clients, locations, can } = useInventory()
  const { data, error, loading, reload } = useLoad('inv-documents', async () => { const [docs, payments] = await Promise.all([listDocuments(), can.finance ? listPayments() : []]); return { docs, payments } })
  const [q, setQ] = useUrlState('q')
  const [kind, setKind] = useUrlState('kind', 'all')
  const [client, setClient] = useUrlState('client')
  const [site, setSite] = useUrlState('place')
  const [params, setParams] = useSearchParams()
  const [paying, setPaying] = useState(null)
  const [delivering, setDelivering] = useState(false)
  const opened = useRef(false)
  useTitle(can.finance ? 'Inventory documents' : 'Delivery notes')

  const docs = data?.docs ?? [], payments = data?.payments ?? [], invoices = useMemo(() => docs.filter(d => d.type === 'INVOICE'), [docs])
  const place = id => locations.find(l => l.id === id)?.name, paymentOf = d => payments.find(p => p.receipt_id === d.id)
  const found = useMemo(() => {
    const words = q.trim().toLowerCase()
    return docs.filter(d => (!client || d.client_id === client) && (!site || d.site_ids.includes(site)) && (!words || [d.doc_no, d.title, ...d.site_ids.map(place)].some(v => v?.toLowerCase().includes(words))))
  }, [docs, q, client, site, locations]) // eslint-disable-line react-hooks/exhaustive-deps
  const rows = kind === 'all' ? found : found.filter(d => d.type === kind)
  const { shown, left, more } = useMore(rows, q + kind + client + site)
  const open = invoices.filter(d => d.status === 'open'), balance = d => invoiceBalance(d, invoices, payments), sum = (l, f) => l.reduce((s, x) => s + Number(f(x)), 0)
  const good = payments.filter(p => p.cheque_status !== 'bounced'), pending = payments.filter(p => p.cheque_status === 'pending'), late = open.filter(d => documentState(d) === 'late')
  const kinds = Object.entries(KINDS).filter(([k]) => docs.some(d => d.type === k))

  const show = id => { const again = params.has('doc'); if (!again) opened.current = true; setParams(p => { const n = new URLSearchParams(p); n.set('doc', id); return n }, { replace: again, preventScrollReset: true }) }
  const hide = () => { if (opened.current) { opened.current = false; navigate(-1) } else setParams(p => { const n = new URLSearchParams(p); n.delete('doc'); return n }, { replace: true }) }
  const pdf = d => downloadDocument(d, { clients, locations }).then(reload, err => toast.error(say(err, 'The PDF did not open.')))

  return (
    <>
      <PageHeader
        title={can.finance ? 'Documents' : 'Delivery notes'}
        actions={<>
          {can.finance && <DownloadPdfButton disabled={!rows.length} data={() => ({
            title: 'Inventory documents', subtitle: list([kind === 'all' ? null : KINDS[kind], clients.find(c => c.id === client)?.company, place(site), count(rows.length, 'document')]),
            columns: [{ header: 'Number', dataKey: 'n' }, { header: 'Kind', dataKey: 'k' }, { header: 'Date', dataKey: 'd' }, { header: 'Place', dataKey: 'p' }, { header: 'Amount (LKR)', dataKey: 'a', align: 'right' }, { header: 'Still open (LKR)', dataKey: 'o', align: 'right' }],
            rows: rows.map(d => ({ n: d.doc_no, k: KINDS[d.type], d: formatDate(d.doc_date), p: list(d.site_ids.map(place)) || d.title, a: d.type === 'DELIVERY_NOTE' ? '' : formatNumber(d.total), o: d.type === 'INVOICE' && d.status === 'open' ? formatNumber(balance(d)) : '' })),
            summary: [{ label: 'Still to be paid', value: formatLKR(sum(rows.filter(d => d.type === 'INVOICE' && d.status === 'open'), balance)) }]
          })} />}
          <Button variant={can.finance ? 'subtle' : 'primary'} leftIcon={<Truck className="h-4 w-4" />} onClick={() => setDelivering(true)}>Deliver</Button>
          {can.finance && <Button to="/inventory/invoices/new" leftIcon={<Plus className="h-4 w-4" />}>New invoice</Button>}
        </>}
      />
      {error && !data ? <LoadError error={error} onRetry={reload} what="the documents" /> : loading ? <TableBones cols={5} /> : !docs.length ? (
        <EmptyState title={can.finance ? 'No documents yet' : 'No delivery notes yet'} description="The first one is made when you deliver something." action={<Button onClick={() => setDelivering(true)}>Deliver</Button>} />
      ) : <>
        {can.finance && <Stats className="mb-5" items={[
          { label: 'Still to be paid', value: <Money value={sum(open, balance)} />, note: late.length ? `${count(open.length, 'invoice')}, ${late.length} overdue` : count(open.length, 'open invoice'), tone: late.length ? 'bad' : undefined },
          { label: 'Received', value: <Money value={sum(good, p => p.amount)} />, note: count(good.length, 'payment') },
          pending.length > 0 && { label: 'Cheques not cleared yet', value: <Money value={sum(pending, p => p.amount)} />, note: 'counted as received' }
        ]} />}
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <SearchInput value={q} onChange={setQ} placeholder="Number, title, place" label="Search documents" />
          {kinds.length > 1 && <Segmented label="Kind" value={kind} onChange={setKind} items={[{ value: 'all', label: 'All', count: found.length }, ...kinds.map(([value, label]) => ({ value, label: `${label}s`, count: found.filter(d => d.type === value).length }))]} />}
          {clients.length > 1 && <Select small hideLabel label="Client" value={client} onChange={e => setClient(e.target.value)} placeholder="All clients" wrapClassName="w-full sm:w-48" options={clients.map(c => ({ value: c.id, label: c.company || c.contact_name }))} />}
          <Select small hideLabel label="Place" value={site} onChange={e => setSite(e.target.value)} placeholder="All places" wrapClassName="w-full sm:w-52" options={locations.filter(l => l.kind === 'site' && (!client || l.client_id === client)).map(l => ({ value: l.id, label: l.name }))} />
        </div>
        {!rows.length ? <EmptyState title="No document matches" action={<Button variant="subtle" to="/inventory/documents">Show all</Button>} /> : <>
          <Table label="Documents">
            <THead><TH>Number</TH><TH>Date</TH><TH>Place</TH><TH>Status</TH>{can.finance && <TH align="right">Amount (LKR)</TH>}<TH><span className="sr-only">Actions</span></TH></THead>
            <TBody>
              {shown.map(d => {
                const rest = d.type === 'INVOICE' && d.status === 'open' ? balance(d) : null
                return (
                  <TR key={d.id} onOpen={() => show(d.id)}>
                    <TD at="title"><button type="button" className="num select-text whitespace-nowrap rounded font-medium" onClick={() => show(d.id)}>{d.doc_no}</button><div className="text-sm text-soft">{KINDS[d.type]}</div></TD>
                    <TD className="num">{formatDate(d.doc_date)}</TD>
                    <TD at="break" className="max-w-[300px]">{list(d.site_ids.map(place)) || d.title}</TD>
                    <TD><DocumentStatus doc={d} payment={paymentOf(d)} /></TD>
                    {can.finance && <TD at="value" align="right">{d.type !== 'DELIVERY_NOTE' && <Money value={d.total} />}{rest !== null && rest < Number(d.total) && <div className="text-sm text-soft">open <Money value={rest} /></div>}</TD>}
                    <TD at="end" align="right"><RowMenu label={`Actions for ${d.doc_no}`} items={[{ label: 'Open', onClick: () => show(d.id) }, { label: 'PDF', icon: FileDown, onClick: () => pdf(d) }, can.finance && d.type === 'INVOICE' && d.status === 'open' && { label: 'Record a payment', onClick: () => setPaying(d) }]} /></TD>
                  </TR>
                )
              })}
            </TBody>
          </Table>
          <ShowMore left={left} more={more} />
        </>}
      </>}
      <DocumentDrawer doc={docs.find(d => d.id === params.get('doc')) ?? null} onClose={hide} invoices={invoices} payments={payments} onPay={setPaying} onChanged={reload} onOpen={show} />
      <DeliverModal open={delivering} onClose={() => setDelivering(false)} clientId={client || undefined} onDelivered={reload} />
      <RecordPaymentModal invoice={paying} onClose={() => setPaying(null)} invoices={invoices} payments={payments} onSaved={reload} />
    </>
  )
}
