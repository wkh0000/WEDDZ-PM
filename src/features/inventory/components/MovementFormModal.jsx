import Check from '@/components/ui/Check'
import FormModal from '@/components/ui/FormModal'
import Input from '@/components/ui/Input'
import Select from '@/components/ui/Select'
import { orNull, useForm } from '@/hooks/useForm'
import { useToast } from '@/context/ToastContext'
import { count } from '@/lib/format'
import { today } from '@/lib/dates'
import { postMovements } from '../api'
import { MOVEMENT_TYPES, onHand } from '../lib/stock'
import { useInventory } from '../pages/InventoryLayout'

const TITLES = { PURCHASE: 'Receive stock', ADJUSTMENT: 'Correct the stock', DAMAGED: 'Damaged or lost' }

/** start: { type, product } opens it, null closes it. */
export default function MovementFormModal({ start, onClose, onSaved }) {
  const toast = useToast()
  const { products, locations, stock, can, reload } = useInventory()
  const live = locations.filter(l => l.active), of = kinds => live.filter(l => kinds.includes(l.kind))
  const first = kinds => of(kinds)[0]?.id ?? ''
  /** Where it usually comes from and goes to. */
  const places = type => {
    const t = MOVEMENT_TYPES[type]
    return type === 'ADJUSTMENT' ? { from: '', to: first(['office']) } : { from: t.from.length ? first(t.from) : '', to: t.to.length ? first(t.to) : '' }
  }
  const f = useForm(!!start, () => ({ type: start?.type ?? 'PURCHASE', product: start?.product ?? '', qty: '', add: true, day: today(), reason: '', reference: '', cost: '', ...places(start?.type ?? 'PURCHASE') }))
  const v = f.form, t = MOVEMENT_TYPES[v.type], fix = v.type === 'ADJUSTMENT'
  const from = fix ? (v.add ? null : v.to) : v.from || null, to = fix ? (v.add ? v.to : null) : v.to || null
  const have = from && v.product ? onHand(stock, v.product, from) : null
  const name = id => live.find(l => l.id === id)?.name
  const kinds = Object.entries(MOVEMENT_TYPES).filter(([k, x]) => k !== 'DELIVERED_TO_SITE' && (!x.admin || can.admin) && (!x.manage || can.manage))

  const save = () => f.submit(
    v => ({
      product: !v.product && 'Which product?', qty: !(Number(v.qty) > 0) ? 'How many?' : have !== null && Number(v.qty) > have && `${name(from)} has only ${have}.`,
      day: !v.day && 'Which day?', reason: t.reason && !v.reason.trim() && 'Write why, so that it can be understood later.', to: !from && !to && 'Choose a place.'
    }),
    async v => {
      await postMovements([{
        moved_on: v.day, product_id: v.product, qty: Number(v.qty), type: v.type, from_location_id: from, to_location_id: to, reason: t.reason ? v.reason.trim() : null,
        note: t.reason ? null : orNull(v.reason), reference: orNull(v.reference), unit_cost: v.type === 'PURCHASE' && v.cost !== '' ? Number(v.cost) : null
      }])
      const p = products.find(p => p.id === v.product)
      toast.success(`${v.qty} × ${p.dn_name || p.name}: ${t.label.toLowerCase()}.`)
      await reload()
      onSaved?.()
      onClose()
    }, 'It was not recorded.')

  const pick = (label, key, kinds) => <Select label={label} options={of(kinds).map(l => ({ value: l.id, label: l.name }))} {...f.field(key)} />
  return (
    <FormModal open={!!start} onClose={onClose} form={f} onSubmit={save} title={TITLES[start?.type] ?? 'Record a movement'} submitLabel={v.type === 'PURCHASE' ? 'Receive' : 'Record'}>
      <Select label="What happened" options={kinds.map(([value, x]) => ({ value, label: x.label }))} {...f.field('type')} onChange={e => f.set({ type: e.target.value, ...places(e.target.value) })} />
      <Select label="Product" placeholder="Choose a product" options={products.filter(p => p.is_stock && p.active).map(p => ({ value: p.id, label: p.name }))} {...f.field('product')} />
      {fix && (
        <div role="radiogroup" aria-label="Direction" className="flex gap-6">
          <Check type="radio" name="direction" label="There are more" checked={v.add} onChange={() => f.set({ add: true })} />
          <Check type="radio" name="direction" label="There are fewer" checked={!v.add} onChange={() => f.set({ add: false })} />
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        {fix ? pick('Where', 'to', ['office', 'vehicle']) : <>{t.from.length > 0 && pick('From', 'from', t.from)}{t.to.length > 0 && pick('To', 'to', t.to)}</>}
        <Input label={fix ? (v.add ? 'How many more' : 'How many fewer') : 'How many'} type="number" min={0} step={1} align="left" hint={have === null ? undefined : `${name(from)} has ${count(have, 'piece')}.`} {...f.field('qty')} />
        <Input label="Day" type="date" required max={today()} {...f.field('day')} />
        {v.type === 'PURCHASE' && <><Input label="Cost of one" optional type="number" min={0} step="0.01" prefix="LKR" {...f.field('cost')} /><Input label="Supplier or bill number" optional {...f.field('reference')} /></>}
      </div>
      <Input label={t.reason ? 'Why' : 'Note'} optional={!t.reason} placeholder={fix ? 'Counted on Friday' : v.type === 'DAMAGED' ? 'Fell from the shelf' : undefined} {...f.field('reason')} />
      {v.type === 'PURCHASE' && <p className="text-sm text-soft">This changes only the stock. Add what you paid under Expenses.</p>}
    </FormModal>
  )
}
