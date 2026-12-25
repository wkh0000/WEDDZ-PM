import FormModal from '@/components/ui/FormModal'
import Input from '@/components/ui/Input'
import Money from '@/components/ui/Money'
import Select from '@/components/ui/Select'
import Textarea from '@/components/ui/Textarea'
import { orNull, useForm } from '@/hooks/useForm'
import { useLoad } from '@/hooks/useLoad'
import { useToast } from '@/context/ToastContext'
import { formatMonth } from '@/lib/format'
import { thisMonth } from '@/lib/dates'
import { round2 } from '@/features/inventory/lib/money'
import { createSalary, listEmployees, updateSalary } from '../api'

const MONTHS = Array.from({ length: 12 }, (_, i) => ({ value: String(i + 1), label: formatMonth(2000, i + 1).split(' ')[0] }))

export default function SalaryFormModal({ open, onClose, salary: s, period, onSaved }) {
  const toast = useToast()
  const { data: employees = [] } = useLoad('employees', listEmployees)
  const at = period ?? thisMonth()
  const f = useForm(open, () => ({
    employee_id: s?.employee_id ?? '', period_year: String(s?.period_year ?? at.year), period_month: String(s?.period_month ?? at.month),
    amount: s ? String(Number(s.amount)) : '', bonus: Number(s?.bonus) ? String(Number(s.bonus)) : '', deductions: Number(s?.deductions) ? String(Number(s.deductions)) : '', notes: s?.notes ?? ''
  }))
  const v = f.form, net = round2(Number(v.amount || 0) + Number(v.bonus || 0) - Number(v.deductions || 0))
  const save = () => f.submit(
    v => ({ employee_id: !v.employee_id && 'Whose salary is it?', amount: v.amount === '' && 'How much?', deductions: net < 0 && 'More is taken off than there is.' }),
    async v => {
      const values = { employee_id: v.employee_id, period_year: Number(v.period_year), period_month: Number(v.period_month), amount: Number(v.amount), bonus: Number(v.bonus || 0), deductions: Number(v.deductions || 0), notes: orNull(v.notes) }
      try { if (s) await updateSalary(s.id, values); else await createSalary(values) }
      catch (err) { throw err.code === '23505' ? new Error(`This person already has a salary for ${formatMonth(values.period_year, values.period_month)}.`) : err }
      toast.success('Salary saved.')
      onSaved?.()
      onClose()
    }, 'The salary was not saved.')

  const years = Array.from({ length: 6 }, (_, i) => String(thisMonth().year - 3 + i))
  return (
    <FormModal
      open={open} onClose={onClose} form={f} onSubmit={save} submitLabel={s ? 'Save' : 'Add salary'}
      title={s ? s.employee?.full_name ?? 'Salary' : 'Add a salary'} description={s && `${formatMonth(s.period_year, s.period_month)}${s.status === 'paid' ? '. Already paid: its expense changes too.' : ''}`}
    >
      {!s && <>
        <Select
          label="Employee" placeholder="Choose somebody" options={employees.filter(e => e.active).map(e => ({ value: e.id, label: e.full_name }))} {...f.field('employee_id')}
          onChange={e => f.set(x => ({ employee_id: e.target.value, amount: x.amount || String(Number(employees.find(p => p.id === e.target.value)?.base_salary ?? 0) || '') }))}
        />
        <div className="grid grid-cols-2 gap-4">
          <Select label="Month" options={MONTHS} {...f.field('period_month')} />
          <Select label="Year" options={years} {...f.field('period_year')} />
        </div>
      </>}
      <div className="grid gap-4 sm:grid-cols-3">
        <Input label="Salary" type="number" min={0} step="0.01" {...f.field('amount')} />
        <Input label="Bonus" optional type="number" min={0} step="0.01" {...f.field('bonus')} />
        <Input label="Taken off" optional type="number" min={0} step="0.01" {...f.field('deductions')} />
      </div>
      <div className="flex items-center justify-between rounded bg-side px-3 py-2.5"><span>To pay</span><strong className="wide text-md font-semibold" aria-live="polite"><Money value={net} /></strong></div>
      <Textarea label="Notes" optional rows={2} {...f.field('notes')} />
    </FormModal>
  )
}
