import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Check, Copy, Pencil, Plus, Printer, Trash2 } from 'lucide-react'
import PageHeader from '@/components/layout/PageHeader'
import Button from '@/components/ui/Button'
import DownloadPdfButton from '@/components/ui/DownloadPdfButton'
import { RowMenu } from '@/components/ui/DropdownMenu'
import EmptyState, { LoadError } from '@/components/ui/EmptyState'
import { SearchInput } from '@/components/ui/Input'
import Money from '@/components/ui/Money'
import Stats from '@/components/ui/Stats'
import { Segmented } from '@/components/ui/Tabs'
import { ShowMore, Table, TableBones, TBody, TD, TFoot, TH, THead, TR } from '@/components/ui/Table'
import { useLoad } from '@/hooks/useLoad'
import { useMore } from '@/hooks/useMore'
import { useNewParam } from '@/hooks/useNewParam'
import { useTitle, useUrlState } from '@/hooks/usePage'
import { count, formatDate, formatLKR, formatNumber } from '@/lib/format'
import { listInvoices } from '../api'
import { DeleteInvoiceDialog, MarkPaidDialog } from '../components/InvoiceDialogs'
import InvoiceFormModal from '../components/InvoiceFormModal'
import { INVOICE_STATUSES, InvoiceStatus, invoiceState, isUnpaid } from '../components/InvoiceStatusBadge'

const who = i => i.customer?.company || i.customer?.name || '—'
const sum = list => list.reduce((s, i) => s + Number(i.total ?? 0), 0)
const VIEWS = [
  { value: 'all', label: 'All', is: () => true }, { value: 'unpaid', label: 'Unpaid', is: isUnpaid }, { value: 'overdue', label: 'Overdue', is: i => invoiceState(i) === 'overdue' },
  { value: 'paid', label: 'Paid', is: i => i.status === 'paid' }, { value: 'draft', label: 'Draft', is: i => i.status === 'draft' }, { value: 'cancelled', label: 'Cancelled', is: i => i.status === 'cancelled' }
]

