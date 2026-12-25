import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { HandCoins, Pencil, Trash2 } from 'lucide-react'
import PageHeader from '@/components/layout/PageHeader'
import NotFoundPage from '@/components/NotFoundPage'
import Button from '@/components/ui/Button'
import { Section } from '@/components/ui/Card'
import DetailStrip from '@/components/ui/DetailStrip'
import { RowMenu } from '@/components/ui/DropdownMenu'
import EmptyState, { LoadError } from '@/components/ui/EmptyState'
import Money from '@/components/ui/Money'
import Status from '@/components/ui/Status'
import { Table, TableBones, TBody, TD, TFoot, TH, THead, TR } from '@/components/ui/Table'
import { useLoad } from '@/hooks/useLoad'
import { useTitle } from '@/hooks/usePage'
import { formatDate, formatMonth } from '@/lib/format'
import { isUuid } from '@/lib/slug'
import { EMPLOYMENT_TYPES, getEmployee, getEmployeeBySlug, listAdvances, listEmployeeSalaries } from '../api'
import AdvanceFormModal from '../components/AdvanceFormModal'
import DeleteEmployeeDialog from '../components/DeleteEmployeeDialog'
import EmployeeFormModal from '../components/EmployeeFormModal'
import { SalaryStatus, WorkStatus } from '../components/SalaryStatus'

async function load(slug) {
  const employee = isUuid(slug) ? await getEmployee(slug) : await getEmployeeBySlug(slug)
  if (!employee) return { employee: null }
  const [salaries, advances] = await Promise.all([listEmployeeSalaries(employee.id), listAdvances({ employeeId: employee.id })])
  return { employee, salaries, advances }
}

export default function EmployeeDetailPage() {
  const { slug } = useParams()
  const navigate = useNavigate()
  const { data, error, loading, reload } = useLoad(`employee:${slug}`, () => load(slug))
  const [editing, setEditing] = useState(false)
  const [advancing, setAdvancing] = useState(false)
  const [removing, setRemoving] = useState(null)
  const e = data?.employee
  useTitle(e?.full_name ?? 'Employee')
  useEffect(() => { if (e && e.slug !== slug) navigate(`/employees/${e.slug}`, { replace: true }) }, [e, slug, navigate])

  if (error && !data) return <LoadError error={error} onRetry={reload} what="this employee" />
  if (data && !e) return <NotFoundPage title="This employee is not here" to="/employees" label="See all employees">They may have been deleted or renamed.</NotFoundPage>
  const paid = (data?.salaries ?? []).filter(s => s.status === 'paid'), open = (data?.advances ?? []).filter(a => a.status === 'outstanding')
  const sum = (list, key) => list.reduce((s, x) => s + Number(x[key] ?? 0), 0)

  return (
    <>
      <PageHeader
        back={{ to: '/employees', label: 'Employees' }} title={e?.full_name} description={e?.role} status={e && <WorkStatus employee={e} />} loading={loading}
        actions={e && <>
          {e.active && <Button variant="subtle" leftIcon={<HandCoins className="h-4 w-4" />} onClick={() => setAdvancing(true)}>Give advance</Button>}
          <Button variant="subtle" leftIcon={<Pencil className="h-4 w-4" />} onClick={() => setEditing(true)}>Edit</Button>
          <RowMenu items={[{ label: 'Delete employee…', icon: Trash2, danger: true, onClick: () => setRemoving(e) }]} />
        </>}
      />
      <DetailStrip loading={loading} items={[
        ['Monthly salary', e && <Money value={e.base_salary} />],
        ['Employment', EMPLOYMENT_TYPES.find(t => t.value === e?.employment_type)?.label],
        ['Started', formatDate(e?.joined_on)],
        ['Phone', e?.phone && <a className="num text-link hover:underline" href={`tel:${e.phone.replace(/\s/g, '')}`}>{e.phone}</a>],
        ['Email', e?.email && <a className="text-link hover:underline" href={`mailto:${e.email}`}>{e.email}</a>],
        ['Advance to take off', open.length ? <Money value={sum(open, 'amount')} className="text-warn" /> : 'None']
      ]} />
      {e?.notes && <p className="mt-4 max-w-read whitespace-pre-wrap">{e.notes}</p>}
      <div className="mt-8 space-y-9">
        <Section id="salaries" title="Salaries" actions={<Button to="/salaries" size="sm" variant="ghost">All salaries</Button>}>
          {loading ? <TableBones cols={5} /> : !data.salaries.length ? <EmptyState title="No salary yet" className="py-8" description="Make this month’s salaries on the Salaries page." /> : (
            <Table label="Salaries">
              <THead><TH>Month</TH><TH align="right">Salary</TH><TH align="right">Bonus</TH><TH align="right">Taken off</TH><TH align="right">To pay (LKR)</TH><TH>Status</TH><TH>Paid on</TH></THead>
              <TBody>
                {data.salaries.map(s => (
                  <TR key={s.id}>
                    <TD at="title" className="font-medium">{formatMonth(s.period_year, s.period_month)}</TD>
                    <TD at="hide" align="right"><Money value={s.amount} /></TD>
                    <TD at="hide" align="right">{Number(s.bonus) ? <Money value={s.bonus} /> : '—'}</TD>
                    <TD at="hide" align="right">{Number(s.deductions) ? <Money value={s.deductions} /> : '—'}</TD>
                    <TD at="value" align="right" className="font-medium"><Money value={s.net_amount} /></TD>
                    <TD><SalaryStatus salary={s} /></TD>
                    <TD className="num">{s.paid_on && formatDate(s.paid_on)}</TD>
                  </TR>
                ))}
              </TBody>
              <TFoot><TR><TD at="title">Paid so far</TD><TD at="hide" /><TD at="hide" /><TD at="hide" /><TD at="value" align="right"><Money value={sum(paid, 'net_amount')} /></TD><TD at="hide" /><TD at="hide" /></TR></TFoot>
            </Table>
          )}
        </Section>
        {data?.advances?.length > 0 && (
          <Section id="advances" title="Advances">
            <Table label="Advances">
              <THead><TH>Day</TH><TH>Reason</TH><TH>Status</TH><TH align="right">Amount (LKR)</TH></THead>
              <TBody>
                {data.advances.map(a => (
                  <TR key={a.id}>
                    <TD at="title" className="num">{formatDate(a.advance_date)}</TD>
                    <TD at="break">{a.notes}</TD>
                    <TD>{a.status === 'settled' ? <Status mark="done" tone="good">Taken off</Status> : <Status mark="half" tone="warn">Still to take off</Status>}</TD>
                    <TD at="value" align="right"><Money value={a.amount} /></TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </Section>
        )}
      </div>
      <EmployeeFormModal open={editing} onClose={() => setEditing(false)} employee={e} onSaved={saved => saved.slug === slug ? reload() : navigate(`/employees/${saved.slug}`, { replace: true })} />
      <AdvanceFormModal open={advancing} onClose={() => setAdvancing(false)} employeeId={e?.id} onSaved={reload} />
      <DeleteEmployeeDialog employee={removing} onClose={() => setRemoving(null)} onDeleted={() => navigate('/employees')} />
    </>
  )
}
