import { useRef, useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import Input from '@/components/ui/Input'
import Button from '@/components/ui/Button'
import { linkProblem, useAuth } from '@/context/AuthContext'
import { sayAuth } from '@/lib/errors'
import { useTitle } from '@/hooks/usePage'
import AuthLayout, { FormNote, inlineLink } from './AuthLayout'

export default function LoginPage() {
  const { signIn, isAuthed, loading } = useAuth()
  const from = useLocation().state?.from || '/'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [errors, setErrors] = useState({ form: linkProblem ? 'That link has expired. Ask for a new one below.' : '' })
  const emailBox = useRef(null), passwordBox = useRef(null)
  useTitle('Sign in')

  if (!loading && isAuthed) return <Navigate to={from} replace />

  async function submit(e) {
    e.preventDefault()
    const missing = { email: email.trim() ? '' : 'Type your email address.', password: password ? '' : 'Type your password.' }
    setErrors(missing)
    if (missing.email) return emailBox.current.focus()
    if (missing.password) return passwordBox.current.focus()
    setBusy(true)
    try { await signIn(email.trim(), password) }
    catch (err) { setErrors({ form: sayAuth(err) }); passwordBox.current.focus() }
    finally { setBusy(false) }
  }

  return (
    <AuthLayout title="Sign in" footer={<>Forgot your password? <Link to="/forgot-password" state={{ email }} className={inlineLink}>Reset it</Link></>}>
      <form onSubmit={submit} noValidate className="space-y-4">
        <FormNote>{errors.form}</FormNote>
        <Input ref={emailBox} label="Email" name="email" type="email" autoComplete="username" spellCheck={false} autoCapitalize="none" autoFocus value={email} onChange={e => { setEmail(e.target.value); setErrors({}) }} error={errors.email} />
        <Input ref={passwordBox} label="Password" name="password" type="password" autoComplete="current-password" value={password} onChange={e => { setPassword(e.target.value); setErrors({}) }} error={errors.password} />
        <Button type="submit" loading={busy} className="w-full" size="lg">Sign in</Button>
      </form>
    </AuthLayout>
  )
}
