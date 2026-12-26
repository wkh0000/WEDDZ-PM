import { useId } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { cn } from '@/lib/cn'
import { useDialog } from '@/hooks/useDialog'
import { usePresence } from '@/hooks/usePresence'
import { useMedia } from '@/hooks/useMedia'
import { IconButton } from './Button'

const widths = { sm: 'sm:max-w-[420px]', md: 'sm:max-w-[520px]', lg: 'sm:max-w-[720px]', xl: 'sm:max-w-[920px]', full: 'sm:max-w-[1120px]' }

/**
 * A question or a form over the page. On a phone it comes up from the bottom. Escape and a press outside close it,
 * unless closeOnBackdrop is off (forms with typed text), then only Escape, Cancel and the cross do.
 */
export default function Modal({ open, onClose, ...rest }) {
  const [show, closing, content] = usePresence(open, rest)
  return show ? createPortal(<Dialog open={open} closing={closing} onClose={onClose} {...content} />, document.body) : null
}

function Dialog({ open, closing, onClose, title, description, children, footer, width = 'md', closeOnBackdrop = true, role = 'dialog' }) {
  const ref = useDialog(open, onClose)
  const id = useId()
  const phone = useMedia('(max-width: 639px)')
  const state = closing ? '' : undefined
  return (
    <div className="fixed inset-0 z-dialog flex items-end justify-center sm:items-center sm:p-6">
      <div className="shade absolute inset-0" data-closing={state} onClick={() => closeOnBackdrop && onClose?.()} />
      <div
        ref={ref} role={role} aria-modal="true" aria-labelledby={title ? id : undefined} aria-describedby={description ? `${id}-d` : undefined} tabIndex={-1} data-closing={state}
        className={cn(phone ? 'sheet' : 'dialog', 'relative flex max-h-[calc(100dvh-20px)] w-full flex-col rounded-t-xl bg-raised shadow-dialog outline-none sm:max-h-[calc(100dvh-48px)] sm:rounded-xl', widths[width])}
      >
        {title && (
          <header className="flex shrink-0 items-start gap-3 px-5 pb-3 pt-4 sm:px-6 sm:pt-5">
            <div className="min-w-0 flex-1">
              <h2 id={id} className="text-lg font-semibold">{title}</h2>
              {description && <p id={`${id}-d`} className="mt-1 text-soft">{description}</p>}
            </div>
            {onClose && <IconButton icon={X} label="Close" onClick={onClose} className="-mr-2 -mt-1 [@media(pointer:coarse)]:-mt-2.5" />}
          </header>
        )}
        {children && <div className="scroll-calm min-h-0 flex-1 overflow-y-auto px-5 pb-5 pt-1 sm:px-6">{children}</div>}
        {footer && (
          <footer className="pb-safe flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-line px-5 pt-3 [--pb:12px] max-sm:[&>.btn]:flex-1 sm:px-6">
            {footer}
          </footer>
        )}
      </div>
    </div>
  )
}
