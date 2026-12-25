import { lazy, useEffect } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext'
import ProtectedRoute from '@/components/ProtectedRoute'
import RoleGate from '@/components/RoleGate'
import AppShell from '@/components/layout/AppShell'
import NotFoundPage from '@/components/NotFoundPage'
import LoginPage from '@/features/auth/pages/LoginPage'
import NewPasswordPage from '@/features/auth/pages/NewPasswordPage'

// Every page is a file of its own, so the first one opens fast. The others follow when the browser has nothing to do.
const pages = {
  Signup:         () => import('@/features/auth/pages/SignupPage'),
  ForgotPassword: () => import('@/features/auth/pages/ForgotPasswordPage'),
  Account:        () => import('@/features/auth/pages/AccountPage'),
  Dashboard:      () => import('@/features/dashboard/pages/DashboardPage'),
  Customers:      () => import('@/features/customers/pages/CustomersListPage'),
  Customer:       () => import('@/features/customers/pages/CustomerDetailPage'),
  Projects:       () => import('@/features/projects/pages/ProjectsListPage'),
  Project:        () => import('@/features/projects/pages/ProjectDetailPage'),
  Board:          () => import('@/features/tasks/pages/BoardPage'),
  Invoices:       () => import('@/features/invoices/pages/InvoicesListPage'),
  Invoice:        () => import('@/features/invoices/pages/InvoiceDetailPage'),
  InvoicePrint:   () => import('@/features/invoices/pages/InvoicePrintPage'),
  Expenses:       () => import('@/features/expenses/pages/ExpensesListPage'),
  Cashflow:       () => import('@/features/insights/pages/CashflowPage'),
  Insights:       () => import('@/features/insights/pages/InsightsPage'),
  Employees:      () => import('@/features/employees/pages/EmployeesListPage'),
  Employee:       () => import('@/features/employees/pages/EmployeeDetailPage'),
  Salaries:       () => import('@/features/employees/pages/SalariesPage'),
  Reports:        () => import('@/features/reports/pages/ReportsPage'),
  Users:          () => import('@/features/admin/pages/UsersListPage'),
  Backups:        () => import('@/features/admin/pages/BackupsPage'),
  Inventory:      () => import('@/features/inventory/pages/InventoryLayout'),
  Stock:          () => import('@/features/inventory/pages/StockPage'),
  Trips:          () => import('@/features/inventory/pages/DeploymentsPage'),
  Trip:           () => import('@/features/inventory/pages/DeploymentDetailPage'),
  Movements:      () => import('@/features/inventory/pages/MovementsPage'),
  Documents:      () => import('@/features/inventory/pages/DocumentsPage'),
  InvoiceBuilder: () => import('@/features/inventory/pages/InvoiceBuilderPage'),
  Products:       () => import('@/features/inventory/pages/ProductsPage'),
  Locations:      () => import('@/features/inventory/pages/LocationsPage'),
  Counts:         () => import('@/features/inventory/pages/ReconciliationPage')
}
const P = Object.fromEntries(Object.entries(pages).map(([name, load]) => [name, lazy(load)]))
const stockOnly = /^(Account|Inventory|Stock|Trips?|Movements|Documents|Products|Locations|Counts)$/
const bossOnly = /^(Employees?|Salaries|Reports|Users|Backups)$/

/** Fetches the rest of the pages this person can open, one after the other, once things are quiet. */
function useFetchAhead(role) {
  useEffect(() => {
    if (!role || navigator.connection?.saveData) return
    const rest = Object.keys(pages).filter(n => !/^(Signup|ForgotPassword)$/.test(n) && (role === 'inventory' ? stockOnly.test(n) : role === 'super_admin' || !bossOnly.test(n)))
    const idle = window.requestIdleCallback ?? (f => setTimeout(f, 200))
    let stop = false
    const next = () => { const n = rest.shift(); if (n && !stop) pages[n]().then(() => idle(next), () => {}) }
    const t = setTimeout(() => idle(next), 1500)
    return () => { stop = true; clearTimeout(t) }
  }, [role])
}

/** An inventory-only account lives under /inventory, plus its own account page. */
function InventoryScope({ children }) {
  const { role } = useAuth()
  const { pathname } = useLocation()
  return role === 'inventory' && !pathname.startsWith('/inventory') && pathname !== '/account' ? <Navigate to="/inventory" replace /> : children
}

const boss = page => <RoleGate>{page}</RoleGate>

export default function AppRoutes() {
  const { recovering, isAuthed, role } = useAuth()
  useFetchAhead(role)
  if (recovering && isAuthed) return <NewPasswordPage />
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/signup" element={<P.Signup />} />
      <Route path="/forgot-password" element={<P.ForgotPassword />} />
      <Route path="/invoices/:invoiceNo/print" element={<ProtectedRoute><InventoryScope><P.InvoicePrint /></InventoryScope></ProtectedRoute>} />

      <Route element={<ProtectedRoute><InventoryScope><AppShell /></InventoryScope></ProtectedRoute>}>
        <Route path="/" element={<P.Dashboard />} />
        <Route path="/customers" element={<P.Customers />} />
        <Route path="/customers/:slug" element={<P.Customer />} />
        <Route path="/projects" element={<P.Projects />} />
        <Route path="/projects/:slug" element={<P.Project />} />
        <Route path="/projects/:slug/board" element={<P.Board />} />
        <Route path="/invoices" element={<P.Invoices />} />
        <Route path="/invoices/:invoiceNo" element={<P.Invoice />} />
        <Route path="/expenses" element={<P.Expenses />} />
        <Route path="/cashflow" element={<P.Cashflow />} />
        <Route path="/insights" element={<P.Insights />} />

        <Route path="/employees" element={boss(<P.Employees />)} />
        <Route path="/employees/:slug" element={boss(<P.Employee />)} />
        <Route path="/salaries" element={boss(<P.Salaries />)} />
        <Route path="/reports" element={boss(<P.Reports />)} />
        <Route path="/admin/users" element={boss(<P.Users />)} />
        <Route path="/admin/backups" element={boss(<P.Backups />)} />

        <Route path="/inventory" element={<P.Inventory />}>
          <Route index element={<P.Stock />} />
          <Route path="deployments" element={<P.Trips />} />
          <Route path="deployments/:id" element={<P.Trip />} />
          <Route path="movements" element={<P.Movements />} />
          <Route path="documents" element={<P.Documents />} />
          <Route path="invoices/new" element={<P.InvoiceBuilder />} />
          <Route path="products" element={<P.Products />} />
          <Route path="locations" element={<P.Locations />} />
          <Route path="reconciliation" element={<P.Counts />} />
        </Route>
        <Route path="/account" element={<P.Account />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}
