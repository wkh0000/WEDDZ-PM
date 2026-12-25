import { useState } from 'react'
import { Download, Mail } from 'lucide-react'
import PageHeader from '@/components/layout/PageHeader'
import Button from '@/components/ui/Button'
import { Section } from '@/components/ui/Card'
import Input from '@/components/ui/Input'
import { StatusMark } from '@/components/ui/Status'
import { useAuth } from '@/context/AuthContext'
import { useToast } from '@/context/ToastContext'
import { useTitle } from '@/hooks/usePage'
import { formatBytes } from '@/lib/format'
import { say } from '@/lib/errors'
import { triggerBackup } from '../api'

const PARTS = [
  ['Customers', 'customers'], ['Projects', 'projects'], ['Phases', 'project_phases'], ['Documents, as a list', 'project_documents'], ['Tasks', 'tasks'], ['Invoices', 'invoices'], ['Expenses', 'expenses'],
  ['Employees', 'employees'], ['Salaries', 'salaries'], ['Advances', 'salary_advances'], ['Team members', 'profiles'], ['Stock products', 'inv_products'], ['Stock movements', 'inv_movements'], ['Stock documents', 'inv_documents']
]

function saveFile(base64, name, type) {
  const url = URL.createObjectURL(new Blob([Uint8Array.from(atob(base64), c => c.charCodeAt(0))], { type }))
  const a = Object.assign(document.createElement('a'), { href: url, download: name })
  document.body.append(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

export default function BackupsPage() {
  const toast = useToast()
  const { profile } = useAuth()
  const [to, setTo] = useState(profile.email ?? '')
  const [busy, setBusy] = useState('')
  const [last, setLast] = useState(null)
  useTitle('Backups')

  async function make(kind, options, done) {
    setBusy(kind)
    try { const r = await triggerBackup(options); setLast(r); done(r) }
    catch (err) { toast.error(say(err, 'The backup was not made.')) }
    finally { setBusy('') }
  }
  const mail = e => { e.preventDefault(); make('mail', { mode: 'email', format: 'sql', emailTo: to.trim() || undefined }, r => toast.success(`The backup is on its way to ${r.sent_to}.`)) }
  const load = format => make(format, { mode: 'download', format }, r => {
    if (r.sql_base64) saveFile(r.sql_base64, r.sql_filename, 'application/sql')
    if (r.content_base64) saveFile(r.content_base64, r.filename, 'application/json')
    toast.success('The backup is in your downloads.')
  })
  const counts = last?.counts, stock = counts && 'inv_movements' in counts

  return (
    <div className="max-w-2xl">
      <PageHeader title="Backups" description="Every night at 3 o’clock a copy of the data is emailed by itself. Here you can make one at any time." />
      <div className="space-y-9">
        <Section id="download" title="Save a copy on this computer">
          <p className="mb-3 text-soft">Keep it somewhere else too, such as a USB stick. It has names, salaries and amounts in it, so keep it private.</p>
          <div className="flex flex-wrap gap-2">
            <Button leftIcon={<Download className="h-4 w-4" />} loading={busy === 'sql'} disabled={!!busy && busy !== 'sql'} onClick={() => load('sql')}>Download backup</Button>
            <Button variant="subtle" loading={busy === 'json'} disabled={!!busy && busy !== 'json'} onClick={() => load('json')}>To read (JSON)</Button>
            <Button variant="subtle" loading={busy === 'both'} disabled={!!busy && busy !== 'both'} onClick={() => load('both')}>Both</Button>
          </div>
          <p className="mt-2 text-sm text-soft">The first one is for putting everything back. The JSON file is for looking things up.</p>
        </Section>
        <Section id="mail" title="Email a copy">
          <form onSubmit={mail} className="flex flex-wrap items-end gap-2">
            <Input label="To" type="email" autoComplete="email" spellCheck={false} value={to} onChange={e => setTo(e.target.value)} hint="Empty: the address the nightly copy goes to." wrapClassName="flex-1 basis-64" />
            <Button type="submit" variant="subtle" className="mb-[22px] h-10" leftIcon={<Mail className="h-4 w-4" />} loading={busy === 'mail'} disabled={!!busy && busy !== 'mail'}>Email it</Button>
          </form>
        </Section>
        {counts && (
          <Section id="last" title="In this copy" note={formatBytes(last.sql_size_bytes || last.snapshot_size_bytes)}>
            {!stock && <p className="mb-3 flex gap-2 rounded bg-warn-soft px-4 py-2.5"><StatusMark mark="late" tone="warn" className="mt-[3px]" /><span><strong className="font-semibold">Inventory is not in it.</strong> The backup program on the server is older than Inventory and has to be renewed once.</span></p>}
            <dl className="grid gap-x-10 sm:grid-cols-2">
              {PARTS.filter(([, t]) => t in counts).map(([label, t]) => <div key={t} className="flex justify-between gap-4 border-b border-line py-2"><dt className="text-soft">{label}</dt><dd className="num font-medium">{counts[t].toLocaleString('en-LK')}</dd></div>)}
            </dl>
            <p className="mt-3 text-sm text-soft">Uploaded files, such as receipts and PDFs, are not part of a backup. Supabase keeps those.</p>
          </Section>
        )}
      </div>
    </div>
  )
}
