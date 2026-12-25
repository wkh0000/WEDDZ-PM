import { useEffect, useState } from 'react'
import PageHeader from '@/components/layout/PageHeader'
import { ROLE_NAMES } from '@/components/layout/nav'
import { Section } from '@/components/ui/Card'
import { Segmented } from '@/components/ui/Tabs'
import Input from '@/components/ui/Input'
import Button from '@/components/ui/Button'
import Avatar from '@/components/ui/Avatar'
import { useAuth } from '@/context/AuthContext'
import { useToast } from '@/context/ToastContext'
import { say, sayAuth } from '@/lib/errors'
import { getTheme, setTheme } from '@/lib/theme'
import { useTitle } from '@/hooks/usePage'

export default function AccountPage() {
  const { profile, updateOwnProfile, setPassword } = useAuth()
  const toast = useToast()
  const [name, setName] = useState(profile.full_name ?? '')
  const [saving, setSaving] = useState(false)
  const [pw, setPw] = useState({ first: '', again: '' })
  const [pwErrors, setPwErrors] = useState({})
  const [changing, setChanging] = useState(false)
  const [theme, choose] = useState(getTheme)
  useTitle('My account')
  useEffect(() => setName(profile.full_name ?? ''), [profile.full_name])

  async function saveName(e) {
    e.preventDefault()
    if (!name.trim()) return toast.error('Type a name first.')
    setSaving(true)
    try { await updateOwnProfile({ full_name: name.trim() }); toast.success('Name saved.') }
    catch (err) { toast.error(say(err, 'The name was not saved.')) }
    finally { setSaving(false) }
  }
  async function savePassword(e) {
    e.preventDefault()
    const wrong = { first: pw.first.length < 8 ? 'Use at least 8 characters.' : '', again: pw.first === pw.again ? '' : 'The two passwords are not the same.' }
    setPwErrors(wrong)
    if (wrong.first || wrong.again) return
    setChanging(true)
    try { await setPassword(pw.first); setPw({ first: '', again: '' }); toast.success('Password changed. Use the new one next time you sign in.') }
    catch (err) { setPwErrors({ first: sayAuth(err) }) }
    finally { setChanging(false) }
  }
  const typed = k => e => { setPw(p => ({ ...p, [k]: e.target.value })); setPwErrors({}) }

  return (
    <div className="max-w-xl">
      <PageHeader title="My account" />
      <div className="strip flex items-center gap-4 px-5 py-4">
        <Avatar name={profile.full_name || profile.email} src={profile.avatar_url} size="lg" />
        <div className="min-w-0">
          <div className="truncate text-md font-semibold">{profile.full_name || 'No name yet'}</div>
          <div className="truncate text-soft">{profile.email}</div>
          <div className="text-soft">{ROLE_NAMES[profile.role]}</div>
        </div>
      </div>

      <div className="mt-8 space-y-9">
        <Section id="name" title="Name">
          <form onSubmit={saveName} className="flex flex-wrap items-end gap-2">
            <Input label="Full name" autoComplete="name" value={name} onChange={e => setName(e.target.value)} wrapClassName="flex-1 basis-56" />
            <Button type="submit" variant="subtle" className="h-10" loading={saving} disabled={name.trim() === (profile.full_name ?? '')}>Save name</Button>
          </form>
          <p className="mt-2 text-sm text-soft">A super admin can change your email address.</p>
        </Section>

        <Section id="look" title="Look">
          <Segmented label="Light or dark" value={theme} onChange={v => { setTheme(v); choose(v) }} items={[{ value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }, { value: 'auto', label: 'Same as this device' }]} />
        </Section>

        <Section id="password" title="Password">
          <form onSubmit={savePassword} noValidate className="space-y-4">
            <input type="email" name="email" autoComplete="username" value={profile.email} readOnly hidden />
            <Input label="New password" type="password" autoComplete="new-password" value={pw.first} onChange={typed('first')} error={pwErrors.first} hint="At least 8 characters." />
            <Input label="The same again" type="password" autoComplete="new-password" value={pw.again} onChange={typed('again')} error={pwErrors.again} />
            <Button type="submit" variant="subtle" loading={changing} disabled={!pw.first}>Change password</Button>
          </form>
        </Section>
      </div>
    </div>
  )
}
