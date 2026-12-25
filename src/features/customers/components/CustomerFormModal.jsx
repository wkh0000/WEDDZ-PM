import FormModal from '@/components/ui/FormModal'
import Input from '@/components/ui/Input'
import Textarea from '@/components/ui/Textarea'
import { orNull, useForm } from '@/hooks/useForm'
import { useToast } from '@/context/ToastContext'
import { createCustomer, updateCustomer } from '../api'

const FIELDS = ['name', 'company', 'email', 'phone', 'address', 'notes']

export default function CustomerFormModal({ open, onClose, customer, onSaved }) {
  const toast = useToast()
  const f = useForm(open, () => Object.fromEntries(FIELDS.map(k => [k, customer?.[k] ?? ''])))
  const save = () => f.submit(
    v => ({
      name: !v.name.trim() && 'Type the name of the person or company.',
      email: v.email.trim() && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.email.trim()) && 'This email address is not complete.'
    }),
    async v => {
      const values = Object.fromEntries(FIELDS.map(k => [k, orNull(v[k])]))
      const saved = customer ? await updateCustomer(customer.id, values) : await createCustomer(values)
      toast.success(customer ? 'Customer saved.' : `${saved.name} is on the list.`)
      onSaved?.(saved)
      onClose()
    }, 'The customer was not saved.')
  return (
    <FormModal open={open} onClose={onClose} form={f} onSubmit={save} title={customer ? 'Edit customer' : 'Add customer'} submitLabel={customer ? 'Save' : 'Add customer'} width="lg">
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Name" autoComplete="off" {...f.field('name')} />
        <Input label="Company" optional autoComplete="off" {...f.field('company')} />
        <Input label="Phone" optional type="tel" inputMode="tel" autoComplete="off" placeholder="077 123 4567" {...f.field('phone')} />
        <Input label="Email" optional type="email" autoComplete="off" spellCheck={false} {...f.field('email')} />
      </div>
      <Input label="Address" optional autoComplete="off" hint="Printed on invoices." {...f.field('address')} />
      <Textarea label="Notes" optional hint="Only your team sees this." {...f.field('notes')} />
    </FormModal>
  )
}
