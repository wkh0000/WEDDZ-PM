import { useEffect, useRef } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'

const places = new Map()

/**
 * What a browser does by itself between real pages: a new page starts at the top and is read out,
 * and Back returns to where you were, even when the list still has to load.
 */
export function useRouteChange() {
  const { key, pathname } = useLocation()
  const how = useNavigationType()
  const first = useRef(true)

  useEffect(() => {
    history.scrollRestoration = 'manual'
    let frame = 0
    const save = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(() => places.set(key, scrollY)) }
    addEventListener('scroll', save, { passive: true })
    return () => { cancelAnimationFrame(frame); removeEventListener('scroll', save) }
  }, [key])

  useEffect(() => {
    if (first.current) { first.current = false; return }
    if (!document.activeElement?.closest('[role="dialog"]')) document.getElementById('main')?.focus({ preventScroll: true })
    const goal = how === 'POP' ? places.get(key) ?? 0 : 0
    scrollTo(0, goal)
    if (!goal) return
    const until = performance.now() + 2000
    let frame, stop = false
    const quit = () => { stop = true }
    addEventListener('wheel', quit, { once: true, passive: true }); addEventListener('touchstart', quit, { once: true, passive: true })
    const step = () => {
      if (stop || performance.now() > until) return
      scrollTo(0, goal)
      if (Math.abs(scrollY - goal) > 2) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => { cancelAnimationFrame(frame); removeEventListener('wheel', quit); removeEventListener('touchstart', quit) }
  }, [pathname]) // eslint-disable-line react-hooks/exhaustive-deps
}
