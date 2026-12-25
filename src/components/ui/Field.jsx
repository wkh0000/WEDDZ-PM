import { useId } from 'react'
import { cn } from '@/lib/cn'

/** Label, control, and one line below that is either help or what is wrong. `children` gets the wiring for the control. */
export default function Field({ label, hint, error, optional, id, className, children, hideLabel }) {
  const auto = useId()
  const fieldId = id ?? auto
  const noteId = `${fieldId}-note`
  return (
    <div className={cn('min-w-0', className)}>
      {label && (
        <label htmlFor={fieldId} className={cn('mb-1 block text-sm font-medium', hideLabel && 'sr-only')}>
          {label}{optional && <span className="font-normal text-soft"> (optional)</span>}
        </label>
      )}
      {children({ id: fieldId, 'aria-invalid': error ? true : undefined, 'aria-describedby': error || hint ? noteId : undefined })}
      {error
        ? <p id={noteId} role="alert" className="mt-1 text-sm text-bad">{error}</p>
        : hint ? <p id={noteId} className="mt-1 text-sm text-soft">{hint}</p> : null}
    </div>
  )
}
