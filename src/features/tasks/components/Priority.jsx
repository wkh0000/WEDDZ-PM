import { cn } from '@/lib/cn'
import { priorityName } from '../lib/words'

const level = { low: 1, medium: 2, high: 3 }

/** Bars like the signal on a phone; urgent is a filled square with a mark. The word stands next to it. */
export default function Priority({ value, className }) {
  const urgent = value === 'urgent'
  return (
    <span className={cn('inline-flex items-center gap-1 whitespace-nowrap', urgent ? 'font-medium text-bad' : value === 'high' ? 'font-medium text-ink' : 'text-soft', className)}>
      <svg viewBox="0 0 12 12" className="h-3 w-3 shrink-0" aria-hidden="true">
        {urgent ? <><rect width="12" height="12" rx="2.5" fill="currentColor" /><path d="M6 2.6v4.2M6 8.4v1.4" stroke="rgb(var(--page))" strokeWidth="1.8" /></>
          : [1, 2, 3].map(n => <rect key={n} x={(n - 1) * 4.2 + .3} y={12 - n * 3.6} width="3" height={n * 3.6} rx=".6" fill="currentColor" opacity={n <= (level[value] ?? 2) ? 1 : .25} />)}
      </svg>
      {priorityName(value)}
    </span>
  )
}

export const LabelTag = ({ label, className }) => <span className={cn('inline-flex max-w-full items-center gap-1.5 text-xs text-soft', className)}><i className="h-2 w-2 shrink-0 rounded-[2px]" style={{ background: label.color }} /><span className="truncate">{label.name}</span></span>
