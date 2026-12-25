import { useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'

/** Opens a page's "add" form when the address ends in ?new=1 (from the dashboard and the search), then tidies the address. */
export function useNewParam(open) {
  const [params, setParams] = useSearchParams()
  const asked = params.has('new')
  useEffect(() => {
    if (!asked) return
    open()
    setParams(p => { const q = new URLSearchParams(p); q.delete('new'); return q }, { replace: true })
  }, [asked]) // eslint-disable-line react-hooks/exhaustive-deps
}
