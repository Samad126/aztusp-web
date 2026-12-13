import { StrictMode } from 'react'
import * as Sentry from '@sentry/react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App.tsx'
import CrashFallback from './components/CrashFallback.tsx'
import './pwa/installPrompt.ts'
import { registerServiceWorker } from './pwa/serviceWorker.ts'
import { API_BASE } from './api/client.ts'
import { initErrorReporting } from './lib/errorReporting.ts'
import { reloadOnStaleImports } from './lib/staleBuild.ts'

// First, so errors during startup are reported too.
initErrorReporting(API_BASE)
registerServiceWorker()
reloadOnStaleImports()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Sentry.ErrorBoundary fallback={<CrashFallback />}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </Sentry.ErrorBoundary>
  </StrictMode>,
)
