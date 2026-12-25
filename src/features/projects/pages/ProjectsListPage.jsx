import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Plus } from 'lucide-react'
import PageHeader from '@/components/layout/PageHeader'
import Button from '@/components/ui/Button'
import DownloadPdfButton from '@/components/ui/DownloadPdfButton'
import EmptyState, { LoadError } from '@/components/ui/EmptyState'
import { SearchInput } from '@/components/ui/Input'
import Money from '@/components/ui/Money'
import { Segmented } from '@/components/ui/Tabs'
import { Table, TableBones, TBody, TD, TFoot, TH, THead, TR } from '@/components/ui/Table'
import { useLoad } from '@/hooks/useLoad'
import { useNewParam } from '@/hooks/useNewParam'
import { useTitle, useUrlState } from '@/hooks/usePage'
import { count, formatDate, formatLKR, formatNumber, formatSpan } from '@/lib/format'
import { listProjects } from '../api'
import ProjectFormModal from '../components/ProjectFormModal'
import { PROJECT_STATUSES, ProjectStatus } from '../components/ProjectStatusBadge'

const who = p => (p.customer ? p.customer.company || p.customer.name : 'Our own')

export default function ProjectsListPage() {
  const navigate = useNavigate()
  const { data, error, loading, reload } = useLoad('projects', listProjects)
  const [q, setQ] = useUrlState('q')
  const [status, setStatus] = useUrlState('status', 'all')
  const [adding, setAdding] = useState(false)
  const customer = useSearchParams()[0].get('customer')
  useTitle('Projects')
  useNewParam(() => setAdding(true))

  const found = useMemo(() => {
    const words = q.trim().toLowerCase()
    return (data ?? []).filter(p => !words || [p.name, p.customer?.name, p.customer?.company].some(v => v?.toLowerCase().includes(words)))
  }, [data, q])
  const shown = status === 'all' ? found : found.filter(p => p.status === status)
  const total = shown.reduce((s, p) => s + Number(p.budget ?? 0), 0)
  const label = PROJECT_STATUSES.find(s => s.value === status)?.label

  return (
    <>
      <PageHeader
        title="Projects"
        actions={<>
          <DownloadPdfButton disabled={!shown.length} data={() => ({
            title: 'Projects', subtitle: label ? `${label}, ${count(shown.length, 'project')}` : count(shown.length, 'project'),
            columns: [{ header: 'Name', dataKey: 'name' }, { header: 'Customer', dataKey: 'customer' }, { header: 'Status', dataKey: 'status' }, { header: 'Budget (LKR)', dataKey: 'budget', align: 'right' }, { header: 'Start', dataKey: 'start' }, { header: 'End', dataKey: 'end' }],
            rows: shown.map(p => ({ name: p.name, customer: who(p), status: PROJECT_STATUSES.find(s => s.value === p.status)?.label ?? p.status, budget: formatNumber(p.budget), start: formatDate(p.start_date), end: formatDate(p.end_date) })),
            summary: [{ label: `Total budget (${shown.length})`, value: formatLKR(total) }]
          })} />
          <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setAdding(true)}>New project</Button>
        </>}
      />
      {error && !data ? <LoadError error={error} onRetry={reload} what="the projects" />
        : loading ? <TableBones cols={4} />
        : !data.length ? <EmptyState title="No projects yet" description="A project holds the tasks, papers, invoices and costs of one job." action={<Button onClick={() => setAdding(true)}>New project</Button>} />
        : <>
          <div className="mb-3 flex flex-wrap items-center gap-3">
            <SearchInput value={q} onChange={setQ} placeholder="Project or customer" label="Search projects" />
            <Segmented label="Status" value={status} onChange={setStatus} items={[{ value: 'all', label: 'All', count: found.length }, ...PROJECT_STATUSES.map(s => ({ ...s, count: found.filter(p => p.status === s.value).length }))]} />
          </div>
          {!shown.length ? <EmptyState title="No project matches" action={<Button variant="subtle" onClick={() => { setQ(''); setTimeout(() => setStatus('all')) }}>Show all projects</Button>} /> : (
            <Table label="Projects">
              <THead><TH>Project</TH><TH>Status</TH><TH>Time</TH><TH align="right">Budget (LKR)</TH></THead>
              <TBody>
                {shown.map(p => (
                  <TR key={p.id} to={`/projects/${p.slug}`}>
                    <TD at="title">
                      <Link to={`/projects/${p.slug}`} className="font-medium">{p.name}</Link>
                      <div className="text-sm text-soft">{who(p)}</div>
                    </TD>
                    <TD><ProjectStatus status={p.status} /></TD>
                    <TD className="num">{formatSpan(p.start_date, p.end_date)}</TD>
                    <TD at="value" align="right">{Number(p.budget) ? <Money value={p.budget} /> : <span className="text-soft">—</span>}</TD>
                  </TR>
                ))}
              </TBody>
              <TFoot><TR><TD at="title">Total of {count(shown.length, 'project')}</TD><TD at="hide" /><TD at="hide" /><TD at="value" align="right"><Money value={total} /></TD></TR></TFoot>
            </Table>
          )}
        </>}
      <ProjectFormModal open={adding} onClose={() => setAdding(false)} customerId={customer} onSaved={p => navigate(`/projects/${p.slug}`)} />
    </>
  )
}
