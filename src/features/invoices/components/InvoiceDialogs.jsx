import { useState } from 'react'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import FormModal from '@/components/ui/FormModal'
import Input from '@/components/ui/Input'
import { useForm } from '@/hooks/useForm'
import { useToast } from '@/context/ToastContext'
import { today } from '@/lib/dates'
import { formatLKR } from '@/lib/format'
import { say } from '@/lib/errors'
import { deleteInvoice, setInvoiceStatus } from '../api'

/** The day matters: Cashflow counts the money when it came, not when somebody got round to pressing the button. */
export function MarkPaidDialog({ invoice, onClose, onDone }) {
  const toast = useToast()
  const f = useForm(!!invoice, () => ({ day: today() }))
  const save = () => f.submit(v => ({ day: !v.day && 'Choose a day.' }), async v => {
    await setInvoiceStatus(invoice.id, 'paid', v.day)
    toast.success(`${invoice.invoice_no} is paid.`)
    onDone(); onClose()
  }, 'It was not marked as paid.')
  const who = invoice?.customer?.company || invoice?.customer?.name
  return (
    <FormModal open={!!invoice} onClose={onClose} form={f} onSubmit={save} width="sm" title={`${invoice?.invoice_no} is paid`} description={invoice && `${formatLKR(invoice.total)}${who ? ` from ${who}` : ''}`} submitLabel="Mark as paid">
      <Input label="The money came on" type="date" required max={today()} hint="Cashflow counts it on this day." {...f.field('day')} />
    </FormModal>
  )
}

export function DeleteInvoiceDialog({ invoice, onClose, onDone }) {
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  async function remove() {
    setBusy(true)
    try { await deleteInvoice(invoice.id); toast.success(`${invoice.invoice_no} was deleted.`); onDone(); onClose() }
    catch (err) { toast.error(say(err, 'The invoice was not deleted.')) }
    finally { setBusy(false) }
  }
  return (
    <ConfirmDialog
      open={!!invoice} onClose={onClose} onConfirm={remove} loading={busy} title={`Delete ${invoice?.invoice_no}?`} confirmLabel="Delete invoice"
      description={invoice?.status === 'paid' ? `Its ${formatLKR(invoice.total)} also disappear from Cashflow and the reports. This cannot be undone.` : 'If the customer already has it, choose “Cancelled” as its status instead: then the number stays explained. Deleting cannot be undone.'}
    />
  )
}
