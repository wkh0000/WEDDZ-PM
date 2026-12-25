import { useLayoutEffect, useRef, useState } from 'react'
import Button from '@/components/ui/Button'
import Money from '@/components/ui/Money'
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/Table'
import { formatLKR, formatMonth } from '@/lib/format'
import { cn } from '@/lib/cn'

const name = key => formatMonth(Number(key.slice(0, 4)), Number(key.slice(5)))
const short = n => {
  const a = Math.abs(n), s = n < 0 ? '−' : ''
  return a >= 1e6 ? `${s}${+(a / 1e6).toFixed(2)}M` : a >= 1e3 ? `${s}${+(a / 1e3).toFixed(1)}K` : `${s}${a}`
}
/** Round steps that cover low…high, always with zero. */
export function ticks(low, high, about = 4) {
  const span = Math.max(high, 0) - Math.min(low, 0) || 1, raw = span / about, ten = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map(k => k * ten).find(k => k >= raw)
  const from = Math.floor(Math.min(low, 0) / step), to = Math.ceil(Math.max(high, 0) / step)
  return Array.from({ length: to - from + 1 }, (_, i) => (from + i) * step)
}

const LEFT = 46, RIGHT = 10, TOP = 10, BARS = 190, GAP = 34, LINE = 110, FOOT = 24
const H = TOP + BARS + GAP + LINE + FOOT

/**
 * Two pictures over the same twelve months: what came in and went out, and below it what was left.
 * Point at a month, touch it or use the arrow keys, and both answer together. months: see lastMonths().
 */
