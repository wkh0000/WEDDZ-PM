import { forwardRef } from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from '@/lib/cn'
import Field from './Field'

/** The browser's own list, so it works the way each phone and computer does it. */
const Select = forwardRef(function Select(
  { className, label, error, hint, options = [], placeholder, id, children, optional, hideLabel, wrapClassName, small, leftIcon, ...props }, ref
) {
  return (
    <Field {...{ label, hint, error, id, optional, hideLabel }} className={wrapClassName}>
      {wiring => (
        <div className="relative">
          {leftIcon && <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-soft" aria-hidden="true">{leftIcon}</span>}
          <select ref={ref} className={cn('field field-h cursor-pointer appearance-none truncate pl-3 pr-8', small ? 'h-9' : 'h-10', leftIcon && 'pl-9', className)} {...wiring} {...props}>
            {placeholder && <option value="">{placeholder}</option>}
            {children ?? options.map(o => <option key={o.value ?? o} value={o.value ?? o}>{o.label ?? o}</option>)}
          </select>
          <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-soft" aria-hidden="true" />
        </div>
      )}
    </Field>
  )
})
export default Select
