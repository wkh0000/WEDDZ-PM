import Avatar from './Avatar'
import { cn } from '@/lib/cn'

/** Several people in little room. The full names are in the tooltip and for screen readers. */
export default function AvatarGroup({ items = [], max = 3, size = 'xs', className }) {
  if (!items.length) return null
  const name = i => i.full_name ?? i.name ?? i.email ?? ''
  const more = items.length - max
  return (
    <span className={cn('inline-flex items-center', className)} title={items.map(name).join(', ')}>
      {items.slice(0, max).map((i, n) => <Avatar key={i.id ?? n} name={name(i)} src={i.avatar_url} size={size} className={cn('ring-2 ring-raised', n > 0 && '-ml-1.5')} />)}
      {more > 0 && <span className="-ml-1.5 inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-well px-1 text-[10px] font-semibold ring-2 ring-raised">+{more}</span>}
    </span>
  )
}
