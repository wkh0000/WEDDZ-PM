import FormModal from '@/components/ui/FormModal'
import Input from '@/components/ui/Input'
import Select from '@/components/ui/Select'
import Textarea from '@/components/ui/Textarea'
import { orNull, useForm } from '@/hooks/useForm'
import { useToast } from '@/context/ToastContext'
import { createPhase, PHASE_STATUSES, updatePhase } from '../api'

export default function PhaseFormModal({ open, onClose, projectId, phase, onSaved }) {
  const toast = useToast()
  const f = useForm(open, () => ({
    name: phase?.name ?? '', description: phase?.description ?? '', status: phase?.status ?? 'not_started', start_date: phase?.start_date ?? '',
    end_date: phase?.end_date ?? '', amount: phase?.amount ?? '', notes: phase?.notes ?? ''
  }))
  const save = () => f.submit(
    v => ({ name: !v.name.trim() && 'Give the phase a name.', end_date: v.start_date && v.end_date && v.end_date < v.start_date && 'The end is before the start.' }),
    async v => {
      const values = { name: v.name.trim(), description: orNull(v.description), status: v.status, start_date: v.start_date || null, end_date: v.end_date || null, amount: v.amount === '' ? null : Number(v.amount), notes: orNull(v.notes) }
      if (phase) await updatePhase(phase.id, values)
      else await createPhase({ projectId, ...values })
      toast.success(phase ? 'Phase saved.' : 'Phase added.')
      onSaved?.()
      onClose()
    }, 'The phase was not saved.')
  return (
    <FormModal open={open} onClose={onClose} form={f} onSubmit={save} title={phase ? 'Edit phase' : 'Add phase'} submitLabel={phase ? 'Save' : 'Add phase'} width="lg">
      <Input label="Name" placeholder="Branches 2 to 6" {...f.field('name')} />
      <Textarea label="What gets done" optional {...f.field('description')} />
      <div className="grid gap-4 sm:grid-cols-3">
        <Select label="Status" options={PHASE_STATUSES} {...f.field('status')} />
        <Input label="Start" optional type="date" {...f.field('start_date')} />
        <Input label="End" optional type="date" {...f.field('end_date')} />
      </div>
      <Input label="Payment for this phase" optional type="number" min={0} step="0.01" prefix="LKR" wrapClassName="sm:max-w-[calc(33.33%-11px)]" {...f.field('amount')} />
      <Textarea label="Notes" optional rows={2} {...f.field('notes')} />
    </FormModal>
  )
}
