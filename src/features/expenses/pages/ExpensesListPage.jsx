import { useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Paperclip, Pencil, Plus, Trash2, X } from 'lucide-react'
import PageHeader from '@/components/layout/PageHeader'
import Button from '@/components/ui/Button'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import DownloadPdfButton from '@/components/ui/DownloadPdfButton'
import { RowMenu } from '@/components/ui/DropdownMenu'
import EmptyState, { LoadError } from '@/components/ui/EmptyState'
import { SearchInput } from '@/components/ui/Input'
import Money from '@/components/ui/Money'
import MonthPicker, { useMonth } from '@/components/ui/MonthPicker'
import ShareBars from '@/components/ui/ShareBars'
import { Segmented } from '@/components/ui/Tabs'
import { ShowMore, Table, TableBones, TBody, TD, TFoot, TH, THead, TR } from '@/components/ui/Table'
import { useToast } from '@/context/ToastContext'
import { useLoad } from '@/hooks/useLoad'
import { useMore } from '@/hooks/useMore'
import { useNewParam } from '@/hooks/useNewParam'
import { useTitle, useUrlState } from '@/hooks/usePage'
import { count, formatDate, formatLKR, formatMonth, formatNumber } from '@/lib/format'
import { monthEnd, thisMonth, today } from '@/lib/dates'
import { openFile } from '@/lib/openFile'
import { say } from '@/lib/errors'
import { deleteExpense, EXPENSE_CATEGORIES, getReceiptUrl, listMonthExpenses } from '../api'
import ExpenseFormModal from '../components/ExpenseFormModal'

const sum = list => list.reduce((s, e) => s + Number(e.amount ?? 0), 0)

