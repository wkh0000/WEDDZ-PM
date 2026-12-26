import { useState } from 'react'
import { Link } from 'react-router-dom'
import { HandCoins, Pencil, Plus, Trash2, Undo2 } from 'lucide-react'
import PageHeader from '@/components/layout/PageHeader'
import Avatar from '@/components/ui/Avatar'
import Button from '@/components/ui/Button'
import { Section } from '@/components/ui/Card'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import DownloadPdfButton from '@/components/ui/DownloadPdfButton'
import { RowMenu } from '@/components/ui/DropdownMenu'
import EmptyState, { LoadError } from '@/components/ui/EmptyState'
import Money from '@/components/ui/Money'
import MonthPicker, { useMonth } from '@/components/ui/MonthPicker'
import Stats from '@/components/ui/Stats'
import { Table, TableBones, TBody, TD, TFoot, TH, THead, TR } from '@/components/ui/Table'
import { useToast } from '@/context/ToastContext'
import { useLoad } from '@/hooks/useLoad'
import { useTitle } from '@/hooks/usePage'
import { count, formatDate, formatLKR, formatMonth, formatNumber } from '@/lib/format'
import { say } from '@/lib/errors'
import { cancelAdvance, deleteSalary, generateMonthlySalaries, listAdvances, listEmployees, listSalaries, unpaySalary } from '../api'
import AdvanceFormModal from '../components/AdvanceFormModal'
import PaySalaryDialog from '../components/PaySalaryDialog'
import SalaryFormModal from '../components/SalaryFormModal'
import { SalaryStatus } from '../components/SalaryStatus'

const sum = (list, key) => list.reduce((s, x) => s + Number(x[key] ?? 0), 0)

async function load(at) {
  const [salaries, advances, employees] = await Promise.all([listSalaries(at), listAdvances({ status: 'outstanding' }), listEmployees({ activeOnly: true })])
  return { salaries: salaries.sort((a, b) => (a.employee?.full_name ?? '').localeCompare(b.employee?.full_name ?? '')), advances, employees }
}

