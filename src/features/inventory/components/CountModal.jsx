import Check from '@/components/ui/Check'
import FormModal from '@/components/ui/FormModal'
import Input, { NumberField } from '@/components/ui/Input'
import Select from '@/components/ui/Select'
import { cn } from '@/lib/cn'
import { count, formatDate } from '@/lib/format'
import { today } from '@/lib/dates'
import { orNull, useForm } from '@/hooks/useForm'
import { useToast } from '@/context/ToastContext'
import { postMovements, saveCountSheet } from '../api'
import { corrections, onHand } from '../lib/stock'
import { useInventory } from '../pages/InventoryLayout'

/** Type what is on the shelf. The count is kept; a super admin can also set the stock right with it. */
export default function CountModal({ open, onClose, onSaved }) {
  const toast = useToast()
  const { products, locations, stock, can } = useInventory()
  const places = locations.filter(l => l.kind !== 'site' && l.active)
  const f = useForm(open, () => ({ place: places.find(l => l.kind === 'office')?.id ?? places[0]?.id ?? '', day: today(), counted: {}, notes: '', fix: true }))
  const v = f.form, list = products.filter(p => p.is_stock && (p.active || onHand(stock, p.id, v.place) > 0)), typed = list.filter(p => (v.counted[p.id] ?? '') !== '')
  const place = places.find(l => l.id === v.place), wrong = corrections(stock, v.place, typed.map(p => ({ product_id: p.id, counted: Number(v.counted[p.id]) })))

  const save = () => f.submit(v => ({ day: !v.day && 'Which day?', form: !typed.length && 'Type how many there are of at least one product.' }), async v => {
    await saveCountSheet({ counted_on: v.day, location_id: v.place, notes: orNull(v.notes), lines: typed.map(p => ({ label: p.dn_name || p.name, product_ids: [p.id], expected: onHand(stock, p.id, v.place), left: Number(v.counted[p.id]) })) })
    if (can.admin && v.fix && wrong.length) await postMovements(wrong.map(m => ({ ...m, type: 'ADJUSTMENT', moved_on: v.day, reason: `Stock count on ${formatDate(v.day)}` })))
    toast.success(!wrong.length ? 'Counted. Everything agrees.' : can.admin && v.fix ? `Counted, and ${count(wrong.length, 'product')} corrected.` : `Counted. ${count(wrong.length, 'product')} ${wrong.length === 1 ? 'does' : 'do'} not agree.`)
    await onSaved()
    onClose()
  }, 'The count was not saved.')

  return (
    <FormModal open={open} onClose={onClose} form={f} onSubmit={save} width="lg" title="Count stock" submitLabel="Save count" extra={<span className="text-soft">{typed.length} of {list.length} counted</span>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Select label="Where" options={places.map(l => ({ value: l.id, label: l.name }))} {...f.field('place')} onChange={e => f.set({ place: e.target.value, counted: {} })} />
        <Input label="Day" type="date" required max={today()} {...f.field('day')} />
      </div>
      <ul className="divide-y divide-line border-y border-line">
        {list.map(p => {
          const have = onHand(stock, p.id, v.place), text = v.counted[p.id] ?? '', diff = text === '' ? null : Number(text) - have
          return (
            <li key={p.id} className="flex items-center gap-3 py-2">
              <span className="min-w-0 flex-1"><span className="font-medium">{p.name}</span><span className={cn('block text-sm', diff ? 'text-warn' : 'text-soft')}>{diff === null ? `the system says ${have}` : diff === 0 ? 'agrees' : diff > 0 ? `${diff} more than the system says` : `${-diff} fewer than the system says`}</span></span>
              <NumberField hideLabel label={`${p.name}, counted`} step={1} min={0} placeholder="—" wrapClassName="w-24" value={text} onChange={e => f.set(x => ({ counted: { ...x.counted, [p.id]: e.target.value } }))} />
            </li>
          )
        })}
      </ul>
      <Input label="Note" optional placeholder="Counted after closing" {...f.field('notes')} />
      {wrong.length > 0 && (can.admin
        ? <Check label={`Correct the stock of ${count(wrong.length, 'product')} at ${place?.name}`} hint="The change is written down under Movements with this day." {...f.tick('fix')} />
        : <p className="rounded bg-warn-soft px-3 py-2.5">{count(wrong.length, 'product')} {wrong.length === 1 ? 'does' : 'do'} not agree. A super admin can correct the stock.</p>)}
    </FormModal>
  )
}
