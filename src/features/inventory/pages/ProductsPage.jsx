import { useMemo, useState } from 'react'
import { Plus } from 'lucide-react'
import PageHeader from '@/components/layout/PageHeader'
import Badge from '@/components/ui/Badge'
import Button from '@/components/ui/Button'
import EmptyState from '@/components/ui/EmptyState'
import { SearchInput } from '@/components/ui/Input'
import Money from '@/components/ui/Money'
import Select from '@/components/ui/Select'
import { Segmented } from '@/components/ui/Tabs'
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/Table'
import { useNewParam } from '@/hooks/useNewParam'
import { useTitle, useUrlState } from '@/hooks/usePage'
import { list } from '@/lib/format'
import ProductFormModal from '../components/ProductFormModal'
import { useInventory } from './InventoryLayout'

const cover = p => (p.warranty_months ? `${p.warranty_months % 12 === 0 ? `${p.warranty_months / 12} ${p.warranty_months === 12 ? 'year' : 'years'}` : `${p.warranty_months} months`} ${p.warranty_label}` : '')

export default function ProductsPage() {
  const { products, can, reload } = useInventory()
  const [q, setQ] = useUrlState('q')
  const [category, setCategory] = useUrlState('category')
  const [view, setView] = useUrlState('show', 'now')
  const [form, setForm] = useState(null)
  useTitle('Products')
  useNewParam(() => can.manage && setForm('new'))
  const categories = useMemo(() => [...new Set(products.map(p => p.category))].sort(), [products])
  const words = q.trim().toLowerCase(), old = products.filter(p => !p.active).length
  const shown = products.filter(p => (view === 'all' || p.active) && (!category || p.category === category) && (!words || [p.name, p.sku, p.brand_model].some(v => v?.toLowerCase().includes(words))))
  return (
    <>
      <PageHeader title="Products" description="What you sell, with its usual price." actions={can.manage && <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setForm('new')}>Add product</Button>} />
      {!products.length ? <EmptyState title="No products yet" description="Add the first one; then you can receive and deliver it." action={can.manage && <Button onClick={() => setForm('new')}>Add product</Button>} /> : <>
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <SearchInput value={q} onChange={setQ} placeholder="Name, code, brand" label="Search products" />
          <Select small hideLabel label="Category" value={category} onChange={e => setCategory(e.target.value)} placeholder="All categories" options={categories} wrapClassName="w-full sm:w-48" />
          {old > 0 && <Segmented label="Which products" value={view} onChange={setView} items={[{ value: 'now', label: 'We sell' }, { value: 'all', label: 'Old ones too' }]} />}
        </div>
        {!shown.length ? <EmptyState title="No product matches" action={<Button variant="subtle" to="/inventory/products">Show all</Button>} /> : (
          <Table label="Products">
            <THead><TH>Product</TH><TH>Category</TH><TH>Cover</TH><TH align="right">Warn below</TH><TH align="right">Price (LKR)</TH></THead>
            <TBody>
              {shown.map(p => (
                <TR key={p.id} onOpen={can.manage ? () => setForm(p) : undefined}>
                  <TD at="title">
                    {can.manage ? <button type="button" className="select-text rounded text-left font-medium" onClick={() => setForm(p)}>{p.name}</button> : <span className="font-medium">{p.name}</span>}
                    <span className="ml-2 inline-flex flex-wrap gap-1 align-middle">{!p.active && <Badge>Not sold any more</Badge>}{!p.is_stock && p.kind !== 'software' && <Badge>Not counted</Badge>}{p.dn_components?.length > 0 && <Badge>Set of {p.dn_components.length + 1}</Badge>}</span>
                    <div className="text-sm text-soft">{list([p.sku, p.brand_model])}</div>
                  </TD>
                  <TD>{p.category}</TD>
                  <TD>{cover(p)}</TD>
                  <TD at="hide" align="right">{p.low_stock_threshold || '—'}</TD>
                  <TD at="value" align="right">{p.is_free ? 'Free' : p.price == null ? <span className="text-warn">No price yet</span> : <Money value={p.price} />}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
        )}
      </>}
      <ProductFormModal open={!!form} onClose={() => setForm(null)} product={form === 'new' ? null : form} categories={categories} onSaved={reload} />
    </>
  )
}
