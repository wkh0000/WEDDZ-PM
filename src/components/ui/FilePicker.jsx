import { useId, useRef, useState } from 'react'
import { Paperclip, X } from 'lucide-react'
import { cn } from '@/lib/cn'
import { formatBytes } from '@/lib/format'
import { IconButton } from './Button'

/** Choose a file or drop one here. onPick gets the file, or null when it is taken away. */
export default function FilePicker({ label, file, onPick, accept, maxMb = 10, hint, error, onProblem, optional }) {
  const input = useRef(null), id = useId()
  const [over, setOver] = useState(false)
  const [wrong, setWrong] = useState('')
  const note = error || wrong
  function take(f) {
    setWrong('')
    if (!f) return
    if (f.size > maxMb * 1024 * 1024) { const m = `“${f.name}” is ${formatBytes(f.size)}. The most is ${maxMb} MB.`; setWrong(m); onProblem?.(m); return }
    if (!f.size) { setWrong('This file is empty.'); return }
    onPick(f)
  }
  return (
    <div>
      {label && <label htmlFor={id} className="mb-1 block text-sm font-medium">{label}{optional && <span className="font-normal text-soft"> (optional)</span>}</label>}
      <div
        onDragOver={e => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)} onDrop={e => { e.preventDefault(); setOver(false); take(e.dataTransfer.files[0]) }}
        className={cn('flex min-h-11 items-center gap-2 rounded border border-dashed px-3 py-1.5', over ? 'border-accent bg-accent-soft' : note ? 'border-bad' : 'border-edge')}
      >
        <Paperclip className="h-4 w-4 shrink-0 text-soft" aria-hidden="true" />
        {file
          ? <><span className="min-w-0 flex-1 truncate">{file.name} <span className="text-soft">{formatBytes(file.size)}</span></span><IconButton icon={X} label={`Take ${file.name} away`} onClick={() => { onPick(null); setWrong('') }} /></>
          : <span className="min-w-0 flex-1 text-soft"><button type="button" className="rounded font-medium text-link hover:underline" onClick={() => input.current.click()}>Choose a file</button><span className="[@media(pointer:coarse)]:hidden"> or drop it here</span></span>}
        <input ref={input} id={id} type="file" accept={accept} className="sr-only" tabIndex={-1} aria-describedby={`${id}-n`} onChange={e => { take(e.target.files[0]); e.target.value = '' }} />
      </div>
      <p id={`${id}-n`} role={note ? 'alert' : undefined} className={cn('mt-1 text-sm', note ? 'text-bad' : 'text-soft')}>{note || hint || `Up to ${maxMb} MB.`}</p>
    </div>
  )
}
