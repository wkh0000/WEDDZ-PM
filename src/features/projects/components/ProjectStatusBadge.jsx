import Status from '@/components/ui/Status'

const looks = {
  planning:  ['open', 'plain', 'Planning'],
  active:    ['half', 'blue', 'Active'],
  on_hold:   ['hold', 'warn', 'On hold'],
  completed: ['done', 'good', 'Completed'],
  cancelled: ['stop', 'plain', 'Cancelled']
}

export function ProjectStatus({ status, className }) {
  const [mark, tone, label] = looks[status] ?? ['open', 'plain', status ?? 'Unknown']
  return <Status mark={mark} tone={tone} className={className}>{label}</Status>
}

export const PROJECT_STATUSES = Object.entries(looks).map(([value, [, , label]]) => ({ value, label }))
