import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Eye, Plus, X } from 'lucide-react'
import PageHeader from '@/components/layout/PageHeader'
import NotFoundPage from '@/components/NotFoundPage'
import Button, { IconButton } from '@/components/ui/Button'
import Check from '@/components/ui/Check'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import { LoadError } from '@/components/ui/EmptyState'
import Input, { NumberField } from '@/components/ui/Input'
import Money from '@/components/ui/Money'
import Select from '@/components/ui/Select'
import Textarea from '@/components/ui/Textarea'
import { TableBones } from '@/components/ui/Table'
import { useToast } from '@/context/ToastContext'
import { useAuth } from '@/context/AuthContext'
import { useLoad } from '@/hooks/useLoad'
import { useTitle } from '@/hooks/usePage'
import { count, formatDate, formatLKR, list } from '@/lib/format'
import { addDays, today } from '@/lib/dates'
import { say } from '@/lib/errors'
import { createInvoice, getDocument, getDocuments, listDocuments } from '../api'
import { invoiceTotals, lineAmount } from '../lib/stock'
import { buildInvoiceVM } from '../lib/viewModel'
import { regenerateDocument, renderVM, saveBytes } from '../docs'
import { useInventory } from './InventoryLayout'

const nid = () => crypto.randomUUID()
const fromProduct = (p, qty = 1) => ({ id: nid(), product_id: p.id, description: p.name, detail: p.invoice_detail ?? '', qty: String(qty), unit_price: p.is_free ? '0' : p.price == null ? '' : String(Number(p.price)), is_free: !!p.is_free, kind: p.kind })
const blank = clientId => ({ clientId, date: today(), due: addDays(today(), 7), title: '', intro: '', terms: '', groups: [], replaces: [] })

/** An invoice from delivery notes. What is written stays on this device until the invoice is issued. */
export default function InvoiceBuilderPage() {
  const { can } = useInventory()
  useTitle('New invoice')
  return can.finance ? <Builder /> : <NotFoundPage title="Invoices are not part of your account" to="/inventory/documents" label="See the delivery notes">A super admin or team member writes them.</NotFoundPage>
}

