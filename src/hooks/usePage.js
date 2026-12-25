import { useCallback, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'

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
