import Status from '@/components/ui/Status'

export const SalaryStatus = ({ salary }) => salary.status === 'paid' ? <Status mark="done" tone="good">Paid</Status> : <Status mark="half" tone="warn">To pay</Status>
export const WorkStatus = ({ employee }) => employee.active ? <Status mark="done" tone="good">Works here</Status> : <Status mark="stop">Left</Status>
