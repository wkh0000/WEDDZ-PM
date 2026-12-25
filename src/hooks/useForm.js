import { useEffect, useRef, useState } from 'react'
import { say } from '@/lib/errors'

/**
 * The state of a form in a dialog. `start()` gives the first values each time it opens.
 *   <Input label="Name" {...f.field('name')} />
 *   f.submit(v => ({ name: !v.name.trim() && 'Type a name.' }), async v => { … }, 'The customer was not saved.')
 * A mistake is shown at its field and gets the cursor; when saving fails, the reason stays and so does all that was typed.
 */
export function useForm(open, start) {
  const [form, setForm] = useState(start)
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const first = useRef(form), ref = useRef(null), was = useRef(false)

  // While rendering, not in an effect: the dialog never shows the values of the last time.
  if (open !== was.current) {
    was.current = open
    if (open) { first.current = start(); setForm(first.current); setErrors({}); setBusy(false) }
  }

  function set(patch) {
    setForm(f => ({ ...f, ...(typeof patch === 'function' ? patch(f) : patch) }))
    setErrors(e => (Object.keys(e).length ? {} : e))
  }
  const field = name => ({ name, value: form[name] ?? '', error: errors[name] || undefined, onChange: e => set({ [name]: e.target.value }) })
  const tick = name => ({ name, checked: !!form[name], onChange: e => set({ [name]: e.target.checked }) })

  async function submit(check, save, failed) {
    if (busy) return
    const wrong = Object.fromEntries(Object.entries(check?.(form) ?? {}).filter(([, v]) => v))
    setErrors(wrong)
    if (Object.keys(wrong).length) {
      requestAnimationFrame(() => ref.current?.querySelector('[aria-invalid="true"], [role="alert"]')?.focus())
      return
    }
    setBusy(true)
    try { await save(form) }
    catch (err) { setErrors({ form: say(err, failed) }); ref.current?.parentElement?.scrollTo({ top: 0 }) }
    finally { setBusy(false) }
  }

  return { form, set, field, tick, errors, setErrors, busy, submit, ref, dirty: JSON.stringify(form) !== JSON.stringify(first.current) }
}

/** "" and spaces become null, so that the database knows a value is missing. */
export const orNull = v => (typeof v === 'string' ? v.trim() : v) || null
