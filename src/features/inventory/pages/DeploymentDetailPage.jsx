import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { FileDown, Pencil, Phone, Plus, Printer, Trash2, Undo2, X } from 'lucide-react'
import PageHeader from '@/components/layout/PageHeader'
import NotFoundPage from '@/components/NotFoundPage'
import Button, { IconButton } from '@/components/ui/Button'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import DetailStrip from '@/components/ui/DetailStrip'
import { RowMenu } from '@/components/ui/DropdownMenu'
import { LoadError } from '@/components/ui/EmptyState'
import FormModal from '@/components/ui/FormModal'
import Input, { NumberField } from '@/components/ui/Input'
import Select from '@/components/ui/Select'
import { StatusMark } from '@/components/ui/Status'
import { Table, TableBones, TBody, TD, TH, THead, TR } from '@/components/ui/Table'
import { useToast } from '@/context/ToastContext'
import { useForm } from '@/hooks/useForm'
import { useLoad } from '@/hooks/useLoad'
import { useTitle } from '@/hooks/usePage'
import { count, formatDate, list } from '@/lib/format'
import { today } from '@/lib/dates'
import { say } from '@/lib/errors'
import { deleteDeployment, getDeployment, listDeploymentMovements, listDocuments, postMovements, saveDeployment } from '../api'
import { onHand, stillToLoad, validateMoves } from '../lib/stock'
import { buildLoadingListVM } from '../lib/viewModel'
import { downloadDocument, renderVM, saveBytes } from '../docs'
import DeliverModal from '../components/DeliverModal'
import TripFormModal from '../components/TripFormModal'
import { TripStatus } from '../components/TripStatus'
import { useInventory } from './InventoryLayout'

async function load(id) {
  const trip = await getDeployment(id)
  if (!trip) return { trip: null }
  const [moves, notes] = await Promise.all([listDeploymentMovements(id), listDocuments({ clientId: trip.client_id, type: 'DELIVERY_NOTE' })])
  return { trip, moves, notes: notes.filter(d => d.deployment_id === id) }
}

/** One step of the trip. Its mark says whether it is still to come, going on or done. */
function Step({ n, title, state, text, actions, children }) {
  return (
    <section aria-label={title} className="border-t border-line pt-5 first:border-t-0 first:pt-0">
      <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2">
        <h2 className="flex items-center gap-2.5 text-md font-semibold"><span className="wide num text-soft">{n}</span>{title}</h2>
        {state && <StatusMark mark={state} tone={state === 'done' ? 'good' : state === 'half' ? 'blue' : 'plain'} />}
        {text && <span className="text-soft">{text}</span>}
        {actions && <div className="ml-auto flex flex-wrap gap-2">{actions}</div>}
      </div>
      {children}
    </section>
  )
}

