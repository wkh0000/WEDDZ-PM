import { supabase } from '@/lib/supabase'

const ok = ({ data, error }) => { if (error) throw error; return data }

/** Our server functions answer with { error: 'words' }; the client hides that behind "non-2xx status code". */
async function call(name, body) {
  const { data, error } = await supabase.functions.invoke(name, { body })
  if (error) {
    const said = await error.context?.json?.().catch(() => null)
    throw said?.error ? new Error(said.error) : error
  }
  if (data?.error) throw new Error(data.error)
  return data
}

export const listProfiles = async () => ok(await supabase.from('profiles').select('id, email, full_name, role, active, avatar_url, created_at, employee_id').order('created_at'))
export const updateProfile = async (id, updates) => ok(await supabase.from('profiles').update(updates).eq('id', id).select().single())
export const createTeamMember = async member => (await call('create-team-member', member))?.user

/** A password to hand over once. Without letters that look alike, and from the browser's safe random numbers. */
export function generateTempPassword(length = 12) {
  const sets = ['abcdefghjkmnpqrstuvwxyz', 'ABCDEFGHJKMNPQRSTUVWXYZ', '23456789'], all = sets.join('')
  const below = n => { const max = Math.floor(2 ** 32 / n) * n, r = new Uint32Array(1); do crypto.getRandomValues(r); while (r[0] >= max); return r[0] % n }
  const chars = [...sets, ...Array(length - sets.length).fill(all)].map(s => s[below(s.length)])
  for (let i = chars.length - 1; i > 0; i--) { const j = below(i + 1); [chars[i], chars[j]] = [chars[j], chars[i]] }
  return chars.join('')
}

/** format: 'json' | 'sql' | 'both'. Emails it, or gives the files back when mode is 'download'. */
export const triggerBackup = ({ mode = 'email', format = 'both', emailTo } = {}) =>
  call('backup-snapshot', { format, ...(mode === 'download' && { download_only: true }), ...(emailTo && { email_to: emailTo }) })
