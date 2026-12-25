import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App.jsx'
import { ToastProvider } from '@/context/ToastContext'
import { AuthProvider } from '@/context/AuthContext'
import ErrorBoundary from '@/components/ErrorBoundary'
import '@/lib/theme'
import './index.css'

// A new version replaces the page files. Somebody who still has the old one open gets the new one on their next click.
addEventListener('vite:preloadError', e => {
  if (Date.now() - Number(sessionStorage.getItem('weddzpm.reloaded') ?? 0) < 30_000) return
  e.preventDefault()
  sessionStorage.setItem('weddzpm.reloaded', Date.now())
  location.reload()
})

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ErrorBoundary>
      {/* No transitions: the search words live in the address, and a field must show each letter at once. */}
      <BrowserRouter future={{ v7_startTransition: false, v7_relativeSplatPath: true }}>
        <ToastProvider>
          <AuthProvider>
            <App />
          </AuthProvider>
        </ToastProvider>
      </BrowserRouter>
    </ErrorBoundary>
  </React.StrictMode>
)
