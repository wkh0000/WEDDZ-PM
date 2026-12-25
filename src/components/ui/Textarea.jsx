import { forwardRef } from 'react'
import { cn } from '@/lib/cn'
import Field from './Field'

/** Several lines. Grows with what is written where the browser can do that. */
const Textarea = forwardRef(function Textarea({ className, label, error, hint, id, rows = 3, optional, hideLabel, wrapClassName, ...props }, ref) {
  return (
    <Field {...{ label, hint, error, id, optional, hideLabel }} className={wrapClassName}>
      {wiring => <textarea ref={ref} rows={rows} className={cn('field block max-h-[50dvh] resize-y px-3 py-2 [field-sizing:content]', className)} style={{ minHeight: `${rows * 20 + 18}px` }} {...wiring} {...props} />}
    </Field>
  )
})
export default Textarea
