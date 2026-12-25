import { cloneElement, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { MoreHorizontal } from 'lucide-react'
import { cn } from '@/lib/cn'
import { usePresence } from '@/hooks/usePresence'
import { IconButton } from './Button'

/**
 * A list of actions that grows out of its button. Arrow keys move, a letter jumps, Escape closes.
 * items: { label, icon, onClick | to, danger, disabled, checked, note, keep } | { separator } | { heading }
 * With `keep` the menu stays open, to tick several. `block` lets the button fill the row, like a field.
 */
export default function DropdownMenu({ trigger, items, align = 'right', width = 208, block = false }) {
  const [open, setOpen] = useState(false)
  const button = useRef(null)
  const close = back => { setOpen(false); if (back) button.current?.querySelector('button, a, [tabindex]')?.focus() }
  return (
    <>
      <span ref={button} className={block ? 'flex min-w-0' : 'inline-flex min-w-0'} onKeyDown={e => { if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); setOpen(true) } }}>
        {cloneElement(trigger, { 'aria-haspopup': 'menu', 'aria-expanded': open, onClick: e => { e.stopPropagation(); setOpen(o => !o) } })}
      </span>
      <Layer open={open} button={button} items={items} align={align} width={width} close={close} />
    </>
  )
}

/** The three dots at the end of a row. `label` says whose actions they are: "Actions for INV-0014". */
export function RowMenu({ label = 'More actions', items }) {
  const shown = items.filter(Boolean)
  return shown.length ? <DropdownMenu items={shown} trigger={<IconButton icon={MoreHorizontal} label={label} />} /> : null
}

const Tick = ({ className }) => <svg viewBox="0 0 14 14" className={className} aria-hidden="true"><path d="m2.5 7.5 3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2" /></svg>

function Layer({ open, ...props }) {
  const [show, closing, content] = usePresence(open, props, 110)
  return show ? createPortal(<Menu {...content} close={props.close} closing={closing} />, document.body) : null
}

function Menu({ button, items, align, width, close, closing }) {
  const ref = useRef(null)
  const navigate = useNavigate()
  const [pos, setPos] = useState(null)
  const shown = items.filter(Boolean)
  const lines = () => [...ref.current.querySelectorAll('[role^="menuitem"]:not(:disabled)')]

  useLayoutEffect(() => {
    const r = button.current.getBoundingClientRect(), h = ref.current.offsetHeight
    const below = r.bottom + 6 + h <= innerHeight - 8 || r.top < h + 14
    const left = Math.max(8, Math.min(align === 'right' ? r.right - width : r.left, innerWidth - width - 8))
    setPos({ left, top: Math.max(8, below ? r.bottom + 6 : r.top - 6 - h), '--ox': `${r.left + r.width / 2 - left}px`, '--oy': below ? '0px' : '100%' })
  }, [button, align, width])
  useEffect(() => { if (pos) lines()[0]?.focus({ preventScroll: true }) }, [pos])
  useEffect(() => {
    const away = e => { if (!ref.current?.contains(e.target) && !(e.type === 'pointerdown' && button.current?.contains(e.target))) close() }
    document.addEventListener('pointerdown', away); addEventListener('scroll', away, true); addEventListener('resize', away)
    return () => { document.removeEventListener('pointerdown', away); removeEventListener('scroll', away, true); removeEventListener('resize', away) }
  }) // the newest `close` each time

  function key(e) {
    const all = lines(), i = all.indexOf(document.activeElement)
    const to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: all.length - 1 }[e.key]
    if (to !== undefined) { e.preventDefault(); all.at(to % all.length)?.focus() }
    else if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); e.stopPropagation(); close(true) }
    else if (/^[a-z]$/i.test(e.key) && !e.metaKey && !e.ctrlKey) {
      const next = [...all.slice(i + 1), ...all.slice(0, i + 1)].find(el => el.textContent.trim().toLowerCase().startsWith(e.key.toLowerCase()))
      next?.focus()
    }
  }
  return (
    <div
      ref={ref} data-layer="" role="menu" onKeyDown={key} data-closing={closing ? '' : undefined}
      className="menu scroll-calm fixed z-menu max-h-[calc(100dvh-16px)] overflow-y-auto rounded-lg bg-raised p-1 shadow-pop" style={{ width, ...(pos ?? { visibility: 'hidden' }) }}
    >
      {shown.map((item, i) => item.separator ? <div key={i} role="separator" className="mx-2 my-1 border-t border-line" />
        : item.heading ? <div key={i} className="px-2.5 pb-1 pt-2 text-xs text-soft">{item.heading}</div>
        : (
          <button
            key={i} type="button" tabIndex={-1} disabled={item.disabled} role={item.checked === undefined ? 'menuitem' : item.keep ? 'menuitemcheckbox' : 'menuitemradio'} aria-checked={item.checked}
            onClick={e => { e.stopPropagation(); if (!item.keep) close(true); item.to ? navigate(item.to) : item.onClick?.() }}
            onPointerMove={e => { if (e.pointerType === 'mouse' && document.activeElement !== e.currentTarget) e.currentTarget.focus({ preventScroll: true }) }}
            className={cn('flex min-h-9 w-full items-center gap-2.5 rounded px-2.5 py-1.5 text-left outline-none disabled:cursor-not-allowed disabled:opacity-50 [@media(pointer:coarse)]:min-h-11', item.danger ? 'text-bad focus:bg-bad-soft' : 'focus:bg-well')}
          >
            {item.keep && <span aria-hidden="true" className={cn('inline-grid h-4 w-4 shrink-0 place-content-center rounded-sm border', item.checked ? 'border-accent bg-accent text-accent-ink' : 'border-edge')}>{item.checked && <Tick className="h-3 w-3" />}</span>}
            {item.picture}
            {item.icon && <item.icon className={cn('h-4 w-4 shrink-0', !item.danger && 'text-soft')} aria-hidden="true" />}
            <span className="min-w-0 flex-1">{item.label}{item.note && <span className="block text-sm text-soft">{item.note}</span>}</span>
            {item.checked && !item.keep && <Tick className="h-3.5 w-3.5 text-link" />}
          </button>
        ))}
    </div>
  )
}
