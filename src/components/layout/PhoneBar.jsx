import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { Menu, X } from 'lucide-react'
import { cn } from '@/lib/cn'
import { useDialog } from '@/hooks/useDialog'
import { useGlide } from '@/hooks/useGlide'
import { usePresence } from '@/hooks/usePresence'
import { IconButton } from '@/components/ui/Button'

const here = (item, path) => item.end ? path === item.to : path === item.to || path.startsWith(`${item.to}/`)

/** The band again at the foot of a phone. The red rule marks where you are and slides to where you go. */
export default function PhoneBar({ places, groups }) {
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  const at = places.find(p => here(p, pathname))?.to ?? 'menu'
  const row = useGlide(at, '[aria-current="page"]')
  useEffect(() => setOpen(false), [pathname])
  const item = 'relative flex min-w-0 flex-1 flex-col items-center justify-center gap-1 text-[11px] leading-none transition-colors'
  return (
    <>
      <nav aria-label="Main" className="no-print on-band fixed inset-x-0 bottom-0 z-bar border-t border-band-edge bg-band text-band-soft md:hidden">
        <div className="pb-safe px-safe">
          <div ref={row} className="relative flex h-[60px]">
            <span aria-hidden="true" className="glide -top-px left-0 right-0 h-[3px] [--glide-r:0_0_3px_3px] [--glide:rgb(var(--rule))]" />
            {places.map(({ to, label, icon: Icon, end }) => (
              <NavLink key={to} to={to} end={end} className={({ isActive }) => cn(item, isActive && 'font-semibold text-band-ink')}>
                <Icon className="h-[22px] w-[22px]" strokeWidth={1.75} aria-hidden="true" />{label}
              </NavLink>
            ))}
            <button type="button" aria-haspopup="dialog" aria-expanded={open} aria-current={at === 'menu' ? 'page' : undefined} onClick={() => setOpen(true)} className={cn(item, at === 'menu' && 'font-semibold text-band-ink')}>
              <Menu className="h-[22px] w-[22px]" strokeWidth={1.75} aria-hidden="true" />Menu
            </button>
          </div>
        </div>
      </nav>
      <Places open={open} onClose={() => setOpen(false)} groups={groups} pathname={pathname} />
    </>
  )
}

function Places({ open, ...rest }) {
  const [show, closing] = usePresence(open, null, 230)
  return show ? createPortal(<Sheet open={open} closing={closing} {...rest} />, document.body) : null
}

function Sheet({ open, closing, onClose, groups, pathname }) {
  const ref = useDialog(open, onClose)
  const state = closing ? '' : undefined
  return (
    <div className="fixed inset-0 z-dialog flex items-end md:hidden">
      <div className="shade absolute inset-0" data-closing={state} onClick={onClose} />
      <div ref={ref} role="dialog" aria-modal="true" aria-label="All pages" tabIndex={-1} data-closing={state} className="sheet scroll-calm pb-safe relative max-h-[88dvh] w-full overflow-y-auto rounded-t-xl bg-raised px-4 pt-3 shadow-dialog outline-none [--pb:16px]">
        <div className="mb-1 flex items-center justify-between">
          <h2 className="text-lg font-semibold">All pages</h2>
          <IconButton icon={X} label="Close" onClick={onClose} className="-mr-2" />
        </div>
        {groups.map((g, i) => (
          <div key={g.title ?? i} className="mt-3 first-of-type:mt-0">
            {g.title && <h3 className="mb-1 text-sm text-soft">{g.title}</h3>}
            <ul className="grid grid-cols-2 gap-x-3">
              {g.items.map(({ to, label, icon: Icon, end }) => {
                const on = here({ to, end }, pathname)
                return (
                  <li key={to} className="border-t border-line">
                    <Link to={to} aria-current={on ? 'page' : undefined} className={cn('flex min-h-12 items-center gap-3 text-md', on && 'font-semibold')} onClick={onClose}>
                      <Icon className={cn('h-5 w-5 shrink-0', on ? 'text-link' : 'text-soft')} strokeWidth={1.75} aria-hidden="true" />{label}
                    </Link>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </div>
    </div>
  )
}