export default function InvoicesListPage() {
  const navigate = useNavigate()
  const { data, error, loading, reload } = useLoad('invoices', listInvoices)
  const [q, setQ] = useUrlState('q')
  const [view, setView] = useUrlState('status', 'all')
  const [params] = useSearchParams()
  const [form, setForm] = useState(null) // { invoice } to change one, { start } for a new one
  const [paying, setPaying] = useState(null)
  const [removing, setRemoving] = useState(null)
  useTitle('Invoices')
  useNewParam(() => setForm({ start: { customerId: params.get('customer'), projectId: params.get('project') } }))

  const found = useMemo(() => {
    const words = q.trim().toLowerCase()
    return (data ?? []).filter(i => !words || [i.invoice_no, i.customer?.name, i.customer?.company, i.project?.name].some(v => v?.toLowerCase().includes(words)))
  }, [data, q])
  const now = VIEWS.find(v => v.value === view) ?? VIEWS[0]
  const list = found.filter(now.is), counted = list.filter(i => i.status !== 'cancelled' || view === 'cancelled')
  // Unpaid, paid and drafts add up to the total: a list whose parts do not make the whole looks wrong.
  const parts = [['Unpaid', isUnpaid], ['Paid', i => i.status === 'paid'], ['Drafts', i => i.status === 'draft']].map(([label, is]) => [label, list.filter(is)]).filter(([, some]) => some.length)
  const { shown, left, more } = useMore(list, q + view)
  const of = v => found.filter(VIEWS.find(x => x.value === v).is)

  return (
    <>
      <PageHeader
        title="Invoices"
        actions={<>
          <DownloadPdfButton disabled={!list.length} data={() => ({
            title: 'Invoices', subtitle: `${view === 'all' ? 'All' : now.label}, ${count(list.length, 'invoice')}`,
            columns: [{ header: 'Number', dataKey: 'no' }, { header: 'Customer', dataKey: 'customer' }, { header: 'Status', dataKey: 'status' }, { header: 'Total (LKR)', dataKey: 'total', align: 'right' }, { header: 'Issued', dataKey: 'issued' }, { header: 'Due', dataKey: 'due' }],
            rows: list.map(i => ({ no: i.invoice_no, customer: who(i), status: INVOICE_STATUSES.find(s => s.value === invoiceState(i))?.label ?? i.status, total: formatNumber(i.total), issued: formatDate(i.issue_date), due: formatDate(i.due_date) })),
            summary: [...(parts.length > 1 ? parts : []).map(([label, of]) => ({ label, value: formatLKR(sum(of)) })), { label: counted.length < list.length ? 'Total without cancelled' : 'Total', value: formatLKR(sum(counted)) }]
          })} />
          <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setForm({ start: {} })}>New invoice</Button>
        </>}
      />
      {error && !data ? <LoadError error={error} onRetry={reload} what="the invoices" />
        : data && !data.length ? <EmptyState title="No invoices yet" description="Write one for a customer, print it or send the PDF, and mark it as paid when the money comes." action={<Button onClick={() => setForm({ start: {} })}>New invoice</Button>} />
        : <>
          <Stats className="mb-5" loading={loading} items={[
            { label: 'Unpaid', value: <Money value={sum(of('unpaid'))} />, note: count(of('unpaid').length, 'invoice') },
            { label: 'Overdue', value: <Money value={sum(of('overdue'))} />, note: count(of('overdue').length, 'invoice'), tone: of('overdue').length ? 'bad' : undefined },
            { label: 'Paid', value: <Money value={sum(of('paid'))} />, note: count(of('paid').length, 'invoice') },
            of('draft').length > 0 && { label: 'Drafts', value: <Money value={sum(of('draft'))} />, note: `${count(of('draft').length, 'invoice')}, not sent yet` }
          ]} />
          {loading ? <TableBones cols={6} /> : <>
            <div className="mb-3 flex flex-wrap items-center gap-3">
              <SearchInput value={q} onChange={setQ} placeholder="Number, customer, project" label="Search invoices" />
              <Segmented label="Status" value={now.value} onChange={setView} items={VIEWS.map(v => ({ value: v.value, label: v.label, count: of(v.value).length }))} />
            </div>
            {!list.length ? <EmptyState title="No invoice matches" action={<Button variant="subtle" to="/invoices">Show all invoices</Button>} /> : <>
              <Table label="Invoices" drop="4">
                <THead><TH>Number</TH><TH>Customer</TH><TH>Status</TH><TH>Issued</TH><TH>Due</TH><TH align="right">Total (LKR)</TH><TH><span className="sr-only">Actions</span></TH></THead>
                <TBody>
                  {shown.map(i => (
                    <TR key={i.id} to={`/invoices/${i.invoice_no}`}>
                      <TD at="title"><Link to={`/invoices/${i.invoice_no}`} className="num font-medium">{i.invoice_no}</Link></TD>
                      <TD at="break">{who(i)}</TD>
                      <TD><InvoiceStatus invoice={i} /></TD>
                      <TD at="hide" className="num">{formatDate(i.issue_date)}</TD>
                      <TD className="num">{i.due_date && <><span className="sm:hidden">due </span>{formatDate(i.due_date)}</>}</TD>
                      <TD at="value" align="right"><Money value={i.total} /></TD>
                      <TD at="end" align="right">
                        <RowMenu label={`Actions for ${i.invoice_no}`} items={[
                          i.status !== 'paid' && i.status !== 'cancelled' && { label: 'Mark as paid…', icon: Check, onClick: () => setPaying(i) },
                          { label: 'Print', icon: Printer, to: `/invoices/${i.invoice_no}/print` },
                          { label: 'Edit', icon: Pencil, onClick: () => setForm({ invoice: i }) },
                          { label: 'Make a copy', icon: Copy, onClick: () => setForm({ start: { copyOf: i.id } }) },
                          { separator: true },
                          { label: 'Delete…', icon: Trash2, danger: true, onClick: () => setRemoving(i) }
                        ]} />
                      </TD>
                    </TR>
                  ))}
                </TBody>
                {!left && <TFoot><TR><TD at="title">Total of {count(counted.length, 'invoice')}{counted.length < list.length && <span className="font-normal text-soft">, without cancelled</span>}</TD>{[1, 2, 3, 4].map(k => <TD key={k} at="hide" />)}<TD at="value" align="right"><Money value={sum(counted)} /></TD><TD at="hide" /></TR></TFoot>}
              </Table>
              <ShowMore left={left} more={more} />
            </>}
          </>}
        </>}
      <InvoiceFormModal open={!!form} onClose={() => setForm(null)} invoice={form?.invoice} start={form?.start} onSaved={saved => form.invoice ? reload() : navigate(`/invoices/${saved.invoice_no}`)} />
      <MarkPaidDialog invoice={paying} onClose={() => setPaying(null)} onDone={reload} />
      <DeleteInvoiceDialog invoice={removing} onClose={() => setRemoving(null)} onDone={reload} />
    </>
  )
}
