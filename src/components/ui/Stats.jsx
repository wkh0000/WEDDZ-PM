import { Link } from 'react-router-dom'
import { cn } from '@/lib/cn'
import { whole } from '@/lib/format'

/**
 * The few numbers a page is about, in one box divided by hairlines.
 * items: [{ label, value, note, tone: 'bad' | 'good', to }]
 */
export default function Stats({ items, loading, className }) {
  const shown = items.filter(Boolean)
  return (
    <dl className={cn('grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line lg:grid-flow-col lg:auto-cols-fr lg:grid-cols-none', className)}>
      {shown.map(({ label, value, note, tone, to }, i) => {
        const link = to && !loading, wide = shown.length % 2 && i === shown.length - 1
        // The link lies over the whole box, so that all of it can be pressed.
        return (
          <div key={label} className={cn('relative min-w-0 bg-page [container-type:inline-size] px-3.5 py-3 sm:px-5 sm:py-4', wide && 'col-span-2 lg:col-span-1', link && 'transition-colors hover:bg-side')}>
            <dt className="text-sm text-soft">{label}</dt>
            <dd className={cn('wide mt-1 text-lg [--fit:11.4cqi] [--most:18px] [font-size:min(var(--most),var(--fit))] sm:[--most:22px] font-semibold [&_.money-cur]:text-[.68em] [&_.num]:whitespace-normal [&_.num]:[font-variant-numeric:normal]', wide && 'max-lg:[--fit:5.3cqi]', tone === 'bad' && 'text-bad', tone === 'good' && 'text-good')}>
              {loading ? <span className="bone my-1 h-5 w-28 max-w-full" /> : link ? <Link to={to} className="after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-accent">{whole(value)}<span className="sr-only">, open {label}</span></Link> : whole(value)}
            </dd>
            {(note || loading) && <dd className="mt-0.5 line-clamp-2 text-sm text-soft">{loading ? <span className="bone h-3 w-16" /> : note}</dd>}
          </div>
        )
      })}
    </dl>
  )
}
