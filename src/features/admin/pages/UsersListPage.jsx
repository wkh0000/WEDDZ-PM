import { useMemo, useState } from 'react'
import { Plus } from 'lucide-react'
import PageHeader from '@/components/layout/PageHeader'
import { ROLE_NAMES } from '@/components/layout/nav'
import Avatar from '@/components/ui/Avatar'
import Button from '@/components/ui/Button'
import EmptyState, { LoadError } from '@/components/ui/EmptyState'
import { SearchInput } from '@/components/ui/Input'
import Status from '@/components/ui/Status'
import { Table, TableBones, TBody, TD, TH, THead, TR } from '@/components/ui/Table'
import { useAuth } from '@/context/AuthContext'
import { useLoad } from '@/hooks/useLoad'
import { useNewParam } from '@/hooks/useNewParam'
import { useTitle, useUrlState } from '@/hooks/usePage'
import { formatDate } from '@/lib/format'
import { listProfiles } from '../api'
import AddTeamMemberModal from '../components/AddTeamMemberModal'
import EditTeamMemberModal from '../components/EditTeamMemberModal'

export default function UsersListPage() {
  const { user } = useAuth()
  const { data, error, loading, reload } = useLoad('profiles', listProfiles)
  const [q, setQ] = useUrlState('q')
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState(null)
  useTitle('Team members')
  useNewParam(() => setAdding(true))
  const shown = useMemo(() => {
    const words = q.trim().toLowerCase()
    return (data ?? []).filter(p => !words || [p.full_name, p.email, ROLE_NAMES[p.role]].some(v => v?.toLowerCase().includes(words)))
  }, [data, q])
  return (
    <>
      <PageHeader title="Team members" description="Who can sign in, and what they can use." actions={<Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setAdding(true)}>Add team member</Button>} />
      {error && !data ? <LoadError error={error} onRetry={reload} what="the team" /> : loading ? <TableBones cols={4} rows={4} /> : <>
        {data.length > 8 && <div className="mb-3"><SearchInput value={q} onChange={setQ} placeholder="Name or email" label="Search team members" /></div>}
        {!shown.length ? <EmptyState title={`Nobody matches “${q}”`} action={<Button variant="subtle" onClick={() => setQ('')}>Show everybody</Button>} /> : (
          <Table label="Team members">
            <THead><TH>Name</TH><TH>Can use</TH><TH>Account</TH><TH>Since</TH><TH><span className="sr-only">Actions</span></TH></THead>
            <TBody>
              {shown.map(p => (
                <TR key={p.id} onOpen={() => setEditing(p)}>
                  <TD at="title">
                    <div className="flex items-center gap-3">
                      <Avatar name={p.full_name || p.email} src={p.avatar_url} size="sm" className="face" />
                      <div className="min-w-0"><span className="font-medium">{p.full_name || 'No name yet'}</span>{p.id === user?.id && <span className="text-soft"> (you)</span>}<div className="text-sm text-soft [overflow-wrap:anywhere]">{p.email}</div></div>
                    </div>
                  </TD>
                  <TD>{ROLE_NAMES[p.role]}</TD>
                  <TD>{p.active ? <Status mark="done" tone="good">On</Status> : <Status mark="stop">Switched off</Status>}</TD>
                  <TD at="hide" className="num">{formatDate(p.created_at)}</TD>
                  <TD at="value" align="right"><Button size="sm" variant="ghost" aria-label={`Edit ${p.full_name || p.email}`} onClick={() => setEditing(p)}>Edit</Button></TD>
                </TR>
              ))}
            </TBody>
          </Table>
        )}
      </>}
      <AddTeamMemberModal open={adding} onClose={() => setAdding(false)} onCreated={reload} />
      <EditTeamMemberModal member={editing} onClose={() => setEditing(null)} onSaved={reload} />
    </>
  )
}
