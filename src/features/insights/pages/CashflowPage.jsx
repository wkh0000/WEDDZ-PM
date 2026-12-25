import { Fragment, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { ArrowDownLeft, ArrowUpRight } from 'lucide-react'
import PageHeader from '@/components/layout/PageHeader'
import Button from '@/components/ui/Button'
import DownloadPdfButton from '@/components/ui/DownloadPdfButton'
import EmptyState, { LoadError } from '@/components/ui/EmptyState'
import { SearchInput } from '@/components/ui/Input'
import Money from '@/components/ui/Money'
import Stats from '@/components/ui/Stats'
import { Segmented } from '@/components/ui/Tabs'
import { ShowMore, Table, TableBones, TBody, TD, TH, THead, TR } from '@/components/ui/Table'
import { useLoad } from '@/hooks/useLoad'
import { useMore } from '@/hooks/useMore'
import { useTitle, useUrlState } from '@/hooks/usePage'
import { count, formatDate, formatLKR, formatMonth, formatNumber } from '@/lib/format'
import { monthKey } from '@/lib/dates'
import { loadLedger } from '../ledger'

/** Like the statement of a bank: every rupee that came or went, newest on top, with what was left after it. */
export default function CashflowPage() {
  const { data, error, loading, reload } = useLoad('ledger', loadLedger)
  const [way, setWay] = useUrlState('show', 'all')
  const [q, setQ] = useUrlState('q')
  useTitle('Cashflow')

  const list = useMemo(() => {
    const words = q.trim().toLowerCase()
    return (data?.entries ?? []).filter(e => (way === 'all' || e.way === way) && (!words || [e.what, e.note].some(v => v?.toLowerCase().includes(words))))
  }, [data, way, q])
  const { shown, left, more } = useMore(list, way + q)

  return (
    <>
      <PageHeader
        title="Cashflow" description="Invoices count when they are paid, expenses on their day."
        actions={<DownloadPdfButton disabled={!list.length} data={() => ({
          title: 'Cashflow', subtitle: `${{ all: 'Everything', in: 'Money in', out: 'Money out' }[way]}, ${count(list.length, 'entry', 'entries')}`, orientation: 'landscape',
          columns: [{ header: 'Date', dataKey: 'date' }, { header: 'What', dataKey: 'desc' }, { header: 'Kind', dataKey: 'cat' }, { header: 'In (LKR)', dataKey: 'cin', align: 'right' }, { header: 'Out (LKR)', dataKey: 'cout', align: 'right' }, { header: 'Balance (LKR)', dataKey: 'bal', align: 'right' }],
          rows: list.map(e => ({ date: formatDate(e.day), desc: e.way === 'in' ? `${e.note}, ${e.what}` : e.what, cat: e.kind, cin: e.way === 'in' ? formatNumber(e.amount) : '', cout: e.way === 'out' ? formatNumber(e.amount) : '', bal: formatNumber(e.balance) })),
          summary: [{ label: 'Money in', value: formatLKR(data.moneyIn) }, { label: 'Money out', value: formatLKR(data.moneyOut) }, { label: 'Balance now', value: formatLKR(data.balance) }]
        })} />}
      />
      {error && !data ? <LoadError error={error} onRetry={reload} what="the cashflow" />
        : data && !data.entries.length ? <EmptyState title="No money has moved yet" description="Paid invoices and expenses show up here by themselves." action={<Button to="/expenses?new=1">Add expense</Button>} />
        : <>
          <Stats className="mb-5" loading={loading} items={[
            { label: 'Balance now', value: <Money value={data?.balance} />, note: 'in minus out, since the start', tone: data?.balance < 0 ? 'bad' : undefined },
            { label: 'Money in', value: <Money value={data?.moneyIn} />, note: 'paid invoices' },
            { label: 'Money out', value: <Money value={data?.moneyOut} />, note: 'expenses and salaries' }
          ]} />
          {loading ? <TableBones cols={4} /> : <>
            <div className="mb-3 flex flex-wrap items-center gap-3">
              <SearchInput value={q} onChange={setQ} placeholder="Customer, expense, invoice" label="Search cashflow" />
              <Segmented label="Show" value={way} onChange={setWay} items={[{ value: 'all', label: 'Everything' }, { value: 'in', label: 'Money in' }, { value: 'out', label: 'Money out' }]} />
              <p role="status" className="ml-auto text-sm text-soft">{count(list.length, 'entry', 'entries')}</p>
            </div>
            {!list.length ? <EmptyState title="Nothing matches" action={<Button variant="subtle" to="/cashflow">Show everything</Button>} /> : <>
              <Table label="Cashflow">
                <THead><TH>Day</TH><TH>What</TH><TH align="right">In (LKR)</TH><TH align="right">Out (LKR)</TH><TH align="right">Balance (LKR)</TH></THead>
                <TBody>
                  {shown.map((e, i) => (
                    <Fragment key={e.id}>
                      {(i === 0 || monthKey(e.day) !== monthKey(shown[i - 1].day)) && <tr role="row"><td role="cell" colSpan={5} data-at="break" className="!h-10 !pt-4 font-semibold !text-ink">{formatMonth(Number(e.day.slice(0, 4)), Number(e.day.slice(5, 7)))}</td></tr>}
                      <TR to={e.to}>
                        <TD className="num sm:w-28">{formatDate(e.day)}</TD>
                        <TD at="title">
                          <span className="flex min-w-0 items-start gap-2">
                            {e.way === 'in' ? <ArrowDownLeft className="mt-0.5 h-4 w-4 shrink-0 text-good" aria-label="Money in" /> : <ArrowUpRight className="mt-0.5 h-4 w-4 shrink-0 text-soft" aria-label="Money out" />}
                            <span className="min-w-0"><Link to={e.to} className="rounded">{e.what}</Link> <span className="text-sm text-soft">{e.note}</span></span>
                          </span>
                        </TD>
                        <TD at={e.way === 'in' ? 'value' : 'hide'} align="right">{e.way === 'in' && <Money value={e.amount} signed className="font-medium text-good" />}</TD>
                        <TD at={e.way === 'out' ? 'value' : 'hide'} align="right">{e.way === 'out' && <Money value={e.amount} />}</TD>
                        <TD align="right" className="text-soft"><span className="sm:hidden">left </span><Money value={e.balance} /></TD>
                      </TR>
                    </Fragment>
                  ))}
                </TBody>
              </Table>
              <ShowMore left={left} more={more} />
            </>}
          </>}
        </>}
    </>
  )
}
