import { useEffect, useRef, useState } from 'react'

/**
 * Keeps something on the page while it closes. Returns [show, closing, content]:
 * content is what was last given while open, so a dialog does not change its words on the way out.
 */
export function usePresence(open, content, ms = 220) {
  const [show, setShow] = useState(open)
  const last = useRef(content)
  if (open) last.current = content
  if (open && !show) setShow(true)
  useEffect(() => {
    if (open || !show) return
    const t = setTimeout(() => setShow(false), ms)
    return () => clearTimeout(t)
  }, [open, show, ms])
  return [open || show, !open, last.current]
}
