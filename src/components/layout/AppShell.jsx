import { Suspense, useEffect, useMemo, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext'
import { useRouteChange } from '@/hooks/useRouteChange'
import { LoadError } from '@/components/ui/EmptyState'
import Button from '@/components/ui/Button'
import ErrorBoundary from '@/components/ErrorBoundary'
import ChatPanel from '@/features/assistant/components/ChatPanel'
import Band from './Band'
import JumpTo from './JumpTo'
import PageBones from './PageBones'
import PhoneBar from './PhoneBar'
import SideNav from './SideNav'
import { navFor, phonePlaces } from './nav'

export default function AppShell() {
  const { role, profile, profileError, refreshProfile, signOut } = useAuth()
  const [search, setSearch] = useState(false)
  const [ask, setAsk] = useState(false)
  const groups = useMemo(() => navFor(role), [role])
  const on = profile?.active === true
  const { pathname } = useLocation()
  useRouteChange()

  useEffect(() => {
    if (!on) return
    const key = e => { if (e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey) { e.preventDefault(); setSearch(s => !s) } }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [on])

  return (
    <>
      <a href="#main" className="fixed -top-20 left-3 z-toast rounded bg-raised px-4 py-2 font-medium text-link shadow-pop focus:top-3">Skip to the page</a>
      <Band onSearch={on ? () => setSearch(true) : null} onAsk={on && role !== 'inventory' ? () => setAsk(true) : null} />
      <div className={on ? 'md:grid md:grid-cols-[92px_minmax(0,1fr)] lg:grid-cols-[216px_minmax(0,1fr)]' : undefined}>
        {on && <SideNav groups={groups} />}
        <main id="main" tabIndex={-1} className="min-w-0 outline-none">
          <div className="px-safe mx-auto max-w-page has-[[data-full]]:max-w-none pb-[calc(92px+env(safe-area-inset-bottom))] pt-5 [--px:16px] md:pb-16 md:pt-7 md:[--px:24px] lg:[--px:36px]">
            {profileError && !profile ? <LoadError error={profileError} onRetry={refreshProfile} what="your account" />
              : !profile ? <PageBones />
              : !on ? <SwitchedOff onLeave={signOut} />
              : <ErrorBoundary resetKey={pathname}><Suspense fallback={<PageBones />}><Outlet /></Suspense></ErrorBoundary>}
          </div>
        </main>
      </div>
      {on && <PhoneBar places={phonePlaces(role)} groups={groups} />}
      {on && <JumpTo open={search} onClose={() => setSearch(false)} role={role} />}
      {on && role !== 'inventory' && <ChatPanel open={ask} onClose={() => setAsk(false)} />}
    </>
  )
}

function SwitchedOff({ onLeave }) {
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <h1 className="wide text-xl font-semibold">Your account is switched off</h1>
      <p className="mt-2 text-soft">A super admin can switch it on again under Team members. Until then there is nothing to see here.</p>
      <Button variant="subtle" className="mt-6" onClick={onLeave}>Sign out</Button>
    </div>
  )
}
