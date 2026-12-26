import { Fragment, useMemo, useState } from 'react'
import { ClipboardCheck } from 'lucide-react'
import PageHeader from '@/components/layout/PageHeader'
import Button from '@/components/ui/Button'
import DownloadPdfButton from '@/components/ui/DownloadPdfButton'
import EmptyState, { LoadError } from '@/components/ui/EmptyState'
import Select from '@/components/ui/Select'
import Status from '@/components/ui/Status'
import { Table, TableBones, TBody, TD, TH, THead, TR } from '@/components/ui/Table'
import { useLoad } from '@/hooks/useLoad'
import { useNewParam } from '@/hooks/useNewParam'
import { useTitle, useUrlState } from '@/hooks/usePage'
import { count, formatDate } from '@/lib/format'
import { listCountSheets, listMovements } from '../api'
import { onHand } from '../lib/stock'
import CountModal from '../components/CountModal'
import { useInventory } from './InventoryLayout'

/** What was counted by hand, next to what the system said. */
export default function ReconciliationPage() {
  const { locations, stock, can, reload: reloadStock } = useInventory()
  const { data, error, loading, reload } = useLoad('counts', async () => { const [sheets, deliveries] = await Promise.all([listCountSheets(), listMovements({ type: 'DELIVERED_TO_SITE' })]); return { sheets, deliveries } })
  const [id, setId] = useUrlState('sheet')
  const [counting, setCounting] = useState(false)
  useTitle('Stock counts')
  useNewParam(() => can.manage && setCounting(true))
  const sheet = data?.sheets.find(s => s.id === id) ?? data?.sheets[0]
  const place = locations.find(l => l.id === sheet?.location_id)

  // Older sheets say how much was used, to compare with what the delivery notes say. Newer ones say what the system expected.
  const usage = sheet?.lines.some(l => l.used != null)
  const rows = useMemo(() => (sheet?.lines ?? []).map(l => {
    const now = l.product_ids.reduce((s, p) => s + onHand(stock, p, sheet.location_id), 0)
    if (!usage) return { ...l, now, diff: l.expected == null ? null : l.left - l.expected }
    const moves = data.deliveries.filter(m => l.product_ids.includes(m.product_id) && m.moved_on <= sheet.counted_on), delivered = moves.reduce((s, m) => s + m.qty, 0)
    return { ...l, now, delivered, papers: [...new Set(moves.map(m => m.document?.doc_no ?? m.reference).filter(Boolean))], diff: l.used == null ? null : l.used - delivered }
  }), [sheet, stock, data, usage])
  const off = rows.filter(r => r.diff).length
  const verdict = r => (r.diff == null ? '—' : r.diff === 0 ? 'agrees' : usage ? (r.diff > 0 ? `${r.diff} without a delivery note` : `${-r.diff} more delivered than used`) : r.diff > 0 ? `${r.diff} more than expected` : `${-r.diff} missing`)
  const saved = async () => { await Promise.all([reload(), reloadStock()]); setId('') }

  return (
    <>
      <PageHeader
        title="Stock counts" description="Count by hand now and then, and see whether the system is right."
        actions={<>
          {sheet && <DownloadPdfButton data={() => ({
            title: 'Stock count', subtitle: `${place?.name}, ${formatDate(sheet.counted_on)}`,
            columns: usage ? [{ header: 'Product', dataKey: 'l' }, { header: 'Used', dataKey: 'u', align: 'right' }, { header: 'On delivery notes', dataKey: 'e', align: 'right' }, { header: 'Difference', dataKey: 'd' }, { header: 'Left', dataKey: 'c', align: 'right' }] : [{ header: 'Product', dataKey: 'l' }, { header: 'Expected', dataKey: 'e', align: 'right' }, { header: 'Counted', dataKey: 'c', align: 'right' }, { header: 'Difference', dataKey: 'd' }],
            rows: rows.map(r => ({ l: r.label, u: String(r.used ?? '—'), e: String((usage ? r.delivered : r.expected) ?? '—'), c: String(r.left ?? '—'), d: verdict(r) }))
          })} />}
          {can.manage && <Button leftIcon={<ClipboardCheck className="h-4 w-4" />} onClick={() => setCounting(true)}>Count stock</Button>}
        </>}
      />
      {error && !data ? <LoadError error={error} onRetry={reload} what="the counts" /> : loading ? <TableBones cols={5} /> : !sheet ? (
        <EmptyState title="Nothing was counted yet" description="Go through the shelf with a phone in your hand and type what is there. The system shows what does not agree." action={can.manage && <Button onClick={() => setCounting(true)}>Count stock</Button>} />
      ) : <>
        <div className="strip mb-5 flex flex-wrap items-center gap-x-8 gap-y-3 px-5 py-3.5">
          <div className="min-w-0"><div className="text-md font-semibold">{place?.name}, {formatDate(sheet.counted_on)}</div>{sheet.notes && <div className="max-w-read text-soft">{sheet.notes}</div>}</div>
          <div>{off ? <Status mark="late" tone="warn">{count(off, 'product')} of {rows.length} do not agree</Status> : <Status mark="done" tone="good">Everything agrees</Status>}</div>
          {data.sheets.length > 1 && <Select small hideLabel label="Which count" value={sheet.id} onChange={e => setId(e.target.value)} options={data.sheets.map(s => ({ value: s.id, label: `${formatDate(s.counted_on)}, ${locations.find(l => l.id === s.location_id)?.name ?? ''}` }))} wrapClassName="ml-auto w-60" />}
        </div>
        <Table label="Stock count" drop="7">
          <THead><TH>Product</TH>{usage ? <><TH align="right">Used</TH><TH align="right">On delivery notes</TH></> : <TH align="right">Expected</TH>}{!usage && <TH align="right">Counted</TH>}<TH>Difference</TH>{usage && <TH align="right">Left</TH>}<TH align="right">There now</TH>{usage && <TH>Documents</TH>}</THead>
          <TBody>
            {rows.map(r => (
              <TR key={r.label}>
                <TD at="title" className="font-medium">{r.label}{r.note && <div className="text-sm font-normal text-soft">{r.note}</div>}</TD>
                {usage ? <><TD align="right"><span className="sm:hidden">used </span>{r.used ?? '—'}</TD><TD align="right"><span className="sm:hidden">delivered </span>{r.delivered}</TD></> : <TD align="right"><span className="sm:hidden">expected </span>{r.expected ?? '—'}</TD>}
                {!usage && <TD align="right"><span className="sm:hidden">counted </span>{r.left}</TD>}
                <TD at="value">{r.diff == null ? <span className="text-soft">—</span> : r.diff === 0 ? <Status mark="done" tone="good">Agrees</Status> : <Status mark="late" tone={r.diff < 0 ? 'bad' : 'warn'}><span className="first-letter:uppercase">{verdict(r)}</span></Status>}</TD>
                {usage && <TD align="right"><span className="sm:hidden">left </span>{r.left}</TD>}
                <TD align="right"><span className="sm:hidden">now </span>{r.now}</TD>
                {usage && <TD at="break" className="text-sm text-soft sm:max-w-[230px]">{r.papers.map((n, i) => <Fragment key={n}>{i > 0 && ', '}<span className="whitespace-nowrap">{n}</span></Fragment>)}</TD>}
              </TR>
            ))}
          </TBody>
        </Table>
        <p className="mt-3 max-w-read text-sm text-soft">{usage ? '“Without a delivery note” means more was used than the delivery notes say: something was handed over without one, or the count is wrong.' : 'A difference stays in this list even after the stock was corrected, so that you can see it later.'}</p>
      </>}
      <CountModal open={counting} onClose={() => setCounting(false)} onSaved={saved} />
    </>
  )
}
