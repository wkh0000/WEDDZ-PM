import { Suspense } from 'react'
import AppRoutes from '@/routes'

export default function App() {
  // The shell has its own waiting state; this one is for the pages without it.
  return <Suspense fallback={null}><AppRoutes /></Suspense>
}
