import { Link } from 'react-router-dom'
import { Plus } from 'lucide-react'
import PageHeader from '@/components/layout/PageHeader'
import Button from '@/components/ui/Button'
import { Section } from '@/components/ui/Card'
import EmptyState, { LoadError } from '@/components/ui/EmptyState'
import Money from '@/components/ui/Money'
import Stats from '@/components/ui/Stats'
import { Table, TableBones, TBody, TD, TH, THead, TR } from '@/components/ui/Table'
import { useAuth } from '@/context/AuthContext'
import { useLoad } from '@/hooks/useLoad'
import { useTitle } from '@/hooks/usePage'
import { count, formatMonth } from '@/lib/format'
import { nearDay, thisMonth } from '@/lib/dates'
import { ProjectStatus } from '@/features/projects/components/ProjectStatusBadge'
import { loadDashboard } from '../api'

const customerName = c => c ? c.company || c.name : null
const more = 'rounded px-2 py-1 text-sm font-medium text-link hover:bg-accent-soft'

export default function DashboardPage() {
  const { profile } = useAuth()
  const { data: d, error, loading, reload } = useLoad('dashboard', loadDashboard)
  const { year, month } = thisMonth()
  useTitle('Dashboard')

  const first = (profile.full_name || profile.email).split(/[\s@]/)[0]
  const day = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })
  if (error && !d) return <LoadError error={error} onRetry={reload} what="the dashboard" />

  return (
    <>
      <PageHeader
        title={`Hello ${first}`} description={day}
        actions={<>
          <Button to="/expenses?new=1" variant="subtle" leftIcon={<Plus className="h-4 w-4" />}>Add expense</Button>
          <Button to="/invoices?new=1" leftIcon={<Plus className="h-4 w-4" />}>New invoice</Button>
        </>}
      />
      <Stats loading={loading} items={[
        { label: 'Unpaid invoices', value: <Money value={d?.unpaidTotal} />, note: d && count(d.unpaidCount, 'invoice'), to: '/invoices?status=unpaid' },
        { label: `Spent in ${formatMonth(year, month).split(' ')[0]}`, value: <Money value={d?.spent} />, note: 'so far this month', to: '/expenses' },
        { label: 'Active projects', value: d?.activeProjects, to: '/projects?status=active' },
        { label: 'Customers', value: d?.customers, to: '/customers' }
      ]} />

      <div className="mt-8 grid gap-x-10 gap-y-9 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Section id="projects" title="Projects" note="latest changes first" actions={<Link to="/projects" className={more}>All projects</Link>}>
          {loading ? <TableBones cols={3} rows={5} />
            : !d.projects.length ? <EmptyState title="No projects yet" description="A project holds the work, the invoices and the costs for one customer." action={<Button to="/projects?new=1">New project</Button>} />
            : (
              <Table label="Projects changed last">
                <THead><TH>Project</TH><TH>Status</TH><TH align="right">Budget (LKR)</TH></THead>
                <TBody>
                  {d.projects.map(p => (
                    <TR key={p.id} to={`/projects/${p.slug}`}>
                      <TD at="title">
                        <Link to={`/projects/${p.slug}`} className="font-medium">{p.name}</Link>
                        <div className="text-sm text-soft">{customerName(p.customer) ?? 'Our own'}</div>
                      </TD>
                      <TD><ProjectStatus status={p.status} /></TD>
                      <TD at="value" align="right">{Number(p.budget) ? <Money value={p.budget} /> : <span className="text-soft max-sm:hidden">—</span>}</TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            )}
        </Section>

        <Section id="due" title="Due in the next 14 days" actions={<Link to="/invoices" className={more}>All invoices</Link>}>
          {loading ? <TableBones cols={2} rows={3} />
            : !d.due.length ? <EmptyState title="Nothing is due" description="No invoice has its last day in the next two weeks." className="py-10" />
            : (
              <Table label="Invoices due soon">
                <THead><TH>Invoice</TH><TH>Due</TH><TH align="right">Total (LKR)</TH></THead>
                <TBody>
                  {d.due.map(i => (
                    <TR key={i.id} to={`/invoices/${i.invoice_no}`}>
                      <TD at="title">
                        <Link to={`/invoices/${i.invoice_no}`} className="num font-medium">{i.invoice_no}</Link>
                        <div className="text-sm text-soft">{customerName(i.customer) ?? 'No customer'}{i.status === 'draft' && ', draft'}</div>
                      </TD>
                      <TD className="whitespace-nowrap">{nearDay(i.due_date)}</TD>
                      <TD at="value" align="right"><Money value={i.total} /></TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            )}
        </Section>
      </div>
    </>
  )
}
