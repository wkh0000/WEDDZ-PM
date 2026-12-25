import { forwardRef } from 'react'
import { Link } from 'react-router-dom'
import { cn } from '@/lib/cn'
import Spinner from './Spinner'

const variants = {
  primary: 'bg-accent text-accent-ink hover:bg-accent-deep',
  subtle:  'border-line bg-page text-ink hover:border-edge hover:bg-side',
  outline: 'border-line bg-page text-ink hover:border-edge hover:bg-side',
  ghost:   'text-link hover:bg-accent-soft',
  quiet:   'text-soft hover:bg-well hover:text-ink',
  danger:  'text-bad hover:bg-bad-soft',
  remove:  'bg-bad-fill text-white hover:brightness-90',
  success: 'bg-good-soft text-good hover:brightness-95 dark:hover:brightness-110'
}
const sizes = {
  xs: 'h-7 px-2 text-sm',
  sm: 'h-8 px-2.5 text-sm',
  md: 'h-9 px-3.5 text-base',
  lg: 'h-11 px-5 text-md'
}

/**
 * Give it `to` and it is a link that looks like a button. While `loading`, the words stay,
 * the icon turns into a spinner and further presses are ignored.
 */
const Button = forwardRef(function Button(
  { className, variant = 'primary', size = 'md', loading = false, leftIcon, rightIcon, children, disabled, type = 'button', to, onClick, ...props }, ref
) {
  const look = cn('btn', variants[variant], sizes[size], className)
  const inside = <>
    {loading ? <Spinner size="sm" label="" /> : leftIcon}
    {children}
    {!loading && rightIcon}
  </>
  if (to && !disabled) return <Link ref={ref} to={to} className={look} onClick={onClick} {...props}>{inside}</Link>
  return (
    <button
      ref={ref} type={type} className={look} disabled={disabled}
      aria-busy={loading || undefined} aria-disabled={loading || undefined}
      onClick={loading ? e => e.preventDefault() : onClick}
      {...props}
    >
      {inside}
    </button>
  )
})
export default Button

/** A button with only a picture on it. `label` is its name, for the tooltip and for screen readers. */
export const IconButton = forwardRef(function IconButton({ label, icon: Icon, className, size = 'md', ...props }, ref) {
  return (
    <button
      ref={ref} type="button" aria-label={label} title={label}
      className={cn('btn btn-icon text-soft hover:bg-well hover:text-ink', size === 'sm' ? 'h-7 w-7' : 'h-8 w-8', className)}
      {...props}
    >
      <Icon className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
    </button>
  )
})
