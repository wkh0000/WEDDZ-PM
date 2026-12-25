import FormModal from '@/components/ui/FormModal'
import Input from '@/components/ui/Input'
import Select from '@/components/ui/Select'
import Textarea from '@/components/ui/Textarea'
import { orNull, useForm } from '@/hooks/useForm'
import { useLoad } from '@/hooks/useLoad'
import { useToast } from '@/context/ToastContext'
import { listCustomers } from '@/features/customers/api'
import { createProject, updateProject } from '../api'
import { PROJECT_STATUSES } from './ProjectStatusBadge'

export default function ProjectFormModal({ open, onClose, project, customerId, onSaved }) {
  const toast = useToast()
  const { data: customers = [] } = useLoad('customers', listCustomers)
  const f = useForm(open, () => ({
    name: project?.name ?? '', customer_id: project ? project.customer_id ?? '' : customerId ?? '', description: project?.description ?? '',
    status: project?.status ?? 'planning', budget: Number(project?.budget) ? String(project.budget) : '', start_date: project?.start_date ?? '', end_date: project?.end_date ?? ''
  }))
  const save = () => f.submit(
    v => ({
      name: !v.name.trim() && 'Give the project a name.',
      end_date: v.start_date && v.end_date && v.end_date < v.start_date && 'The end is before the start.'
    }),
    async v => {
      const values = { name: v.name.trim(), customer_id: v.customer_id || null, description: orNull(v.description), status: v.status, budget: Number(v.budget || 0), start_date: v.start_date || null, end_date: v.end_date || null }
      const saved = project ? await updateProject(project.id, values) : await createProject(values)
      toast.success(project ? 'Project saved.' : `${saved.name} is ready, with an empty board.`)
      onSaved?.(saved)
      onClose()
    }, 'The project was not saved.')
  return (
    <FormModal open={open} onClose={onClose} form={f} onSubmit={save} title={project ? 'Edit project' : 'New project'} submitLabel={project ? 'Save' : 'Create project'} width="lg">
      <Input label="Name" {...f.field('name')} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Select label="Customer" placeholder="None, our own project" options={customers.map(c => ({ value: c.id, label: c.company ? `${c.company} (${c.name})` : c.name }))} {...f.field('customer_id')} />
        <Select label="Status" options={PROJECT_STATUSES} {...f.field('status')} />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Input label="Budget" optional type="number" min={0} step="0.01" prefix="LKR" {...f.field('budget')} />
        <Input label="Start" optional type="date" {...f.field('start_date')} />
        <Input label="End" optional type="date" {...f.field('end_date')} />
      </div>
      <Textarea label="What is it about?" optional rows={4} {...f.field('description')} />
    </FormModal>
  )
}
