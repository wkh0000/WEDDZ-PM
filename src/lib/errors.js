/**
 * What went wrong, in words that help. `what` says what did not happen: say(err, 'The invoice was not saved.')
 * Messages our own database functions raise are already written for people and pass through.
 */
export function say(err, what = 'That did not work.') {
  const m = String(err?.message ?? err ?? ''), c = err?.code
  if (!navigator.onLine || /failed to fetch|networkerror|load failed|network request failed/i.test(m)) return `${what} There is no connection to the server. Check the internet, then try again.`
  if (/jwt|refresh token|session.*(missing|expired)/i.test(m)) return `${what} You have been signed out. Sign in again, then repeat it.`
  if (c === '42501' && !/super admin/i.test(m) || /row-level security|^forbidden$|permission denied/i.test(m)) return `${what} Your account is not allowed to do this.`
  if (c === '23505') return `${what} There is already one with this name or number.`
  if (c === '23503') return `${what} Something else still uses it.`
  if (c === '23514' || c === '22P02') return `${what} One of the values does not fit. Check the numbers and dates.`
  return m ? `${what} ${m}` : what
}

/** The same for signing in and passwords. */
export function sayAuth(err) {
  const m = String(err?.message ?? '')
  if (/invalid login credentials/i.test(m)) return 'That email and password do not belong together. Check both, or reset the password.'
  if (/email not confirmed/i.test(m)) return 'This email is not confirmed yet. Open the link in the email you got, then sign in.'
  if (/rate limit|too many|security purposes/i.test(m)) return 'Too many tries. Wait a minute, then try again.'
  if (/signups? not allowed|signup is disabled/i.test(m)) return 'New accounts are made by a super admin under Team members.'
  if (/different from the old/i.test(m)) return 'Choose a password that is different from the old one.'
  if (/password should|weak password/i.test(m)) return 'This password is too easy to guess. Use at least 8 characters.'
  return say(err, 'That did not work.')
}
