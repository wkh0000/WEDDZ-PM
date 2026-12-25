import { cn } from '@/lib/cn'

/** A tick box with its words: the whole line can be pressed. `label` says what is true when it is ticked. */
export default function Check({ label, hint, checked, onChange, disabled, className, type = 'checkbox', ...props }) {
  return (
    <label className={cn('flex min-h-8 cursor-pointer items-start gap-2.5 py-1.5', disabled && 'cursor-not-allowed text-soft', className)}>
      <input type={type} className="tick mt-px" checked={checked} disabled={disabled} onChange={onChange} {...props} />
      <span className="min-w-0">{label}{hint && <span className="block text-sm text-soft">{hint}</span>}</span>
    </label>
  )
}
