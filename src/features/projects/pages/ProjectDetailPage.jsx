import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Pencil, SquareKanban, Trash2 } from 'lucide-react'
import PageHeader from '@/components/layout/PageHeader'
import NotFoundPage from '@/components/NotFoundPage'
import Button from '@/components/ui/Button'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import DetailStrip from '@/components/ui/DetailStrip'
import { RowMenu } from '@/components/ui/DropdownMenu'
import EmptyState, { LoadError } from '@/components/ui/EmptyState'
import Money from '@/components/ui/Money'
import { Tabs } from '@/components/ui/Tabs'
import { ShowMore, Table, TBody, TD, TFoot, TH, THead, TR } from '@/components/ui/Table'
import { useToast } from '@/context/ToastContext'
import { useLoad } from '@/hooks/useLoad'
import { useMore } from '@/hooks/useMore'
import { useTitle, useUrlState } from '@/hooks/usePage'
import { formatDate, formatSpan } from '@/lib/format'
import { isUuid } from '@/lib/slug'
import { say } from '@/lib/errors'
import { InvoiceStatus } from '@/features/invoices/components/InvoiceStatusBadge'
import { deleteProject, getProject, getProjectBySlug, listProjectExpenses, listProjectInvoices } from '../api'
import DocumentsTab from '../components/DocumentsTab'
import PhasesTab from '../components/PhasesTab'
import ProjectFormModal from '../components/ProjectFormModal'
import { ProjectStatus } from '../components/ProjectStatusBadge'
import ProjectUpdatesLog from '../components/ProjectUpdatesLog'

async function load(slug) {
  const project = isUuid(slug) ? await getProject(slug) : await getProjectBySlug(slug)
  if (!project) return { project: null }
  const [invoices, expenses] = await Promise.all([listProjectInvoices(project.id), listProjectExpenses(project.id)])
  return { project, invoices, expenses }
}
const sum = (list, key) => list.reduce((s, x) => s + Number(x[key] ?? 0), 0)

