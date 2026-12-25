import { cn } from '@/lib/cn'

/** The pale strip under the band of the letterhead: who, when, how much. items: [[label, value], …] */
export default function DetailStrip({ items, className, loading }) {
  return (
    <dl className={cn('strip grid grid-cols-2 gap-x-6 gap-y-4 px-4 py-4 sm:grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] sm:px-5', className)}>
      {items.filter(Boolean).map(([label, value]) => (
        <div key={label} className="min-w-0">
          <dt className="text-sm text-soft">{label}</dt>
          <dd className="mt-0.5 font-medium [overflow-wrap:anywhere]">{loading ? <span className="bone mt-1 h-4 w-24" /> : value || '—'}</dd>
        </div>
      ))}
    </dl>
  )
}
