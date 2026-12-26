import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { cn } from '@/lib/cn'
import { StatusMark } from '@/components/ui/Status'
import { IconButton } from '@/components/ui/Button'

const ToastContext = createContext(null)
const looks = { success: ['done', 'good'], error: ['late', 'bad'], warning: ['late', 'warn'], info: ['open', 'blue'] }

/**
 * Short messages after something happened. Errors stay longer, and nothing leaves while the mouse is on it.
 * Bottom left, because the buttons of dialogs and drawers are at the bottom right.
 */
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const next = useRef(0)

  const dismiss = useCallback(id => {
    setToasts(all => all.map(t => t.id === id ? { ...t, closing: true } : t))
    setTimeout(() => setToasts(all => all.filter(t => t.id !== id)), 160)
  }, [])

  // The same object for the life of the app: pages may list `toast` in an effect without running it again.
  const api = useMemo(() => {
    const show = toast => {
      const id = ++next.current
      const item = { type: 'info', ...toast, id }
      item.duration ??= item.type === 'error' || item.action ? 9000 : 4500
      // The newest "saved" takes the place of the one before, and the same words never stand there twice.
      setToasts(all => [...all.filter(t => t.message !== item.message && (t.type !== 'success' || t.action)), item].slice(-3))
      return id
    }
    const of = type => (message, more) => show({ ...more, type, message })
    return { show, dismiss, success: of('success'), error: of('error'), info: of('info'), warning: of('warning') }
  }, [dismiss])

  return (
    <ToastContext.Provider value={api}>
      {children}
      {createPortal(
        <div data-layer="" role="region" aria-label="Messages" className="no-print pointer-events-none fixed inset-x-3 bottom-[calc(84px+env(safe-area-inset-bottom))] z-toast flex flex-col items-center gap-2 md:inset-x-auto md:bottom-5 md:left-5 md:items-start">
          <div aria-live="polite" className="contents">{toasts.filter(t => t.type !== 'error').map(t => <Toast key={t.id} toast={t} dismiss={dismiss} />)}</div>
          <div aria-live="assertive" className="contents">{toasts.filter(t => t.type === 'error').map(t => <Toast key={t.id} toast={t} dismiss={dismiss} />)}</div>
        </div>, document.body)}
    </ToastContext.Provider>
  )
}

function Toast({ toast, dismiss }) {
  const [held, setHeld] = useState(false)
  const [mark, tone] = looks[toast.type] ?? looks.info
  useEffect(() => {
    if (held || !(toast.duration > 0)) return
    const t = setTimeout(() => dismiss(toast.id), toast.duration)
    return () => clearTimeout(t)
  }, [held, toast.duration, toast.id, dismiss])
  return (
    <div
      data-closing={toast.closing ? '' : undefined} onPointerEnter={() => setHeld(true)} onPointerLeave={() => setHeld(false)}
      className={cn('toast pointer-events-auto flex w-full max-w-[400px] items-start gap-2.5 rounded-lg bg-raised py-2 pl-3.5 pr-1.5 shadow-pop md:w-auto md:min-w-[260px]')}
    >
      <StatusMark mark={mark} tone={tone} className="mt-[9px]" />
      <p className="min-w-0 flex-1 py-1.5">{toast.message}</p>
      {toast.action && <button type="button" className="btn h-8 px-2 font-semibold text-link hover:bg-accent-soft" onClick={() => { toast.action.onClick(); dismiss(toast.id) }}>{toast.action.label}</button>}
      <IconButton icon={X} label="Dismiss" onClick={() => dismiss(toast.id)} />
    </div>
  )
}

export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used within ToastProvider')
  return ctx
}
