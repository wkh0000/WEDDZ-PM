import FormModal from '@/components/ui/FormModal'
import Input from '@/components/ui/Input'
import Select from '@/components/ui/Select'
import { orNull, useForm } from '@/hooks/useForm'
import { useLoad } from '@/hooks/useLoad'
import { useToast } from '@/context/ToastContext'
import { today } from '@/lib/dates'
import { formatLKR } from '@/lib/format'
import { giveAdvance, listEmployees } from '../api'

export default function AdvanceFormModal({ open, onClose, employeeId, onSaved }) {
  const toast = useToast()
  const { data: employees = [] } = useLoad('employees', listEmployees)
  const f = useForm(open, () => ({ employee_id: employeeId ?? '', amount: '', advance_date: today(), notes: '' }))
  const save = () => f.submit(
    v => ({ employee_id: !v.employee_id && 'Who gets it?', amount: !(Number(v.amount) > 0) && 'How much?', advance_date: !v.advance_date && 'Which day?' }),
    async v => {
      await giveAdvance({ ...v, notes: orNull(v.notes) })
      toast.success(`${formatLKR(v.amount)} advance is recorded.`)
      onSaved?.()
      onClose()
    }, 'The advance was not recorded.')
  return (
    <FormModal
      open={open} onClose={onClose} form={f} onSubmit={save} title="Give an advance" submitLabel="Record advance"
      description="It counts as an expense on this day. When the next salary is paid, it is taken off by itself."
    >
      <Select label="Employee" placeholder="Choose somebody" options={employees.filter(e => e.active).map(e => ({ value: e.id, label: e.full_name }))} {...f.field('employee_id')} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Amount" type="number" min={0} step="0.01" prefix="LKR" placeholder="0.00" {...f.field('amount')} />
        <Input label="Day" type="date" required max={today()} {...f.field('advance_date')} />
      </div>
      <Input label="Reason" optional {...f.field('notes')} />
    </FormModal>
  )
}
