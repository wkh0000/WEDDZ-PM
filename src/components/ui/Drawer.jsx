import { useId } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { cn } from '@/lib/cn'
import { useDialog } from '@/hooks/useDialog'
import { usePresence } from '@/hooks/usePresence'
import { IconButton } from './Button'

const widths = { sm: 'sm:max-w-sm', md: 'sm:max-w-md', lg: 'sm:max-w-[680px]', xl: 'sm:max-w-3xl' }

/** One thing in detail, from the right, while the page behind stays where it was. */
export default function Drawer({ open, onClose, ...rest }) {
  const [show, closing, content] = usePresence(open, rest, 260)
  return show ? createPortal(<Panel open={open} closing={closing} onClose={onClose} {...content} />, document.body) : null
}

function Panel({ open, closing, onClose, title, children, footer, actions, bodyRef, width = 'md' }) {
  const ref = useDialog(open, onClose, { field: false })
  const id = useId()
  const state = closing ? '' : undefined
  return (
    <div className="fixed inset-0 z-dialog overflow-hidden">
      <div className="shade absolute inset-0" data-closing={state} onClick={onClose} />
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby={id} tabIndex={-1} data-closing={state} className={cn('drawer absolute inset-y-0 right-0 flex w-full flex-col bg-raised shadow-dialog outline-none', widths[width])}>
        <header className="flex h-14 shrink-0 items-center gap-1 border-b border-line pl-5 pr-3">
          <h2 id={id} className="min-w-0 flex-1 truncate text-md font-semibold">{title}</h2>
          {actions}
          <IconButton icon={X} label="Close" onClick={onClose} />
        </header>
        <div ref={bodyRef} className="scroll-calm min-h-0 flex-1 overflow-y-auto">{children}</div>
        {footer && <footer className="pb-safe flex shrink-0 items-center justify-end gap-2 border-t border-line px-5 pt-3 [--pb:12px]">{footer}</footer>}
      </div>
    </div>
  )
}
