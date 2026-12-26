import { useCallback, useEffect, useRef } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'

/** The words in the browser tab. */
export function useTitle(title) {
  useEffect(() => { document.title = title ? `${title} · WEDDZ PM` : 'WEDDZ PM' }, [title])
}

/** A filter that lives in the address, so it survives Back, a refresh and a shared link. Several can be set one after the other. */
export function useUrlState(name, fallback = '') {
  const [params, setParams] = useSearchParams()
  const value = params.get(name) ?? fallback
  const set = useCallback(next => {
    // From the address itself: what the router hands over here is still the one from before the last change.
    const q = new URLSearchParams(window.location.search)
    if (next === fallback || next === '' || next == null) q.delete(name)
    else q.set(name, next)
    setParams(q, { replace: true, preventScrollReset: true })
  }, [name, fallback, setParams])
  return [value, set]
}

/**
 * A panel for one thing, kept in the address as ?doc=…: a link can open it, and Back closes it, which is what
 * people press on a phone. const [id, show, hide] = usePanel('doc')
 */
export function usePanel(name) {
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const id = params.get(name), opened = useRef(false)
  useEffect(() => { if (!id) opened.current = false }, [id])
  const show = next => {
    const q = new URLSearchParams(window.location.search), again = q.has(name)
    if (!again) opened.current = true
    q.set(name, next)
    setParams(q, { replace: again, preventScrollReset: true })
  }
  const hide = () => {
    if (opened.current) return navigate(-1)
    const q = new URLSearchParams(window.location.search)
    q.delete(name)
    setParams(q, { replace: true, preventScrollReset: true })
  }
  return [id, show, hide]
}
