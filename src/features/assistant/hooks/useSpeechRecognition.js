import { useCallback, useEffect, useRef, useState } from 'react'

const Recognition = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition)

/** The browser's speech to text. `error` is a new object each time, so the same problem twice is noticed twice. */
export function useSpeechRecognition() {
  const [listening, setListening] = useState(false)
  const [error, setError] = useState(null)
  const now = useRef(null)
  useEffect(() => () => now.current?.abort(), [])

  const start = useCallback(({ lang = navigator.language || 'en-US', onFinal } = {}) => {
    try {
      const r = new Recognition()
      Object.assign(r, { lang, continuous: false, interimResults: false, maxAlternatives: 1 })
      r.onstart = () => { setError(null); setListening(true) }
      r.onerror = e => { setError({ code: e.error }); setListening(false) }
      r.onend = () => setListening(false)
      r.onresult = e => {
        const words = [...e.results].slice(e.resultIndex).filter(x => x.isFinal).map(x => x[0].transcript).join('').trim()
        if (words) onFinal?.(words)
      }
      now.current = r
      r.start()
    } catch { setError({ code: 'failed' }) }
  }, [])
  const stop = useCallback(() => now.current?.stop(), [])
  return { supported: !!Recognition, listening, error, start, stop }
}
