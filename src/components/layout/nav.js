import {
  ArrowDownUp, ArrowLeftRight, Banknote, BarChart3, Boxes, ClipboardList, Contact, Database, FileText, Files,
  FolderKanban, House, MapPin, Receipt, Scale, Tags, Truck, UserCog, Users
} from 'lucide-react'

export const ROLE_NAMES = { super_admin: 'Super admin', member: 'Team member', inventory: 'Inventory only' }

/** The parts of Inventory: tabs on its own pages, and the whole menu of an inventory-only account. */
export const STOCK_PLACES = [
  { to: '/inventory', label: 'Stock', icon: Boxes, end: true },
  { to: '/inventory/deployments', label: 'Trips', icon: Truck },
  { to: '/inventory/movements', label: 'Movements', icon: ArrowLeftRight },
  { to: '/inventory/documents', label: 'Documents', icon: Files },
  { to: '/inventory/products', label: 'Products', icon: Tags },
  { to: '/inventory/locations', label: 'Places', icon: MapPin },
  { to: '/inventory/reconciliation', label: 'Counts', icon: Scale }
]

/** What a person can go to, in the groups they think in. */
export function navFor(role) {
  if (role === 'inventory') return [{ title: 'Inventory', items: STOCK_PLACES }]
  const boss = role === 'super_admin'
  return [
    { items: [{ to: '/', label: 'Dashboard', icon: House, end: true }] },
    { title: 'Work', items: [
      { to: '/customers', label: 'Customers', icon: Users },
      { to: '/projects', label: 'Projects', icon: FolderKanban },
      { to: '/inventory', label: 'Inventory', icon: Boxes }
    ] },
    { title: 'Money', items: [
      { to: '/invoices', label: 'Invoices', icon: FileText },
      { to: '/expenses', label: 'Expenses', icon: Receipt },
      { to: '/cashflow', label: 'Cashflow', icon: ArrowDownUp },
      { to: '/insights', label: 'Insights', icon: BarChart3 },
      boss && { to: '/reports', label: 'Reports', icon: ClipboardList }
    ].filter(Boolean) },
    boss && { title: 'People', items: [
      { to: '/employees', label: 'Employees', icon: Contact },
      { to: '/salaries', label: 'Salaries', icon: Banknote },
      { to: '/admin/users', label: 'Team members', icon: UserCog }
    ] },
    boss && { title: 'System', items: [{ to: '/admin/backups', label: 'Backups', icon: Database }] }
  ].filter(Boolean)
}

/** The four places on the phone bar; the rest is under Menu. */
export const phonePlaces = role => role === 'inventory'
  ? STOCK_PLACES.slice(0, 4)
  : ['/', '/projects', '/invoices', '/expenses'].map(to => navFor(role).flatMap(g => g.items).find(i => i.to === to))

/** Things people often start, for the search box. */
export function actionsFor(role) {
  if (role === 'inventory') return [{ to: '/inventory/deployments?new=1', label: 'Plan a trip' }]
  return [
    { to: '/invoices?new=1', label: 'New invoice' },
    { to: '/expenses?new=1', label: 'Add expense' },
    { to: '/customers?new=1', label: 'Add customer' },
    { to: '/projects?new=1', label: 'New project' },
    { to: '/inventory/deployments?new=1', label: 'Plan a trip' }
  ]
}
