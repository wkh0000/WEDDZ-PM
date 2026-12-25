import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import Input from '@/components/ui/Input'
import Button from '@/components/ui/Button'
import { useAuth } from '@/context/AuthContext'
import { sayAuth } from '@/lib/errors'
import { useTitle } from '@/hooks/usePage'
import AuthLayout, { FormNote, inlineLink } from './AuthLayout'

export default function ForgotPasswordPage() {
  const { sendPasswordReset } = useAuth()
  const [email, setEmail] = useState(useLocation().state?.email ?? '')
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState({})
  useTitle('Reset password')

  async function submit(e) {
    e.preventDefault()
    if (!email.trim()) return setError({ email: 'Type the email address you sign in with.' })
    setBusy(true)
    try { await sendPasswordReset(email.trim()); setSent(true) }
    catch (err) { setError({ form: sayAuth(err) }) }
    finally { setBusy(false) }
  }

  return (
    <AuthLayout
      title={sent ? 'Check your email' : 'Reset your password'}
      subtitle={sent ? undefined : 'We send you a link. It opens a page where you choose a new password.'}
      footer={<Link to="/login" className={inlineLink}>Back to sign in</Link>}
    >
      {sent ? (
        <div role="status" className="space-y-4">
          <p>If <strong className="font-semibold">{email.trim()}</strong> has an account here, the link is on its way. It works once, for one hour.</p>
          <p className="text-soft">Nothing after a few minutes? Look in the spam folder, or try again.</p>
          <Button variant="subtle" className="w-full" onClick={() => setSent(false)}>Send it again</Button>
        </div>
      ) : (
        <form onSubmit={submit} noValidate className="space-y-4">
          <FormNote>{error.form}</FormNote>
          <Input label="Email" name="email" type="email" autoComplete="username" spellCheck={false} autoCapitalize="none" autoFocus value={email} onChange={e => { setEmail(e.target.value); setError({}) }} error={error.email} />
          <Button type="submit" loading={busy} className="w-full" size="lg">Send the link</Button>
        </form>
      )}
    </AuthLayout>
  )
}
