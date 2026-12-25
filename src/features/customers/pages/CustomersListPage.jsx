import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import PageHeader from '@/components/layout/PageHeader'
import Button from '@/components/ui/Button'
import DownloadPdfButton from '@/components/ui/DownloadPdfButton'
import { RowMenu } from '@/components/ui/DropdownMenu'
import EmptyState, { LoadError } from '@/components/ui/EmptyState'
import { SearchInput } from '@/components/ui/Input'
import { Table, TableBones, TBody, TD, TH, THead, TR } from '@/components/ui/Table'
import { useLoad } from '@/hooks/useLoad'
import { useNewParam } from '@/hooks/useNewParam'
import { useTitle, useUrlState } from '@/hooks/usePage'
import { count, formatDate } from '@/lib/format'
import { listCustomers } from '../api'
import CustomerFormModal from '../components/CustomerFormModal'
import DeleteCustomerDialog from '../components/DeleteCustomerDialog'

export default function CustomersListPage() {
  const { data, error, loading, reload } = useLoad('customers', listCustomers)
  const [q, setQ] = useUrlState('q')
  const [form, setForm] = useState(null)      // null, 'new' or the customer being edited
  const [removing, setRemoving] = useState(null)
  useTitle('Customers')
  useNewParam(() => setForm('new'))

  const shown = useMemo(() => {
    const words = q.trim().toLowerCase()
    return (data ?? []).filter(c => !words || [c.name, c.company, c.email, c.phone, c.address].some(v => v?.toLowerCase().includes(words)))
  }, [data, q])

  return (
    <>
      <PageHeader
        title="Customers"
        actions={<>
          <DownloadPdfButton disabled={!shown.length} data={() => ({
            title: 'Customers', subtitle: count(shown.length, 'customer'),
            columns: [{ header: 'Name', dataKey: 'name' }, { header: 'Company', dataKey: 'company' }, { header: 'Email', dataKey: 'email' }, { header: 'Phone', dataKey: 'phone' }, { header: 'Added', dataKey: 'added' }],
            rows: shown.map(c => ({ name: c.name, company: c.company || '—', email: c.email || '—', phone: c.phone || '—', added: formatDate(c.created_at) }))
          })} />
          <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setForm('new')}>Add customer</Button>
        </>}
      />
      {error && !data ? <LoadError error={error} onRetry={reload} what="the customers" />
        : loading ? <TableBones cols={4} />
        : !data.length ? <EmptyState title="No customers yet" description="Add the people and companies you work for. Projects and invoices are then linked to them." action={<Button onClick={() => setForm('new')}>Add customer</Button>} />
        : <>
          <div className="mb-3 flex flex-wrap items-center gap-3">
            <SearchInput value={q} onChange={setQ} placeholder="Name, company, phone…" label="Search customers" />
            <p role="status" className="ml-auto text-sm text-soft">{q ? `${shown.length} of ${count(data.length, 'customer')}` : count(data.length, 'customer')}</p>
          </div>
          {!shown.length ? <EmptyState title={`Nobody matches “${q}”`} action={<Button variant="subtle" onClick={() => setQ('')}>Show all customers</Button>} /> : (
            <Table label="Customers">
              <THead><TH>Name</TH><TH>Company</TH><TH>Phone</TH><TH>Email</TH><TH><span className="sr-only">Actions</span></TH></THead>
              <TBody>
                {shown.map(c => (
                  <TR key={c.id} to={`/customers/${c.slug}`}>
                    <TD at="title" className="sm:min-w-[150px]"><Link to={`/customers/${c.slug}`} className="font-medium">{c.name}</Link></TD>
                    <TD at="break">{c.company}</TD>
                    <TD className="num">{c.phone && <a href={`tel:${c.phone.replace(/\s/g, '')}`} className="rounded text-link hover:underline">{c.phone}</a>}</TD>
                    <TD at="break" className="[overflow-wrap:anywhere]">{c.email && <a href={`mailto:${c.email}`} className="rounded text-link hover:underline">{c.email}</a>}</TD>
                    <TD at="end" align="right">
                      <RowMenu label={`Actions for ${c.name}`} items={[
                        { label: 'Edit', icon: Pencil, onClick: () => setForm(c) },
                        { label: 'Delete…', icon: Trash2, danger: true, onClick: () => setRemoving(c) }
                      ]} />
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          )}
        </>}
      <CustomerFormModal open={!!form} onClose={() => setForm(null)} customer={form === 'new' ? null : form} onSaved={reload} />
      <DeleteCustomerDialog customer={removing} onClose={() => setRemoving(null)} onDeleted={reload} />
    </>
  )
}
