import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import FormModal from '@/components/ui/FormModal'
import Input from '@/components/ui/Input'
import Money from '@/components/ui/Money'
import Select from '@/components/ui/Select'
import Textarea from '@/components/ui/Textarea'
import { useForm } from '@/hooks/useForm'
import { useToast } from '@/context/ToastContext'
import { formatDate } from '@/lib/format'
import { today } from '@/lib/dates'
import { cn } from '@/lib/cn'
import { getDocument, recordPayment } from '../api'
import { invoiceBalance, replacementChain, splitPaid } from '../lib/stock'
import { regenerateDocument, saveBytes } from '../docs'
import { useInventory } from '../pages/InventoryLayout'

/** Takes money in on an invoice: makes the receipt, and Cashflow counts it by itself. */
export default function RecordPaymentModal({ invoice: inv, onClose, invoices, payments, onSaved }) {
  const toast = useToast()
  const { clients, locations } = useInventory()
  const [more, setMore] = useState(false)
  const chain = inv ? replacementChain(inv.id, invoices) : new Set(), before = payments.filter(p => chain.has(p.invoice_id) && p.cheque_status !== 'bounced')
  const balance = inv ? invoiceBalance(inv, invoices, payments) : 0, split = inv && splitPaid(inv, before), both = Number(inv?.software_total) > 0 && Number(inv?.hardware_total) > 0
  const f = useForm(!!inv, () => ({ day: today(), amount: String(balance), method: '', cheque: '', software: '', hardware: '', receipt_day: '', title: '', payment_detail: '', invoice_detail: '', thanks_title: '', thanks_body: '', footnote_extra: '' }))
  const v = f.form, cash = Number(v.amount) || 0
  const save = () => f.submit(
    v => ({
      amount: !(cash > 0) ? 'How much came in?' : cash > balance && 'This is more than what is still to be paid.', day: !v.day && 'Which day?', method: !v.method && 'How was it paid?',
      software: Number(v.software || 0) + Number(v.hardware || 0) > cash && 'The two parts are more than the amount.'
    }),
    async v => {
      const meta = Object.fromEntries(['payment_detail', 'invoice_detail', 'thanks_title', 'thanks_body', 'footnote_extra'].map(k => [k, v[k].trim()]).filter(([, t]) => t))
      const receipt = await getDocument(await recordPayment({
        invoiceId: inv.id, paidOn: v.day, amount: cash, method: v.method === 'other' ? null : v.method, chequeNo: v.method === 'cheque' ? v.cheque.trim() || null : null,
        softwareAmount: v.software === '' ? null : Number(v.software), hardwareAmount: v.hardware === '' ? null : Number(v.hardware), receiptDate: v.receipt_day || v.day, title: v.title.trim() || null, meta
      }))
      try { saveBytes((await regenerateDocument(receipt, { clients, locations })).bytes, `${receipt.doc_no}.pdf`); toast.success(`${receipt.doc_no} is made. The PDF is in your downloads.`) }
      catch { toast.error(`${receipt.doc_no} is made, but its PDF is not. Get it later under Documents.`) }
      await onSaved?.()
      onClose()
    }, 'The payment was not recorded.')
  return (
    <FormModal open={!!inv} onClose={onClose} form={f} onSubmit={save} title={`Payment for ${inv?.doc_no}`} submitLabel="Record and make receipt" width="lg">
      <dl className="space-y-1.5 rounded bg-side px-4 py-3">
        <div className="flex justify-between"><dt>Invoice</dt><dd><Money value={inv?.total} /></dd></div>
        {before.map(p => <div key={p.id} className="flex justify-between text-soft"><dt>{formatDate(p.paid_on)}, <span className="num">{p.receipt?.doc_no}</span>{p.cheque_status === 'pending' && ', cheque not cleared'}</dt><dd><Money value={-p.amount} /></dd></div>)}
        <div className="flex justify-between border-t border-ink pt-1.5 font-semibold"><dt>Still to be paid</dt><dd><Money value={balance} /></dd></div>
      </dl>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Amount" type="number" min={0} step="0.01" prefix="LKR" {...f.field('amount')} hint={cash > 0 && cash < balance ? <>Then <Money value={balance - cash} /> are left.</> : undefined} />
        <Input label="Received on" type="date" required max={today()} {...f.field('day')} />
        <Select label="Paid by" placeholder="Choose" options={[{ value: 'bank_transfer', label: 'Bank transfer' }, { value: 'cheque', label: 'Cheque' }, { value: 'cash', label: 'Cash' }, { value: 'other', label: 'Do not write it down' }]} {...f.field('method')} />
        {v.method === 'cheque' && <Input label="Cheque number" optional hint="The receipt says “Subject to realisation” until you mark the cheque as cleared." {...f.field('cheque')} />}
      </div>
      <button type="button" aria-expanded={more} onClick={() => setMore(m => !m)} className="btn -ml-2 h-8 px-2 text-link hover:bg-accent-soft">More for the receipt<ChevronDown className={cn('h-4 w-4 transition-transform duration-200 motion-reduce:transition-none', more && 'rotate-180')} aria-hidden="true" /></button>
      {more && <div className="space-y-4">
        {both && <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Of it for software" optional type="number" min={0} step="0.01" hint={<>Still open: <Money value={split.softwareBalance} />. Empty: software first.</>} {...f.field('software')} />
          <Input label="Of it for hardware" optional type="number" min={0} step="0.01" hint={<>Still open: <Money value={split.hardwareBalance} /></>} {...f.field('hardware')} />
        </div>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Date on the receipt" optional type="date" hint="Empty: the day it was received." {...f.field('receipt_day')} />
          <Input label="Heading" optional hint="Empty: the name of the project." {...f.field('title')} />
          <Input label="Line under the payment" optional {...f.field('payment_detail')} />
          <Input label="Line under the invoice total" optional {...f.field('invoice_detail')} />
        </div>
        <Input label="Thank-you heading" optional {...f.field('thanks_title')} />
        <Textarea label="Thank-you text" optional rows={2} {...f.field('thanks_body')} />
        <Textarea label="Extra footnote" optional rows={2} {...f.field('footnote_extra')} />
      </div>}
    </FormModal>
  )
}
