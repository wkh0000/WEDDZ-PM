import FormModal from '@/components/ui/FormModal'
import Input from '@/components/ui/Input'
import Money from '@/components/ui/Money'
import { useForm } from '@/hooks/useForm'
import { useToast } from '@/context/ToastContext'
import { today } from '@/lib/dates'
import { formatMonth } from '@/lib/format'
import { paySalary } from '../api'

/** Shows what is really handed over, after advances, before it is written down. */
export default function PaySalaryDialog({ salary: s, advance = 0, onClose, onPaid }) {
  const toast = useToast()
  const f = useForm(!!s, () => ({ day: today() }))
  const rest = Number(s?.net_amount ?? 0) - advance
  const pay = () => f.submit(v => ({ day: !v.day && 'Which day?' }), async v => {
    await paySalary(s.id, v.day)
    toast.success(`${s.employee?.full_name} is paid for ${formatMonth(s.period_year, s.period_month)}.`)
    onPaid(); onClose()
  }, 'The salary was not paid.')
  return (
    <FormModal open={!!s} onClose={onClose} form={f} onSubmit={pay} width="sm" title={`Pay ${s?.employee?.full_name}`} description={s && formatMonth(s.period_year, s.period_month)} submitLabel="Mark as paid" submitDisabled={rest < 0}>
      <dl className="space-y-1.5">
        {advance > 0 && <>
          <div className="flex justify-between"><dt className="text-soft">Salary</dt><dd><Money value={s?.net_amount} /></dd></div>
          <div className="flex justify-between"><dt className="text-soft">Advance already given</dt><dd><Money value={-advance} /></dd></div>
        </>}
        <div className="grand-total flex justify-between pt-1.5 text-md font-semibold"><dt>Hand over</dt><dd><Money value={rest} /></dd></div>
      </dl>
      {rest < 0
        ? <p role="alert" className="text-bad">The advance is more than this salary. Raise the salary or cancel an advance first.</p>
        : <Input label="Paid on" type="date" required max={today()} hint="Cashflow counts it on this day." {...f.field('day')} />}
    </FormModal>
  )
}
