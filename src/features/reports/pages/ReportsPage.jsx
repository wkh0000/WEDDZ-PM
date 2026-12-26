import { Link } from 'react-router-dom'
import PageHeader from '@/components/layout/PageHeader'
import { Section } from '@/components/ui/Card'
import DownloadPdfButton from '@/components/ui/DownloadPdfButton'
import EmptyState, { LoadError } from '@/components/ui/EmptyState'
import Money from '@/components/ui/Money'
import Stats from '@/components/ui/Stats'
import { Table, TableBones, TBody, TD, TFoot, TH, THead, TR } from '@/components/ui/Table'
import { useLoad } from '@/hooks/useLoad'
import { useTitle } from '@/hooks/usePage'
import { count, formatLKR, formatMonth, formatNumber, whole } from '@/lib/format'
import { loadReports } from '../api'

const month = key => formatMonth(Number(key.slice(0, 4)), Number(key.slice(5)))
const sum = (list, key) => list.reduce((s, x) => s + x[key], 0)
const pdf = data => <DownloadPdfButton size="sm" variant="ghost" data={data} />

/** Since the first day. Every part comes from the same reading of the data, so the totals meet. */
export default function ReportsPage() {
  const { data: d, error, loading, reload } = useLoad('reports', loadReports)
  useTitle('Reports')
  if (error && !d) return <LoadError error={error} onRetry={reload} what="the reports" />
  const c = d?.counts
  return (
    <>
      <PageHeader title="Reports" description="Everything since the first day." />
      <Stats loading={loading} items={[
        { label: 'Money in', value: <Money value={d?.ledger.moneyIn} />, note: c && count(c.paidInvoices, 'paid invoice') },
        { label: 'Money out', value: <Money value={d?.ledger.moneyOut} />, note: c && count(c.expenses, 'expense') },
        { label: 'In minus out', value: <Money value={d?.ledger.balance} />, tone: d?.ledger.balance < 0 ? 'bad' : undefined, note: 'the balance in Cashflow' }
      ]} />
      {d && (
        <dl className="mt-5 grid gap-x-10 sm:grid-cols-2">
          {[
            ['Salaries paid, part of money out', <Money key="a" value={d.paidOut} />], ['Customers', c.customers], ['Salaries still to pay', <Money key="b" value={d.toPay} />], ['Projects', c.projects],
            ['Advances not taken off yet', <Money key="c" value={d.advances} />], ['Employees', `${c.employees}, ${c.working} working here`], ['Invoices written', c.invoices]
          ].map(([label, value]) => <div key={label} className="flex justify-between gap-4 border-b border-line py-2.5"><dt className="text-soft">{label}</dt><dd className="font-medium">{whole(value)}</dd></div>)}
        </dl>
      )}

      <div className="mt-9 space-y-10">
        <Section id="months" title="Month by month" actions={d?.months.length > 0 && pdf(() => ({
          title: 'Month by month', subtitle: count(d.months.length, 'month'),
          columns: [{ header: 'Month', dataKey: 'm' }, { header: 'In (LKR)', dataKey: 'i', align: 'right' }, { header: 'Out (LKR)', dataKey: 'o', align: 'right' }, { header: 'of it salaries (LKR)', dataKey: 's', align: 'right' }, { header: 'In minus out (LKR)', dataKey: 'n', align: 'right' }],
          rows: d.months.map(m => ({ m: month(m.key), i: formatNumber(m.in), o: formatNumber(m.out), s: formatNumber(m.salaries), n: formatNumber(m.in - m.out) })),
          summary: [{ label: 'Money in', value: formatLKR(d.ledger.moneyIn) }, { label: 'Money out', value: formatLKR(d.ledger.moneyOut) }, { label: 'In minus out', value: formatLKR(d.ledger.balance) }]
        }))}>
          {loading ? <TableBones cols={5} /> : !d.months.length ? <EmptyState title="No money has moved yet" className="py-8" /> : (
            <Table label="Month by month">
              <THead><TH>Month</TH><TH align="right">In</TH><TH align="right">Out</TH><TH align="right">of it salaries</TH><TH align="right">In minus out (LKR)</TH></THead>
              <TBody>
                {d.months.map(m => (
                  <TR key={m.key}>
                    <TD at="title" className="font-medium">{month(m.key)}</TD>
                    <TD align="right">{m.in ? <><span className="sm:hidden">in </span><Money value={m.in} /></> : <span className="max-sm:hidden">—</span>}</TD>
                    <TD align="right">{m.out ? <><span className="sm:hidden">out </span><Money value={m.out} /></> : <span className="max-sm:hidden">—</span>}</TD>
                    <TD at="hide" align="right" className="text-soft">{m.salaries ? <Money value={m.salaries} /> : '—'}</TD>
                    <TD at="value" align="right" className={m.in < m.out ? 'text-bad' : undefined}><Money value={m.in - m.out} /></TD>
                  </TR>
                ))}
              </TBody>
              <TFoot><TR><TD at="title">Since the first day</TD><TD at="hide" align="right"><Money value={sum(d.months, 'in')} /></TD><TD at="hide" align="right"><Money value={sum(d.months, 'out')} /></TD><TD at="hide" align="right"><Money value={sum(d.months, 'salaries')} /></TD><TD at="value" align="right"><Money value={d.ledger.balance} /></TD></TR></TFoot>
            </Table>
          )}
        </Section>

        <Section id="kinds" title="What the money went for" actions={d?.kinds.length > 0 && pdf(() => ({
          title: 'What the money went for', subtitle: `${count(c.expenses, 'expense')}, ${formatLKR(d.ledger.moneyOut)}`,
          columns: [{ header: 'Category', dataKey: 'k' }, { header: 'Times', dataKey: 'n', align: 'right' }, { header: 'Average (LKR)', dataKey: 'a', align: 'right' }, { header: 'Share', dataKey: 's', align: 'right' }, { header: 'Total (LKR)', dataKey: 't', align: 'right' }],
          rows: d.kinds.map(k => ({ k: k.kind, n: String(k.count), a: formatNumber(k.average), s: `${k.share.toFixed(1)}%`, t: formatNumber(k.total) })), summary: [{ label: `Total (${c.expenses})`, value: formatLKR(d.ledger.moneyOut) }]
        }))}>
          {loading ? <TableBones cols={4} rows={6} /> : !d.kinds.length ? <EmptyState title="No expenses yet" className="py-8" /> : (
            <Table label="Expenses by category">
              <THead><TH>Category</TH><TH align="right">Times</TH><TH align="right">Average</TH><TH className="w-[30%]">Share</TH><TH align="right">Total (LKR)</TH></THead>
              <TBody>
                {d.kinds.map(k => (
                  <TR key={k.kind}>
                    <TD at="title" className="font-medium">{k.kind}</TD>
                    <TD at="hide" align="right">{k.count}</TD>
                    <TD at="hide" align="right"><Money value={k.average} /></TD>
                    <TD at="break"><span className="flex items-center gap-3"><span className="h-[3px] flex-1 bg-well"><span className="block h-full bg-accent dark:bg-link" style={{ width: `${k.share / d.kinds[0].share * 100}%` }} /></span><span className="num w-12 text-right text-sm">{k.share.toFixed(1)}%</span></span></TD>
                    <TD at="value" align="right"><Money value={k.total} /></TD>
                  </TR>
                ))}
              </TBody>
              <TFoot><TR><TD at="title">Total</TD><TD at="hide" align="right">{c.expenses}</TD><TD at="hide" /><TD at="hide" /><TD at="value" align="right"><Money value={d.ledger.moneyOut} /></TD></TR></TFoot>
            </Table>
          )}
        </Section>

        <Section id="people" title="Salaries by employee" actions={d?.people.length > 0 && pdf(() => ({
          title: 'Salaries by employee', subtitle: `${count(d.people.length, 'employee')}, ${formatLKR(d.paidOut)} paid${sum(d.people, 'advance') ? `, ${formatLKR(sum(d.people, 'advance'))} in advances not taken off yet` : ''}`, orientation: 'landscape',
          columns: [{ header: 'Employee', dataKey: 'n' }, { header: 'Job', dataKey: 'j' }, { header: 'Months', dataKey: 'm', align: 'right' }, { header: 'Salary (LKR)', dataKey: 'b', align: 'right' }, { header: 'Bonus (LKR)', dataKey: 'o', align: 'right' }, { header: 'Taken off (LKR)', dataKey: 'd', align: 'right' }, { header: 'Paid (LKR)', dataKey: 't', align: 'right' }, { header: 'Average (LKR)', dataKey: 'a', align: 'right' }, { header: 'Open advance (LKR)', dataKey: 'v', align: 'right' }, { header: 'Last month paid', dataKey: 'l' }],
          rows: d.people.map(p => ({ n: p.full_name, j: p.role || '—', m: String(p.months), b: formatNumber(p.base), o: formatNumber(p.bonus), d: formatNumber(p.off), t: formatNumber(p.net), a: formatNumber(p.average), v: p.advance ? formatNumber(p.advance) : '—', l: p.last ? formatMonth(p.last.year, p.last.month) : '—' })),
          summary: [{ label: 'Salary', value: formatLKR(sum(d.people, 'base')) }, { label: 'Bonus', value: formatLKR(sum(d.people, 'bonus')) }, { label: 'Taken off', value: formatLKR(sum(d.people, 'off')) }, { label: 'Paid', value: formatLKR(sum(d.people, 'net')) }]
        }))}>
          {loading ? <TableBones cols={6} rows={4} /> : !d.people.length ? <EmptyState title="No employees yet" className="py-8" /> : (
            <Table label="Salaries by employee" drop="6 8">
              <THead><TH>Employee</TH><TH align="right">Months</TH><TH align="right">Salary</TH><TH align="right">Bonus</TH><TH align="right">Taken off</TH><TH align="right">Average</TH><TH align="right">Open advance</TH><TH>Last paid</TH><TH align="right">Paid (LKR)</TH></THead>
              <TBody>
                {d.people.map(p => (
                  <TR key={p.id} to={`/employees/${p.slug}`}>
                    <TD at="title"><Link to={`/employees/${p.slug}`} className="font-medium">{p.full_name}</Link>{!p.active && <span className="text-sm text-soft"> left</span>}<div className="text-sm text-soft">{p.role}</div></TD>
                    <TD align="right">{p.months}<span className="sm:hidden"> {p.months === 1 ? 'month' : 'months'}</span></TD>
                    <TD at="hide" align="right"><Money value={p.base} /></TD>
                    <TD at="hide" align="right">{p.bonus ? <Money value={p.bonus} /> : '—'}</TD>
                    <TD at="hide" align="right">{p.off ? <Money value={p.off} /> : '—'}</TD>
                    <TD at="hide" align="right"><Money value={p.average} /></TD>
                    <TD align="right">{p.advance ? <span className="text-warn"><span className="sm:hidden">advance </span><Money value={p.advance} /></span> : <span className="max-sm:hidden">—</span>}</TD>
                    <TD at="hide" className="whitespace-nowrap">{p.last ? formatMonth(p.last.year, p.last.month) : '—'}</TD>
                    <TD at="value" align="right" className="font-medium"><Money value={p.net} /></TD>
                  </TR>
                ))}
              </TBody>
              <TFoot><TR><TD at="title">Total</TD><TD at="hide" align="right">{sum(d.people, 'months')}</TD><TD at="hide" align="right"><Money value={sum(d.people, 'base')} /></TD><TD at="hide" align="right"><Money value={sum(d.people, 'bonus')} /></TD><TD at="hide" align="right"><Money value={sum(d.people, 'off')} /></TD><TD at="hide" /><TD at="hide" align="right"><Money value={sum(d.people, 'advance')} /></TD><TD at="hide" /><TD at="value" align="right"><Money value={sum(d.people, 'net')} /></TD></TR></TFoot>
            </Table>
          )}
        </Section>
      </div>
    </>
  )
}
