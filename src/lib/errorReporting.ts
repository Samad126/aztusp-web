// Sends errors to Sentry so failures on students' devices (e.g. "Cannot reach the server") can be investigated.
// Off unless VITE_SENTRY_DSN is set at build time. A browser DSN is public by design: it only allows sending events.
import * as Sentry from '@sentry/react'

const DSN: string | undefined = import.meta.env.VITE_SENTRY_DSN

export const reportingEnabled = Boolean(DSN)

export function initErrorReporting(apiBase: string) {
  if (!DSN) return
  Sentry.init({
    dsn: DSN,
    environment: import.meta.env.VITE_SENTRY_ENVIRONMENT ?? (import.meta.env.DEV ? 'development' : 'production'),
    release: `aztusp-web@${__APP_VERSION__}`,
    integrations: [Sentry.browserTracingIntegration()],
    // Traces link a frontend error with the backend error from the same request (the API allows the headers).
    tracesSampleRate: 0.1,
    tracePropagationTargets: apiBase ? [apiBase] : [/^\//],
    beforeSend(event) {
      // Tokens and password forms never leave the browser.
      if (event.request) {
        delete event.request.data
        delete event.request.cookies
        if (event.request.headers) delete event.request.headers.Authorization
      }
      return event
    },
    beforeBreadcrumb(crumb) {
      if (crumb.category === 'fetch' || crumb.category === 'xhr') delete crumb.data?.request_body
      return crumb
    },
  })
}

interface RequestInfo {
  method: string
  path: string
  api: string
}

/** fetch() threw: the request never got an answer (server down, proxy, CORS, or the device's network). */
export function reportNetworkError(error: unknown, { method, path, api }: RequestInfo) {
  if (!DSN) return
  const endpoint = path.split('?')[0]
  Sentry.withScope((scope) => {
    scope.setTag('kind', 'network')
    scope.setTag('endpoint', endpoint)
    scope.setContext('request', {
      method,
      endpoint,
      api,
      online: navigator.onLine,
      connection: (navigator as { connection?: { effectiveType?: string } }).connection?.effectiveType ?? null,
      browserError: error instanceof Error ? `${error.name}: ${error.message}` : String(error),
    })
    scope.setFingerprint(['network', method, endpoint])
    const reported = new Error(`Network error: ${method} ${endpoint}`)
    reported.name = 'NetworkError'
    Sentry.captureException(reported)
  })
}

/** The API answered with a server error (5xx). */
export function reportServerError(status: number, detail: string, { method, path, api }: RequestInfo) {
  if (!DSN) return
  const endpoint = path.split('?')[0]
  Sentry.withScope((scope) => {
    scope.setTag('kind', 'server')
    scope.setTag('status', String(status))
    scope.setTag('endpoint', endpoint)
    scope.setContext('response', { method, endpoint, api, status, detail })
    scope.setFingerprint(['server', String(status), method, endpoint])
    const reported = new Error(`HTTP ${status}: ${method} ${endpoint}`)
    reported.name = 'ServerError'
    Sentry.captureException(reported)
  })
}
