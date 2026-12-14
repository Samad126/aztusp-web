// Sends errors to Sentry so failures on students' devices (e.g. "Cannot reach the server") can be investigated.
// Off unless VITE_SENTRY_DSN is set at build time. A browser DSN is public by design: it only allows sending events.
import * as Sentry from '@sentry/react'

const DSN: string | undefined = import.meta.env.VITE_SENTRY_DSN

export const reportingEnabled = Boolean(DSN)

// A reload or navigation cuts off the requests still in flight, and the browser reports them as "Failed to fetch",
// the same as a real outage. Nothing is wrong then, so failures while the page is going away are not reported.
let leaving = false

/** Call right before reloading the page on purpose. Leaving by any other way is noticed through `pagehide`. */
export function markPageLeaving() {
  leaving = true
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', markPageLeaving)
  // Back/forward cache: the same page comes back to life, so its requests count again.
  window.addEventListener('pageshow', () => {
    leaving = false
  })
}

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
  if (!DSN || leaving) return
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
    // One issue for all of them: a dropped connection fails every request in flight, and one issue per endpoint
    // would turn a single blip into several. The endpoint stays as a tag.
    scope.setFingerprint(['network', api])
    const reported = new Error(`Cannot reach the API (${method} ${endpoint})`)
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
    // The detail is the API's error text; keep it short so user data in it is not sent along.
    scope.setContext('response', { method, endpoint, api, status, detail: detail.slice(0, 200) })
    scope.setFingerprint(['server', String(status), method, endpoint])
    const reported = new Error(`HTTP ${status}: ${method} ${endpoint}`)
    reported.name = 'ServerError'
    Sentry.captureException(reported)
  })
}