export default function SalariesPage() {
  const toast = useToast()
  const [at, setMonth] = useMonth()
  const { data, error, loading, reload } = useLoad(`salaries:${at.year}-${at.month}`, () => load(at))
  const [form, setForm] = useState(null)
  const [advancing, setAdvancing] = useState(false)
  const [paying, setPaying] = useState(null)
  const [asking, setAsking] = useState(null) // { kind: 'delete' | 'unpay' | 'advance', it }
  const [busy, setBusy] = useState('')
  useTitle('Salaries')

  const month = formatMonth(at.year, at.month), list = data?.salaries ?? []
  const paid = list.filter(s => s.status === 'paid'), open = list.filter(s => s.status !== 'paid')
  const missing = (data?.employees ?? []).filter(e => !list.some(s => s.employee_id === e.id))
  const advanceOf = s => (s && s.status !== 'paid' ? sum((data?.advances ?? []).filter(a => a.employee_id === s.employee_id), 'amount') : 0)

  async function run(kind, work, done, failed) {
    setBusy(kind)
    try { await work(); toast.success(done); setAsking(null); await reload() }
    catch (err) { toast.error(say(err, failed)) }
    finally { setBusy('') }
  }
  const make = () => run('make', () => generateMonthlySalaries(at.year, at.month), `${count(missing.length, 'salary', 'salaries')} for ${month} ${missing.length === 1 ? 'is' : 'are'} ready.`, 'The salaries were not made.')
  const { kind, it } = asking ?? {}
  const questions = {
    delete: { title: `Delete this salary of ${it?.employee?.full_name}?`, label: 'Delete salary', text: it?.status === 'paid' ? 'Its expense goes too, and an advance that was taken off is open again. This cannot be undone.' : 'This cannot be undone.', go: async () => { if (it.status === 'paid') await unpaySalary(it.id); await deleteSalary(it.id) }, done: 'Salary deleted.', failed: 'The salary was not deleted.' },
    unpay: { title: `${it?.employee?.full_name} was not paid?`, label: 'Yes, not paid', text: `The expense of ${formatLKR(it?.net_amount)} is taken out of Cashflow, and an advance that was taken off is open again.`, go: () => unpaySalary(it.id), done: 'The salary is open again.', failed: 'It was not changed.' },
    advance: { title: 'Cancel this advance?', label: 'Cancel advance', back: 'Keep it', text: `${formatLKR(it?.amount)} for ${it?.employee?.full_name}. Its expense is taken out of Cashflow.`, go: () => cancelAdvance(it.id), done: 'Advance cancelled.', failed: 'The advance was not cancelled.' }
  }
  const ask = questions[kind]

  return (
    <>
      <PageHeader
        title="Salaries"
        actions={<>
          <DownloadPdfButton disabled={!list.length} data={() => ({
            title: `Salaries, ${month}`, subtitle: count(list.length, 'employee'), orientation: 'landscape',
            columns: [{ header: 'Employee', dataKey: 'emp' }, { header: 'Salary (LKR)', dataKey: 'base', align: 'right' }, { header: 'Bonus (LKR)', dataKey: 'bonus', align: 'right' }, { header: 'Taken off (LKR)', dataKey: 'ded', align: 'right' }, { header: 'To pay (LKR)', dataKey: 'net', align: 'right' }, { header: 'Status', dataKey: 'status' }, { header: 'Paid on', dataKey: 'paid' }],
            rows: list.map(s => ({ emp: s.employee?.full_name ?? '—', base: formatNumber(s.amount), bonus: formatNumber(s.bonus), ded: formatNumber(s.deductions), net: formatNumber(s.net_amount), status: s.status === 'paid' ? 'Paid' : 'To pay', paid: s.paid_on ? formatDate(s.paid_on) : '—' })),
            summary: [{ label: 'Still to pay', value: formatLKR(sum(open, 'net_amount')) }, { label: 'Paid', value: formatLKR(sum(paid, 'net_amount')) }, { label: 'Total', value: formatLKR(sum(list, 'net_amount')) }]
          })} />
          <Button variant="subtle" leftIcon={<HandCoins className="h-4 w-4" />} onClick={() => setAdvancing(true)}><span><span className="max-sm:hidden">Give advance</span><span className="sm:hidden">Advance</span></span></Button>
          <Button variant="subtle" leftIcon={<Plus className="h-4 w-4" />} onClick={() => setForm('new')}>Add salary</Button>
        </>}
      />
      <MonthPicker value={at} onChange={setMonth} />
      {error && !data ? <LoadError error={error} onRetry={reload} what="the salaries" /> : <>
        <Stats className="my-4" loading={loading} items={[
          { label: 'Still to pay', value: <Money value={sum(open, 'net_amount')} />, note: count(open.length, 'person', 'people') },
          { label: 'Paid', value: <Money value={sum(paid, 'net_amount')} />, note: count(paid.length, 'person', 'people') },
          { label: 'Together', value: <Money value={sum(list, 'net_amount')} /> }
        ]} />
        {!loading && list.length > 0 && missing.length > 0 && (
          <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 rounded bg-accent-soft px-4 py-2.5">
            <p className="min-w-0 flex-1 basis-56">{missing.map(e => e.full_name).join(', ')} {missing.length === 1 ? 'has' : 'have'} no salary for {month} yet.</p>
            <Button size="sm" loading={busy === 'make'} onClick={make}>Add with the usual salary</Button>
          </div>
        )}
        {loading ? <TableBones cols={6} rows={4} /> : !list.length ? (
          <EmptyState
            title={`No salaries for ${month} yet`} description={missing.length ? `Make them for all ${count(missing.length, 'employee')} with their usual salary, then change what is different.` : 'Add the people you pay under Employees first.'}
            action={missing.length ? <Button loading={busy === 'make'} onClick={make}>Make the {month.split(' ')[0]} salaries</Button> : <Button to="/employees?new=1">Add employee</Button>}
          />
        ) : (
          <Table label={`Salaries of ${month}`}>
            <THead><TH>Employee</TH><TH align="right">Salary</TH><TH align="right">Bonus</TH><TH align="right">Taken off</TH><TH align="right">To pay (LKR)</TH><TH>Status</TH><TH><span className="sr-only">Pay</span></TH><TH><span className="sr-only">Actions</span></TH></THead>
            <TBody>
              {list.map(s => (
                <TR key={s.id}>
                  <TD at="title">
                    <div className="flex items-center gap-3"><Avatar name={s.employee?.full_name} size="sm" className="max-lg:hidden" /><Link to={`/employees/${s.employee?.slug ?? s.employee_id}`} className="font-medium hover:underline">{s.employee?.full_name}</Link></div>
                  </TD>
                  <TD at="hide" align="right"><Money value={s.amount} /></TD>
                  <TD at="hide" align="right">{Number(s.bonus) ? <Money value={s.bonus} /> : '—'}</TD>
                  <TD at="hide" align="right">{Number(s.deductions) ? <Money value={s.deductions} /> : '—'}</TD>
                  <TD at="value" align="right" className="font-medium"><Money value={s.net_amount} />{advanceOf(s) > 0 && <div className="text-sm font-normal text-warn">advance <Money value={advanceOf(s)} /></div>}</TD>
                  <TD><SalaryStatus salary={s} />{s.paid_on && <div className="num text-sm text-soft max-sm:inline"> {formatDate(s.paid_on)}</div>}</TD>
                  <TD align="right" className="max-sm:ml-auto max-sm:mt-2">{s.status !== 'paid' && <Button size="sm" onClick={() => setPaying(s)}>Pay</Button>}</TD>
                  <TD at="end" align="right">
                    <RowMenu label={`Actions for ${s.employee?.full_name}`} items={[
                      { label: 'Edit', icon: Pencil, onClick: () => setForm(s) },
                      s.status === 'paid' && { label: 'Not paid after all…', icon: Undo2, onClick: () => setAsking({ kind: 'unpay', it: s }) },
                      { label: 'Delete…', icon: Trash2, danger: true, onClick: () => setAsking({ kind: 'delete', it: s }) }
                    ]} />
                  </TD>
                </TR>
              ))}
            </TBody>
            <TFoot><TR><TD at="title">Total</TD><TD at="hide" /><TD at="hide" /><TD at="hide" /><TD at="value" align="right"><Money value={sum(list, 'net_amount')} /></TD><TD at="hide" /><TD at="hide" /><TD at="hide" /></TR></TFoot>
          </Table>
        )}
        {data?.advances.length > 0 && (
          <Section id="advances" title="Advances not taken off yet" note="Each is taken off when that person’s next salary is paid." className="mt-9">
            <Table label="Advances">
              <THead><TH>Employee</TH><TH>Given on</TH><TH>Reason</TH><TH align="right">Amount (LKR)</TH><TH><span className="sr-only">Actions</span></TH></THead>
              <TBody>
                {data.advances.map(a => (
                  <TR key={a.id}>
                    <TD at="title" className="font-medium">{a.employee?.full_name ?? '—'}</TD>
                    <TD className="num">{formatDate(a.advance_date)}</TD>
                    <TD at="break">{a.notes}</TD>
                    <TD at="value" align="right"><Money value={a.amount} /></TD>
                    <TD at="end" align="right"><RowMenu label={`Actions for the advance of ${a.employee?.full_name}`} items={[{ label: 'Cancel this advance…', icon: Undo2, danger: true, onClick: () => setAsking({ kind: 'advance', it: a }) }]} /></TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </Section>
        )}
      </>}
      <SalaryFormModal open={!!form} onClose={() => setForm(null)} salary={form === 'new' ? null : form} period={at} onSaved={reload} />
      <AdvanceFormModal open={advancing} onClose={() => setAdvancing(false)} onSaved={reload} />
      <PaySalaryDialog salary={paying} advance={advanceOf(paying)} onClose={() => setPaying(null)} onPaid={reload} />
      <ConfirmDialog open={!!asking} onClose={() => setAsking(null)} title={ask?.title} description={ask?.text} confirmLabel={ask?.label} cancelLabel={ask?.back ?? 'Cancel'} loading={busy === kind} onConfirm={() => run(kind, ask.go, ask.done, ask.failed)} />
    </>
  )
}