export default function DeploymentDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate(), toast = useToast()
  const { products, locations, clients, stock, reload: reloadStock } = useInventory()
  const { data, error, loading, reload, set } = useLoad(`trip:${id}`, () => load(id))
  const [plan, setPlan] = useState(null)      // what is being typed, until it is saved
  const [busy, setBusy] = useState('')
  const [asking, setAsking] = useState(null)  // 'edit' | 'delete' | 'close' | 'return' | { site }
  const timer = useRef(0), waiting = useRef(null)
  const trip = data?.trip
  useTitle(trip ? `Trip on ${formatDate(trip.deploy_date)}` : 'Trip')

  // The plan is saved a moment after the last key, and at once when the page is left.
  const savePlan = useRef(() => {})
  savePlan.current = async lines => { waiting.current = null; try { const saved = await saveDeployment({ id, planned_lines: lines }); set(d => ({ ...d, trip: saved })) } catch (err) { toast.error(say(err, 'The plan was not saved.')) } }
  useEffect(() => () => { clearTimeout(timer.current); if (waiting.current) savePlan.current(waiting.current) }, [])

  if (error && !data) return <LoadError error={error} onRetry={reload} what="this trip" />
  if (loading) return <><PageHeader loading back={{ to: '/inventory/deployments', label: 'Trips' }} /><TableBones cols={4} rows={6} /></>
  if (!trip) return <NotFoundPage title="This trip is not here" to="/inventory/deployments" label="See all trips">It may have been deleted.</NotFoundPage>

  const { moves, notes } = data
  const van = locations.find(l => l.id === trip.vehicle_id), office = locations.find(l => l.kind === 'office' && l.active), client = clients.find(c => c.id === trip.client_id)
  const sites = locations.filter(l => trip.site_ids.includes(l.id)), product = pid => products.find(p => p.id === pid)
  const lines = plan ?? (trip.planned_lines ?? []).map(l => ({ ...l, qty: String(l.qty) }))
  const loaded = new Map()
  for (const m of moves) if (m.type === 'TRANSFER_TO_VEHICLE') loaded.set(m.product_id, (loaded.get(m.product_id) ?? 0) + m.qty)
  const open = stillToLoad(lines, loaded), onVan = products.filter(p => p.is_stock && van && onHand(stock, p.id, van.id) > 0), closed = trip.status === 'closed'
  const pieces = list => list.reduce((s, x) => s + x.qty, 0), vanPieces = onVan.reduce((s, p) => s + onHand(stock, p.id, van.id), 0)

  function change(next) {
    setPlan(next)
    waiting.current = next.map(l => ({ product_id: l.product_id, qty: Number(l.qty) || 0 }))
    clearTimeout(timer.current)
    timer.current = setTimeout(() => waiting.current && savePlan.current(waiting.current), 700)
  }
  async function run(key, work, failed) { setBusy(key); try { await work() } catch (err) { toast.error(say(err, failed)) } finally { setBusy('') } }
  const status = async s => { const saved = await saveDeployment({ id, status: s }); set(d => ({ ...d, trip: saved })) }

  const loadVan = () => run('load', async () => {
    const rows = open.map(l => ({ moved_on: trip.deploy_date > today() ? today() : trip.deploy_date, product_id: l.product_id, qty: l.qty, type: 'TRANSFER_TO_VEHICLE', from_location_id: office.id, to_location_id: van.id, deployment_id: id, reference: `Deployment ${trip.deploy_date}` }))
    const problems = validateMoves(stock, rows, { products, locations })
    if (problems.length) return toast.error(problems[0])
    if (waiting.current) { clearTimeout(timer.current); await savePlan.current(waiting.current) }
    await postMovements(rows)
    if (trip.status === 'planned') await status('loaded')
    await Promise.all([reloadStock(), reload()])
    toast.success(`${count(pieces(rows), 'piece')} on ${van.name}.`)
  }, 'Nothing was loaded.')

  const paper = () => run('paper', async () => {
    const source = loaded.size ? [...loaded].map(([product_id, qty]) => ({ product_id, qty })) : lines.map(l => ({ ...l, qty: Number(l.qty) || 0 })), items = []
    for (const l of source) {
      const p = product(l.product_id)
      if (!p || !(l.qty > 0)) continue
      items.push({ name: p.dn_name || p.name, ...(p.dn_detail ? { detail: p.dn_detail } : {}), qty: l.qty }, ...(p.dn_components ?? []).map(c => ({ name: c.name, qty: l.qty })))
    }
    if (!items.length) return toast.info('Write down first what goes along.')
    saveBytes(await renderVM(buildLoadingListVM({ deployment: trip, client, vehicle: van, sites, items })), `Loading-list-${van.name.replace(/\s+/g, '-')}-${trip.deploy_date}.pdf`)
  }, 'The list could not be made.')
  const note = d => downloadDocument(d, { clients, locations }).catch(err => toast.error(say(err, 'The PDF did not open.')))
  const served = sites.filter(s => notes.some(n => n.site_ids.includes(s.id))).length

  return (
    <>
      <PageHeader
        back={{ to: '/inventory/deployments', label: 'Trips' }} title={`Trip on ${formatDate(trip.deploy_date)}`} status={<TripStatus status={trip.status} />}
        actions={<>
          <Button variant="subtle" leftIcon={<Printer className="h-4 w-4" />} loading={busy === 'paper'} onClick={paper}>Loading list</Button>
          <RowMenu items={[
            { label: 'Edit trip', icon: Pencil, onClick: () => setAsking('edit') },
            closed && { label: 'Open it again', icon: Undo2, onClick: () => run('close', () => status(notes.length ? 'delivered' : loaded.size ? 'loaded' : 'planned'), 'It was not opened.') },
            !moves.length && { label: 'Delete trip…', icon: Trash2, danger: true, onClick: () => setAsking('delete') }
          ]} />
        </>}
      />
      <DetailStrip items={[['Client', client?.company || client?.contact_name], ['Vehicle', van?.name], ['Who goes', trip.staff], ['Where to', list(sites.map(s => s.name))]]} />

      <div className="mt-7 space-y-8">
        <Step
          n={1} title={`Load ${van?.name ?? 'the vehicle'}`} state={!lines.length ? 'open' : open.length ? (loaded.size ? 'half' : 'open') : 'done'} text={lines.length > 0 && !open.length ? 'Everything is on board.' : undefined}
          actions={!closed && open.length > 0 && <Button loading={busy === 'load'} onClick={loadVan}>{loaded.size ? `Load the other ${pieces(open)}` : `Load ${count(pieces(open), 'piece')}`}</Button>}
        >
          {lines.length > 0 ? (
            <Table label="What goes along">
              <THead><TH>Product</TH><TH align="right">In the office</TH><TH align="right">On board</TH><TH align="right">To take</TH><TH><span className="sr-only">Remove</span></TH></THead>
              <TBody>
                {lines.map((l, i) => {
                  const have = office ? onHand(stock, l.product_id, office.id) : 0, need = Math.max(0, (Number(l.qty) || 0) - (loaded.get(l.product_id) ?? 0))
                  return (
                    <TR key={l.product_id}>
                      <TD at="title" className="font-medium">{product(l.product_id)?.name ?? 'A product that was deleted'}</TD>
                      <TD align="right" className={need > have ? 'text-bad' : undefined}>{have}<span className="sm:hidden"> in the office</span></TD>
                      <TD align="right">{loaded.get(l.product_id) ?? 0}<span className="sm:hidden"> on board</span></TD>
                      <TD at="value" align="right">{closed ? l.qty : <NumberField hideLabel label={`Pieces of ${product(l.product_id)?.name}`} step={1} min={0} value={l.qty} onChange={e => change(lines.map((x, j) => (j === i ? { ...x, qty: e.target.value } : x)))} wrapClassName="ml-auto w-20" />}</TD>
                      <TD at="end" align="right">{!closed && !loaded.get(l.product_id) && <IconButton icon={X} label={`Take ${product(l.product_id)?.name} off the plan`} onClick={() => change(lines.filter((_, j) => j !== i))} />}</TD>
                    </TR>
                  )
                })}
              </TBody>
            </Table>
          ) : <p className="text-soft">Nothing is planned yet. Choose the first product.</p>}
          {!closed && <AddProduct options={products.filter(p => p.is_stock && p.active && !lines.some(l => l.product_id === p.id))} onAdd={pid => change([...lines, { product_id: pid, qty: '1' }])} />}
        </Step>

        <Step n={2} title="Deliver" state={!served ? 'open' : served < sites.length ? 'half' : 'done'} text={`${served} of ${count(sites.length, 'place')}`}>
          <ul className="divide-y divide-line border-y border-line">
            {sites.map(s => {
              const mine = notes.filter(n => n.site_ids.includes(s.id))
              return (
                <li key={s.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
                  <div className="min-w-0 flex-1 basis-60">
                    <div className="font-medium">{s.name}</div>
                    <div className="flex flex-wrap items-center gap-x-3 text-sm text-soft">{s.manager_name}{s.manager_mobile && <a href={`tel:${s.manager_mobile.replace(/\s/g, '')}`} className="num inline-flex items-center gap-1 rounded text-link hover:underline"><Phone className="h-3.5 w-3.5" aria-hidden="true" />{s.manager_mobile}</a>}</div>
                  </div>
                  {mine.map(n => <Button key={n.id} size="sm" variant="ghost" leftIcon={<FileDown className="h-4 w-4" />} onClick={() => note(n)}>{n.doc_no}</Button>)}
                  {!closed && <Button size="sm" variant={mine.length ? 'subtle' : 'primary'} disabled={!onVan.length} onClick={() => setAsking({ site: s.id })}>{mine.length ? 'Deliver more' : 'Deliver here'}</Button>}
                </li>
              )
            })}
          </ul>
          {!onVan.length && !closed && served < sites.length && <p className="mt-2 text-sm text-soft">{van?.name} is empty. Load it first.</p>}
        </Step>

        <Step
          n={3} title="Bring back" state={closed ? 'done' : 'open'} text={onVan.length ? `${count(vanPieces, 'piece')} on ${van.name} now` : `${van?.name} is empty.`}
          actions={!closed && <>{onVan.length > 0 && <Button variant="subtle" onClick={() => setAsking('return')}>Return to the office</Button>}<Button variant={served ? 'primary' : 'subtle'} loading={busy === 'close'} onClick={() => onVan.length ? setAsking('close') : run('close', () => status('closed'), 'The trip was not finished.')}>Finish trip</Button></>}
        >
          {onVan.length > 0 && <ul className="divide-y divide-line border-y border-line sm:max-w-xl">{onVan.map(p => <li key={p.id} className="flex justify-between gap-4 py-2"><span>{p.name}</span><span className="num font-medium">{onHand(stock, p.id, van.id)}</span></li>)}</ul>}
        </Step>
      </div>

      <TripFormModal open={asking === 'edit'} onClose={() => setAsking(null)} trip={trip} onSaved={saved => set(d => ({ ...d, trip: saved }))} />
      <DeliverModal
        open={!!asking?.site} onClose={() => setAsking(null)} clientId={trip.client_id} siteId={asking?.site} fromId={trip.vehicle_id} tripId={id} day={trip.deploy_date > today() ? today() : trip.deploy_date}
        onDelivered={async () => { if (!closed) await status('delivered').catch(() => {}); reload() }}
      />
      <ReturnModal open={asking === 'return'} onClose={() => setAsking(null)} trip={trip} van={van} office={office} items={onVan} onDone={() => Promise.all([reloadStock(), reload()])} />
      <ConfirmDialog open={asking === 'close'} onClose={() => setAsking(null)} title="Finish with things still on board?" description={`${count(vanPieces, 'piece')} stay on ${van?.name}. That is fine when they go along on the next trip.`} variant="primary" confirmLabel="Finish trip" cancelLabel="Not yet" loading={busy === 'close'} onConfirm={() => run('close', async () => { await status('closed'); setAsking(null) }, 'The trip was not finished.')} />
      <ConfirmDialog open={asking === 'delete'} onClose={() => setAsking(null)} title="Delete this trip?" description="Nothing was loaded for it. This cannot be undone." confirmLabel="Delete trip" loading={busy === 'delete'} onConfirm={() => run('delete', async () => { clearTimeout(timer.current); waiting.current = null; await deleteDeployment(id); toast.success('Trip deleted.'); navigate('/inventory/deployments') }, 'The trip was not deleted.')} />
    </>
  )
}

