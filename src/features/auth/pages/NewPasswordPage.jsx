import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Input from '@/components/ui/Input'
import Button from '@/components/ui/Button'
import { useAuth } from '@/context/AuthContext'
import { useToast } from '@/context/ToastContext'
import { sayAuth } from '@/lib/errors'
import { useTitle } from '@/hooks/usePage'
import AuthLayout, { FormNote } from './AuthLayout'

/** Where the link in the "reset password" email leads. */
export default function NewPasswordPage() {
  const { setPassword, signOut, user } = useAuth()
  const navigate = useNavigate(), toast = useToast()
  const [first, setFirst] = useState('')
  const [again, setAgain] = useState('')
  const [busy, setBusy] = useState(false)
  const [errors, setErrors] = useState({})
  useTitle('New password')

  async function submit(e) {
    e.preventDefault()
    const wrong = { first: first.length < 8 ? 'Use at least 8 characters.' : '', again: first === again ? '' : 'The two passwords are not the same.' }
    setErrors(wrong)
    if (wrong.first || wrong.again) return
    setBusy(true)
    try {
      await setPassword(first)
      toast.success('Your new password is saved.')
      navigate('/', { replace: true })
    } catch (err) { setErrors({ form: sayAuth(err) }) }
    finally { setBusy(false) }
  }

  return (
    <AuthLayout title="Choose a new password" subtitle={user?.email ? `For ${user.email}` : undefined} footer={<button type="button" className="rounded text-soft underline underline-offset-4 hover:text-ink" onClick={signOut}>Cancel and sign out</button>}>
      <form onSubmit={submit} noValidate className="space-y-4">
        <FormNote>{errors.form}</FormNote>
        <input type="email" name="email" autoComplete="username" value={user?.email ?? ''} readOnly hidden />
        <Input label="New password" type="password" autoComplete="new-password" autoFocus value={first} onChange={e => { setFirst(e.target.value); setErrors({}) }} error={errors.first} hint="At least 8 characters." />
        <Input label="The same again" type="password" autoComplete="new-password" value={again} onChange={e => { setAgain(e.target.value); setErrors({}) }} error={errors.again} />
        <Button type="submit" loading={busy} className="w-full" size="lg">Save password</Button>
      </form>
    </AuthLayout>
  )
}
