import { useEffect, useRef } from 'react'

// Everything that lies over the page: the last one opened has the keyboard, the rest is out of reach.
const stack = []
const FOCUSABLE = 'a[href], button:not(:disabled), input:not(:disabled):not([type=hidden]), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])'

function settle() {
  const root = document.documentElement
  document.getElementById('root').inert = stack.length > 0
  stack.forEach((d, i) => { if (d.box) d.box.inert = i < stack.length - 1 })
  const gap = innerWidth - root.clientWidth
  if (stack.length && root.style.overflow !== 'hidden') { root.style.overflow = 'hidden'; if (gap > 0) document.body.style.paddingRight = `${gap}px` }
  if (!stack.length) { root.style.overflow = ''; document.body.style.paddingRight = '' }
}

document.addEventListener('keydown', e => {
  const top = stack[stack.length - 1]
  if (!top || e.defaultPrevented) return
  if (e.key === 'Escape') { e.preventDefault(); top.close.current?.() }
  if (e.key !== 'Tab' || document.activeElement?.closest('[data-layer]')) return
  const all = [...top.box.querySelectorAll(FOCUSABLE)].filter(el => el.getClientRects().length)
  if (!all.length) { e.preventDefault(); return }
  const at = document.activeElement
  if (e.shiftKey ? at === all[0] || !top.box.contains(at) || at === top.box : at === all[all.length - 1] || !top.box.contains(at)) {
    e.preventDefault()
    all[e.shiftKey ? all.length - 1 : 0].focus()
  }
})

/**
 * Back to the button that opened it. When that one goes away, because its row was just deleted,
 * the row that moves up in its place gets the keyboard, or else the page. Without this it would start again at the top.
 */
function handBack(button) {
  if (!button?.isConnected || button === document.body) return
  button.focus({ preventScroll: true })
  const row = button.closest('tr, li, article'), list = row?.parentElement, at = row ? [...list.children].indexOf(row) : -1
  const watch = new MutationObserver(() => {
    if (button.isConnected) return
    watch.disconnect()
    if (document.activeElement && document.activeElement !== document.body) return
    const next = list?.isConnected && list.children[Math.min(at, list.children.length - 1)]
    ;((next && ([...next.querySelectorAll('[aria-haspopup]')].at(-1) ?? next.querySelector(FOCUSABLE))) || document.getElementById('main'))?.focus({ preventScroll: true })
  })
  watch.observe(document.getElementById('root'), { childList: true, subtree: true })
  setTimeout(() => watch.disconnect(), 4000)
}

/**
 * Gives a dialog the keyboard while it is open and hands it back afterwards. Escape closes the top one.
 * Focus goes to [data-autofocus], else to the first field: only with a mouse, so that no keyboard jumps up on phones,
 * and not with `field: false`, for things that are read first.
 */
export function useDialog(open, onClose, { field: toField = true } = {}) {
  const ref = useRef(null)
  const close = useRef(onClose)
  close.current = onClose
  useEffect(() => {
    if (!open) return
    const before = document.activeElement
    const me = { box: ref.current, close }
    stack.push(me)
    settle()
    const field = toField && matchMedia('(pointer: fine)').matches && me.box.querySelector('input:not(:disabled):not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=file]), textarea:not(:disabled), select:not(:disabled)')
    ;(me.box.querySelector('[data-autofocus]') || field || me.box).focus({ preventScroll: true })
    return () => {
      stack.splice(stack.indexOf(me), 1)
      settle()
      handBack(before)
    }
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  return ref
}
