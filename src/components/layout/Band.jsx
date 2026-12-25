import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ChevronDown, LogOut, MessageCircle, Monitor, Moon, Search, Settings, Sun } from 'lucide-react'
import Avatar from '@/components/ui/Avatar'
import DropdownMenu from '@/components/ui/DropdownMenu'
import { useAuth } from '@/context/AuthContext'
import { useToast } from '@/context/ToastContext'
import { getTheme, setTheme } from '@/lib/theme'
import Logo from './Logo'
import { ROLE_NAMES } from './nav'

const mac = /Mac|iPhone|iPad/.test(navigator.platform)
const onBand = 'btn text-band-soft hover:bg-band-well hover:text-band-ink'

/** The head of the letterhead: navy, with the thin red rule under it. */
export default function Band({ onSearch, onAsk }) {
  return (
    <header className="no-print on-band px-safe sticky top-0 z-band border-b-2 border-rule bg-band">
      <div className="flex h-[52px] items-center gap-1.5 pl-3.5 pr-2 sm:gap-2 md:pl-5 md:pr-3">
        <Link to="/" aria-label="WEDDZ PM, to the first page" className="mr-auto rounded py-1 pr-2"><Logo /></Link>
        {onSearch && (
          <button type="button" onClick={onSearch} aria-haspopup="dialog" aria-keyshortcuts={mac ? 'Meta+K' : 'Control+K'} aria-label="Search" className={`${onBand} btn-icon h-8 w-9 border-band-edge/0 md:w-64 md:justify-start md:border-band-well md:bg-band-well/50 md:px-2.5 md:font-normal lg:w-80`}>
            <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="hidden md:inline">Search</span>
            <kbd className="ml-auto hidden font-sans text-xs md:inline">{mac ? '⌘K' : 'Ctrl K'}</kbd>
          </button>
        )}
        {onAsk && (
          <button type="button" onClick={onAsk} aria-haspopup="dialog" aria-label="Ask the assistant" className={`${onBand} btn-icon h-8 w-9 md:w-auto md:px-3`}>
            <MessageCircle className="h-4 w-4" aria-hidden="true" /><span className="hidden md:inline">Ask</span>
          </button>
        )}
        <AccountMenu />
      </div>
    </header>
  )
}

function AccountMenu() {
  const { profile, user, signOut } = useAuth()
  const [theme, choose] = useState(getTheme)
  const navigate = useNavigate()
  const toast = useToast()
  const name = profile?.full_name || profile?.email || user?.email
  const pick = v => () => { setTheme(v); choose(v) }
  async function leave() {
    try { await signOut(); navigate('/login', { replace: true }) }
    catch { toast.error('Could not sign out. Check the connection and try again.') }
  }
  return (
    <DropdownMenu
      width={232}
      trigger={
        <button type="button" aria-label={`Account: ${name}`} className={`${onBand} h-9 gap-2 pl-1.5 pr-1.5 max-md:min-w-11`}>
          <Avatar name={name} src={profile?.avatar_url} size="xs" className="h-7 w-7" />
          <span className="hidden max-w-[160px] truncate lg:inline">{name}</span>
          <ChevronDown className="hidden h-3.5 w-3.5 lg:inline" aria-hidden="true" />
        </button>
      }
      items={[
        { heading: <><span className="block truncate text-base font-semibold text-ink">{name}</span>{ROLE_NAMES[profile?.role]}</> },
        { label: 'My account', icon: Settings, to: '/account' },
        { separator: true },
        { label: 'Light', icon: Sun, checked: theme === 'light', onClick: pick('light') },
        { label: 'Dark', icon: Moon, checked: theme === 'dark', onClick: pick('dark') },
        { label: 'Same as this device', icon: Monitor, checked: theme === 'auto', onClick: pick('auto') },
        { separator: true },
        { label: 'Sign out', icon: LogOut, onClick: leave }
      ]}
    />
  )
}
