import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Pencil, Trash2 } from 'lucide-react'
import PageHeader from '@/components/layout/PageHeader'
import PhoneLink from '@/components/ui/PhoneLink'
import NotFoundPage from '@/components/NotFoundPage'
import Button from '@/components/ui/Button'
import DetailStrip from '@/components/ui/DetailStrip'
import { RowMenu } from '@/components/ui/DropdownMenu'
import EmptyState, { LoadError } from '@/components/ui/EmptyState'
import Money from '@/components/ui/Money'
import { Section } from '@/components/ui/Card'
import { ShowMore, Table, TableBones, TBody, TD, TH, THead, TR } from '@/components/ui/Table'
import { useLoad } from '@/hooks/useLoad'
import { useMore } from '@/hooks/useMore'
import { useTitle } from '@/hooks/usePage'
import { count, formatDate } from '@/lib/format'
import { isUuid } from '@/lib/slug'
import { ProjectStatus } from '@/features/projects/components/ProjectStatusBadge'
import { InvoiceStatus, invoiceState, isUnpaid } from '@/features/invoices/components/InvoiceStatusBadge'
import { getCustomer, getCustomerBySlug, listCustomerInvoices, listCustomerProjects } from '../api'
import CustomerFormModal from '../components/CustomerFormModal'
import DeleteCustomerDialog from '../components/DeleteCustomerDialog'

async function load(slug) {
  const customer = isUuid(slug) ? await getCustomer(slug) : await getCustomerBySlug(slug)
  if (!customer) return { customer: null }
  const [projects, invoices] = await Promise.all([listCustomerProjects(customer.id), listCustomerInvoices(customer.id)])
  return { customer, projects, invoices }
}

export default function CustomerDetailPage() {
  const { slug } = useParams()
  const navigate = useNavigate()
  const { data, error, loading, reload } = useLoad(`customer:${slug}`, () => load(slug))
  const invoices = useMore(data?.invoices ?? [], slug)
  const [editing, setEditing] = useState(false)
  const [removing, setRemoving] = useState(null)
  const c = data?.customer
  useTitle(c?.name ?? 'Customer')
  useEffect(() => { if (c && c.slug !== slug) navigate(`/customers/${c.slug}`, { replace: true }) }, [c, slug, navigate]) // old links with the long id

  if (error && !data) return <LoadError error={error} onRetry={reload} what="this customer" />
  if (data && !c) return <NotFoundPage title="This customer is not here" to="/customers" label="See all customers">They may have been deleted or renamed.</NotFoundPage>

  const unpaid = (data?.invoices ?? []).filter(isUnpaid), late = unpaid.filter(i => invoiceState(i) === 'overdue')
  const owes = unpaid.reduce((s, i) => s + Number(i.total ?? 0), 0)
  return (
    <>
      <PageHeader
        back={{ to: '/customers', label: 'Customers' }} title={c?.name} description={c?.company} loading={loading}
        actions={c && <>
          <Button variant="subtle" leftIcon={<Pencil className="h-4 w-4" />} onClick={() => setEditing(true)}>Edit</Button>
          <RowMenu items={[{ label: 'Delete customer…', icon: Trash2, danger: true, onClick: () => setRemoving(c) }]} />
        </>}
      />
      <DetailStrip loading={loading} items={[
        ['Phone', c?.phone && <PhoneLink number={c.phone} />],
        ['Email', c?.email && <a className="text-link hover:underline" href={`mailto:${c.email}`}>{c.email}</a>],
        ['Address', c?.address],
        ['Still to pay', c && <span className={late.length ? 'text-bad' : undefined}><Money value={owes} />{late.length > 0 && <span className="block text-sm font-normal">{count(late.length, 'invoice')} overdue</span>}</span>],
        ['Customer since', c && formatDate(c.created_at)]
      ]} />
      {c?.notes && <p className="mt-4 max-w-read whitespace-pre-wrap">{c.notes}</p>}

      <div className="mt-8 space-y-9">
        <Section id="projects" title="Projects" note={data?.projects?.length ? String(data.projects.length) : undefined}>
          {loading ? <TableBones cols={4} rows={2} />
            : !data.projects.length ? <EmptyState title="No projects yet" className="py-8" action={<Button variant="subtle" to={`/projects?new=1&customer=${c.id}`}>New project</Button>} />
            : (
              <Table label="Projects">
                <THead><TH>Project</TH><TH>Status</TH><TH>Start</TH><TH>End</TH><TH align="right">Budget (LKR)</TH></THead>
                <TBody>
                  {data.projects.map(p => (
                    <TR key={p.id} to={`/projects/${p.slug}`}>
                      <TD at="title"><Link to={`/projects/${p.slug}`} className="font-medium">{p.name}</Link></TD>
                      <TD><ProjectStatus status={p.status} /></TD>
                      <TD at="hide" className="num">{formatDate(p.start_date)}</TD>
                      <TD at="hide" className="num">{formatDate(p.end_date)}</TD>
                      <TD at="value" align="right"><Money value={p.budget} /></TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            )}
        </Section>
        <Section id="invoices" title="Invoices" note={data?.invoices?.length ? String(data.invoices.length) : undefined}>
          {loading ? <TableBones cols={4} rows={3} />
            : !data.invoices.length ? <EmptyState title="No invoices yet" className="py-8" action={<Button variant="subtle" to={`/invoices?new=1&customer=${c.id}`}>New invoice</Button>} />
            : (<>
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
              </Table>
              <ShowMore left={invoices.left} more={invoices.more} />
            </>)}
        </Section>
      </div>

      <CustomerFormModal open={editing} onClose={() => setEditing(false)} customer={c} onSaved={saved => saved.slug === slug ? reload() : navigate(`/customers/${saved.slug}`, { replace: true })} />
      <DeleteCustomerDialog customer={removing} onClose={() => setRemoving(null)} onDeleted={() => navigate('/customers')} />
    </>
  )
}
