import Status from '@/components/ui/Status'

const looks = { planned: ['open', 'plain', 'Planned'], loaded: ['half', 'blue', 'Loaded'], delivered: ['half', 'warn', 'Delivering'], closed: ['done', 'good', 'Finished'] }
export function TripStatus({ status }) {
  const [mark, tone, label] = looks[status] ?? ['open', 'plain', status]
  return <Status mark={mark} tone={tone}>{label}</Status>
}
