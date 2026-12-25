import { useCallback, useEffect, useRef, useState } from 'react'

// What was loaded last, so going back to a list shows it at once while a fresh copy is on its way.
const kept = new Map()
const age = new Map()

/** Called on sign-out: nothing of one person may be shown to the next. */
export const forgetAll = () => { kept.clear(); age.clear() }
/** After a change elsewhere: the next visit waits for fresh data instead of showing the old. */
export const forget = start => { for (const k of kept.keys()) if (k.startsWith(start)) { kept.delete(k); age.delete(k) } }

/** Something changed the data behind the back of the open page, such as the assistant: everything on screen loads again. */
export const everythingChanged = () => { forgetAll(); dispatchEvent(new Event('weddzpm:changed')) }

/**
 * const { data, error, loading, reload, set } = useLoad('invoices', listInvoices)
 * loading: nothing to show yet. A failed refresh keeps the old data and reports the error.
 * It also refreshes by itself when the window comes back after a minute.
 */
export function useLoad(key, load) {
  const [state, setState] = useState({ key, data: kept.get(key), error: null })
  const fn = useRef(load)
  fn.current = load
  const turn = useRef(0)

  const reload = useCallback(async () => {
    const mine = ++turn.current
    try {
      const data = await fn.current()
      kept.set(key, data); age.set(key, Date.now())
      if (mine === turn.current) setState({ key, data, error: null })
      return data
    } catch (error) {
      if (mine === turn.current) setState({ key, data: kept.get(key), error })
    }
  }, [key])

  useEffect(() => {
    reload()
    const back = () => { if (!document.hidden && Date.now() - (age.get(key) ?? 0) > 60_000) reload() }
    document.addEventListener('visibilitychange', back)
    addEventListener('weddzpm:changed', reload)
    return () => { turn.current++; document.removeEventListener('visibilitychange', back); removeEventListener('weddzpm:changed', reload) }
  }, [key, reload])

  /** Shows a change at once, before the server has answered. */
  const set = useCallback(change => {
    turn.current++
    setState(s => { const data = typeof change === 'function' ? change(s.data) : change; kept.set(key, data); return { ...s, key, data } })
  }, [key])

  const now = state.key === key ? state : { data: kept.get(key), error: null }
  return { data: now.data, error: now.error, loading: now.data === undefined && !now.error, reload, set }
}