export default function ExpensesListPage() {
  const toast = useToast()
  const [at, setMonth] = useMonth()
  const { data, error, loading, reload } = useLoad(`expenses:${at.year}-${at.month}`, () => listMonthExpenses(at))
  const [q, setQ] = useUrlState('q')
  const [scope, setScope] = useUrlState('for', 'all')
  const [category, setCategory] = useUrlState('category')
  const project = useSearchParams()[0].get('project')
  const [form, setForm] = useState(null) // { expense } or { projectId } for a new one
  const [removing, setRemoving] = useState(null)
  const [busy, setBusy] = useState(false)
  const listed = useRef(null)
  useTitle('Expenses')
  useNewParam(() => setForm({ projectId: project }))

  const found = useMemo(() => {
    const words = q.trim().toLowerCase()
    return (data ?? []).filter(e =>
      (scope === 'all' || (scope === 'project') === !!e.project_id) && (!words || [e.description, e.category, e.project?.name, e.notes].some(v => v?.toLowerCase().includes(words))))
  }, [data, q, scope])
  const list = category ? found.filter(e => e.category === category) : found
  const { shown, left, more } = useMore(list, `${at.year}-${at.month}${q}${scope}${category}`)
  const bars = EXPENSE_CATEGORIES.map(c => ({ key: c, label: c, value: sum(found.filter(e => e.category === c)) })).filter(r => r.value > 0).sort((a, b) => b.value - a.value)
  const month = formatMonth(at.year, at.month), now = thisMonth()
  const day = at.year === now.year && at.month === now.month ? today() : monthEnd(at.year, at.month) > today() ? `${at.year}-${String(at.month).padStart(2, '0')}-01` : monthEnd(at.year, at.month)
  const filtered = q || scope !== 'all' || category

  async function remove() {
    setBusy(true)
    try { await deleteExpense(removing); toast.success('Expense deleted.'); setRemoving(null); reload() }
    catch (err) { toast.error(say(err, 'The expense was not deleted.')) }
    finally { setBusy(false) }
  }
  // On a phone the categories stand below the list, so the list comes back into sight.
  function pick(c) {
    setCategory(c)
    if (listed.current.getBoundingClientRect().top < 0) listed.current.scrollIntoView()
  }
  const openReceipt = e => openFile(() => getReceiptUrl(e.receipt_url)).catch(err => toast.error(say(err, 'The receipt did not open.')))

  return (
    <>
      <PageHeader
        title="Expenses"
        actions={<>
          <DownloadPdfButton disabled={!list.length} data={() => ({
            title: `Expenses, ${month}`, subtitle: `${count(list.length, 'expense')}${category ? `, ${category}` : ''}${scope === 'all' ? '' : scope === 'project' ? ', for projects' : ', for the company'}`,
            columns: [{ header: 'What for', dataKey: 'desc' }, { header: 'Category', dataKey: 'cat' }, { header: 'Date', dataKey: 'date' }, { header: 'Project', dataKey: 'project' }, { header: 'Amount (LKR)', dataKey: 'amount', align: 'right' }],
            rows: list.map(e => ({ desc: e.description, cat: e.category, date: formatDate(e.expense_date), project: e.project?.name || '—', amount: formatNumber(e.amount) })),
            summary: [{ label: `Total (${list.length})`, value: formatLKR(sum(list)) }]
          })} />
          <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setForm({ day })}>Add expense</Button>
        </>}
      />
      <MonthPicker value={at} onChange={setMonth} />
      {error && !data ? <LoadError error={error} onRetry={reload} what="the expenses" /> : (
        <div className="mt-3 grid gap-x-6 gap-y-5 lg:grid-cols-[minmax(0,1fr)_232px] lg:grid-rows-[auto_1fr] xl:grid-cols-[minmax(0,1fr)_280px] xl:gap-x-10">
          <div className="strip px-4 pb-3 pt-3 lg:col-start-2">
            <div className="text-sm text-soft">{filtered ? 'Shown here' : 'Spent this month'}</div>
            <div className="wide mt-0.5 text-xl font-semibold">{loading ? <span className="bone h-6 w-36" /> : <Money value={sum(list)} />}</div>
            <div className="text-sm text-soft">{loading ? ' ' : count(list.length, 'expense')}</div>
          </div>
          <div ref={listed} className="min-w-0 scroll-mt-20 lg:col-start-1 lg:row-span-2 lg:row-start-1">
            <div className="mb-3 flex flex-wrap items-center gap-3">
              <SearchInput value={q} onChange={setQ} placeholder="What for, project, notes" label="Search this month" />
              <Segmented label="What it was for" value={scope} onChange={setScope} items={[{ value: 'all', label: 'All' }, { value: 'project', label: 'Projects' }, { value: 'general', label: 'Company' }]} />
              {category && <Button variant="subtle" className="lg:hidden" leftIcon={<X className="h-4 w-4" />} onClick={() => setCategory('')} aria-label={`Only ${category}. Press to see everything again`}>Only {category}</Button>}
            </div>
            {loading ? <TableBones cols={4} /> : !list.length ? (
              filtered && data.length ? <EmptyState title="Nothing matches in this month" action={<Button variant="subtle" onClick={() => { setQ(''); setScope('all'); setCategory('') }}>Show all of {month}</Button>} />
                : <EmptyState title={`Nothing spent in ${month}`} description="Purchases, fuel, subscriptions: add each one with its day, and Cashflow follows by itself." action={<Button onClick={() => setForm({ day })}>Add expense</Button>} />
            ) : <>
              <Table label={`Expenses of ${month}`}>
                <THead><TH>What for</TH><TH>Category</TH><TH>Day</TH><TH align="right">Amount (LKR)</TH><TH><span className="sr-only">Actions</span></TH></THead>
                <TBody>
                  {shown.map(e => (
                    <TR key={e.id} onOpen={e.salary_id ? undefined : () => setForm({ expense: e })}>
                      <TD at="title">
                        {e.salary_id ? <span>{e.description}</span> : <button type="button" className="select-text rounded text-left" onClick={() => setForm({ expense: e })}>{e.description}</button>}
                        {e.receipt_url && <button type="button" aria-label={`Receipt for ${e.description}`} title="Open the receipt" className="btn ml-1 inline-flex h-6 min-h-0 w-6 align-middle text-link hover:bg-accent-soft" onClick={() => openReceipt(e)}><Paperclip className="h-3.5 w-3.5" /></button>}
                        {e.project && <div className="text-sm"><Link to={`/projects/${e.project.slug}?tab=expenses`} className="rounded text-soft hover:text-link hover:underline">{e.project.name}</Link></div>}
                      </TD>
                      <TD>{e.category}</TD>
                      <TD className="num">{formatDate(e.expense_date)}</TD>
                      <TD at="value" align="right"><Money value={e.amount} /></TD>
                      <TD at="end" align="right">
                        <RowMenu label={`Actions for ${e.description}`} items={e.salary_id ? [{ label: 'Go to Salaries', note: 'Paid salaries are changed there.', to: '/salaries' }] : [
                          e.receipt_url && { label: 'Open the receipt', icon: Paperclip, onClick: () => openReceipt(e) },
                          { label: 'Edit', icon: Pencil, onClick: () => setForm({ expense: e }) },
                          { label: 'Delete…', icon: Trash2, danger: true, onClick: () => setRemoving(e) }
                        ]} />
                      </TD>
                    </TR>
                  ))}
                </TBody>
                {!left && <TFoot><TR><TD at="title">Total</TD><TD at="hide" /><TD at="hide" /><TD at="value" align="right"><Money value={sum(list)} /></TD><TD at="hide" /></TR></TFoot>}
              </Table>
              <ShowMore left={left} more={more} />
            </>}
          </div>
          {bars.length > 0 && (
            <section aria-label="By category" className="lg:col-start-2">
              <h2 className="mb-1 text-md font-semibold lg:hidden">By category</h2>
              <ShareBars rows={bars} picked={category} onPick={pick} />
              <p className="mt-1 text-sm text-soft">Press a category to see only that.</p>
            </section>
          )}
        </div>
      )}
      <ExpenseFormModal open={!!form} onClose={() => setForm(null)} expense={form?.expense} projectId={form?.projectId} day={form?.day} onSaved={reload} />
      <ConfirmDialog
        open={!!removing} onClose={() => setRemoving(null)} onConfirm={remove} loading={busy} confirmLabel="Delete expense" title={`Delete “${removing?.description}”?`}
        description={removing && `${formatLKR(removing.amount)} on ${formatDate(removing.expense_date)}. It also disappears from Cashflow${removing.receipt_url ? ', and its receipt is deleted' : ''}. This cannot be undone.`}
      />
    </>
  )
}
