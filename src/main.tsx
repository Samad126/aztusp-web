import { StrictMode } from 'react'
import * as Sentry from '@sentry/react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import '@fontsource/roboto/latin-400.css'
import '@fontsource/roboto/latin-500.css'
import '@fontsource/roboto/latin-700.css'
import '@fontsource/roboto/latin-ext-400.css'
import '@fontsource/roboto/latin-ext-500.css'
import '@fontsource/roboto/latin-ext-700.css'
import App from './App.tsx'
import CrashFallback from './components/shell/CrashFallback.tsx'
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
