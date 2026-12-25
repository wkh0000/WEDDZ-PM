import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Plus } from 'lucide-react'
import PageHeader from '@/components/layout/PageHeader'
import Button from '@/components/ui/Button'
import EmptyState, { LoadError } from '@/components/ui/EmptyState'
import { ShowMore, Table, TableBones, TBody, TD, TH, THead, TR } from '@/components/ui/Table'
import { useLoad } from '@/hooks/useLoad'
import { useMore } from '@/hooks/useMore'
import { useNewParam } from '@/hooks/useNewParam'
import { useTitle } from '@/hooks/usePage'
import { formatDate, list } from '@/lib/format'
import { listDeployments } from '../api'
import TripFormModal from '../components/TripFormModal'
import { TripStatus } from '../components/TripStatus'
import { useInventory } from './InventoryLayout'

export default function DeploymentsPage() {
  const navigate = useNavigate()
  const { clients, locations } = useInventory()
  const { data, error, loading, reload } = useLoad('trips', listDeployments)
  const [adding, setAdding] = useState(false)
  const { shown, left, more } = useMore(data ?? [])
  useTitle('Trips')
  useNewParam(() => setAdding(true))
  const name = id => locations.find(l => l.id === id)?.name, client = id => { const c = clients.find(c => c.id === id); return c?.company || c?.contact_name || '—' }
  return (
    <>
      <PageHeader title="Trips" description="Load the vehicle, deliver to each place, bring back what is left." actions={<Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setAdding(true)}>Plan a trip</Button>} />
      {error && !data ? <LoadError error={error} onRetry={reload} what="the trips" /> : loading ? <TableBones cols={4} rows={4} /> : !data.length ? (
        <EmptyState title="No trips yet" description="Plan one to keep track of what goes on the vehicle and what each place signed for." action={<Button onClick={() => setAdding(true)}>Plan a trip</Button>} />
      ) : <>
        <Table label="Trips">
          <THead><TH>Day</TH><TH>Client</TH><TH>Where to</TH><TH>Vehicle</TH><TH>Who</TH><TH>Status</TH></THead>
          <TBody>
            {shown.map(d => (
              <TR key={d.id} to={`/inventory/deployments/${d.id}`}>
                <TD at="title"><Link to={`/inventory/deployments/${d.id}`} className="num whitespace-nowrap font-medium">{formatDate(d.deploy_date)}</Link></TD>
                <TD at="break">{client(d.client_id)}</TD>
                <TD at="break">{list(d.site_ids.map(name)) || '—'}</TD>
                <TD className="whitespace-nowrap">{name(d.vehicle_id) ?? '—'}</TD>
                <TD>{d.staff}</TD>
                <TD at="value"><TripStatus status={d.status} /></TD>
              </TR>
            ))}
          </TBody>
        </Table>
        <ShowMore left={left} more={more} />
      </>}
      <TripFormModal open={adding} onClose={() => setAdding(false)} onSaved={d => navigate(`/inventory/deployments/${d.id}`)} />
    </>
  )
}
