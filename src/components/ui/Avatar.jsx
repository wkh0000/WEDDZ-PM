import { useState } from 'react'
import { cn } from '@/lib/cn'
import { initials } from '@/lib/format'

const sizes = { xs: 'h-6 w-6 text-[10px]', sm: 'h-8 w-8 text-xs', md: 'h-10 w-10 text-base', lg: 'h-14 w-14 text-lg', xl: 'h-20 w-20 text-xl' }
const hues = [255, 165, 75, 20, 310, 215]

/** A person: their picture, or their initials on a colour that stays the same for the same name. */
export default function Avatar({ name, src: wanted, size = 'md', className }) {
  const [broken, setBroken] = useState(null), src = wanted && wanted !== broken ? wanted : null
  let h = 0
  for (const c of name ?? '') h = (h * 31 + c.charCodeAt(0)) | 0
  const hue = hues[Math.abs(h) % hues.length]
  return (
    <span
      className={cn('inline-flex shrink-0 select-none items-center justify-center overflow-hidden rounded-full font-semibold', sizes[size], className)}
      style={src ? undefined : { background: `oklch(var(--person-back) ${hue})`, color: `oklch(var(--person-text) ${hue})` }}
    >
      {src ? <img src={src} alt={name ?? ''} onError={() => setBroken(src)} width="80" height="80" className="h-full w-full object-cover" /> : <><span aria-hidden="true">{initials(name)}</span><span className="sr-only">{name}</span></>}
    </span>
  )
}
