import Check from '@/components/ui/Check'
import FormModal from '@/components/ui/FormModal'
import Input from '@/components/ui/Input'
import Select from '@/components/ui/Select'
import Textarea from '@/components/ui/Textarea'
import { orNull, useForm } from '@/hooks/useForm'
import { useToast } from '@/context/ToastContext'
import { createEmployee, EMPLOYMENT_TYPES, updateEmployee } from '../api'

export default function EmployeeFormModal({ open, onClose, employee: e, onSaved }) {
  const toast = useToast()
  const f = useForm(open, () => ({
    full_name: e?.full_name ?? '', email: e?.email ?? '', phone: e?.phone ?? '', role: e?.role ?? '', employment_type: e?.employment_type ?? 'full_time',
    base_salary: e ? String(Number(e.base_salary ?? 0)) : '', joined_on: e?.joined_on ?? '', active: e?.active ?? true, notes: e?.notes ?? ''
  }))
  const save = () => f.submit(
    v => ({
      full_name: !v.full_name.trim() && 'Type the name.', email: v.email.trim() && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.email.trim()) && 'This email address is not complete.',
      base_salary: v.base_salary === '' && 'Type the monthly salary, or 0.'
    }),
    async v => {
      const values = { full_name: v.full_name.trim(), email: orNull(v.email), phone: orNull(v.phone), role: orNull(v.role), employment_type: v.employment_type, base_salary: Number(v.base_salary), joined_on: v.joined_on || null, active: v.active, notes: orNull(v.notes) }
      const saved = e ? await updateEmployee(e.id, values) : await createEmployee(values)
      toast.success(e ? 'Employee saved.' : `${saved.full_name} is on the list.`)
      onSaved?.(saved)
      onClose()
    }, 'The employee was not saved.')
  return (
    <FormModal open={open} onClose={onClose} form={f} onSubmit={save} title={e ? 'Edit employee' : 'Add employee'} submitLabel={e ? 'Save' : 'Add employee'} width="lg">
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Full name" {...f.field('full_name')} />
        <Input label="Job" optional placeholder="Technician" {...f.field('role')} />
        <Input label="Phone" optional type="tel" inputMode="tel" {...f.field('phone')} />
        <Input label="Email" optional type="email" spellCheck={false} {...f.field('email')} />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Input label="Monthly salary" type="number" min={0} step="0.01" prefix="LKR" {...f.field('base_salary')} />
        <Select label="Employment" options={EMPLOYMENT_TYPES} {...f.field('employment_type')} />
        <Input label="Started on" optional type="date" {...f.field('joined_on')} />
      </div>
      <Check label="Works here now" hint="Only people who work here get a salary each month." {...f.tick('active')} />
      <Textarea label="Notes" optional rows={2} {...f.field('notes')} />
    </FormModal>
  )
}
