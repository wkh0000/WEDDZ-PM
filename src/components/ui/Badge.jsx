import { cn } from '@/lib/cn'

const tones = {
  plain: 'bg-well text-ink', blue: 'bg-accent-soft text-link', good: 'bg-good-soft text-good', warn: 'bg-warn-soft text-warn', bad: 'bg-bad-soft text-bad'
}

/** A small tag for a fact about something. For how far something has come, use Status. */
export default function Badge({ children, tone = 'plain', className, ...props }) {
  return <span className={cn('inline-flex h-5 items-center gap-1 whitespace-nowrap rounded-sm px-1.5 text-xs font-medium', tones[tone], className)} {...props}>{children}</span>
}
