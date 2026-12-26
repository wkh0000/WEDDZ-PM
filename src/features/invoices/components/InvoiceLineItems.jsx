import { useRef } from 'react'
import { Minus, Plus, X } from 'lucide-react'
import Button, { IconButton } from '@/components/ui/Button'
import { NumberField } from '@/components/ui/Input'
import Money from '@/components/ui/Money'
import { round2 } from '@/features/inventory/lib/money'
import { invoiceTotals, lineAmount } from '../lib/totals'

/** minus: a discount. What is typed as 500 is taken off. */
export const emptyLine = minus => ({ description: minus ? 'Discount' : '', quantity: '1', unit_price: '', amount: '', minus: !!minus })
const signed = (line, value) => (line.minus && value !== '' ? String(-Math.abs(Number(value))) : value)
const COLS = 'sm:grid-cols-[minmax(0,1fr)_72px_128px_136px_32px]'

/** What is charged. Quantity times price gives the amount; typing an amount gives the price instead. */
export default function InvoiceLineItems({ items, onChange, taxRate, onTaxRate, error }) {
  const { subtotal, tax, total } = invoiceTotals(items, taxRate)
  const put = (i, patch) => onChange(items.map((it, n) => {
    if (n !== i) return it
    const next = { ...it, ...patch }
    if ('amount' in patch) {
      const q = Number(next.quantity) > 0 ? Number(next.quantity) : 1
      next.amount = signed(it, patch.amount)
      return { ...next, quantity: String(q), unit_price: next.amount === '' ? '' : String(round2(Number(next.amount) / q)) }
    }
    next.unit_price = signed(it, next.unit_price)
    return { ...next, amount: next.unit_price === '' ? '' : String(lineAmount(next.quantity, next.unit_price)) }
  }))
  const list = useRef(null)
  function add(minus) {
    onChange([...items, emptyLine(minus)])
    requestAnimationFrame(() => list.current.lastElementChild.querySelectorAll('input')[minus ? 2 : 0].focus())
  }
  const box = (i, key, label, more) => (
    <NumberField hideLabel label={`${label}, line ${i + 1}`} step="0.01" value={items[i][key] ?? ''} onChange={e => put(i, { [key]: e.target.value })} {...more} />
  )
  return (
    <fieldset>
      <legend className="sr-only">Lines</legend>
      <div aria-hidden="true" className={`hidden gap-2 pb-1 text-sm font-medium sm:grid ${COLS}`}>
        <span>What for</span><span className="text-right">Quantity</span><span className="text-right">Price each</span><span className="text-right">Amount</span><span />
      </div>
      <ul ref={list} className="space-y-2 max-sm:divide-y max-sm:divide-line">
        {items.map((it, i) => (
          <li key={i} className={`grid grid-cols-[64px_minmax(0,1fr)_minmax(0,1.1fr)] gap-2 max-sm:pt-2 ${COLS}`}>
            <div className="flex items-start gap-1 max-sm:col-span-3">
              <input value={it.description} onChange={e => put(i, { description: e.target.value })} aria-label={`What for, line ${i + 1}`} aria-invalid={error && !it.description.trim() ? true : undefined} placeholder="What for" className="field field-h h-10 px-3" />
              <IconButton icon={X} label={`Remove line ${i + 1}`} className="mt-1 sm:hidden" disabled={items.length === 1} onClick={() => onChange(items.filter((_, n) => n !== i))} />
            </div>
            {box(i, 'quantity', 'Quantity', { min: 0 })}
            {box(i, 'unit_price', 'Price each', { placeholder: '0.00' })}
            {box(i, 'amount', 'Amount', { placeholder: '0.00' })}
            <IconButton icon={X} label={`Remove line ${i + 1}`} className="mt-1 hidden sm:inline-flex" disabled={items.length === 1} onClick={() => onChange(items.filter((_, n) => n !== i))} />
          </li>
        ))}
      </ul>
      {error && <p role="alert" className="mt-1.5 text-sm text-bad">{error}</p>}
      <div className="mt-2 flex flex-wrap items-start justify-between gap-4">
        <div className="-ml-2 flex gap-1">
          <Button size="sm" variant="ghost" leftIcon={<Plus className="h-4 w-4" />} onClick={() => add()}>Add a line</Button>
          <Button size="sm" variant="ghost" leftIcon={<Minus className="h-4 w-4" />} onClick={() => add(true)}>Add a discount</Button>
        </div>
        <dl className="w-full space-y-1.5 sm:mr-10 sm:w-72">
          <div className="flex items-center justify-between"><dt className="text-soft">Subtotal</dt><dd><Money value={subtotal} /></dd></div>
          <div className="flex items-center justify-between gap-3">
            <dt className="flex items-center gap-2 text-soft"><span id="tax">Tax</span><NumberField hideLabel label="Tax in percent" min={0} step="0.01" suffix="%" value={taxRate} onChange={onTaxRate} className="w-10" /></dt>
            <dd><Money value={tax} /></dd>
          </div>
          <div className="grand-total flex items-center justify-between pt-1.5 text-md font-semibold"><dt>Total</dt><dd aria-live="polite"><Money value={total} /></dd></div>
        </dl>
      </div>
    </fieldset>
  )
}
