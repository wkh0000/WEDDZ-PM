import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ClipboardCheck, PackagePlus } from 'lucide-react'
import PageHeader from '@/components/layout/PageHeader'
import Button from '@/components/ui/Button'
import DownloadPdfButton from '@/components/ui/DownloadPdfButton'
import { RowMenu } from '@/components/ui/DropdownMenu'
import EmptyState from '@/components/ui/EmptyState'
import { SearchInput } from '@/components/ui/Input'
import Money from '@/components/ui/Money'
import Stats from '@/components/ui/Stats'
import { StatusMark } from '@/components/ui/Status'
import { Segmented } from '@/components/ui/Tabs'
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/Table'
import { useTitle, useUrlState } from '@/hooks/usePage'
import { count, formatDate, formatLKR, formatNumber } from '@/lib/format'
import { today } from '@/lib/dates'
import { onHand } from '../lib/stock'
import MovementFormModal from '../components/MovementFormModal'
import { useInventory } from './InventoryLayout'

export default function StockPage() {
  const { products, locations, stock, can } = useInventory()
  const [q, setQ] = useUrlState('q')
  const [view, setView] = useUrlState('show', 'all')
  const [moving, setMoving] = useState(null)
  useTitle('Stock')

  const offices = locations.filter(l => l.kind === 'office' && l.active), vans = locations.filter(l => l.kind === 'vehicle' && l.active), sites = locations.filter(l => l.kind === 'site')
  const all = useMemo(() => {
    const at = (p, list) => list.reduce((s, l) => s + onHand(stock, p.id, l.id), 0)
    return products.filter(p => p.is_stock && p.active).map(p => { const office = at(p, offices); return { ...p, office, van: at(p, vans), site: at(p, sites), low: p.low_stock_threshold > 0 && office < p.low_stock_threshold } })
  }, [products, locations, stock]) // eslint-disable-line react-hooks/exhaustive-deps

  const words = q.trim().toLowerCase(), low = all.filter(p => p.low), unpriced = all.filter(p => p.price == null && !p.is_free)
  const rows = (view === 'low' ? low : view === 'unpriced' ? unpriced : all).filter(p => !words || [p.name, p.sku, p.category, p.brand_model].some(v => v?.toLowerCase().includes(words)))
  const sum = key => all.reduce((s, p) => s + p[key], 0), worth = all.reduce((s, p) => s + p.office * Number(p.price ?? 0), 0)
  const price = p => (p.is_free ? 'Free' : p.price == null ? <span className="text-warn">No price yet</span> : <Money value={p.price} />)

  return (
    <>
      <PageHeader
        title="Stock"
        actions={<>
          <DownloadPdfButton disabled={!rows.length} data={() => ({
            title: 'Stock', subtitle: `On ${formatDate(today())}, ${count(rows.length, 'product')}`,
            columns: [{ header: 'Product', dataKey: 'n' }, { header: 'Code', dataKey: 'c' }, { header: 'Price (LKR)', dataKey: 'p', align: 'right' }, ...offices.map(l => ({ header: l.name, dataKey: l.id, align: 'right' })), ...vans.map(l => ({ header: l.name, dataKey: l.id, align: 'right' })), { header: 'At clients', dataKey: 's', align: 'right' }],
            rows: rows.map(p => ({ n: p.name, c: p.sku ?? '', p: p.is_free ? 'Free' : p.price == null ? '—' : formatNumber(p.price), s: String(p.site), ...Object.fromEntries([...offices, ...vans].map(l => [l.id, String(onHand(stock, p.id, l.id))])) })),
            summary: [{ label: 'Office stock at selling price', value: formatLKR(rows.reduce((s, p) => s + p.office * Number(p.price ?? 0), 0)) }]
          })} />
          {can.manage && <Button variant="subtle" to="/inventory/reconciliation?new=1" leftIcon={<ClipboardCheck className="h-4 w-4" />}><span>Count<span className="max-sm:hidden"> stock</span></span></Button>}
          {can.manage && <Button leftIcon={<PackagePlus className="h-4 w-4" />} onClick={() => setMoving({ type: 'PURCHASE' })}>Receive stock</Button>}
        </>}
      />
      {!all.length ? <EmptyState title="No products in stock yet" description="Add the products first, then receive what you have." action={can.manage && <Button to="/inventory/products?new=1">Add product</Button>} /> : <>
        <Stats className="mb-5" items={[
          { label: 'In the office', value: sum('office').toLocaleString('en-LK'), note: <>worth <Money value={worth} /></> },
          { label: 'On vehicles', value: sum('van').toLocaleString('en-LK'), note: count(vans.length, 'vehicle') },
          { label: 'At clients', value: sum('site').toLocaleString('en-LK'), note: count(sites.filter(s => s.active).length, 'place') },
          { label: 'Running low', value: low.length, note: low.length ? low.slice(0, 2).map(p => p.dn_name || p.name).join(', ') : 'nothing', tone: low.length ? 'bad' : undefined }
        ]} />
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <SearchInput value={q} onChange={setQ} placeholder="Product or code" label="Search stock" />
          <Segmented label="Which products" value={view} onChange={setView} items={[{ value: 'all', label: 'All', count: all.length }, { value: 'low', label: 'Running low', count: low.length }, ...(unpriced.length ? [{ value: 'unpriced', label: 'No price yet', count: unpriced.length }] : [])]} />
        </div>
        {!rows.length ? <EmptyState title="No product matches" action={<Button variant="subtle" to="/inventory">Show all products</Button>} /> : (
          <Table label="Stock">
            <THead><TH>Product</TH><TH align="right">Price (LKR)</TH>{[...offices, ...vans].map(l => <TH key={l.id} align="right">{l.name}</TH>)}<TH align="right">At clients</TH><TH><span className="sr-only">Actions</span></TH></THead>
            <TBody>
              {rows.map(p => (
                <TR key={p.id} to={`/inventory/movements?product=${p.id}`}>
                  <TD at="title"><Link to={`/inventory/movements?product=${p.id}`} className="font-medium">{p.name}</Link>{p.sku && <div className="text-sm text-soft">{p.sku}</div>}</TD>
                  <TD align="right">{price(p)}</TD>
                  {offices.map(l => (
                    <TD key={l.id} at="value" align="right" className="font-medium">
                      <span className={p.low ? 'text-bad' : undefined}>{p.low && <StatusMark mark="late" tone="bad" className="mr-1.5 inline align-[-2px]" />}{onHand(stock, p.id, l.id)}</span>
                      {p.low && <div className="text-sm font-normal text-soft">at least {p.low_stock_threshold}</div>}
                    </TD>
                  ))}
                  {vans.map(l => { const n = onHand(stock, p.id, l.id); return <TD key={l.id} align="right" className={n ? undefined : 'max-sm:!hidden'}><span className="sm:hidden">{l.name}: </span>{n || <span className="text-soft">0</span>}</TD> })}
                  <TD align="right" className={p.site ? undefined : 'max-sm:!hidden'}><span className="sm:hidden">at clients: </span>{p.site || <span className="text-soft">0</span>}</TD>
                  <TD at="end" align="right">
                    <RowMenu label={`Actions for ${p.name}`} items={[
                      can.manage && { label: 'Receive', onClick: () => setMoving({ type: 'PURCHASE', product: p.id }) }, { label: 'Load on a vehicle', onClick: () => setMoving({ type: 'TRANSFER_TO_VEHICLE', product: p.id }) },
                      can.admin && { label: 'Correct the number', onClick: () => setMoving({ type: 'ADJUSTMENT', product: p.id }) }, can.admin && { label: 'Damaged or lost', onClick: () => setMoving({ type: 'DAMAGED', product: p.id }) },
                      { separator: true }, { label: 'What happened to it', to: `/inventory/movements?product=${p.id}` }
                    ]} />
                  </TD>
                </TR>
              ))}
            </TBody>
          </Table>
        )}
      </>}
      <MovementFormModal start={moving} onClose={() => setMoving(null)} />
    </>
  )
}
