import { forwardRef, useEffect, useId, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/cn'
import { formatDate, formatMonth } from '@/lib/format'
import { addDays, daysBetween, fromIso, isoDay, monthEnd, monthStart, readDay, shiftMonth, today } from '@/lib/dates'
import { useMedia } from '@/hooks/useMedia'
import { usePresence } from '@/hooks/usePresence'
import Field from './Field'

const DAYS = [['M', 'Monday'], ['T', 'Tuesday'], ['W', 'Wednesday'], ['T', 'Thursday'], ['F', 'Friday'], ['S', 'Saturday'], ['S', 'Sunday']]

/**
 * A day, always written "4 Nov 2026" so that nobody mixes up day and month. Type it or pick it.
 * On a phone it opens the phone's own calendar. value and e.target.value are 'YYYY-MM-DD'.
 */
const DateField = forwardRef(function DateField({ value = '', onChange, label, hint, error, optional, hideLabel, id, min, max, disabled, required, name, className, type: _type, wrapClassName, placeholder = '4 Nov 2026', ...rest }, ref) {
  const touch = useMedia('(pointer: coarse)')
  const input = useRef(null), box = useRef(null)
  useImperativeHandle(ref, () => input.current)
  const [typed, setTyped] = useState(null)
  const [open, setOpen] = useState(false)
  const [unclear, setUnclear] = useState(false)
  const give = v => { setUnclear(false); if (v !== value) onChange?.({ target: { value: v, name } }) }

  function leave() {
    if (typed === null) return
    const day = readDay(typed)
    if (typed.trim() === '') give('')
    else if (day) give(min && day < min ? min : max && day > max ? max : day)
    else setUnclear(true)
    if (typed.trim() === '' || day) setTyped(null)
  }

  return (
    <Field {...{ label, hint, optional, hideLabel, id }} error={error ?? (unclear ? 'Write the day like 4 Nov 2026 or 4/11/2026.' : undefined)} className={wrapClassName}>
      {wiring => (
        <div ref={box} data-bad={error || unclear ? '' : undefined} data-disabled={disabled ? '' : undefined} className={cn('field field-h relative flex h-10 items-center gap-1 pl-3 pr-1', className)}>
          <input
            {...rest} {...(touch ? { 'aria-hidden': true, tabIndex: -1 } : wiring)} ref={input} type="text" name={name} disabled={disabled} required={required} readOnly={touch} placeholder={placeholder} autoComplete="off" spellCheck={false}
            value={typed ?? (value ? formatDate(value) : '')}
            onChange={e => { setTyped(e.target.value); setUnclear(false) }}
            onBlur={leave}
            onKeyDown={e => {
              if (e.key === 'Enter' && typed !== null) { leave(); if (!readDay(typed)) e.preventDefault() }
              if (e.key === 'ArrowDown' && !touch) { e.preventDefault(); leave(); setOpen(true) }
            }}
            className="num h-full w-full min-w-0 bg-transparent outline-none disabled:cursor-not-allowed"
          />
          {touch
            ? <><CalendarDays className="mr-2 h-4 w-4 shrink-0 text-soft" aria-hidden="true" /><input type="date" {...wiring} aria-label={label ? undefined : 'Day'} value={value} min={min} max={max} disabled={disabled} onChange={e => give(e.target.value)} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" /></>
            : <button type="button" disabled={disabled} aria-label={`Choose ${label ? label.toLowerCase() : 'a day'} in a calendar`} aria-haspopup="dialog" aria-expanded={open} className="btn h-8 w-8 text-soft hover:bg-well hover:text-ink" onMouseDown={e => e.preventDefault()} onClick={() => { leave(); setOpen(o => !o) }}><CalendarDays className="h-4 w-4" /></button>}
          <Calendar anchor={box} open={open} value={value} min={min} max={max} optional={!required && value} onPick={v => { give(v); setTyped(null); setOpen(false); input.current?.focus() }} onClose={() => { setOpen(false); input.current?.focus() }} onAway={() => setOpen(false)} />
        </div>
      )}
    </Field>
  )
})
export default DateField

function Calendar({ anchor, open, ...props }) {
  const [show, closing] = usePresence(open, null, 110)
  return show ? createPortal(<Month anchor={anchor} closing={closing} {...props} />, document.body) : null
}

function Month({ anchor, closing, value, min, max, optional, onPick, onClose, onAway }) {
  const ref = useRef(null), title = useId()
  const [at, setAt] = useState(value || today())      // the day the keyboard is on
  const d = fromIso(at), year = d.getFullYear(), month = d.getMonth() + 1
  const first = monthStart(year, month), last = monthEnd(year, month)
  const blanks = (fromIso(first).getDay() + 6) % 7
  const days = Array.from({ length: daysBetween(first, last) + 1 }, (_, i) => addDays(first, i))
  const off = day => (min && day < min) || (max && day > max)
  const [pos, setPos] = useState(null)

  useLayoutEffect(() => {
    const r = anchor.current.getBoundingClientRect(), { offsetWidth: w, offsetHeight: h } = ref.current
    const below = r.bottom + 6 + h <= innerHeight - 8 || r.top < h + 14
    const left = Math.max(8, Math.min(r.left, innerWidth - w - 8))
    setPos({ left, top: Math.max(8, below ? r.bottom + 6 : r.top - 6 - h), '--ox': '24px', '--oy': below ? '0px' : '100%' })
  }, [anchor])
  useEffect(() => { if (pos) ref.current.querySelector('[data-at="true"]')?.focus() }, [at, pos !== null]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const away = e => { if (!ref.current?.contains(e.target) && !anchor.current?.contains(e.target)) onAway() }
    document.addEventListener('pointerdown', away); addEventListener('scroll', away, true); addEventListener('resize', onAway)
    return () => { document.removeEventListener('pointerdown', away); removeEventListener('scroll', away, true); removeEventListener('resize', onAway) }
  }, [anchor, onAway])

  const turn = by => { const m = shiftMonth({ year, month }, by), end = monthEnd(m.year, m.month); setAt([monthStart(m.year, m.month).slice(0, 8) + at.slice(8), end].sort()[0]) }
  function key(e) {
    const by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key]
    if (e.key === 'Escape') { e.preventDefault(); onClose() }
    else if (by) { e.preventDefault(); setAt(addDays(at, by)) }
    else if (e.key === 'PageUp' || e.key === 'PageDown') { e.preventDefault(); turn(e.key === 'PageUp' ? -1 : 1) }
    else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); setAt(e.key === 'Home' ? first : last) }
  }
  return (
    <div
      ref={ref} data-layer="" role="dialog" aria-labelledby={title} onKeyDown={key} data-closing={closing ? '' : undefined}
      className="menu fixed z-menu w-[272px] rounded-lg bg-raised p-3 shadow-pop" style={pos ?? { visibility: 'hidden' }}
    >
      <div className="mb-1 flex items-center">
        <div id={title} aria-live="polite" className="flex-1 pl-1.5 font-semibold">{formatMonth(year, month)}</div>
        <button type="button" aria-label="Month before" className="btn h-8 w-8 text-soft hover:bg-well hover:text-ink" onClick={() => turn(-1)}><ChevronLeft className="h-4 w-4" /></button>
        <button type="button" aria-label="Month after" className="btn h-8 w-8 text-soft hover:bg-well hover:text-ink" onClick={() => turn(1)}><ChevronRight className="h-4 w-4" /></button>
      </div>
      <div className="grid grid-cols-7 text-center">
        {DAYS.map(([short, long], i) => <abbr key={i} title={long} className="py-1 text-xs text-soft no-underline">{short}</abbr>)}
        {Array.from({ length: blanks }, (_, i) => <span key={`b${i}`} />)}
        {days.map(day => (
          <button
            key={day} type="button" data-at={day === at} tabIndex={day === at ? 0 : -1} disabled={off(day)} onClick={() => onPick(day)}
            aria-label={fromIso(day).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} aria-pressed={day === value} aria-current={day === today() ? 'date' : undefined}
            className={cn('num relative mx-auto h-[34px] w-[34px] rounded text-base disabled:text-soft/50', day === value ? 'bg-accent font-semibold text-accent-ink' : 'hover:bg-well', day === today() && day !== value && 'font-semibold text-link after:absolute after:bottom-1 after:left-1/2 after:h-0.5 after:w-3 after:-translate-x-1/2 after:bg-rule')}
          >
            {Number(day.slice(8))}
          </button>
        ))}
      </div>
      <div className="mt-2 flex justify-between border-t border-line pt-2">
        <button type="button" className="btn h-8 px-2 text-sm text-link hover:bg-accent-soft" disabled={off(isoDay())} onClick={() => onPick(isoDay())}>Today</button>
        {optional && <button type="button" className="btn h-8 px-2 text-sm text-soft hover:bg-well hover:text-ink" onClick={() => onPick('')}>Clear</button>}
      </div>
    </div>
  )
}
