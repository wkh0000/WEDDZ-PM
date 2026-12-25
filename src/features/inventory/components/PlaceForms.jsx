import Check from '@/components/ui/Check'
import FormModal from '@/components/ui/FormModal'
import Input from '@/components/ui/Input'
import Select from '@/components/ui/Select'
import Textarea from '@/components/ui/Textarea'
import { orNull, useForm } from '@/hooks/useForm'
import { useLoad } from '@/hooks/useLoad'
import { useToast } from '@/context/ToastContext'
import { listPmCustomersAndProjects, saveClient, saveLocation } from '../api'

/** place: the one to change, or { kind, client_id } for a new one. */
export function PlaceForm({ place, clients, onClose, onSaved }) {
  const toast = useToast()
  const f = useForm(!!place, () => ({ kind: place?.kind ?? 'site', name: place?.name ?? '', client_id: place?.client_id ?? clients[0]?.id ?? '', address: place?.address ?? '', manager_name: place?.manager_name ?? '', manager_mobile: place?.manager_mobile ?? '', is_outlet: place?.is_outlet ?? true, active: place?.active ?? true, sort_order: String(place?.sort_order ?? 100) }))
  const v = f.form, site = v.kind === 'site'
  const save = () => f.submit(v => ({ name: !v.name.trim() && 'Give it a name.', client_id: site && !v.client_id && 'Whose place is it?' }), async v => {
    await saveLocation({ ...(place.id && { id: place.id }), kind: v.kind, name: v.name.trim(), client_id: site ? v.client_id : null, address: orNull(v.address), manager_name: site ? orNull(v.manager_name) : null, manager_mobile: site ? orNull(v.manager_mobile) : null, is_outlet: site ? v.is_outlet : true, active: v.active, sort_order: Number(v.sort_order) || 100 })
    toast.success(`${v.name.trim()} is saved.`)
    await onSaved()
    onClose()
  }, 'The place was not saved.')
  return (
    <FormModal open={!!place} onClose={onClose} form={f} onSubmit={save} title={place?.id ? 'Edit place' : 'Add a place'} submitLabel={place?.id ? 'Save' : 'Add place'}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Select label="It is" disabled={!!place?.id} options={[{ value: 'site', label: 'A client’s place' }, { value: 'vehicle', label: 'A vehicle' }, { value: 'office', label: 'An office or store' }]} {...f.field('kind')} />
        {site && <Select label="Client" options={clients.map(c => ({ value: c.id, label: c.company || c.contact_name }))} {...f.field('client_id')} />}
      </div>
      <Input label="Name" placeholder={v.kind === 'vehicle' ? 'Van 2' : undefined} {...f.field('name')} />
      {v.kind !== 'vehicle' && <Input label="Address" optional {...f.field('address')} />}
      {site && <div className="grid gap-4 sm:grid-cols-2"><Input label="Manager" optional placeholder="Mr. …" hint="Signs the delivery notes." {...f.field('manager_name')} /><Input label="Phone of the manager" optional type="tel" inputMode="tel" {...f.field('manager_mobile')} /></div>}
      <div>
        {site && <Check label="It is an outlet" hint="Off for a warehouse or an office: invoices do not count those as outlets." {...f.tick('is_outlet')} />}
        <Check label="Still in use" {...f.tick('active')} />
      </div>
    </FormModal>
  )
}

/** Names and numbers for the documents of a client, and the link to the customer and project for Cashflow. */
export function ClientForm({ client: c, onClose, onSaved }) {
  const toast = useToast()
  const old = c?.id ? c : null
  const { data: pm = { customers: [], projects: [] } } = useLoad('inv-links', listPmCustomersAndProjects)
  const KEYS = ['contact_name', 'company', 'mobile', 'doc_ref', 'quotation_no', 'project_title', 'notes', 'customer_id', 'project_id']
  const f = useForm(!!c, () => ({ ...Object.fromEntries(KEYS.map(k => [k, old?.[k] ?? ''])), doc_ref: old?.doc_ref ?? `${new Date().getFullYear()}-` }))
  const v = f.form
  const save = () => f.submit(v => ({ contact_name: !v.contact_name.trim() && 'Type the name.', doc_ref: !/^\d{4}-\d{3}$/.test(v.doc_ref) && 'A year and three figures, like 2026-085.' }), async v => {
    await saveClient({ ...(old && { id: old.id }), ...Object.fromEntries(KEYS.map(k => [k, orNull(v[k])])) })
    toast.success('Client saved.')
    await onSaved()
    onClose()
  }, 'The client was not saved.')
  return (
    <FormModal open={!!c} onClose={onClose} form={f} onSubmit={save} width="lg" title={old ? 'Edit client' : 'Add a client'} description="As printed on delivery notes, invoices and receipts." submitLabel={old ? 'Save' : 'Add client'}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Contact" placeholder="Mr. …" {...f.field('contact_name')} />
        <Input label="Company" optional {...f.field('company')} />
        <Input label="Phone" optional type="tel" inputMode="tel" {...f.field('mobile')} />
        <Input label="Document number" disabled={!!old} hint={/^\d{4}-\d{3}$/.test(v.doc_ref) ? `The first invoice is WIT-INV-${v.doc_ref}-01.` : 'A year and three figures, like 2026-085.'} {...f.field('doc_ref')} />
        <Input label="Name of the project" optional {...f.field('project_title')} />
        <Input label="Quotation number" optional {...f.field('quotation_no')} />
        <Select label="Customer in WEDDZ PM" optional placeholder="Not linked" hint="Needed so that payments reach Cashflow." options={pm.customers.map(x => ({ value: x.id, label: x.company ? `${x.company} (${x.name})` : x.name }))} {...f.field('customer_id')} onChange={e => f.set({ customer_id: e.target.value, project_id: '' })} />
        <Select label="Project" optional placeholder="Not linked" options={pm.projects.filter(p => !v.customer_id || p.customer_id === v.customer_id).map(p => ({ value: p.id, label: p.name }))} {...f.field('project_id')} />
      </div>
      <Textarea label="Notes" optional hint="Inventory-only accounts can read this. Leave out amounts and payment terms." {...f.field('notes')} />
    </FormModal>
  )
}
