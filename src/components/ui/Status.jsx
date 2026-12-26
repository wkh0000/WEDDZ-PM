import { cn } from '@/lib/cn'

// How far something has come, told by the shape first and the colour second:
// an empty ring has not started, a half is under way, a tick is done, a bar is stopped, a mark is late.
const marks = {
  open: <circle cx="7" cy="7" r="5.25" fill="none" stroke="currentColor" strokeWidth="1.5" />,
  half: <><circle cx="7" cy="7" r="5.25" fill="none" stroke="currentColor" strokeWidth="1.5" /><path d="M7 3.75a3.25 3.25 0 0 1 0 6.5z" fill="currentColor" /></>,
  done: <><circle cx="7" cy="7" r="6" fill="currentColor" /><path d="m4.4 7.2 1.8 1.8 3.4-3.8" fill="none" stroke="rgb(var(--page))" strokeWidth="1.5" /></>,
  hold: <><circle cx="7" cy="7" r="5.25" fill="none" stroke="currentColor" strokeWidth="1.5" /><path d="M5.6 5v4M8.4 5v4" stroke="currentColor" strokeWidth="1.5" /></>,
  stop: <><circle cx="7" cy="7" r="5.25" fill="none" stroke="currentColor" strokeWidth="1.5" /><path d="m3.6 10.4 6.8-6.8" stroke="currentColor" strokeWidth="1.5" /></>,
  late: <><path d="M7 .9 13.4 12.6H.6z" fill="currentColor" /><path d="M7 5v3.4M7 9.7v1.3" stroke="rgb(var(--page))" strokeWidth="1.5" /></>
}
const tones = { plain: 'text-soft', blue: 'text-link', good: 'text-good', warn: 'text-warn', bad: 'text-bad' }

export function StatusMark({ mark = 'open', tone = 'plain', className }) {
  return <svg viewBox="0 0 14 14" aria-hidden="true" className={cn('h-3.5 w-3.5 shrink-0', tones[tone], className)}>{marks[mark]}</svg>
}

export default function Status({ mark, tone = 'plain', children, className }) {
  return (
    <span className={cn('inline-flex items-baseline gap-1.5 whitespace-nowrap font-medium', tones[tone], className)}>
      <StatusMark mark={mark} tone={tone} className="self-center" />{children}
    </span>
  )
}
