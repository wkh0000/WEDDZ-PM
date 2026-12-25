import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext'

/** Only for people who are signed in. After signing in they come back to where they wanted to go. */
export default function ProtectedRoute({ children }) {
  const { isAuthed, loading } = useAuth()
  const { pathname, search } = useLocation()
  if (loading) return <div className="h-band border-b-2 border-rule bg-band" aria-busy="true" />
  if (!isAuthed) return <Navigate to="/login" replace state={{ from: pathname + search }} />
  return children
}
