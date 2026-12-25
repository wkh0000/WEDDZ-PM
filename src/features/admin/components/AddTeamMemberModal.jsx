import { useState } from 'react'
import { Check, Copy } from 'lucide-react'
import Button from '@/components/ui/Button'
import FormModal from '@/components/ui/FormModal'
import Input from '@/components/ui/Input'
import Modal from '@/components/ui/Modal'
import { useForm } from '@/hooks/useForm'
import { createTeamMember, generateTempPassword, updateProfile } from '../api'
import RoleChoice from './RoleChoice'

/** Makes the login, then shows once what has to be handed over. */
export default function AddTeamMemberModal({ open, onClose, onCreated }) {
  const f = useForm(open, () => ({ email: '', full_name: '', password: generateTempPassword(), role: 'member' }))
  const [made, setMade] = useState(null)
  const [copied, setCopied] = useState(false)
  const save = () => f.submit(
    v => ({
      full_name: !v.full_name.trim() && 'Type the name.', email: !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.email.trim()) && 'Type a complete email address.',
      password: v.password.length < 8 && 'Use at least 8 characters.'
    }),
    async v => {
      const member = { email: v.email.trim(), full_name: v.full_name.trim(), password: v.password }
      // The function on the server may still be the version that knows only two roles. Nobody has the password yet,
      // so an inventory account can be made as a member and switched before it is ever used.
      const user = await createTeamMember({ ...member, role: v.role === 'inventory' ? 'member' : v.role })
      if (v.role === 'inventory') await updateProfile(user.id, { role: 'inventory' })
      onCreated?.()
      onClose()
      setCopied(false)
      setMade(member)
    }, 'The account was not made.')

  const text = made && `WEDDZ PM: ${location.origin}\nEmail: ${made.email}\nPassword: ${made.password}`
  return (
    <>
      <FormModal open={open} onClose={onClose} form={f} onSubmit={save} title="Add a team member" submitLabel="Make the account" width="lg">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Full name" {...f.field('full_name')} />
          <Input label="Email" type="email" spellCheck={false} autoCapitalize="none" {...f.field('email')} />
        </div>
        <RoleChoice {...f.field('role')} />
        <Input label="First password" spellCheck={false} autoCapitalize="none" autoComplete="off" hint="They can change it under My account." {...f.field('password')} />
      </FormModal>
      <Modal
        open={!!made} onClose={() => setMade(null)} closeOnBackdrop={false} width="sm" title={`${made?.full_name} can sign in`} description="Send them this. The password is shown only now."
        footer={<>
          <Button variant="subtle" leftIcon={copied ? <Check className="h-4 w-4 text-good" /> : <Copy className="h-4 w-4" />} onClick={async () => { await navigator.clipboard.writeText(text); setCopied(true) }}>{copied ? 'Copied' : 'Copy'}</Button>
          <Button onClick={() => setMade(null)}>Done</Button>
        </>}
      >
        <pre className="select-text whitespace-pre-wrap break-words rounded bg-side px-4 py-3 font-sans text-base">{text}</pre>
      </Modal>
    </>
  )
}
