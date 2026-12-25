import { useId } from 'react'
import Check from '@/components/ui/Check'
import { ROLE_NAMES } from '@/components/layout/nav'

const WHAT = {
  member: 'Customers, projects, invoices, expenses and Inventory. No salaries, reports or accounts.',
  inventory: 'Stock, products, trips and delivery notes. No projects, customers or payments.',
  super_admin: 'Everything, with salaries, reports, backups and the accounts of others.'
}

/** What a person may see, in words instead of a list of role names. */
export default function RoleChoice({ value, onChange, disabled }) {
  const name = useId()
  return (
    <fieldset disabled={disabled}>
      <legend className="mb-1 text-sm font-medium">What they can use</legend>
      <div className="divide-y divide-line rounded border border-line px-3">
        {Object.entries(WHAT).map(([role, what]) => <Check key={role} type="radio" name={name} value={role} checked={value === role} disabled={disabled} onChange={onChange} label={<span className="font-medium">{ROLE_NAMES[role]}</span>} hint={what} className="py-2.5" />)}
      </div>
    </fieldset>
  )
}