function AddProduct({ options, onAdd }) {
  const [id, setId] = useState('')
  if (!options.length) return null
  return (
    <div className="mt-3 flex max-w-xl gap-2">
      <Select hideLabel label="Product to take along" placeholder="Take something else along" value={id} onChange={e => setId(e.target.value)} options={options.map(p => ({ value: p.id, label: p.name }))} wrapClassName="flex-1" />
      <Button variant="subtle" className="h-10" leftIcon={<Plus className="h-4 w-4" />} disabled={!id} onClick={() => { onAdd(id); setId('') }}>Add</Button>
    </div>
  )
}

function ReturnModal({ open, onClose, trip, van, office, items, onDone }) {
  const toast = useToast()
  const { stock } = useInventory()
  const have = p => onHand(stock, p.id, van.id)
  const f = useForm(open, () => ({ day: today(), qty: Object.fromEntries(items.map(p => [p.id, String(have(p))])) }))
  const save = () => f.submit(
    v => ({ day: !v.day && 'Which day?', ...Object.fromEntries(items.map(p => [p.id, Number(v.qty[p.id]) > have(p) && `Only ${have(p)} on board.`])), form: !items.some(p => Number(v.qty[p.id]) > 0) && 'Type how many pieces come back.' }),
    async v => {
      const rows = items.filter(p => Number(v.qty[p.id]) > 0).map(p => ({ moved_on: v.day, product_id: p.id, qty: Number(v.qty[p.id]), type: 'RETURN_TO_OFFICE', from_location_id: van.id, to_location_id: office.id, deployment_id: trip.id, reference: `Deployment ${trip.deploy_date}` }))
      await postMovements(rows)
      toast.success(`${count(rows.reduce((s, r) => s + r.qty, 0), 'piece')} back in the office.`)
      await onDone()
      onClose()
    }, 'Nothing was returned.')
  return (
    <FormModal open={open} onClose={onClose} form={f} onSubmit={save} title="Return to the office" submitLabel="Return">
      <ul className="divide-y divide-line border-y border-line">
        {items.map(p => <li key={p.id} className="flex items-center gap-3 py-2"><span className="min-w-0 flex-1">{p.name}<span className="block text-sm text-soft">{have(p)} on {van.name}</span></span><NumberField hideLabel label={`Pieces of ${p.name}`} step={1} min={0} wrapClassName="w-24" error={f.errors[p.id]} value={f.form.qty[p.id] ?? ''} onChange={e => f.set(v => ({ qty: { ...v.qty, [p.id]: e.target.value } }))} /></li>)}
      </ul>
      <Input label="Day" type="date" required max={today()} wrapClassName="sm:max-w-[220px]" {...f.field('day')} />
    </FormModal>
  )
}
