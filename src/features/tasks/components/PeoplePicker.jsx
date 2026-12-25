import { ChevronDown } from 'lucide-react'
import Avatar from '@/components/ui/Avatar'
import AvatarGroup from '@/components/ui/AvatarGroup'
import DropdownMenu from '@/components/ui/DropdownMenu'

/** Who does it: nobody, one or several. value is a list of people. */
export default function PeoplePicker({ value, onChange, people, small }) {
  const on = p => value.some(v => v.id === p.id)
  // Somebody who left stays on the tasks they had, but cannot be put on new ones.
  const choice = people.filter(p => (p.active && p.role !== 'inventory') || on(p))
  const names = value.map(p => p.full_name).join(', ')
  return (
    <DropdownMenu
      align="left" width={232} block
      trigger={
        <button type="button" aria-label={`Who does it: ${names || 'nobody yet'}`} className={`field field-h flex items-center gap-2 pl-2.5 pr-2 text-left ${small ? 'h-9' : 'h-10'}`}>
          {value.length ? <AvatarGroup items={value} max={3} /> : null}
          <span className={`min-w-0 flex-1 truncate ${value.length ? '' : 'text-soft'}`}>{names || 'Nobody yet'}</span>
          <ChevronDown className="h-4 w-4 shrink-0 text-soft" aria-hidden="true" />
        </button>
      }
      items={choice.length ? choice.map(p => ({ label: p.full_name, keep: true, checked: on(p), picture: <Avatar name={p.full_name} src={p.avatar_url} size="xs" />, onClick: () => onChange(on(p) ? value.filter(v => v.id !== p.id) : [...value, p]) })) : [{ heading: 'Nobody to choose from' }]}
    />
  )
}
