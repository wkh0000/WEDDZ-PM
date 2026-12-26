import { cn } from '@/lib/cn'

/** An amount in rupees. The cents are quieter than the rupees; in a table on a wide screen the heading says LKR. */
export default function Money({ value, signed = false, className }) {
  if (value === null || value === undefined || value === '') return <span className="text-soft">—</span>
  const n = Number(value)
  const [whole, cents] = Math.abs(n).toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).split('.')
  const zero = whole === '0' && cents === '00'
  return (
    <span className={cn('num', className)}>
      {n < 0 && !zero ? '−' : signed && n > 0 ? '+' : ''}
      <span className="money-cur">LKR </span><span className="whitespace-nowrap">{whole}<span className="money-cents">.{cents}</span></span>
    </span>
  )
}
