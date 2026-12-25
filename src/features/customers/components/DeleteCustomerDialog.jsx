import { useEffect, useState } from 'react'
import Button from '@/components/ui/Button'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import Modal from '@/components/ui/Modal'
import { useToast } from '@/context/ToastContext'
import { count } from '@/lib/format'
import { say } from '@/lib/errors'
import { deleteCustomer, listCustomerInvoices, listCustomerProjects } from '../api'

/** Says what hangs on this customer before it goes. */
export default function DeleteCustomerDialog({ customer, onClose, onDeleted }) {
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const [linked, setLinked] = useState(null)
  useEffect(() => {
    if (!customer) return
    let alive = true
    setLinked(null)
    Promise.all([listCustomerProjects(customer.id), listCustomerInvoices(customer.id)]).then(([p, i]) => alive && setLinked({ p: p.length, i: i.length }), () => {})
    return () => { alive = false }
  }, [customer])

  async function remove() {
    setBusy(true)
    try { await deleteCustomer(customer.id); toast.success(`${customer.name} was deleted.`); onDeleted(); onClose() }
    catch (err) { toast.error(say(err, 'The customer was not deleted.')) }
    finally { setBusy(false) }
  }
  if (linked?.i) {
    return (
      <Modal
        open={!!customer} onClose={onClose} width="sm" title={`${customer?.name} has ${count(linked.i, 'invoice')}`}
        description="An invoice has to say who it is for, so this customer cannot be deleted. Delete those invoices first, if they are not needed."
        footer={<><Button variant="subtle" onClick={onClose} data-autofocus>Close</Button><Button to={`/customers/${customer?.slug}`} onClick={onClose}>See the invoices</Button></>}
      />
    )
  }
  return (
    <ConfirmDialog
      open={!!customer} onClose={onClose} onConfirm={remove} loading={busy} confirmLabel="Delete customer"
      title={`Delete ${customer?.name}?`}
      description={linked?.p ? `${count(linked.p, 'project')} will stay, but no longer say who ${linked.p === 1 ? 'it is' : 'they are'} for. This cannot be undone.` : 'This cannot be undone.'}
    />
  )
}
