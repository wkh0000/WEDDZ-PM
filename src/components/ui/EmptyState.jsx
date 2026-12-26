import { cn } from '@/lib/cn'
import Button from './Button'

/** What will be here, and the one thing that starts it. */
export default function EmptyState({ icon: Icon, title, description, action, className }) {
  return (
    <div className={cn('flex flex-col items-center px-4 py-14 text-center', className)}>
      {Icon && <Icon className="mb-3 h-6 w-6 text-soft" strokeWidth={1.75} aria-hidden="true" />}
      <h3 className="text-md font-semibold">{title}</h3>
      {description && <p className="mt-1 max-w-sm text-soft">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

/** Loading went wrong: say so where the content would be, and offer another try. */
export function LoadError({ error, onRetry, what = 'this page', className }) {
  const offline = typeof navigator !== 'undefined' && !navigator.onLine
  return (
    <div role="alert" className={cn('flex flex-col items-center px-4 py-14 text-center', className)}>
      <h3 className="text-md font-semibold">{offline ? 'You are offline' : `Could not load ${what}`}</h3>
      <p className="mt-1 max-w-sm text-soft">{offline ? 'Check the internet connection, then try again.' : 'The connection may have dropped for a moment. Your data is safe.'}</p>
      {onRetry && <Button variant="subtle" className="mt-5" onClick={onRetry}>Try again</Button>}
      {!offline && error?.message && <p className="mt-4 max-w-md break-words text-xs text-soft">For whoever helps you: {error.message}</p>}
    </div>
  )
}
