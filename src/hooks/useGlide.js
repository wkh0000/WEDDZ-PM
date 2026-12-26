import { useLayoutEffect, useRef } from 'react'

/** Keeps a .glide marker under the chosen item of a row. Put `ref` on the row; `chosen` finds the item in it. */
export function useGlide(value, chosen) {
  const ref = useRef(null)
  const from = useRef(null)
  useLayoutEffect(() => {
    const row = ref.current
    const mark = row?.querySelector('.glide')
    if (!mark) return
    const place = move => {
      const item = row.querySelector(chosen)
      if (!item) { mark.style.setProperty('--r', '9999px'); return }
      const left = item.offsetLeft - mark.offsetLeft
      mark.dataset.to = move && from.current !== null ? (left > from.current ? 'right' : 'left') : ''
      mark.style.setProperty('--l', `${left}px`)
      mark.style.setProperty('--r', `${mark.offsetWidth - left - item.offsetWidth}px`)
      // A row that is longer than the screen follows the choice and puts it in the middle.
      const box = row.parentElement
      if (move && box.scrollWidth > box.clientWidth) {
        const still = from.current === null || matchMedia('(prefers-reduced-motion: reduce)').matches
        box.scrollTo({ left: item.offsetLeft - (box.clientWidth - item.offsetWidth) / 2, behavior: still ? 'auto' : 'smooth' })
      }
      from.current = left
    }
    place(true)
    const size = new ResizeObserver(() => place(false))
    size.observe(row)
    return () => size.disconnect()
  }, [value, chosen])
  return ref
}
