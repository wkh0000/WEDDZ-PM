import { createContext, useContext, useMemo } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext'
import { STOCK_PLACES } from '@/components/layout/nav'
import PageBones from '@/components/layout/PageBones'
import { LoadError } from '@/components/ui/EmptyState'
import { useGlide } from '@/hooks/useGlide'
import { useLoad } from '@/hooks/useLoad'
import { cn } from '@/lib/cn'
import * as api from '../api'
import { stockFromRows } from '../lib/stock'

const InventoryContext = createContext(null)

/** { products, locations, clients, stock, reload, can }. The pages of Inventory show only once it is loaded. */
export const useInventory = () => useContext(InventoryContext)

async function load() {
  const [products, locations, clients, rows] = await Promise.all([api.listProducts(), api.listLocations(), api.listClients(), api.getStock()])
  return { products, locations, clients, stock: stockFromRows(rows) }
}

export default function InventoryLayout() {
  const { role } = useAuth()
  const { data, error, reload } = useLoad('inventory', load)
  const value = useMemo(() => data && {
    ...data, reload,
    // money, prices and products, corrections: the database checks the same
    can: { finance: role === 'super_admin' || role === 'member', manage: role === 'super_admin' || role === 'inventory', admin: role === 'super_admin' }
  }, [data, reload, role])
  return (
    <>
      {role !== 'inventory' && <Places />}
      {error && !data ? <LoadError error={error} onRetry={reload} what="Inventory" /> : !value ? <PageBones /> : <InventoryContext.Provider value={value}><Outlet /></InventoryContext.Provider>}
    </>
  )
}

/** An inventory-only account has these places in its main menu instead. */
function Places() {
  const { pathname } = useLocation()
  const row = useGlide(pathname, '[aria-current="page"]')
  return (
    <nav aria-label="Inventory" className="scroll-calm -mx-4 -mt-2 mb-6 overflow-x-auto border-b border-line px-4 sm:mx-0 sm:px-0" style={{ scrollbarWidth: 'none' }}>
      <div ref={row} className="relative flex w-max gap-1">
        {STOCK_PLACES.map(p => (
          <NavLink key={p.to} to={p.to} end={p.end} className={({ isActive }) => cn('flex h-10 items-center whitespace-nowrap rounded px-2.5 font-medium transition-colors focus-visible:[outline-offset:-3px]', isActive ? 'text-ink' : 'text-soft hover:text-ink')}>{p.label}</NavLink>
        ))}
        <span aria-hidden="true" className="glide inset-x-0 bottom-0 h-0.5 [--glide-r:0px] [--glide:rgb(var(--accent))]" />
      </div>
    </nav>
  )
}
