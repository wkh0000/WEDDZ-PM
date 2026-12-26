import { useId, useState } from 'react'
import Button from '@/components/ui/Button'
import FilePicker from '@/components/ui/FilePicker'
import FormModal from '@/components/ui/FormModal'
import Input from '@/components/ui/Input'
import Select from '@/components/ui/Select'
import Textarea from '@/components/ui/Textarea'
import { orNull, useForm } from '@/hooks/useForm'
import { useLoad } from '@/hooks/useLoad'
import { useMedia } from '@/hooks/useMedia'
import { useToast } from '@/context/ToastContext'
import { today } from '@/lib/dates'
import { formatLKR } from '@/lib/format'
import { listProjects } from '@/features/projects/api'
import { EXPENSE_CATEGORIES, recentDescriptions, saveExpense } from '../api'

export default function ExpenseFormModal({ open, onClose, expense, projectId, day, onSaved }) {
  const toast = useToast()
  const list = useId()
  const touch = useMedia('(pointer: coarse)') // phones put the list of earlier words right over the form
  const { data: projects = [] } = useLoad('projects', listProjects)
  const { data: earlier = [] } = useLoad('expenses:words', recentDescriptions)
  const f = useForm(open, () => ({
    description: expense?.description ?? '', amount: expense ? String(Number(expense.amount)) : '', category: expense?.category ?? 'Other', expense_date: expense?.expense_date ?? day ?? today(),
    project_id: expense?.project_id ?? projectId ?? '', notes: expense?.notes ?? '', file: ''
  }))
  const [receipt, setReceipt] = useState(undefined)
  const [seen, setSeen] = useState(open)
  if (seen !== open) { setSeen(open); if (open) setReceipt(undefined) }

  const save = () => f.submit(
    v => ({ description: !v.description.trim() && 'What was it for?', amount: !(Number(v.amount) > 0) && 'How much was it?', expense_date: !v.expense_date && 'Which day was it?' }),
    async v => {
      const saved = await saveExpense(expense, { description: v.description.trim(), amount: Number(v.amount), category: v.category, expense_date: v.expense_date, project_id: v.project_id || null, notes: orNull(v.notes) }, receipt)
      toast.success(expense ? 'Expense saved.' : `${formatLKR(saved.amount)} for “${saved.description}” is added.`)
      onSaved?.(saved)
      onClose()
    }, 'The expense was not saved.')

  /** The same thing as before is nearly always in the same category. */
  function describe(e) {
    const text = e.target.value, known = earlier.find(x => x.description.trim().toLowerCase() === text.trim().toLowerCase())
    f.set(v => ({ description: text, category: known && v.category === 'Other' ? known.category : v.category }))
  }
  return (
    <FormModal open={open} onClose={onClose} form={f} onSubmit={save} title={expense ? 'Edit expense' : 'Add expense'} submitLabel={expense ? 'Save' : 'Add expense'} width="lg">
      <Input label="What for" list={touch ? undefined : list} {...f.field('description')} onChange={describe} />
      {!touch && <datalist id={list}>{earlier.map(x => <option key={x.description} value={x.description} />)}</datalist>}
      <div className="grid gap-4 sm:grid-cols-3">
        <Input label="Amount" type="number" min={0} step="0.01" prefix="LKR" placeholder="0.00" {...f.field('amount')} />
        <Select label="Category" options={EXPENSE_CATEGORIES.filter(c => c !== 'Salary' || expense?.category === 'Salary')} {...f.field('category')} />
        <Input label="Day" type="date" required {...f.field('expense_date')} />
      </div>
      <Select label="Project" optional placeholder="None, for the company" options={projects.map(p => ({ value: p.id, label: p.name }))} {...f.field('project_id')} />
      {expense?.receipt_url && receipt === undefined
        ? <div className="flex items-center gap-2"><span className="text-sm">There is a receipt.</span><Button size="sm" variant="ghost" onClick={() => { setReceipt(null); f.set({ file: '-' }) }}>Replace or remove</Button></div>
        : <FilePicker label="Receipt" optional accept="image/*,application/pdf" file={receipt} onPick={x => { setReceipt(x); f.set({ file: x?.name ?? '' }) }} hint="A photo or a PDF, up to 10 MB." />}
      <Textarea label="Notes" optional rows={2} {...f.field('notes')} />
    </FormModal>
  )
}