export default function MoneyChart({ months }) {
  const box = useRef(null)
  const [w, setW] = useState(0)
  const [at, setAt] = useState(null)
  const [table, setTable] = useState(false)
  useLayoutEffect(() => {
    if (!box.current) return
    const o = new ResizeObserver(([e]) => setW(e.contentRect.width))
    o.observe(box.current)
    return () => o.disconnect()
  }, [table])

  const slot = (w - LEFT - RIGHT) / months.length, mid = i => LEFT + slot * (i + .5), bar = Math.max(3, Math.min(20, slot * .3))
  const up = ticks(0, Math.max(...months.map(m => Math.max(m.in, m.out)))), upTop = up.at(-1)
  const y1 = v => TOP + BARS - v / upTop * BARS
  const bal = ticks(Math.min(...months.map(m => m.balance)), Math.max(...months.map(m => m.balance)), 2), low = bal[0], high = bal.at(-1)
  const y2 = v => TOP + BARS + GAP + LINE - (v - low) / (high - low) * LINE
  const every = slot < 30 ? 3 : slot < 40 ? 2 : 1, last = months.length - 1

  const column = (i, side, v, fill) => {
    if (!v || !w) return null
    const x = side ? mid(i) + 1 : mid(i) - bar - 1, y = y1(v), h = TOP + BARS - y, r = Math.min(4, h, bar / 2)
    return <path key={fill} d={`M${x} ${y + h}V${y + r}q0 ${-r} ${r} ${-r}h${bar - 2 * r}q${r} 0 ${r} ${r}V${y + h}z`} className={fill} opacity={i === last ? .5 : 1} />
  }
  function key(e) {
    const to = { ArrowRight: Math.min(last, (at ?? -1) + 1), ArrowLeft: Math.max(0, (at ?? months.length) - 1), Home: 0, End: last }[e.key]
    if (to !== undefined) { e.preventDefault(); setAt(to) }
    if (e.key === 'Escape') setAt(null)
  }
  const m = at === null ? null : months[at]
  const say = m => `${name(m.key)}${m === months[last] ? ' so far' : ''}: in ${formatLKR(m.in)}, out ${formatLKR(m.out)}, left ${formatLKR(m.balance)}`

  return (
    <figure>
      <figcaption className="mb-1 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm">
        <span className="inline-flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-[2px] bg-money-in" />Money in</span>
        <span className="inline-flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-[2px] bg-money-out" />Money out</span>
        <span className="text-soft">{name(months[last].key).split(' ')[0]} is not over yet</span>
        <Button size="xs" variant="ghost" className="ml-auto" aria-pressed={table} onClick={() => setTable(t => !t)}>{table ? 'Show as a chart' : 'Show as a table'}</Button>
      </figcaption>
      {table ? (
        <Table label="Money by month">
          <THead><TH>Month</TH><TH align="right">In</TH><TH align="right">Out</TH><TH align="right">Left at the end (LKR)</TH></THead>
          <TBody>{[...months].reverse().map(m => <TR key={m.key}><TD at="title">{name(m.key)}</TD><TD align="right"><span className="sm:hidden">in </span><Money value={m.in} /></TD><TD align="right"><span className="sm:hidden">out </span><Money value={m.out} /></TD><TD at="value" align="right"><Money value={m.balance} /></TD></TR>)}</TBody>
        </Table>
      ) : (
        <div
          ref={box} role="group" tabIndex={0} aria-label="Money in, money out and what was left, for the last twelve months. Use the arrow keys to read each month." onKeyDown={key} onBlur={() => setAt(null)}
          className="relative rounded focus-visible:[outline-offset:4px]" style={{ height: H }}
          onPointerMove={e => { const x = e.clientX - e.currentTarget.getBoundingClientRect().left - LEFT; setAt(x < 0 || x > slot * months.length ? null : Math.min(last, Math.floor(x / slot))) }} onPointerLeave={() => setAt(null)}
        >
          {w > 0 && (
            <svg width={w} height={H} aria-hidden="true" className="num block text-xs">
              {at !== null && <rect x={LEFT + slot * at} y={TOP - 4} width={slot} height={H - TOP - FOOT + 8} rx="4" className="fill-side" />}
              {up.map(t => <g key={t}><line x1={LEFT} x2={w - RIGHT} y1={y1(t)} y2={y1(t)} className={t ? 'stroke-line' : 'stroke-edge'} /><text x={LEFT - 8} y={y1(t) + 4} textAnchor="end" className="fill-soft">{short(t)}</text></g>)}
              {months.map((m, i) => <g key={m.key}>{column(i, 0, m.in, 'fill-money-in')}{column(i, 1, m.out, 'fill-money-out')}</g>)}
              <text x={LEFT} y={TOP + BARS + GAP - 12} className="fill-soft">What was left at the end of each month</text>
              {bal.map(t => <g key={t}><line x1={LEFT} x2={w - RIGHT} y1={y2(t)} y2={y2(t)} className={t ? 'stroke-line' : 'stroke-edge'} /><text x={LEFT - 8} y={y2(t) + 4} textAnchor="end" className="fill-soft">{short(t)}</text></g>)}
              <path d={`M${mid(0)} ${y2(0)}${months.map((m, i) => `L${mid(i)} ${y2(m.balance)}`).join('')}L${mid(last)} ${y2(0)}z`} className="fill-money-in" opacity=".09" />
              <path d={months.map((m, i) => `${i ? 'L' : 'M'}${mid(i)} ${y2(m.balance)}`).join('')} fill="none" strokeWidth="2" strokeLinejoin="miter" strokeLinecap="square" className="stroke-money-in" />
              <circle cx={mid(at ?? last)} cy={y2(months[at ?? last].balance)} r="4.5" strokeWidth="2" className="fill-money-in stroke-page" />
              {months.map((m, i) => (last - i) % every === 0 && <text key={m.key} x={mid(i)} y={H - 6} textAnchor="middle" className={cn(at === i ? 'fill-ink font-semibold' : 'fill-soft')}>{name(m.key).slice(0, 3)}{(i === 0 || m.key.endsWith('-01')) && slot > 58 ? ` ${m.key.slice(0, 4)}` : ''}</text>)}
            </svg>
          )}
          {m && (
            <div className="pointer-events-none absolute z-10 w-[212px] rounded-lg bg-raised px-3 py-2.5 shadow-pop" style={{ top: 0, left: Math.max(0, Math.min(mid(at) + (mid(at) > w / 2 ? -212 - slot / 2 - 6 : slot / 2 + 6), w - 212)) }}>
              <div className="mb-1 font-semibold">{name(m.key)}{at === last && <span className="font-normal text-soft">, so far</span>}</div>
              {[['In', m.in, 'bg-money-in'], ['Out', m.out, 'bg-money-out'], ['Left', m.balance, '']].map(([l, v, c]) => <div key={l} className="flex items-center justify-between gap-3"><span className="inline-flex items-center gap-2 text-soft"><i className={cn('h-0.5 w-3', c)} />{l}</span><Money value={v} className="font-medium" /></div>)}
            </div>
          )}
          <p className="sr-only" aria-live="polite">{m && say(m)}</p>
        </div>
      )}
    </figure>
  )
}
