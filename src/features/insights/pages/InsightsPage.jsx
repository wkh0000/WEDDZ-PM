import { Link } from 'react-router-dom'
import PageHeader from '@/components/layout/PageHeader'
import { Section } from '@/components/ui/Card'
import EmptyState, { LoadError } from '@/components/ui/EmptyState'
import Money from '@/components/ui/Money'
import ShareBars from '@/components/ui/ShareBars'
import Stats from '@/components/ui/Stats'
import { Table, TableBones, TBody, TD, TH, THead, TR } from '@/components/ui/Table'
import { useLoad } from '@/hooks/useLoad'
import { useTitle } from '@/hooks/usePage'
import { formatMonth } from '@/lib/format'
import { listProjects } from '@/features/projects/api'
import { ProjectStatus } from '@/features/projects/components/ProjectStatusBadge'
import { byCustomer, byProject, lastMonths, loadLedger } from '../ledger'
import MoneyChart from '../components/MoneyChart'

const label = key => formatMonth(Number(key.slice(0, 4)), Number(key.slice(5))).split(' ')[0]

/** Two finished months against each other. A month that is still running would always look like a fall. */
function change(now, before) {
  if (!before.in) return `${label(before.key)} had none`
  const p = Math.round((now.in - before.in) / before.in * 100)
  return p === 0 ? `the same as ${label(before.key)}` : `${Math.abs(p).toLocaleString('en-LK')}% ${p > 0 ? 'more' : 'less'} than ${label(before.key)}`
}

export default function InsightsPage() {
  const { data, error, loading, reload } = useLoad('insights', async () => { const [ledger, projects] = await Promise.all([loadLedger(), listProjects()]); return { ledger, projects } })
  useTitle('Insights')
  if (error && !data) return <LoadError error={error} onRetry={reload} what="the insights" />

  const months = data && lastMonths(data.ledger), sum = way => months?.reduce((s, m) => s + m[way], 0)
  const full = months?.at(-2), before = months?.at(-3)
  const customers = data ? byCustomer(data.ledger) : [], projects = data ? byProject(data.ledger, data.projects).filter(p => p.in || p.out) : []
  return (
    <>
      <PageHeader title="Insights" description="The last twelve months, this one included." />
      <Stats loading={loading} items={[
        { label: 'Money in', value: <Money value={sum('in')} />, note: 'paid invoices' },
        { label: 'Money out', value: <Money value={sum('out')} />, note: 'expenses and salaries' },
        { label: 'In minus out', value: <Money value={months && sum('in') - sum('out')} />, tone: months && sum('in') < sum('out') ? 'bad' : undefined, note: 'over twelve months' },
        { label: full ? `Money in, ${label(full.key)}` : 'Money in, last month', value: <Money value={full?.in} />, note: full && change(full, before) }
      ]} />
      {data && !data.ledger.entries.length ? <EmptyState title="Nothing to show yet" description="Once an invoice is paid or an expense is added, the picture draws itself." /> : <>
        <Section id="months" title="Month by month" className="mt-8">{loading ? <span className="bone h-[368px] w-full" /> : <MoneyChart months={months} />}</Section>
        <div className="mt-9 grid gap-x-10 gap-y-9 xl:grid-cols-[minmax(0,1fr)_300px]">
          <Section id="projects" title="Projects" note="since each one started">
            {loading ? <TableBones cols={4} rows={5} /> : !projects.length ? <EmptyState title="No project has money in or out yet" className="py-8" /> : (
              <Table label="Money by project">
                <THead><TH>Project</TH><TH>Status</TH><TH align="right">In</TH><TH align="right">Out</TH><TH align="right">In minus out (LKR)</TH></THead>
                <TBody>
                  {projects.map(p => (
                    <TR key={p.id} to={`/projects/${p.slug}`}>
                      <TD at="title"><Link to={`/projects/${p.slug}`} className="font-medium">{p.name}</Link><div className="text-sm text-soft">{p.customer ? p.customer.company || p.customer.name : 'Our own'}</div></TD>
                      <TD at="hide"><ProjectStatus status={p.status} /></TD>
                      <TD align="right"><span className="sm:hidden">in </span><Money value={p.in} /></TD>
                      <TD align="right"><span className="sm:hidden">out </span><Money value={p.out} /></TD>
                      <TD at="value" align="right" className={p.left < 0 ? 'text-bad' : undefined}><Money value={p.left} /></TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            )}
          </Section>
          <Section id="customers" title="Who paid the most" note="since the start">
            {loading ? <TableBones cols={2} rows={5} /> : customers.length ? <ShareBars rows={customers.slice(0, 5)} /> : <p className="py-4 text-soft">No invoice is paid yet.</p>}
          </Section>
        </div>
      </>}
    </>
  )
}
