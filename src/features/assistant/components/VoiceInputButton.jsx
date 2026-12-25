import { useEffect } from 'react'
import { Mic, Square } from 'lucide-react'
import { cn } from '@/lib/cn'
import { useSpeechRecognition } from '../hooks/useSpeechRecognition'

const PROBLEMS = {
  'not-allowed': 'The microphone is blocked. Allow it for this page in the browser’s address bar.',
  'service-not-allowed': 'The microphone is blocked. Allow it for this page in the browser’s address bar.',
  'audio-capture': 'No microphone was found.',
  network: 'Speaking needs the internet. Check the connection.'
}

/** Say it instead of typing it. The words land in the text box. Not shown in browsers that cannot do it. */
export default function VoiceInputButton({ onTranscript, onError, disabled }) {
  const { supported, listening, error, start, stop } = useSpeechRecognition()
  // Once per problem. Silence and stopping are not problems.
  useEffect(() => { if (error && !['no-speech', 'aborted'].includes(error.code)) onError?.(PROBLEMS[error.code] ?? 'The microphone did not work. Type it instead.') }, [error]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!supported) return null
  return (
    <button
      type="button" disabled={disabled} aria-pressed={listening} aria-label={listening ? 'Stop listening' : 'Speak'} title={listening ? 'Stop listening' : 'Speak'}
      onClick={() => listening ? stop() : start({ onFinal: onTranscript })}
      className={cn('btn btn-icon h-9 w-9', listening ? 'bg-bad-fill text-white' : 'text-soft hover:bg-well hover:text-ink')}
    >
      {listening ? <Square className="h-3.5 w-3.5 fill-current" /> : <Mic className="h-4 w-4" />}
    </button>
  )
}
