import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { forgetAll } from '@/hooks/useLoad'

const AuthContext = createContext(null)

// The link in the "forgot password" email signs the person in and says so in the address.
// Read it before the Supabase client cleans the address up.
const arrived = new URLSearchParams(window.location.hash.slice(1))
const RECOVERING = 'weddzpm.new-password'
if (arrived.get('type') === 'recovery') sessionStorage.setItem(RECOVERING, '1')
/** 'expired' when the person came with an email link that no longer works. */
export const linkProblem = arrived.get('error_code') ? 'expired' : null

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [profile, setProfile] = useState(null)
  const [profileError, setProfileError] = useState(null)
  const [loading, setLoading] = useState(true)
  const [recovering, setRecovering] = useState(() => sessionStorage.getItem(RECOVERING) === '1')
  const userId = session?.user?.id ?? null

  // Never await a Supabase call inside this callback: the client holds its auth lock while it runs,
  // and a query waits for the same lock, so the page would hang on a hard refresh.
  useEffect(() => {
    let mounted = true
    supabase.auth.getSession()
      .then(({ data }) => { if (mounted) { setSession(data.session); setLoading(false) } })
      .catch(() => { if (mounted) setLoading(false) })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, next) => {
      if (!mounted) return
      if (event === 'PASSWORD_RECOVERY') { sessionStorage.setItem(RECOVERING, '1'); setRecovering(true) }
      if (event === 'SIGNED_OUT') { forgetAll(); sessionStorage.removeItem(RECOVERING); setRecovering(false) }
      setSession(next)
      setLoading(false)
    })
    return () => { mounted = false; subscription.unsubscribe() }
  }, [])

  const refreshProfile = useCallback(async () => {
    if (!userId) return
    const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).single()
    if (error) { console.warn('[auth] profile load failed:', error.message); setProfileError(error) }
    else { setProfile(data); setProfileError(null) }
  }, [userId])

  // Once per person, not on every quiet renewal of their session.
  useEffect(() => {
    setProfile(p => (p?.id === userId ? p : null))
    setProfileError(null)
    refreshProfile().catch(setProfileError)
  }, [userId, refreshProfile])

  const value = useMemo(() => ({
    session,
    user: session?.user ?? null,
    profile,
    profileError,
    role: profile?.role ?? null,
    isSuperAdmin: profile?.role === 'super_admin',
    isAuthed: !!userId,
    loading,
    recovering,
    refreshProfile,
    async signIn(email, password) {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) throw error
      return data
    },
    async signUp(email, password, fullName) {
      const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { full_name: fullName ?? '' } } })
      if (error) throw error
      return data
    },
    async signOut() {
      forgetAll()
      const { error } = await supabase.auth.signOut()
      if (error) throw error
    },
    async sendPasswordReset(email) {
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/login` })
      if (error) throw error
    },
    async setPassword(password) {
      const { error } = await supabase.auth.updateUser({ password })
      if (error) throw error
      sessionStorage.removeItem(RECOVERING)
      setRecovering(false)
    },
    async updateOwnProfile(updates) {
      if (!profile) return
      const { data, error } = await supabase.from('profiles').update(updates).eq('id', profile.id).select().single()
      if (error) throw error
      setProfile(data)
      return data
    }
  }), [session, userId, profile, profileError, loading, recovering, refreshProfile])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
