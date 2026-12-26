import { forwardRef, useState } from 'react'
import { Eye, EyeOff, Search, X } from 'lucide-react'
import { cn } from '@/lib/cn'
import Field from './Field'
import DateField from './DateField'

/** One line of text. type="date" and type="number" give the fields made for them; both still call onChange with e.target.value. */
const Input = forwardRef(function Input(props, ref) {
  if (props.type === 'date') return <DateField ref={ref} {...props} />
  if (props.type === 'number') return <NumberField ref={ref} {...props} />
  return <TextField ref={ref} {...props} />
})
export default Input

const TextField = forwardRef(function TextField(
  { className, label, error, leftIcon, rightIcon, prefix, suffix, hint, id, optional, hideLabel, wrapClassName, type = 'text', ...props }, ref
) {
  const [seen, setSeen] = useState(false)
  const secret = type === 'password'
  const right = secret
    ? <button type="button" className="btn btn-icon -mr-1 h-7 w-7 text-soft hover:text-ink" aria-label={seen ? 'Hide password' : 'Show password'} aria-pressed={seen} onClick={() => setSeen(s => !s)}>{seen ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>
    : rightIcon
  return (
    <Field {...{ label, hint, error, id, optional, hideLabel }} className={wrapClassName}>
      {wiring => (
        <div className="field field-h flex h-10 items-center gap-2 px-3 [&:has(input:disabled)]:bg-side [&:has(input:disabled)]:text-soft" data-bad={error ? '' : undefined}>
          {leftIcon && <span className="shrink-0 text-soft" aria-hidden="true">{leftIcon}</span>}
          {prefix && <span className="shrink-0 text-soft">{prefix}</span>}
          <input ref={ref} type={secret && seen ? 'text' : type} className={cn('h-full w-full min-w-0 bg-transparent outline-none disabled:cursor-not-allowed', className)} {...wiring} {...props} />
          {suffix && <span className="shrink-0 text-soft">{suffix}</span>}
          {right && <span className="shrink-0 text-soft">{right}</span>}
        </div>
      )}
    </Field>
  )
})

const group = v => {
  if (v === '' || v == null || Number.isNaN(Number(v))) return v ?? ''
  const [whole, part] = String(v).split('.')
  return whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (part === undefined ? '' : `.${part}`)
}

/**
 * A number or an amount. Shows 45,000 when you leave it, takes "45,000" or "45000", and unlike the browser's own
 * number field it can never change by itself when the page is scrolled with the mouse over it.
 */
export const NumberField = forwardRef(function NumberField({ value, onChange, onBlur, onFocus, step, min, max, className, align = 'right', ...props }, ref) {
  const [typing, setTyping] = useState(null)
  const whole = step === undefined ? false : Number(step) % 1 === 0
  function change(e) {
    let t = e.target.value.replace(/[,\s]|LKR|Rs\.?/gi, '')
    if (!/^-?\d*\.?\d*$/.test(t)) return
    if (whole) t = t.replace(/\..*/, '')
    if (t.startsWith('-') && Number(min) >= 0) t = t.slice(1)
    setTyping(t)
    onChange?.({ target: { value: t === '-' || t === '.' ? '' : t, name: props.name } })
  }
  // The plain number, all of it chosen, so that the next key replaces it. At once, not with the next drawing,
  // or a fast start would land between the commas; and again after the click has put its cursor.
  function start(e) {
    const el = e.target, plain = String(value ?? '')
    el.value = plain; el.select(); setTyping(plain)
    requestAnimationFrame(() => el.select())
    onFocus?.(e)
  }
  return (
    <TextField
      ref={ref} {...props} type="text" inputMode={whole ? 'numeric' : 'decimal'} autoComplete="off"
      className={cn('num', align === 'right' && 'text-right', className)}
      value={typing ?? group(value)}
      onChange={change}
      onFocus={start}
      onBlur={e => { setTyping(null); onBlur?.(e) }}
    />
  )
})

/** The search box of a list. */
export function SearchInput({ value, onChange, placeholder, label = 'Search', className }) {
  return (
    <div className={cn('field field-h flex h-9 w-full items-center gap-2 px-2.5 sm:w-72', className)}>
      <Search className="h-4 w-4 shrink-0 text-soft" aria-hidden="true" />
      <input
        type="search" aria-label={label} placeholder={placeholder} value={value} onChange={e => onChange(e.target.value)} enterKeyHint="search" autoComplete="off" spellCheck={false}
        onKeyDown={e => { if (e.key === 'Escape' && value) { e.preventDefault(); onChange('') } if (e.key === 'Enter') e.currentTarget.blur() }}
        className="h-full w-full min-w-0 bg-transparent outline-none"
      />
      {value && <button type="button" aria-label="Clear the search" className="btn btn-icon -mr-1 h-6 w-6 text-soft hover:text-ink" onClick={() => onChange('')}><X className="h-4 w-4" /></button>}
    </div>
  )
}
