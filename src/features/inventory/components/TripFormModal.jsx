import Check from '@/components/ui/Check'
import FormModal from '@/components/ui/FormModal'
import Input from '@/components/ui/Input'
import Select from '@/components/ui/Select'
import { orNull, useForm } from '@/hooks/useForm'
import { useToast } from '@/context/ToastContext'
import { today } from '@/lib/dates'
import { saveDeployment } from '../api'
import { useInventory } from '../pages/InventoryLayout'

export default function TripFormModal({ open, onClose, trip, onSaved }) {
  const toast = useToast()
  const { clients, locations } = useInventory()
  const vans = locations.filter(l => l.kind === 'vehicle' && (l.active || l.id === trip?.vehicle_id))
  const f = useForm(open, () => ({ client_id: trip?.client_id ?? clients[0]?.id ?? '', deploy_date: trip?.deploy_date ?? today(), vehicle_id: trip?.vehicle_id ?? vans[0]?.id ?? '', staff: trip?.staff ?? '', site_ids: trip?.site_ids ?? [] }))
  const v = f.form, started = trip && trip.status !== 'planned'
  const sites = locations.filter(l => l.kind === 'site' && l.client_id === v.client_id && (l.active || v.site_ids.includes(l.id)))
  const save = () => f.submit(
    v => ({ client_id: !v.client_id && 'Which client?', vehicle_id: !v.vehicle_id && 'Which vehicle?', deploy_date: !v.deploy_date && 'Which day?', sites: !v.site_ids.length && 'Choose at least one place to go to.' }),
    async v => {
      const saved = await saveDeployment({ ...(trip ? { id: trip.id } : { status: 'planned' }), ...v, staff: orNull(v.staff) })
      toast.success(trip ? 'Trip saved.' : 'The trip is planned.')
      onSaved(saved)
      onClose()
    }, 'The trip was not saved.')
  return (
    <FormModal open={open} onClose={onClose} form={f} onSubmit={save} title={trip ? 'Edit trip' : 'Plan a trip'} submitLabel={trip ? 'Save' : 'Plan trip'}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Select label="Client" disabled={started} options={clients.map(c => ({ value: c.id, label: c.company || c.contact_name }))} {...f.field('client_id')} onChange={e => f.set({ client_id: e.target.value, site_ids: [] })} />
        <Input label="Day" type="date" required {...f.field('deploy_date')} />
        <Select label="Vehicle" disabled={started} hint={started ? 'It is loaded already.' : undefined} options={vans.map(l => ({ value: l.id, label: l.name }))} {...f.field('vehicle_id')} />
        <Input label="Who goes" optional placeholder="Kasun, Tharindu" {...f.field('staff')} />
      </div>
      <fieldset>
        <legend className="mb-1 text-sm font-medium">Where to</legend>
        <div className="grid gap-x-4 sm:grid-cols-2">
          {sites.map(s => <Check key={s.id} label={s.name} checked={v.site_ids.includes(s.id)} onChange={() => f.set({ site_ids: v.site_ids.includes(s.id) ? v.site_ids.filter(x => x !== s.id) : [...v.site_ids, s.id] })} />)}
        </div>
        {!sites.length && <p className="text-soft">This client has no places yet. Add them under Places.</p>}
        {f.errors.sites && <p role="alert" className="mt-1 text-sm text-bad">{f.errors.sites}</p>}
      </fieldset>
    </FormModal>
  )
}
