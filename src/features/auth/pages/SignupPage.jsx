import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import Input from '@/components/ui/Input'
import Button from '@/components/ui/Button'
import { useAuth } from '@/context/AuthContext'
import { useToast } from '@/context/ToastContext'
import { sayAuth } from '@/lib/errors'
import { useTitle } from '@/hooks/usePage'
import AuthLayout, { FormNote, inlineLink } from './AuthLayout'

/**
 * Only for the very first account of a new installation: that person becomes super admin (a database trigger does it).
 * Afterwards sign-ups are switched off in Supabase and people are added under Team members, so nothing links here.
 */
export default function SignupPage() {
  const { signUp, signIn, isAuthed, loading } = useAuth()
  const navigate = useNavigate(), toast = useToast()
  const [form, setForm] = useState({ fullName: '', email: '', password: '', confirm: '' })
  const [busy, setBusy] = useState(false)
  const [errors, setErrors] = useState({})
  const field = name => ({ value: form[name], error: errors[name], onChange: e => { setForm(f => ({ ...f, [name]: e.target.value })); setErrors({}) } })
  useTitle('First account')

  if (!loading && isAuthed) return <Navigate to="/" replace />

  async function submit(e) {
    e.preventDefault()
    const wrong = {
      fullName: form.fullName.trim() ? '' : 'Type your name.', email: form.email.trim() ? '' : 'Type your email address.',
      password: form.password.length < 8 ? 'Use at least 8 characters.' : '', confirm: form.password === form.confirm ? '' : 'The two passwords are not the same.'
    }
    setErrors(wrong)
    if (Object.values(wrong).some(Boolean)) return
    setBusy(true)
    try {
      await signUp(form.email.trim(), form.password, form.fullName.trim())
      try { await signIn(form.email.trim(), form.password); navigate('/', { replace: true }) }
      catch { toast.info('Open the link in the email we sent you, then sign in.'); navigate('/login') }
    } catch (err) { setErrors({ form: sayAuth(err) }) }
    finally { setBusy(false) }
  }

  return (
    <AuthLayout title="Create the first account" subtitle="It belongs to the person who looks after this system." footer={<>Already have an account? <Link to="/login" className={inlineLink}>Sign in</Link></>}>
      <form onSubmit={submit} noValidate className="space-y-4">
        <FormNote>{errors.form}</FormNote>
        <Input label="Full name" autoComplete="name" autoFocus {...field('fullName')} />
        <Input label="Email" type="email" autoComplete="username" spellCheck={false} {...field('email')} />
        <Input label="Password" type="password" autoComplete="new-password" hint="At least 8 characters." {...field('password')} />
        <Input label="The same again" type="password" autoComplete="new-password" {...field('confirm')} />
        <Button type="submit" loading={busy} className="w-full" size="lg">Create account</Button>
      </form>
    </AuthLayout>
  )
}
