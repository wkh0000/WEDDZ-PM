import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import Check from '@/components/ui/Check'
import FormModal from '@/components/ui/FormModal'
import Input from '@/components/ui/Input'
import Select from '@/components/ui/Select'
import Textarea from '@/components/ui/Textarea'
import { orNull, useForm } from '@/hooks/useForm'
import { useToast } from '@/context/ToastContext'
import { cn } from '@/lib/cn'
import { saveProduct } from '../api'

const text = v => (v == null ? '' : String(v))

export default function ProductFormModal({ open, onClose, product: p, categories = [], onSaved }) {
  const toast = useToast()
  const [more, setMore] = useState(false)
  const f = useForm(open, () => ({
    name: p?.name ?? '', sku: p?.sku ?? '', category: p?.category ?? 'Hardware', brand_model: p?.brand_model ?? '', unit: p?.unit ?? 'pcs', price: p?.price == null ? '' : String(Number(p.price)), kind: p?.kind ?? 'hardware',
    is_stock: p?.is_stock ?? true, is_free: p?.is_free ?? false, track_serials: p?.track_serials ?? false, warranty_months: text(p?.warranty_months), warranty_label: p?.warranty_label ?? 'warranty', low_stock_threshold: p?.low_stock_threshold ? String(p.low_stock_threshold) : '',
    invoice_detail: p?.invoice_detail ?? '', dn_name: p?.dn_name ?? '', dn_detail: p?.dn_detail ?? '', set: (p?.dn_components ?? []).map(c => c.name).join('\n'), active: p?.active ?? true, sort_order: text(p?.sort_order ?? 100)
  }))
  const v = f.form, soft = v.kind === 'software'
  const save = () => f.submit(v => ({ name: !v.name.trim() && 'Give it a name.' }), async v => {
    await saveProduct({
      ...(p && { id: p.id }), name: v.name.trim(), sku: orNull(v.sku), category: v.category.trim() || 'Hardware', brand_model: orNull(v.brand_model), unit: v.unit, kind: v.kind, price: v.is_free ? 0 : v.price === '' ? null : Number(v.price),
      is_stock: !soft && v.is_stock, is_free: v.is_free, track_serials: !soft && v.track_serials, warranty_months: v.warranty_months === '' ? null : Number(v.warranty_months), warranty_label: v.warranty_months === '' ? null : v.warranty_label,
      low_stock_threshold: Number(v.low_stock_threshold || 0), invoice_detail: orNull(v.invoice_detail), dn_name: orNull(v.dn_name), dn_detail: orNull(v.dn_detail),
      dn_components: v.set.split('\n').map(s => s.trim()).filter(Boolean).map(name => ({ name })), active: v.active, sort_order: Number(v.sort_order) || 100
    })
    toast.success(p ? 'Product saved.' : 'Product added.')
    await onSaved?.()
    onClose()
  }, 'The product was not saved.')
  return (
    <FormModal open={open} onClose={onClose} form={f} onSubmit={save} width="lg" title={p ? 'Edit product' : 'Add product'} submitLabel={p ? 'Save' : 'Add product'}>
      <Input label="Name" hint="As it is printed on invoices." {...f.field('name')} />
      <div className="grid gap-4 sm:grid-cols-3">
        <Input label="Selling price" optional type="number" min={0} step="0.01" prefix="LKR" disabled={v.is_free} hint="Empty: no price yet." {...f.field('price')} />
        <Select label="It is" options={[{ value: 'hardware', label: 'A thing' }, { value: 'software', label: 'Software or work' }]} {...f.field('kind')} />
        <Input label="Code" optional {...f.field('sku')} />
      </div>
      <div className="grid gap-x-4 sm:grid-cols-2">
        {!soft && <Check label="Count it in stock" hint="Off for things like staff ID cards." {...f.tick('is_stock')} />}
        <Check label="Given for free" hint="Invoices say “Free”." {...f.tick('is_free')} />
        {!soft && <Check label="It has a serial number" hint="Asked for when it is delivered." {...f.tick('track_serials')} />}
        <Check label="We still sell it" hint="Off hides it from new documents." {...f.tick('active')} />
      </div>
      {!soft && <div className="grid gap-4 sm:grid-cols-3">
        <Input label="Warn when fewer than" optional type="number" step={1} min={0} align="left" {...f.field('low_stock_threshold')} />
        <Input label="Cover in months" optional type="number" step={1} min={0} align="left" {...f.field('warranty_months')} />
        <Select label="Called" options={[{ value: 'warranty', label: 'Warranty' }, { value: 'guarantee', label: 'Guarantee' }]} {...f.field('warranty_label')} />
      </div>}
      <button type="button" aria-expanded={more} onClick={() => setMore(m => !m)} className="btn -ml-2 h-8 px-2 text-link hover:bg-accent-soft">Text on documents, and more<ChevronDown className={cn('h-4 w-4 transition-transform duration-200 motion-reduce:transition-none', more && 'rotate-180')} aria-hidden="true" /></button>
      {more && <div className="space-y-4">
        <Input label="Small line on invoices" optional placeholder="With screen protector, pouch and charging dock" {...f.field('invoice_detail')} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Name on delivery notes" optional hint="Empty: the same name." {...f.field('dn_name')} />
          <Input label="Small line on delivery notes" optional {...f.field('dn_detail')} />
        </div>
        {!soft && <Textarea label="It is a set with" optional rows={3} hint="One thing on each line. They are listed on delivery notes." {...f.field('set')} />}
        <div className="grid gap-4 sm:grid-cols-4">
          <Input label="Category" list="product-categories" {...f.field('category')} />
          <Input label="Brand or model" optional {...f.field('brand_model')} />
          <Select label="Counted in" options={[{ value: 'pcs', label: 'pieces' }, { value: 'set', label: 'sets' }, { value: 'roll', label: 'rolls' }, { value: 'm', label: 'metres' }]} {...f.field('unit')} />
          <Input label="Place in lists" type="number" step={1} min={0} align="left" hint="Small numbers first." {...f.field('sort_order')} />
          <datalist id="product-categories">{categories.map(c => <option key={c} value={c} />)}</datalist>
        </div>
      </div>}
    </FormModal>
  )
}
