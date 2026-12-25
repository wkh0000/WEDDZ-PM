import { useMemo } from 'react'
import { X } from 'lucide-react'
import { IconButton } from '@/components/ui/Button'
import FormModal from '@/components/ui/FormModal'
import Input, { NumberField } from '@/components/ui/Input'
import Select from '@/components/ui/Select'
import Textarea from '@/components/ui/Textarea'
import { useForm } from '@/hooks/useForm'
import { useToast } from '@/context/ToastContext'
import { count } from '@/lib/format'
import { today } from '@/lib/dates'
import { addSerials, deliver, getDocument } from '../api'
import { onHand } from '../lib/stock'
import { regenerateDocument, saveBytes } from '../docs'
import { useInventory } from '../pages/InventoryLayout'

const pieces = text => (text ?? '').split(/[\n,]+/).map(s => s.trim()).filter(Boolean)

/**
 * Hands things over at a client's place: makes the delivery note and takes them out of stock.
 * On a trip, fromId (the vehicle) and siteId are fixed; otherwise both can be chosen.
 */
export default function DeliverModal({ open, onClose, clientId, siteId, fromId, tripId = null, day, onDelivered }) {
  const toast = useToast()
  const { products, locations, clients, stock, reload } = useInventory()
  const sites = locations.filter(l => l.kind === 'site' && l.active && (!clientId || l.client_id === clientId))
  const sources = locations.filter(l => l.kind !== 'site' && l.active)
  const f = useForm(open, () => ({ site: siteId ?? '', from: fromId ?? sources.find(l => l.kind === 'office')?.id ?? '', day: day ?? today(), billing: 'Invoice to follow', qty: {}, extra: {}, contents: {}, serials: {} }))
  const v = f.form

  const here = useMemo(() => products.filter(p => p.active && p.is_stock && onHand(stock, p.id, v.from) > 0), [products, stock, v.from])
  const loose = products.filter(p => p.active && !p.is_stock && p.kind !== 'software'), extras = loose.filter(p => p.id in v.extra)
  const have = p => onHand(stock, p.id, v.from)
  const lines = [...here.map(p => ({ p, qty: Number(v.qty[p.id]) || 0 })), ...extras.map(p => ({ p, qty: Number(v.extra[p.id]) || 0 }))].filter(l => l.qty > 0)
  const put = (key, id, value) => f.set(x => ({ [key]: { ...x[key], [id]: value } }))

  const save = () => f.submit(
    v => ({
      site: !v.site && 'Where does it go?', from: !v.from && 'Where is it taken from?', day: !v.day && 'Which day?',
      ...Object.fromEntries(here.map(p => [p.id, Number(v.qty[p.id]) > have(p) ? `Only ${have(p)} there.` : pieces(v.serials[p.id]).length > Number(v.qty[p.id] || 0) && 'More serial numbers than pieces.'])),
      form: !lines.length && 'Type how many pieces are handed over.'
    }),
    async v => {
      const rows = []
      for (const { p, qty } of lines) {
        const serials = pieces(v.serials[p.id]), known = serials.length ? await addSerials(p.id, v.from, serials) : []
        rows.push({ product_id: p.id, qty, ...(known.length && { serial_ids: known.map(s => s.id) }), ...(v.contents[p.id] !== undefined && { components: pieces(v.contents[p.id]).map(name => ({ name })) }) })
      }
      const doc = await getDocument(await deliver({ siteId: v.site, fromLocationId: v.from, date: v.day, lines: rows, deploymentId: tripId, meta: v.billing.trim() ? { billing: v.billing.trim() } : {} }))
      await reload()
      try { saveBytes((await regenerateDocument(doc, { clients, locations })).bytes, `${doc.doc_no}.pdf`); toast.success(`${doc.doc_no} is made. The PDF is in your downloads.`) }
      catch { toast.error(`${doc.doc_no} is made, but its PDF is not. Get it later under Documents.`) }
      onDelivered?.(doc)
      onClose()
    }, 'Nothing was delivered.')

  const item = (p, value, change, note) => (
    <li key={p.id} className="py-2.5">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1 pt-1"><span className="font-medium">{p.dn_name || p.name}</span><span className="block text-sm text-soft">{note}</span></div>
        <NumberField hideLabel label={`Pieces of ${p.name}`} placeholder="0" step={1} min={0} wrapClassName="w-24" value={value} onChange={change} error={f.errors[p.id]} />
        {p.id in v.extra && <IconButton icon={X} label={`Take ${p.name} off`} className="mt-1" onClick={() => f.set(x => { const extra = { ...x.extra }; delete extra[p.id]; return { extra } })} />}
      </div>
      {Number(value) > 0 && (p.dn_components?.length > 0 || p.track_serials) && (
        <div className="mt-2 grid gap-3 sm:grid-cols-2">
          {p.dn_components?.length > 0 && <Textarea label="What is in the set" rows={p.dn_components.length} hint="One thing on each line, as printed." value={v.contents[p.id] ?? p.dn_components.map(c => c.name).join('\n')} onChange={e => put('contents', p.id, e.target.value)} />}
          {p.track_serials && <Textarea label="Serial numbers" optional rows={2} hint="One on each line. Needed for the warranty." value={v.serials[p.id] ?? ''} onChange={e => put('serials', p.id, e.target.value)} />}
        </div>
      )}
    </li>
  )
  return (
    <FormModal
      open={open} onClose={onClose} form={f} onSubmit={save} width="lg" title="Deliver" description="Makes a delivery note to be signed, and takes the pieces out of stock."
      submitLabel="Make delivery note" extra={<span className="text-soft">{count(lines.reduce((s, l) => s + l.qty, 0), 'piece')}</span>}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Select label="To" placeholder="Choose a place" disabled={!!siteId} options={sites.map(s => ({ value: s.id, label: s.name }))} {...f.field('site')} />
        <Select label="From" disabled={!!fromId} options={sources.map(s => ({ value: s.id, label: s.name }))} {...f.field('from')} onChange={e => f.set({ from: e.target.value, qty: {}, serials: {} })} />
        <Input label="Day" type="date" required max={today()} {...f.field('day')} />
        <Input label="Line about the bill" optional hint="Printed on the note." {...f.field('billing')} />
      </div>
      {here.length ? <ul className="divide-y divide-line border-y border-line">{here.map(p => item(p, v.qty[p.id] ?? '', e => put('qty', p.id, e.target.value), `${have(p)} there${p.dn_detail ? `, ${p.dn_detail}` : ''}`))}</ul> : <p className="rounded bg-side px-3 py-4 text-soft">{locations.find(l => l.id === v.from)?.name ?? 'This place'} has nothing in stock.</p>}
      {extras.length > 0 && <ul className="divide-y divide-line border-b border-line">{extras.map(p => item(p, v.extra[p.id], e => put('extra', p.id, e.target.value), 'not counted in stock'))}</ul>}
      {loose.length > extras.length && <Select label="Something that is not counted in stock" optional placeholder="Choose" value="" onChange={e => e.target.value && put('extra', e.target.value, '1')} options={loose.filter(p => !(p.id in v.extra)).map(p => ({ value: p.id, label: p.name }))} />}
    </FormModal>
  )
}
