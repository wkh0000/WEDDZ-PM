import { round2 } from '@/features/inventory/lib/money'

export const lineAmount = (quantity, unit) => round2(Number(quantity || 0) * Number(unit || 0))

/** Subtotal, tax and total to the cent, the same everywhere they are shown or saved. */
export function invoiceTotals(items, taxRate) {
  const subtotal = round2(items.reduce((s, i) => s + Number(i.amount || 0), 0))
  const tax = round2(subtotal * Number(taxRate || 0) / 100)
  return { subtotal, tax, total: round2(subtotal + tax) }
}
