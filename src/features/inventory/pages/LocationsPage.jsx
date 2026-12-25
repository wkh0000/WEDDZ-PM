import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Pencil, Phone, Plus } from 'lucide-react'
import PageHeader from '@/components/layout/PageHeader'
import Badge from '@/components/ui/Badge'
import Button from '@/components/ui/Button'
import { Section } from '@/components/ui/Card'
import DetailStrip from '@/components/ui/DetailStrip'
import Drawer from '@/components/ui/Drawer'
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/Table'
import { useTitle } from '@/hooks/usePage'
import { count, list } from '@/lib/format'
import { onHand } from '../lib/stock'
import { ClientForm, PlaceForm } from '../components/PlaceForms'
import { useInventory } from './InventoryLayout'

const KIND = { office: 'Office or store', vehicle: 'Vehicle', site: 'Client’s place' }
const call = n => <a href={`tel:${n.replace(/\s/g, '')}`} className="num inline-flex items-center gap-1 rounded text-link hover:underline"><Phone className="h-3.5 w-3.5" aria-hidden="true" />{n}</a>

export default function LocationsPage() {
  const navigate = useNavigate()
  const { locations, clients, products, stock, can, reload } = useInventory()
  const [params, setParams] = useSearchParams()
  const [place, setPlace] = useState(null)
  const [client, setClient] = useState(null)
  useTitle('Places')
  const things = l => products.filter(p => p.is_stock).map(p => ({ p, n: onHand(stock, p.id, l.id) })).filter(x => x.n > 0)
  const seen = locations.find(l => l.id === params.get('place')) ?? null, inside = seen ? things(seen) : []
  const show = id => setParams(id ? { place: id } : {}, { replace: true, preventScrollReset: true })

  const table = (rows, label) => (
    <Table label={label}>
      <THead><TH>Place</TH><TH>Address</TH><TH>Manager</TH><TH align="right">Pieces there</TH></THead>
      <TBody>
        {rows.map(l => {
          const n = things(l).reduce((s, x) => s + x.n, 0)
          return (
            <TR key={l.id} onOpen={() => show(l.id)} className={l.active ? undefined : 'text-soft'}>
              <TD at="title"><button type="button" className="select-text rounded text-left font-medium" onClick={() => show(l.id)}>{l.name}</button> {!l.active && <Badge>Not in use</Badge>}{l.kind === 'site' && l.is_outlet === false && <Badge>Not an outlet</Badge>}</TD>
              <TD at="break">{l.address}</TD>
              <TD at="break">{l.manager_name && <span className="mr-2">{l.manager_name}</span>}{l.manager_mobile && call(l.manager_mobile)}</TD>
              <TD at="value" align="right">{n || <span className="text-soft">0</span>}</TD>
            </TR>
          )
        })}
      </TBody>
    </Table>
  )
  return (
    <>
      <PageHeader title="Places" description="Where stock can be: your office, the vehicles and your clients’ outlets." actions={<>{can.finance && <Button variant="subtle" onClick={() => setClient({})}>Add a client</Button>}<Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setPlace({ kind: 'site' })}>Add a place</Button></>} />
      <div className="space-y-9">
        <Section id="ours" title="Ours">{table(locations.filter(l => l.kind !== 'site'), 'Our places')}</Section>
        {clients.map(c => {
          const mine = locations.filter(l => l.client_id === c.id)
          return (
            <Section key={c.id} id={`c-${c.id}`} title={c.company || c.contact_name} note={list([c.company && c.contact_name, `documents ${c.doc_ref}`])} actions={<>{can.finance && <Button size="sm" variant="ghost" onClick={() => setClient(c)}>Edit client</Button>}<Button size="sm" variant="ghost" onClick={() => setPlace({ kind: 'site', client_id: c.id })}>Add a place</Button></>}>
              {mine.length ? table(mine, `Places of ${c.company || c.contact_name}`) : <p className="text-soft">No places yet.</p>}
            </Section>
          )
        })}
      </div>
      <Drawer open={!!seen} onClose={() => show(null)} title={seen?.name}>
        {seen && <div className="space-y-6 px-5 pb-8 pt-4">
          <DetailStrip items={[['Kind', KIND[seen.kind]], ['Address', seen.address], seen.kind === 'site' && ['Manager', seen.manager_name], seen.kind === 'site' && ['Phone', seen.manager_mobile && call(seen.manager_mobile)]]} />
          <section>
            <h3 className="mb-1 font-semibold">{seen.kind === 'site' ? 'Delivered there' : 'There now'}</h3>
            {inside.length ? <ul className="divide-y divide-line border-y border-line">{inside.map(({ p, n }) => <li key={p.id} className="flex justify-between gap-4 py-2"><span>{p.name}</span><span className="num font-medium">{n}</span></li>)}</ul> : <p className="text-soft">Nothing.</p>}
            {inside.length > 0 && <p className="mt-1 text-sm text-soft">{count(inside.reduce((s, x) => s + x.n, 0), 'piece')}</p>}
          </section>
          <div className="flex flex-wrap gap-2">
            <Button variant="subtle" leftIcon={<Pencil className="h-4 w-4" />} onClick={() => setPlace(seen)}>Edit</Button>
            <Button variant="subtle" onClick={() => navigate(`/inventory/movements?location=${seen.id}`)}>What came and went</Button>
            {seen.kind === 'site' && <Button variant="subtle" onClick={() => navigate(`/inventory/documents?place=${seen.id}`)}>Documents</Button>}
          </div>
        </div>}
      </Drawer>
      <PlaceForm place={place} clients={clients} onClose={() => setPlace(null)} onSaved={reload} />
      {can.finance && <ClientForm client={client} onClose={() => setClient(null)} onSaved={reload} />}
    </>
  )
}
