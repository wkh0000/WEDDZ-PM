import { forwardRef } from 'react'
import { cn } from '@/lib/cn'

/** A box with a hairline. Only for things that stand on their own; most of a page needs none. */
const Card = forwardRef(function Card({ className, padded = true, as: Tag = 'div', children, ...props }, ref) {
  return <Tag ref={ref} className={cn('rounded-lg border border-line bg-page', padded && 'p-4 sm:p-5', className)} {...props}>{children}</Tag>
})
export default Card

/** A part of a page with its own heading. */
export function Section({ title, note, actions, children, className, id }) {
  return (
    <section aria-labelledby={id} className={cn('min-w-0', className)}>
      <div className="mb-2 flex min-h-8 flex-wrap items-center gap-x-3 gap-y-1">
        <h2 id={id} className="text-md font-semibold">{title}</h2>
        {note && <span className="text-sm text-soft">{note}</span>}
        {actions && <div className="ml-auto flex flex-wrap items-center gap-1">{actions}</div>}
      </div>
      {children}
    </section>
  )
}
