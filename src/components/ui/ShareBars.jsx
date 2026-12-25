import { cn } from '@/lib/cn'
import Money from './Money'

/**
 * Amounts by size, each with a bar for its share of the biggest. One colour: the length says it all.
 * rows: [{ key, label, value, note, to }]. With onPick a row can be pressed to filter by it.
 */
export default function ShareBars({ rows, picked, onPick, className }) {
  const most = Math.max(1, ...rows.map(r => Math.abs(r.value)))
  return (
    <ul className={cn('-mx-2', className)}>
      {rows.map(r => {
        const on = picked === r.key, off = picked && !on
        const inside = <>
          <span className="flex items-baseline justify-between gap-3"><span className={cn('min-w-0 truncate', on && 'font-semibold')}>{r.label}</span><Money value={r.value} /></span>
          <span className="mt-1.5 block h-[3px] bg-well"><span className="block h-full bg-accent dark:bg-link" style={{ width: `${Math.abs(r.value) / most * 100}%` }} /></span>
        </>
        return (
          <li key={r.key}>
            {onPick
              ? <button type="button" aria-pressed={on} onClick={() => onPick(on ? '' : r.key)} className={cn('block w-full rounded px-2 py-2 text-left transition-colors hover:bg-side', on && 'bg-accent-soft hover:bg-accent-soft', off && 'text-soft')}>{inside}</button>
              : <div className="px-2 py-2">{inside}</div>}
          </li>
        )
      })}
    </ul>
  )
}