function Builder() {
  const toast = useToast(), navigate = useNavigate(), { user } = useAuth()
  const { clients, locations, products } = useInventory()
  const [params] = useSearchParams()
  const store = `weddzpm.inventory-invoice.${user.id}`
  const [v, setV] = useState(() => { try { const old = JSON.parse(sessionStorage.getItem(store)); if (old && clients.some(c => c.id === old.clientId)) return old } catch { /* nothing usable */ } return blank(clients[0]?.id ?? '') })
  const [picked, setPicked] = useState([])
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState('')
  const [asking, setAsking] = useState(false)
  const page = useRef(null)
  const set = patch => { setProblem(''); setV(x => ({ ...x, ...(typeof patch === 'function' ? patch(x) : patch) })) }
  useEffect(() => { if (v.groups.length) sessionStorage.setItem(store, JSON.stringify(v)); else sessionStorage.removeItem(store) }, [v, store])

  const { data: docs, error, reload } = useLoad(`inv-docs:${v.clientId}`, () => (v.clientId ? listDocuments({ clientId: v.clientId }) : []))
  const client = clients.find(c => c.id === v.clientId), site = id => locations.find(l => l.id === id)
  const notes = (docs ?? []).filter(d => d.type === 'DELIVERY_NOTE' && d.status === 'issued'), open = (docs ?? []).filter(d => d.type === 'INVOICE' && d.status === 'open')
  const billed = id => (docs ?? []).find(d => d.type === 'INVOICE' && !['replaced', 'cancelled'].includes(d.status) && d.source_dn_ids.includes(id))
  const software = products.find(p => p.kind === 'software' && p.active)

  // Came from an invoice that is to be replaced: take over its lines and tick it.
  const old = params.get('replaces'), took = useRef(false)
  useEffect(() => {
    if (!old || took.current || !docs || v.groups.length) return
    took.current = true
    getDocument(old).then(d => {
      const groups = new Map()
      for (const l of d.lines) {
        const key = l.group ?? 'items'
        if (!groups.has(key)) groups.set(key, { key: nid(), label: l.group_label ?? 'Items', kind: l.group_kind ?? 'other', dn_no: l.dn_no, dn_id: notes.find(n => n.doc_no === l.dn_no)?.id, site_id: notes.find(n => n.doc_no === l.dn_no)?.site_ids[0], lines: [] })
        groups.get(key).lines.push({ id: nid(), product_id: l.product_id, description: l.description, detail: l.detail ?? '', qty: String(l.qty), unit_price: l.unit_price == null ? '' : String(Number(l.unit_price)), is_free: !!l.is_free, kind: l.kind })
      }
      set({ clientId: d.client_id, title: d.title ?? '', intro: d.intro ?? '', terms: (d.meta?.terms_extra ?? []).join('\n'), groups: [...groups.values()], replaces: [d.id] })
    }).catch(err => toast.error(say(err, 'The old invoice did not open.')))
  }, [old, docs]) // eslint-disable-line react-hooks/exhaustive-deps

  const flat = useMemo(() => v.groups.flatMap(g => g.lines.map(l => ({
    group: g.key, group_label: g.label.trim() || 'Items', group_kind: g.kind, ...(g.dn_no ? { dn_no: g.dn_no } : {}), product_id: l.product_id, description: l.description.trim(), ...(l.detail?.trim() ? { detail: l.detail.trim() } : {}),
    qty: Number(l.qty), unit_price: l.is_free ? 0 : l.unit_price === '' ? null : Number(l.unit_price), is_free: l.is_free, kind: l.kind
  }))), [v.groups])
  const totals = invoiceTotals(flat), replaced = open.filter(d => v.replaces.includes(d.id)).sort((a, b) => a.seq - b.seq).map(d => d.doc_no), title = v.title.trim() || (client?.project_title ?? 'Software & Hardware')
  const draft = doc_no => ({ doc_no, doc_date: v.date, due_date: v.due || null, title, intro: v.intro.trim() || null, lines: flat.map(l => ({ ...l, amount: lineAmount(l) })), meta: v.terms.trim() ? { terms_extra: v.terms.split('\n').map(s => s.trim()).filter(Boolean) } : {} })

  const group = (key, change) => set(x => ({ groups: x.groups.map(g => (g.key === key ? change(g) : g)) }))
  const line = (key, id, patch) => group(key, g => ({ ...g, lines: g.lines.map(l => (l.id === id ? { ...l, ...patch } : l)) }))
  async function addNotes() {
    setBusy('notes')
    try {
      const full = await getDocuments(picked.filter(id => !v.groups.some(g => g.dn_id === id)))
      const add = full.sort((a, b) => a.doc_date.localeCompare(b.doc_date) || a.seq - b.seq).map(n => {
        const s = site(n.site_ids[0])
        return {
          key: nid(), dn_id: n.id, dn_no: n.doc_no, site_id: s?.id, label: s?.name ?? n.doc_no, kind: s?.is_outlet === false ? 'other' : 'outlet',
          lines: n.lines.map(l => { const p = products.find(x => x.id === l.product_id); return p ? fromProduct(p, l.qty) : { id: nid(), product_id: null, description: l.name, detail: '', qty: String(l.qty), unit_price: '', is_free: false, kind: 'hardware' } })
        }
      })
      set(x => ({ groups: [...x.groups, ...add] }))
      setPicked([])
    } catch (err) { toast.error(say(err, 'The delivery notes did not open.')) } finally { setBusy('') }
  }

  /** Points at the first thing that is missing, instead of a button that does nothing. */
  function check() {
    const l = flat.find(l => !l.description || !(l.qty > 0) || (!l.is_free && l.unit_price === null))
    const what = !flat.length ? 'Add a delivery note or a line first.' : l ? (!l.description ? 'A line has no text.' : !(l.qty > 0) ? `How many of “${l.description}”?` : `“${l.description}” has no price. Type one, or tick Free.`) : !v.date ? 'Choose the date.' : v.due && v.due < v.date ? 'The last day to pay is before the date.' : ''
    setProblem(what)
    if (what) requestAnimationFrame(() => page.current?.querySelector('[aria-invalid="true"]')?.focus())
    return !what
  }
  async function preview() {
    const tab = window.open('', '_blank')
    try { const url = URL.createObjectURL(new Blob([await renderVM(buildInvoiceVM({ doc: draft('DRAFT, not issued'), client, replacedNos: replaced }))], { type: 'application/pdf' })); if (tab) tab.location.replace(url); else location.assign(url) }
    catch (err) { tab?.close(); toast.error(say(err, 'The preview could not be made.')) }
  }
  async function issue() {
    setBusy('issue')
    try {
      const d = draft(null)
      const doc = await getDocument(await createInvoice({ clientId: v.clientId, docDate: d.doc_date, dueDate: d.due_date, title: d.title, intro: d.intro, siteIds: [...new Set(v.groups.map(g => g.site_id).filter(Boolean))], lines: flat, meta: d.meta, replacesIds: v.replaces, sourceDnIds: v.groups.map(g => g.dn_id).filter(Boolean) }))
      sessionStorage.removeItem(store)
      try { saveBytes((await regenerateDocument(doc, { clients, locations })).bytes, `${doc.doc_no}.pdf`); toast.success(`${doc.doc_no} is issued. The PDF is in your downloads.`) }
      catch { toast.error(`${doc.doc_no} is issued, but its PDF is not made. Get it later under Documents.`) }
      navigate(`/inventory/documents?doc=${doc.id}`, { replace: true })
    } catch (err) { toast.error(say(err, 'The invoice was not issued.')); setBusy(''); setAsking(false) }
  }
  const bad = l => problem && (!l.is_free && l.unit_price === '')

  return (
    <div ref={page}>
      <PageHeader back={{ to: '/inventory/documents', label: 'Documents' }} title="New invoice" actions={v.groups.length > 0 && <Button variant="quiet" onClick={() => { setV(blank(v.clientId)); setPicked([]) }}>Start again</Button>} />
      <div className="grid gap-x-10 gap-y-8 lg:grid-cols-[minmax(0,1fr)_272px]">
        <div className="min-w-0 space-y-8">
          <section aria-label="Client and dates" className="grid gap-4 sm:grid-cols-3">
            <Select label="Client" value={v.clientId} disabled={v.groups.length > 0} hint={v.groups.length ? 'Start again to choose another.' : undefined} onChange={e => set({ clientId: e.target.value, replaces: [] })} options={clients.map(c => ({ value: c.id, label: c.company || c.contact_name }))} />
            <Input label="Date" type="date" required value={v.date} onChange={e => set({ date: e.target.value })} />
            <Input label="Pay by" optional type="date" value={v.due} onChange={e => set({ due: e.target.value })} />
          </section>

          <section aria-labelledby="notes">
            <h2 id="notes" className="mb-1 text-md font-semibold">What was delivered</h2>
            {error && !docs ? <LoadError error={error} onRetry={reload} what="the delivery notes" className="py-6" /> : !docs ? <TableBones cols={2} rows={3} /> : !notes.length ? <p className="text-soft">There are no delivery notes for this client. Add lines below.</p> : <>
              <ul className="scroll-calm max-h-64 divide-y divide-line overflow-y-auto border-y border-line">
                {notes.map(n => {
                  const on = billed(n.id), here = v.groups.some(g => g.dn_id === n.id)
                  return <li key={n.id}><Check className="w-full" checked={picked.includes(n.id) || here} disabled={here} onChange={e => setPicked(p => (e.target.checked ? [...p, n.id] : p.filter(x => x !== n.id)))} label={<><span className="num font-medium">{n.doc_no}</span> {site(n.site_ids[0])?.name}<span className="num text-soft">, {formatDate(n.doc_date)}</span></>} hint={here ? 'on this invoice' : on ? `already on ${on.doc_no}` : undefined} /></li>
                })}
              </ul>
              <Button size="sm" className="mt-2" disabled={!picked.length} loading={busy === 'notes'} onClick={addNotes}>{picked.length ? `Add ${count(picked.length, 'delivery note')}` : 'Add to the invoice'}</Button>
            </>}
          </section>

          <section aria-labelledby="lines">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <h2 id="lines" className="mr-auto text-md font-semibold">On the invoice</h2>
              {software && v.groups.some(g => g.kind === 'outlet' && !g.lines.some(l => l.product_id === software.id)) && <Button size="sm" variant="ghost" leftIcon={<Plus className="h-4 w-4" />} onClick={() => set(x => ({ groups: x.groups.map(g => (g.kind !== 'outlet' || g.lines.some(l => l.product_id === software.id) ? g : { ...g, lines: [fromProduct(software), ...g.lines] })) }))}>Add the software to every outlet</Button>}
              <Button size="sm" variant="ghost" leftIcon={<Plus className="h-4 w-4" />} onClick={() => set(x => ({ groups: [...x.groups, { key: nid(), label: 'Other items', kind: 'other', lines: [] }] }))}>Add a section</Button>
            </div>
            {!v.groups.length && <p className="border-y border-line py-6 text-center text-soft">Nothing yet. Tick a delivery note above, or add a section.</p>}
            <div className="space-y-6">
              {v.groups.map(g => (
                <div key={g.key} className="rounded-lg border border-line">
                  <div className="flex items-center gap-2 rounded-t-lg bg-side px-3 py-2">
                    <input value={g.label} onChange={e => group(g.key, x => ({ ...x, label: e.target.value }))} aria-label="Name of the section" className="min-w-0 flex-1 rounded border border-transparent bg-transparent px-1.5 py-1 font-semibold outline-none hover:border-line focus:border-accent" />
                    {g.dn_no && <span className="num text-sm text-soft max-sm:hidden">{g.dn_no}</span>}
                    <Select small hideLabel label="Kind of section" value={g.kind} onChange={e => group(g.key, x => ({ ...x, kind: e.target.value }))} options={[{ value: 'outlet', label: 'Outlet' }, { value: 'other', label: 'Other' }]} wrapClassName="w-28" />
                    <IconButton icon={X} label={`Remove the section ${g.label}`} onClick={() => set(x => ({ groups: x.groups.filter(y => y.key !== g.key) }))} />
                  </div>
                  <ul className="divide-y divide-line px-3">
                    {g.lines.map(l => (
                      <li key={l.id} className="grid grid-cols-[72px_minmax(0,1fr)_auto_32px] items-center gap-2 py-2.5 sm:grid-cols-[minmax(0,1fr)_64px_120px_auto_104px_32px]">
                        <div className="max-sm:col-span-4">
                          <input value={l.description} onChange={e => line(g.key, l.id, { description: e.target.value })} aria-label="What it is" placeholder="What it is" aria-invalid={problem && !l.description.trim() ? true : undefined} className="field h-9 px-2.5" />
                          <input value={l.detail} onChange={e => line(g.key, l.id, { detail: e.target.value })} aria-label="Small line under it" placeholder="Small line under it" className="mt-0.5 h-7 w-full rounded border border-transparent bg-transparent px-2.5 text-sm text-soft outline-none hover:border-line focus:border-accent" />
                        </div>
                        <NumberField hideLabel label="Pieces" step={1} min={0} value={l.qty} onChange={e => line(g.key, l.id, { qty: e.target.value })} />
                        <NumberField hideLabel label="Price each" step="0.01" min={0} placeholder={l.is_free ? 'Free' : 'Price'} disabled={l.is_free} value={l.is_free ? '' : l.unit_price} aria-invalid={bad(l) ? true : undefined} onChange={e => line(g.key, l.id, { unit_price: e.target.value })} />
                        <Check label="Free" checked={l.is_free} onChange={e => line(g.key, l.id, { is_free: e.target.checked })} />
                        <span className="text-right max-sm:col-span-3 max-sm:row-start-3">{l.is_free ? 'Free' : <Money value={lineAmount({ ...l, unit_price: Number(l.unit_price || 0) })} />}</span>
                        <IconButton icon={X} label={`Remove ${l.description || 'this line'}`} className="max-sm:row-start-2 max-sm:col-start-4" onClick={() => group(g.key, x => ({ ...x, lines: x.lines.filter(y => y.id !== l.id) }))} />
                      </li>
                    ))}
                  </ul>
                  <div className="flex flex-wrap items-center gap-2 border-t border-line px-3 py-2.5">
                    <Select small hideLabel label="Add a product" value="" placeholder="Add a product" onChange={e => { const p = products.find(x => x.id === e.target.value); if (p) group(g.key, x => ({ ...x, lines: [...x.lines, fromProduct(p)] })) }} options={products.filter(p => p.active).map(p => ({ value: p.id, label: p.name }))} wrapClassName="w-full sm:w-60" />
                    <Button size="sm" variant="ghost" onClick={() => group(g.key, x => ({ ...x, lines: [...x.lines, { id: nid(), product_id: null, description: '', detail: '', qty: '1', unit_price: '', is_free: false, kind: 'software' }] }))}>Add your own line</Button>
                    <span className="ml-auto font-semibold"><Money value={invoiceTotals(g.lines.map(l => ({ ...l, unit_price: Number(l.unit_price || 0) }))).total} /></span>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section aria-labelledby="words" className="space-y-4">
            <h2 id="words" className="text-md font-semibold">Words on it</h2>
            <Input label="Heading" optional placeholder={client?.project_title ?? 'Software & Hardware'} value={v.title} onChange={e => set({ title: e.target.value })} />
            <Input label="Line under the heading" optional value={v.intro} onChange={e => set({ intro: e.target.value })} />
            <Textarea label="Extra terms" optional rows={2} hint="One on each line, after the warranty terms." value={v.terms} onChange={e => set({ terms: e.target.value })} />
          </section>
        </div>

        <aside aria-label="Total" className="h-max space-y-4 lg:sticky lg:top-[78px]">
          <div className="strip px-4 pb-4 pt-3">
            <div className="text-sm text-soft">Total</div>
            <div className="wide text-xl font-semibold" aria-live="polite"><Money value={totals.total} /></div>
            <dl className="mt-3 space-y-1 text-sm"><div className="flex justify-between"><dt className="text-soft">Software</dt><dd><Money value={totals.software} /></dd></div><div className="flex justify-between"><dt className="text-soft">Hardware</dt><dd><Money value={totals.hardware} /></dd></div></dl>
          </div>
          {open.length > 0 && (
            <fieldset><legend className="text-sm font-medium">Does it replace one that is not paid?</legend>{open.map(d => <Check key={d.id} checked={v.replaces.includes(d.id)} onChange={e => set(x => ({ replaces: e.target.checked ? [...x.replaces, d.id] : x.replaces.filter(y => y !== d.id) }))} label={<><span className="num">{d.doc_no}</span> <span className="text-soft"><Money value={d.total} /></span></>} />)}<p className="text-sm text-soft">What was paid on it moves to this one.</p></fieldset>
          )}
          {problem && <p role="alert" className="rounded bg-bad-soft px-3 py-2 text-bad">{problem}</p>}
          <div className="flex flex-col gap-2"><Button size="lg" onClick={() => check() && setAsking(true)}>Issue invoice</Button><Button variant="subtle" leftIcon={<Eye className="h-4 w-4" />} disabled={!flat.length} onClick={preview}>See it first</Button></div>
        </aside>
      </div>
      <ConfirmDialog
        open={asking} onClose={() => setAsking(false)} title={`Issue it for ${formatLKR(totals.total)}?`} variant="primary" confirmLabel="Issue invoice" cancelLabel="Not yet" loading={busy === 'issue'} onConfirm={issue}
        description={list([`${client?.company || client?.contact_name}, ${count(flat.length, 'line')}.`, replaced.length > 0 && `It replaces ${list(replaced)}.`, 'It gets its number now and cannot be changed afterwards, only replaced by a new one.'], ' ')}
      />
    </div>
  )
}
