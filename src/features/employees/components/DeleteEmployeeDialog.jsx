import { useState } from 'react'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import { useToast } from '@/context/ToastContext'
import { say } from '@/lib/errors'
import { deleteEmployee } from '../api'

export default function DeleteEmployeeDialog({ employee, onClose, onDeleted }) {
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  async function remove() {
    setBusy(true)
    try { await deleteEmployee(employee.id); toast.success(`${employee.full_name} was deleted.`); onDeleted(); onClose() }
    catch (err) { toast.error(say(err, 'The employee was not deleted.')) }
    finally { setBusy(false) }
  }
  return (
    <ConfirmDialog
      open={!!employee} onClose={onClose} onConfirm={remove} loading={busy} confirmLabel="Delete employee" title={`Delete ${employee?.full_name}?`}
      description="The salary history goes too. Money already paid stays in Expenses. If this person has only left, edit them and untick “Works here now” instead. Deleting cannot be undone."
    />
  )
}
