import { cn } from '@/lib/cn'

const sizes = { xs: 'h-3 w-3', sm: 'h-4 w-4', md: 'h-5 w-5', lg: 'h-7 w-7' }

/** Turns while something is on its way. Says so to a screen reader unless a label next to it already does. */
export default function Spinner({ size = 'md', label = 'Loading', className }) {
  return (
    <span role={label ? 'status' : undefined} className={cn('inline-flex shrink-0', className)}>
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={cn('animate-spin motion-reduce:[animation-duration:2s]', sizes[size])}>
        <circle cx="12" cy="12" r="9.5" stroke="currentColor" strokeWidth="3" opacity=".22" />
        <path d="M21.5 12A9.5 9.5 0 0 0 12 2.5" stroke="currentColor" strokeWidth="3" />
      </svg>
      {label && <span className="sr-only">{label}</span>}
    </span>
  )
}