export default function ProjectDetailPage() {
  const { slug } = useParams()
  const navigate = useNavigate(), toast = useToast()
  const { data, error, loading, reload } = useLoad(`project:${slug}`, () => load(slug))
  const invoices = useMore(data?.invoices ?? [], slug), expenses = useMore(data?.expenses ?? [], slug)
  const [tab, setTab] = useUrlState('tab', 'phases')
  const [editing, setEditing] = useState(false)
  const [removing, setRemoving] = useState(false)
  const [busy, setBusy] = useState(false)
  const p = data?.project
  useTitle(p?.name ?? 'Project')
  useEffect(() => { if (p && p.slug !== slug) navigate(`/projects/${p.slug}`, { replace: true }) }, [p, slug, navigate])

  if (error && !data) return <LoadError error={error} onRetry={reload} what="this project" />
  if (data && !p) return <NotFoundPage title="This project is not here" to="/projects" label="See all projects">It may have been deleted or renamed.</NotFoundPage>

  const paid = p && sum(data.invoices.filter(i => i.status === 'paid'), 'total'), spent = p && sum(data.expenses, 'amount')
  async function remove() {
    setBusy(true)
    try { await deleteProject(p.id); toast.success(`${p.name} was deleted.`); navigate('/projects') }
    catch (err) { toast.error(say(err, 'The project was not deleted.')); setBusy(false) }
  }

  return (
    <>
      <PageHeader
        back={{ to: '/projects', label: 'Projects' }} title={p?.name} status={p && <ProjectStatus status={p.status} />} loading={loading}
        actions={p && <>
          <Button to={`/projects/${p.slug}/board`} leftIcon={<SquareKanban className="h-4 w-4" />}>Open board</Button>
          <Button variant="subtle" leftIcon={<Pencil className="h-4 w-4" />} onClick={() => setEditing(true)}>Edit</Button>
          <RowMenu items={[{ label: 'Delete project…', icon: Trash2, danger: true, onClick: () => setRemoving(true) }]} />
        </>}
      />
      <DetailStrip loading={loading} items={[
        ['Customer', p && (p.customer ? <Link to={`/customers/${p.customer.slug}`} className="text-link hover:underline">{p.customer.company || p.customer.name}</Link> : 'Our own project')],
        ['Time', p && formatSpan(p.start_date, p.end_date)],
        ['Budget', p && (Number(p.budget) ? <Money value={p.budget} /> : null)],
        ['Paid by the customer', p && <Money value={paid} />],
        ['Spent', p && <Money value={spent} />],
        ['Paid minus spent', p && <Money value={paid - spent} className={paid < spent ? 'text-bad' : undefined} />]
      ]} />
      {p?.description && <p className="mt-4 max-w-read whitespace-pre-wrap">{p.description}</p>}

      {p && <>
        <Tabs className="mb-5 mt-6" value={tab} onChange={setTab} items={[
          { value: 'phases', label: 'Phases' }, { value: 'documents', label: 'Documents' }, { value: 'updates', label: 'Updates' },
          { value: 'invoices', label: 'Invoices', count: data.invoices.length }, { value: 'expenses', label: 'Expenses', count: data.expenses.length }
        ]} />
        <div role="tabpanel" aria-label={tab}>
          {tab === 'phases' && <PhasesTab projectId={p.id} />}
          {tab === 'documents' && <DocumentsTab projectId={p.id} />}
          {tab === 'updates' && <ProjectUpdatesLog projectId={p.id} />}
          {tab === 'invoices' && (!data.invoices.length ? <EmptyState title="No invoices for this project" action={<Button variant="subtle" to={`/invoices?new=1&project=${p.id}`}>New invoice</Button>} /> : (<>
            <Table label="Invoices">
              <THead><TH>Number</TH><TH>Status</TH><TH>Issued</TH><TH>Due</TH><TH align="right">Total (LKR)</TH></THead>
              <TBody>
                {invoices.shown.map(i => (
                  <TR key={i.id} to={`/invoices/${i.invoice_no}`}>
                    <TD at="title"><Link to={`/invoices/${i.invoice_no}`} className="num font-medium">{i.invoice_no}</Link></TD>
                    <TD><InvoiceStatus invoice={i} /></TD>
                    <TD className="num">{formatDate(i.issue_date)}</TD>
                    <TD at="hide" className="num">{formatDate(i.due_date)}</TD>
                    <TD at="value" align="right"><Money value={i.total} /></TD>
                  </TR>
                ))}
              </TBody>
              <TFoot><TR><TD at="title">Paid</TD><TD at="hide" /><TD at="hide" /><TD at="hide" /><TD at="value" align="right"><Money value={paid} /></TD></TR></TFoot>
            </Table>
            <ShowMore left={invoices.left} more={invoices.more} />
          </>))}
          {tab === 'expenses' && (!data.expenses.length ? <EmptyState title="Nothing spent on this project yet" action={<Button variant="subtle" to={`/expenses?new=1&project=${p.id}`}>Add expense</Button>} /> : (<>
            <Table label="Expenses">
              <THead><TH>What for</TH><TH>Category</TH><TH>Day</TH><TH align="right">Amount (LKR)</TH></THead>
              <TBody>
                {expenses.shown.map(e => (
                  <TR key={e.id}>
                    <TD at="title">{e.description}</TD>
                    <TD>{e.category}</TD>
                    <TD className="num">{formatDate(e.expense_date)}</TD>
                    <TD at="value" align="right"><Money value={e.amount} /></TD>
                  </TR>
                ))}
              </TBody>
              <TFoot><TR><TD at="title">Total</TD><TD at="hide" /><TD at="hide" /><TD at="value" align="right"><Money value={spent} /></TD></TR></TFoot>
            </Table>
            <ShowMore left={expenses.left} more={expenses.more} />
          </>))}
        </div>
      </>}

      <ProjectFormModal open={editing} onClose={() => setEditing(false)} project={p} onSaved={saved => saved.slug === slug ? reload() : navigate(`/projects/${saved.slug}`, { replace: true })} />
      <ConfirmDialog
        open={removing} onClose={() => setRemoving(false)} onConfirm={remove} loading={busy} title={`Delete ${p?.name}?`} confirmLabel="Delete project"
        description="Its board with all tasks, its phases, documents and updates are deleted too. Invoices and expenses stay, without the project. This cannot be undone."
      />
    </>
  )
}
