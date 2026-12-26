import { Phone } from 'lucide-react'
import { cn } from '@/lib/cn'
import { telHref } from '@/lib/format'

/** A number to call. A long one (two numbers, an extension) may go over two lines. */
export default function PhoneLink({ number, icon = false, className }) {
  if (!number) return null
  return (
    <a href={telHref(number)} className={cn('num rounded text-link hover:underline', icon && 'inline-flex items-baseline gap-1', number.length > 18 && 'whitespace-normal', className)}>
      {icon && <Phone className="h-3.5 w-3.5 shrink-0 self-center" aria-hidden="true" />}{number}
    </a>
  )
}
