import CheckBox from '@/components/ui/Check'
import FormModal from '@/components/ui/FormModal'
import Input from '@/components/ui/Input'
import { useForm } from '@/hooks/useForm'
import { useAuth } from '@/context/AuthContext'
import { useToast } from '@/context/ToastContext'
import { updateProfile } from '../api'
import RoleChoice from './RoleChoice'

export default function EditTeamMemberModal({ member, onClose, onSaved }) {
  const { user } = useAuth()
  const toast = useToast()
  const me = user?.id === member?.id
  const f = useForm(!!member, () => ({ full_name: member?.full_name ?? '', role: member?.role ?? 'member', active: member?.active ?? true }))
  const save = () => f.submit(v => ({ full_name: !v.full_name.trim() && 'Type the name.' }), async v => {
    // Nobody can lock themselves out: the own role and switch are never sent.
    await updateProfile(member.id, { full_name: v.full_name.trim(), ...(!me && { role: v.role, active: v.active }) })
    toast.success(member.active && !v.active ? `${v.full_name.trim()} is switched off.` : 'Saved.')
    onSaved()
    onClose()
  }, 'It was not saved.')
  return (
    <FormModal open={!!member} onClose={onClose} form={f} onSubmit={save} title="Edit team member" description={member?.email}>
      <Input label="Full name" {...f.field('full_name')} />
      <RoleChoice disabled={me} {...f.field('role')} />
      {me ? <p className="text-sm text-soft">Another super admin can change what you can use.</p>
        : <CheckBox label="Account is on" hint="Switched off, this person sees nothing any more. What they wrote stays." {...f.tick('active')} />}
    </FormModal>
  )
}
