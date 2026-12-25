import { ChevronLeft, ChevronRight } from 'lucide-react'
import { formatMonth } from '@/lib/format'
import { shiftMonth, thisMonth } from '@/lib/dates'
import { useUrlState } from '@/hooks/usePage'
import Button, { IconButton } from './Button'

/** The month a page shows, kept in the address as ?month=2026-12. */
export function useMonth() {
  const now = thisMonth(), text = ({ year, month }) => `${year}-${String(month).padStart(2, '0')}`
  const [value, set] = useUrlState('month', text(now))
  const ok = /^\d{4}-(0[1-9]|1[0-2])$/.test(value)
  const at = ok ? { year: Number(value.slice(0, 4)), month: Number(value.slice(5)) } : now
  return [at, m => set(text(m))]
}

export default function MonthPicker({ value, onChange }) {
  const now = thisMonth(), current = value.year === now.year && value.month === now.month
  return (
    <div className="flex items-center gap-1">
      <IconButton icon={ChevronLeft} label="Month before" onClick={() => onChange(shiftMonth(value, -1))} className="-ml-2" />
      <h2 aria-live="polite" className="wide min-w-[9.75rem] text-center text-md font-semibold">{formatMonth(value.year, value.month)}</h2>
      <IconButton icon={ChevronRight} label="Month after" onClick={() => onChange(shiftMonth(value, 1))} />
      {!current && <Button size="sm" variant="ghost" onClick={() => onChange(now)}>This month</Button>}
    </div>
  )
}
