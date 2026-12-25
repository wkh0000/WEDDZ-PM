import { useCallback, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'

/** The words in the browser tab. */
export function useTitle(title) {
  useEffect(() => { document.title = title ? `${title} · WEDDZ PM` : 'WEDDZ PM' }, [title])
}

/** A filter that lives in the address, so it survives Back, a refresh and a shared link. */
export function useUrlState(name, fallback = '') {
  const [params, setParams] = useSearchParams()
  const value = params.get(name) ?? fallback
  const set = useCallback(next => {
    setParams(p => {
      const q = new URLSearchParams(p)
      if (next === fallback || next === '' || next == null) q.delete(name)
      else q.set(name, next)
      return q
    }, { replace: true, preventScrollReset: true })
  }, [name, fallback, setParams])
  return [value, set]
}
