import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Plus } from 'lucide-react'
import PageHeader from '@/components/layout/PageHeader'
import Button from '@/components/ui/Button'
import DownloadPdfButton from '@/components/ui/DownloadPdfButton'
import EmptyState, { LoadError } from '@/components/ui/EmptyState'
import Select from '@/components/ui/Select'
import { ShowMore, Table, TableBones, TBody, TD, TH, THead, TR } from '@/components/ui/Table'
import { useLoad } from '@/hooks/useLoad'
import { useMore } from '@/hooks/useMore'
import { useTitle } from '@/hooks/usePage'
import { count, formatDate, list as words } from '@/lib/format'
import { listMovements } from '../api'
import { MOVEMENT_TYPES } from '../lib/stock'
import MovementFormModal from '../components/MovementFormModal'
import { useInventory } from './InventoryLayout'

const label = m => MOVEMENT_TYPES[m.type]?.label ?? m.type
/** The database writes "Deployment 2026-12-26" on what a trip moved. */
const note = m => words([m.document?.doc_no ?? m.reference?.replace(/^Deployment (\d{4}-\d\d-\d\d)$/, (_, day) => `Trip on ${formatDate(day)}`), m.reason || m.note])

/** Every change in stock, newest first. A mistake is put right with a correction, never by changing a line. */
export default function MovementsPage() {
  const [params, setParams] = useSearchParams()
  const { products, locations } = useInventory()
  const [moving, setMoving] = useState(null)
  const f = { productId: params.get('product') || undefined, locationId: params.get('location') || undefined, type: params.get('type') || undefined }
  const { data, error, loading, reload } = useLoad(`movements:${f.productId}:${f.locationId}:${f.type}`, () => listMovements(f))
  const { shown, left, more } = useMore(data ?? [], params.toString())
  useTitle('Stock movements')
  const set = key => e => setParams(p => { const q = new URLSearchParams(p); e.target.value ? q.set(key, e.target.value) : q.delete(key); return q }, { replace: true })
  const product = products.find(p => p.id === f.productId), any = f.productId || f.locationId || f.type

  return (
    <>
      <PageHeader
        title="Movements" description={product ? `What happened to: ${product.name}` : 'Everything that came in, moved or went out.'}
        actions={<>
          <DownloadPdfButton disabled={!data?.length} data={() => ({
            title: 'Stock movements', subtitle: words([product?.name, locations.find(l => l.id === f.locationId)?.name, MOVEMENT_TYPES[f.type]?.label, count(data.length, 'movement')]), orientation: 'landscape',
            columns: [{ header: 'Day', dataKey: 'd' }, { header: 'What happened', dataKey: 't' }, { header: 'Product', dataKey: 'p' }, { header: 'Pieces', dataKey: 'q', align: 'right' }, { header: 'From', dataKey: 'f' }, { header: 'To', dataKey: 'o' }, { header: 'Note', dataKey: 'n' }],
            rows: data.map(m => ({ d: formatDate(m.moved_on), t: label(m), p: m.product?.name, q: String(m.qty), f: m.from?.name ?? '', o: m.to?.name ?? '', n: note(m) }))
          })} />
          <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setMoving({ type: 'TRANSFER_TO_VEHICLE', product: f.productId })}>Record a movement</Button>
        </>}
      />
      <div className="mb-3 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        <Select small hideLabel label="Product" value={f.productId ?? ''} onChange={set('product')} placeholder="All products" wrapClassName="max-sm:col-span-2 sm:w-72" options={products.filter(p => p.is_stock).map(p => ({ value: p.id, label: p.name }))} />
        <Select small hideLabel label="Place" value={f.locationId ?? ''} onChange={set('location')} placeholder="All places" wrapClassName="sm:w-52" options={locations.map(l => ({ value: l.id, label: l.name }))} />
        <Select small hideLabel label="What happened" value={f.type ?? ''} onChange={set('type')} placeholder="Everything" wrapClassName="sm:w-48" options={Object.entries(MOVEMENT_TYPES).map(([value, t]) => ({ value, label: t.label }))} />
        {any && <Button variant="ghost" onClick={() => setParams({}, { replace: true })}>Show all</Button>}
      </div>
      {error && !data ? <LoadError error={error} onRetry={reload} what="the movements" /> : loading ? <TableBones cols={6} /> : !data.length ? (
        <EmptyState title={any ? 'Nothing like that has happened' : 'No movements yet'} description={any ? undefined : 'They start when you receive the first stock.'} />
      ) : <>
        <Table label="Stock movements">
          <THead><TH>Day</TH><TH>What happened</TH><TH>Product</TH><TH align="right">Pieces</TH><TH>From</TH><TH>To</TH><TH>Note</TH></THead>
          <TBody>
            {shown.map(m => (
              <TR key={m.id}>
                <TD className="num">{formatDate(m.moved_on)}</TD>
                <TD className="whitespace-nowrap">{label(m)}</TD>
                <TD at="title" className="font-medium">{m.product?.name}</TD>
                <TD at="value" align="right" className="font-medium">{m.qty}</TD>
                <TD>{m.from && <><span className="sm:hidden">from </span>{m.from.name}</>}</TD>
                <TD>{m.to && <><span className="sm:hidden">to </span>{m.to.name}</>}</TD>
                <TD at="break" className="max-w-[260px] text-sm text-soft">{note(m)}</TD>
              </TR>
            ))}
          </TBody>
        </Table>
        <ShowMore left={left} more={more} />
      </>}
      <MovementFormModal start={moving} onClose={() => setMoving(null)} onSaved={reload} />
    </>
  )
}
