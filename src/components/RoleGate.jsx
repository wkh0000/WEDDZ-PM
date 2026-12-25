import { useAuth } from '@/context/AuthContext'
import NotFoundPage from '@/components/NotFoundPage'

/** Shows a page only to super admins. The database refuses the others as well; this only spares them an empty page. */
export default function RoleGate({ children }) {
  const { isSuperAdmin } = useAuth()
  return isSuperAdmin ? children : <NotFoundPage title="This page is for super admins">Ask one of them if you need something from it.</NotFoundPage>
}
