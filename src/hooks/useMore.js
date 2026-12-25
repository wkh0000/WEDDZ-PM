import { useEffect, useState } from 'react'

/** Shows a long list piece by piece, so that phones stay quick. Starts over when `reset` changes. */
export function useMore(list, reset = '', step = 100) {
  const [n, setN] = useState(step)
  useEffect(() => setN(step), [reset, step])
  return { shown: list.slice(0, n), left: Math.max(0, list.length - n), more: () => setN(x => x + step) }
}
