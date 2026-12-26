import { useId } from 'react'
import { cn } from '@/lib/cn'
import { whole } from '@/lib/format'
import { useGlide } from '@/hooks/useGlide'

function arrows(e, items, value, onChange) {
  const i = items.findIndex(x => x.value === value)
  const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: items.length - 1 }[e.key]
  if (to === undefined) return
  e.preventDefault()
  const next = items[(to + items.length) % items.length]
  onChange(next.value)
  e.currentTarget.querySelector(`[data-value="${next.value}"]`)?.focus()
}

/** Parts of one page. Arrow keys move between them. */
export function Tabs({ value, onChange, items, className, label = 'Parts of this page' }) {
  const ref = useGlide(value, '[aria-selected="true"]')
  return (
    <div className={cn('scroll-calm -mx-4 overflow-x-auto border-b border-line px-4 sm:mx-0 sm:px-0', className)} style={{ scrollbarWidth: 'none' }}>
      <div ref={ref} role="tablist" aria-label={label} className="relative flex w-max gap-1" onKeyDown={e => arrows(e, items, value, onChange)}>
        {items.map(({ value: v, label, count }) => (
          <button
            key={v} type="button" role="tab" data-value={v} aria-selected={v === value} tabIndex={v === value ? 0 : -1} onClick={() => onChange(v)}
            className={cn('h-10 whitespace-nowrap rounded px-2.5 font-medium transition-colors focus-visible:[outline-offset:-3px]', v === value ? 'text-ink' : 'text-soft hover:text-ink')}
          >
            {label}{count != null && <span className="num ml-1.5 font-normal text-soft">{whole(count)}</span>}
          </button>
        ))}
        <span aria-hidden="true" className="glide inset-x-0 bottom-0 h-0.5 [--glide-r:0px] [--glide:rgb(var(--accent))]" />
      </div>
    </div>
  )
}

/** Two to five short choices, one always chosen: real radio buttons underneath. items: [{ value, label, count }] */
export function Segmented({ value, onChange, items, label, className }) {
  const name = useId()
  const ref = useGlide(value, 'label:has(:checked)')
  return (
    <div className={cn('scroll-calm max-w-full overflow-x-auto', className)} style={{ scrollbarWidth: 'none' }}>
      <div ref={ref} role="radiogroup" aria-label={label} className="relative inline-flex rounded-lg bg-well p-[3px]">
        <span aria-hidden="true" className="glide inset-[3px] [filter:drop-shadow(0_1px_1px_rgb(var(--shade)/.16))]" />
        {items.map(({ value: v, label, count }) => (
          <label key={v} className={cn('btn relative h-[30px] cursor-pointer rounded-[5px] px-3 focus-within:outline focus-within:outline-2 focus-within:outline-transparent has-[:focus-visible]:outline-accent', v === value ? 'text-ink' : 'text-soft hover:text-ink')}>
            <input type="radio" name={name} value={v} checked={v === value} onChange={() => onChange(v)} className="absolute inset-0 m-0 cursor-pointer opacity-0" />
            {label}{count != null && <span className="num -ml-0.5 text-sm font-normal text-soft">{whole(count)}</span>}
          </label>
        ))}
      </div>
    </div>
  )
}
