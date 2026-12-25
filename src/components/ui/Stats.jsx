import { Link } from 'react-router-dom'
import { cn } from '@/lib/cn'

/**
 * The few numbers a page is about, in one box divided by hairlines.
 * items: [{ label, value, note, tone: 'bad' | 'good', to }]
 */
export default function Stats({ items, loading, className }) {
  const shown = items.filter(Boolean)
  return (
    <dl className={cn('grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line lg:grid-flow-col lg:auto-cols-fr lg:grid-cols-none', className)}>
      {shown.map(({ label, value, note, tone, to }, i) => {
        const link = to && !loading
        // The link lies over the whole box, so that all of it can be pressed.
        return (
          <div key={label} className={cn('relative min-w-0 bg-page px-3.5 py-3 sm:px-5 sm:py-4', shown.length % 2 && i === shown.length - 1 && 'col-span-2 lg:col-span-1', link && 'transition-colors hover:bg-side')}>
            <dt className="text-sm text-soft">{label}</dt>
            <dd className={cn('wide mt-1 whitespace-nowrap text-lg font-semibold sm:text-xl [&_.money-cur]:text-[.68em] [&_.num]:[font-variant-numeric:normal]', tone === 'bad' && 'text-bad', tone === 'good' && 'text-good')}>
              {loading ? <span className="bone my-1 h-5 w-28 max-w-full" /> : link ? <Link to={to} aria-label={`${label}: open`} className="after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-accent">{value}</Link> : value}
            </dd>
            {(note || loading) && <dd className="mt-0.5 text-sm text-soft">{loading ? <span className="bone h-3 w-16" /> : note}</dd>}
          </div>
        )
      })}
    </dl>
  )
}
