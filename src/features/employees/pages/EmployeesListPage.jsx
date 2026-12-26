import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import PageHeader from '@/components/layout/PageHeader'
import Avatar from '@/components/ui/Avatar'
import Button from '@/components/ui/Button'
import DownloadPdfButton from '@/components/ui/DownloadPdfButton'
import { RowMenu } from '@/components/ui/DropdownMenu'
import EmptyState, { LoadError } from '@/components/ui/EmptyState'
import { SearchInput } from '@/components/ui/Input'
import Money from '@/components/ui/Money'
import { Table, TableBones, TBody, TD, TH, THead, TR } from '@/components/ui/Table'
import { useLoad } from '@/hooks/useLoad'
import { useNewParam } from '@/hooks/useNewParam'
import { useTitle, useUrlState } from '@/hooks/usePage'
import { count, formatDate, formatNumber } from '@/lib/format'
import { EMPLOYMENT_TYPES, listEmployees } from '../api'
import DeleteEmployeeDialog from '../components/DeleteEmployeeDialog'
import EmployeeFormModal from '../components/EmployeeFormModal'
import { WorkStatus } from '../components/SalaryStatus'

const kind = v => EMPLOYMENT_TYPES.find(t => t.value === v)?.label ?? v

export default function EmployeesListPage() {
  const { data, error, loading, reload } = useLoad('employees', listEmployees)
  const [q, setQ] = useUrlState('q')
  const [form, setForm] = useState(null)
  const [removing, setRemoving] = useState(null)
  useTitle('Employees')
  useNewParam(() => setForm('new'))
  const shown = useMemo(() => {
    const words = q.trim().toLowerCase()
    return (data ?? []).filter(e => !words || [e.full_name, e.role, e.email, e.phone].some(v => v?.toLowerCase().includes(words))).sort((a, b) => Number(b.active) - Number(a.active) || a.full_name.localeCompare(b.full_name))
  }, [data, q])

  return (
    <>
      <PageHeader
        title="Employees"
        actions={<>
          <DownloadPdfButton disabled={!shown.length} data={() => ({
            title: 'Employees', subtitle: count(shown.length, 'employee'),
            columns: [{ header: 'Name', dataKey: 'name' }, { header: 'Job', dataKey: 'role' }, { header: 'Employment', dataKey: 'type' }, { header: 'Monthly salary (LKR)', dataKey: 'base', align: 'right' }, { header: 'Started', dataKey: 'joined' }, { header: 'Now', dataKey: 'status' }],
            rows: shown.map(e => ({ name: e.full_name, role: e.role || '—', type: kind(e.employment_type), base: formatNumber(e.base_salary), joined: formatDate(e.joined_on), status: e.active ? 'Works here' : 'Left' }))
          })} />
          <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setForm('new')}>Add employee</Button>
        </>}
      />
      {error && !data ? <LoadError error={error} onRetry={reload} what="the employees" />
        : loading ? <TableBones cols={4} rows={5} />
        : !data.length ? <EmptyState title="No employees yet" description="Add the people you pay. Their salaries can then be made for a whole month at once." action={<Button onClick={() => setForm('new')}>Add employee</Button>} />
        : <>
          {data.length > 8 && <div className="mb-3"><SearchInput value={q} onChange={setQ} placeholder="Name, job, email" label="Search employees" /></div>}
          {!shown.length ? <EmptyState title={`Nobody matches “${q}”`} action={<Button variant="subtle" onClick={() => setQ('')}>Show everybody</Button>} /> : (
            <Table label="Employees" drop="3">
              <THead><TH>Name</TH><TH>Employment</TH><TH>Started</TH><TH>Now</TH><TH align="right">Monthly salary (LKR)</TH><TH><span className="sr-only">Actions</span></TH></THead>
              <TBody>
                {shown.map(e => (
                  <TR key={e.id} to={`/employees/${e.slug}`}>
                    <TD at="title">
                      <div className="flex items-center gap-3">
                        <Avatar name={e.full_name} src={e.photo_url} size="sm" className="face" />
                        <div className="min-w-0"><Link to={`/employees/${e.slug}`} className="font-medium">{e.full_name}</Link><div className="text-sm text-soft">{e.role}</div></div>
                      </div>
                    </TD>
                    <TD>{kind(e.employment_type)}</TD>
                    <TD at="hide" className="num">{formatDate(e.joined_on)}</TD>
                    <TD><WorkStatus employee={e} /></TD>
                    <TD at="value" align="right"><Money value={e.base_salary} /></TD>
                    <TD at="end" align="right"><RowMenu label={`Actions for ${e.full_name}`} items={[{ label: 'Edit', icon: Pencil, onClick: () => setForm(e) }, { label: 'Delete…', icon: Trash2, danger: true, onClick: () => setRemoving(e) }]} /></TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          )}
        </>}
      <EmployeeFormModal open={!!form} onClose={() => setForm(null)} employee={form === 'new' ? null : form} onSaved={reload} />
      <DeleteEmployeeDialog employee={removing} onClose={() => setRemoving(null)} onDeleted={reload} />
    </>
  )
}
