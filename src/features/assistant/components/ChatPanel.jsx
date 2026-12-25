import { useEffect, useRef, useState } from 'react'
import { SendHorizontal, Trash2 } from 'lucide-react'
import { IconButton } from '@/components/ui/Button'
import Button from '@/components/ui/Button'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import Drawer from '@/components/ui/Drawer'
import Spinner from '@/components/ui/Spinner'
import { useAuth } from '@/context/AuthContext'
import { useToast } from '@/context/ToastContext'
import { everythingChanged } from '@/hooks/useLoad'
import { say } from '@/lib/errors'
import { cn } from '@/lib/cn'
import { sendChat } from '../api'
import VoiceInputButton from './VoiceInputButton'

const KEEP = 30
const EXAMPLES = ['Which invoices are not paid yet?', 'List the active projects', 'Add an expense: tea, 250 rupees, today', 'How much did we spend on software this month?']

/** Ask in your own words. The conversation is kept on this device, for this person only. */
export default function ChatPanel({ open, onClose }) {
  const { profile } = useAuth()
  const toast = useToast()
  const store = `weddzpm.chat.${profile.id}`
  const [messages, setMessages] = useState(() => {
    localStorage.removeItem('weddzpm.chat.history.v1') // older versions kept one conversation for everybody on this computer
    try { return JSON.parse(localStorage.getItem(store) ?? '[]') } catch { return [] }
  })
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [pending, setPending] = useState(null)
  const [clearing, setClearing] = useState(false)
  const body = useRef(null), box = useRef(null)

  useEffect(() => { try { localStorage.setItem(store, JSON.stringify(messages.slice(-KEEP))) } catch { /* the device is full: the talk just is not kept */ } }, [messages, store])
  useEffect(() => { if (open && body.current) body.current.scrollTop = body.current.scrollHeight }, [messages, pending, busy, open])

  async function talk(history, confirmed) {
    setBusy(true)
    try {
      const data = await sendChat(history.filter(m => m.role !== 'error'), confirmed)
      setMessages(all => [...all, { role: 'assistant', content: data.message, actions: data.actions_taken }])
      setPending(data.pending_action ?? null)
      if (data.actions_taken?.length) everythingChanged()
    } catch (e) {
      setMessages(all => [...all, { role: 'error', content: say(e, 'The assistant did not answer.') }])
    } finally { setBusy(false) }
  }
  function send(words) {
    if (!words.trim() || busy) return
    const next = [...messages, { role: 'user', content: words.trim() }]
    setMessages(next); setText(''); setPending(null)
    talk(next)
  }

  return (
    <>
      <Drawer
        open={open} onClose={onClose} title="Ask" width="md" bodyRef={body}
        actions={messages.length > 0 && <IconButton icon={Trash2} label="Clear the conversation" onClick={() => setClearing(true)} />}
        footer={
          <form className="flex w-full items-end gap-2" onSubmit={e => { e.preventDefault(); send(text) }}>
            <VoiceInputButton disabled={busy} onTranscript={t => setText(v => (v.trim() ? `${v.trimEnd()} ` : '') + t)} onError={m => toast.error(m)} />
            <textarea
              ref={box} data-autofocus rows={1} value={text} onChange={e => setText(e.target.value)} aria-label="Your question" placeholder="Type a question…"
              onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(text) } }}
              className="field max-h-32 min-h-9 flex-1 resize-none px-3 py-[7px] [field-sizing:content]"
            />
            <Button type="submit" aria-label="Send" className="btn-icon w-9 px-0" disabled={!text.trim()} loading={busy} leftIcon={<SendHorizontal className="h-4 w-4" />} />
          </form>
        }
      >
        <div className="space-y-4 px-5 py-5">
          {!messages.length && (
            <div>
              <p className="text-soft">Ask about customers, projects, invoices, expenses or tasks. It can also add and change things; before anything important it asks you first.</p>
              <ul className="mt-4 divide-y divide-line border-y border-line">
                {EXAMPLES.map(x => <li key={x}><button type="button" className="w-full rounded py-2.5 text-left text-link hover:underline" onClick={() => send(x)}>{x}</button></li>)}
              </ul>
            </div>
          )}
          <div role="log" aria-label="Conversation" className="space-y-4">
            {messages.map((m, i) => <Message key={i} {...m} />)}
          </div>
          {pending && !busy && (
            <div className="rounded-lg bg-warn-soft p-4">
              <h3 className="font-semibold">Shall I {pending.summary}?</h3>
              <Details args={pending.args} />
              <div className="mt-3 flex gap-2">
                <Button size="sm" onClick={() => { const p = pending; setPending(null); talk(messages, { tool: p.tool, args: p.args }) }}>Yes, do it</Button>
                <Button size="sm" variant="subtle" onClick={() => { setPending(null); setMessages(all => [...all, { role: 'assistant', content: 'All right, nothing was changed.' }]) }}>No</Button>
              </div>
            </div>
          )}
          {busy && <div role="status" className="flex items-center gap-2 text-soft"><Spinner size="sm" label="" />Thinking…</div>}
        </div>
      </Drawer>
      <ConfirmDialog open={clearing} onClose={() => setClearing(false)} title="Clear this conversation?" description="The questions and answers disappear from this device. What the assistant changed stays changed." confirmLabel="Clear" onConfirm={() => { setMessages([]); setPending(null); setClearing(false) }} />
    </>
  )
}

function Message({ role, content, actions }) {
  if (role === 'user') return <div className="ml-10 flex justify-end"><p className="whitespace-pre-wrap rounded-lg bg-accent-soft px-3.5 py-2">{content}</p></div>
  return (
    <div className="mr-6">
      <p className={cn('whitespace-pre-wrap', role === 'error' && 'text-bad')}>{content}</p>
      {actions?.length > 0 && <ul className="mt-1.5 space-y-0.5 text-sm text-soft">{actions.map((a, i) => <li key={i}>Done: {a.summary}</li>)}</ul>}
    </div>
  )
}

/** What will be written, without the technical ids. */
function Details({ args }) {
  const rows = Object.entries(args ?? {}).filter(([k, v]) => v !== null && v !== '' && !/(^|_)id$/.test(k))
  if (!rows.length) return null
  return (
    <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
      {rows.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-soft first-letter:uppercase">{k.replaceAll('_', ' ')}</dt>
          <dd className="break-words">{Array.isArray(v) ? v.map(x => typeof x === 'object' ? Object.values(x).join(', ') : x).join('; ') : typeof v === 'object' ? Object.values(v).join(', ') : String(v)}</dd>
        </div>
      ))}
    </dl>
  )
}
