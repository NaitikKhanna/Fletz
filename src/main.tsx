import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import AuthProvider from './auth'
import PublicQuotePage from './PublicQuotePage'
import { loadAppSettings, applyTheme } from './appSettings'
import './index.css'

if (window.location.pathname.startsWith('/q/')) {
  // Customer quote link: no login
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <PublicQuotePage />
    </StrictMode>,
  )
} else {
  applyTheme(loadAppSettings().theme)
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <AuthProvider>
        <App />
      </AuthProvider>
    </StrictMode>,
  )
}