// In dev, requests go through the Vite proxy (same origin); in production they hit the API host directly.
import i18n from '@shared/i18n/index.ts'
import { demoResponse } from '@shared/demo/respond.ts'
import { session } from './session.ts'
import { readBody } from './readBody.ts'
import { endpoints } from './endpoints.ts'
import type { TokenResponse } from './types.ts'
import { failureMessageKey } from '@shared/lib/apiErrors.ts'
import { reportNetworkError, reportServerError } from '@shared/lib/errorReporting.ts'

export const API_BASE: string =
  import.meta.env.VITE_API_URL ?? (import.meta.env.DEV ? '' : 'https://aztuapi.alakbaroff.com')

export function isAbort(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError'
}

export class ApiError extends Error {
  status: number
  /** The API's machine-readable reason, when it gave one. */
  code: string | null

  constructor(status: number, message: string, code: string | null = null) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

interface SendOptions {
  /** A 401 from a password check means the site rejected the password, not that the sign-in ended. */
  keepSession?: boolean
  /** How long one try may take before the browser gives up on it. Files get longer than JSON. */
  timeoutMs?: number
}

// The API answers within ~2 minutes at most (its proxy cuts off a slower scrape), so a request still open after this is stuck.
const REQUEST_TIMEOUT_MS = 130_000
// An upload or download over a slow phone connection is slow, not stuck.
const FILE_TIMEOUT_MS = 10 * 60_000

// Refreshed this long before it runs out, so a request never leaves with a token that expires on the way.
const REFRESH_MARGIN_MS = 30_000
// Shared by every tab of the site: they use the same refresh cookie, so they take turns swapping it.
const REFRESH_LOCK = 'aztusp-refresh'

let refreshing: Promise<void> | null = null

// While the API is redeployed its container is replaced, and for a few seconds (up to ~15 when a slow request holds up
// the old one) nothing answers: fetch fails (Cloudflare's 502 page has no CORS headers) or a gateway page comes back.
// Requests that are safe to repeat wait it out with these pauses instead of failing at once.
const DEPLOY_RETRY_DELAYS_MS = [1000, 2000, 3000, 4000, 5000]
// A failure that took longer than this is a slow request cut off (the API's proxy ends a slow scrape with a gateway 504),
// not a redeploy. Repeating it only starts the same slow scrape again, for minutes and with nothing on screen.
const QUICK_FAILURE_MS = 20_000
const GATEWAY_STATUSES = new Set([502, 503, 504, 520, 521, 522, 523, 524, 525, 526, 527])

/** A proxy's or Cloudflare's error page, not an answer from the app (whose own 502/504 for portal failures are JSON). */
function isGatewayPage(response: Response) {
  return GATEWAY_STATUSES.has(response.status) && !(response.headers.get('Content-Type') ?? '').includes('json')
}

const offline = () => typeof navigator !== 'undefined' && navigator.onLine === false

function pause(ms: number, signal?: AbortSignal | null) {
  return new Promise<void>((resolve, reject) => {
    if (signal?.aborted) return reject(new DOMException('Aborted', 'AbortError'))
    const timer = setTimeout(resolve, ms)
    signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(timer)
        reject(new DOMException('Aborted', 'AbortError'))
      },
      { once: true },
    )
  })
}

/**
 * Gets a new access token with the refresh cookie. Requests that need one at the same time share a single call.
 * When it fails the sign-in is over: the session ends and the app returns to the sign-in page, which says so. Only a
 * browser that is offline keeps the session (and shows the connection error), since the refresh can work again later.
 * Failures are not reported: an ended sign-in is expected, and a blocked request carries no useful detail.
 */
export function refreshAccess(): Promise<void> {
  refreshing ??= lockedRefresh().finally(() => {
    refreshing = null
  })
  return refreshing
}

async function lockedRefresh() {
  const started = session.generation
  const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined
  if (locks) await locks.request(REFRESH_LOCK, () => requestAccess(started))
  else await requestAccess(started)
}

async function requestAccess(started: number) {
  // Signed out (or signed in again) while waiting: this refresh belongs to a session that is gone.
  if (session.generation !== started || !session.signedIn) return
  // Only an answer from the app decides the sign-in. No answer, or a gateway page (the API being redeployed, a proxy
  // hiccup), is retried and then reported as a connection problem with the session kept: ending it there signed
  // students out whenever the API was deployed.
  for (let attemptNo = 0; ; attemptNo++) {
    let response: Response | null = null
    try {
      response = await fetch(API_BASE + endpoints.refresh, {
        method: 'POST',
        credentials: 'include',
        headers: { 'X-Requested-With': 'aztusp' },
      })
    } catch {
      // No answer: offline, the API restarting, or a gateway page the browser blocked for its missing CORS headers.
    }
    if (session.generation !== started) return
    if (response && !isGatewayPage(response)) {
      const body = response.ok ? ((await response.json().catch(() => null)) as TokenResponse | null) : null
      if (session.generation !== started) return
      if (body?.access_token && typeof body.expires_in === 'number') {
        session.setAccess(body.access_token, body.expires_in)
        return
      }
      // The app answered and refused (or answered nonsense): the sign-in is over.
      session.expire()
      throw new ApiError(401, i18n.t('error.sessionEnded'))
    }
    if (offline() || attemptNo >= DEPLOY_RETRY_DELAYS_MS.length) throw new ApiError(0, i18n.t('error.network'))
    await pause(DEPLOY_RETRY_DELAYS_MS[attemptNo])
    if (session.generation !== started || !session.signedIn) return
  }
}

async function errorMessage(response: Response) {
  let message = response.statusText || 'Request failed'
  let code: string | null = null
  try {
    const body = await response.json()
    if (typeof body?.detail === 'string') message = body.detail
    // A 422 lists each invalid field with an English message, so show one translated line instead.
    else if (Array.isArray(body?.detail)) message = i18n.t('error.invalid')
    if (typeof body?.code === 'string') code = body.code
  } catch {
    // Non-JSON error body (e.g. a gateway page): keep the status text.
  }
  return { message, code }
}

/** What a 429 says: how long to wait when the API told us (`Retry-After`), and about wrong passwords on the sign-in page. */
function tooManyRequests(response: Response, signingIn: boolean) {
  const seconds = Math.ceil(Number(response.headers.get('Retry-After')))
  const base = signingIn ? 'error.tooManyLogin' : 'error.tooMany'
  if (!Number.isFinite(seconds) || seconds <= 0) return i18n.t(base)
  const wait = seconds >= 60 ? i18n.t('time.minutes', { count: Math.ceil(seconds / 60) }) : i18n.t('time.seconds', { count: seconds })
  return i18n.t(`${base}Wait`, { wait })
}

/** A 401 that a new access token fixes, as opposed to an expired portal session or a rejected password. */
function isExpiredAccess(response: Response) {
  return response.status === 401 && (response.headers.get('WWW-Authenticate') ?? '').includes('invalid_token')
}

async function attempt(path: string, init: RequestInit, timeoutMs: number) {
  const method = (init.method ?? 'GET').toUpperCase()
  // A demo session gets its answers from the sample data, so no request leaves the browser.
  if (session.demo) return demoResponse(method, path)
  // Reads are safe to repeat; a hand-in, a login or a settings change may already have gone through, so they aren't.
  const repeatable = method === 'GET' || method === 'HEAD'
  for (let attemptNo = 0; ; attemptNo++) {
    const headers = new Headers(init.headers)
    // Set on every try: a refresh in another request may have replaced the token while this one waited.
    if (session.accessToken) headers.set('Authorization', `Bearer ${session.accessToken}`)
    // Only the auth endpoints get the refresh cookie (it is scoped to them anyway); login and logout set and clear it.
    const credentials: RequestCredentials = path.startsWith(AUTH_PREFIX) ? 'include' : 'same-origin'
    const startedAt = Date.now()
    const canRetry = () => repeatable && attemptNo < DEPLOY_RETRY_DELAYS_MS.length && !offline() && Date.now() - startedAt < QUICK_FAILURE_MS
    // The caller's signal still cancels the request; ours ends it when the API never answers.
    const timeout = new AbortController()
    const stop = () => timeout.abort()
    init.signal?.addEventListener('abort', stop, { once: true })
    const timer = setTimeout(stop, timeoutMs)
    try {
      const response = await fetch(API_BASE + path, { ...init, headers, credentials, signal: timeout.signal })
      if (!canRetry() || !isGatewayPage(response)) return response
    } catch (error) {
      // An aborted request is not a failure: let the caller see it as an abort and stay quiet.
      if (init.signal?.aborted) throw error
      if (timeout.signal.aborted) {
        reportNetworkError(error, { method, path, api: API_BASE })
        throw new ApiError(0, i18n.t('error.clientTimeout'))
      }
      if (!canRetry()) {
        if (offline()) throw new ApiError(0, i18n.t('error.offline'))
        reportNetworkError(error, { method, path, api: API_BASE })
        throw new ApiError(0, i18n.t('error.network'))
      }
    } finally {
      clearTimeout(timer)
      init.signal?.removeEventListener('abort', stop)
    }
    await pause(DEPLOY_RETRY_DELAYS_MS[attemptNo], init.signal)
  }
}

const AUTH_PREFIX = '/api/v1/auth/'

async function send(path: string, init: RequestInit = {}, { keepSession = false, timeoutMs = REQUEST_TIMEOUT_MS }: SendOptions = {}) {
  // Logging in needs no token; every other call of a signed-in student does.
  const live = session.signedIn && !session.demo && path !== endpoints.login
  if (live && session.accessExpiring(REFRESH_MARGIN_MS)) await refreshAccess()

  const sentWith = session.accessToken
  let response = await attempt(path, init, timeoutMs)
  if (live && isExpiredAccess(response) && session.signedIn) {
    // Refused anyway (revoked, or the clock was off). Another request may have refreshed meanwhile; else refresh now.
    if (session.accessToken === sentWith) await refreshAccess()
    response = await attempt(path, init, timeoutMs)
  }

  if (!response.ok) {
    const { message, code } = await errorMessage(response)
    // 4xx answers (bad login, not found, invalid input) are expected; only server failures are reported.
    if (response.status >= 500 && !session.demo) {
      reportServerError(response.status, message, { method: init.method ?? 'GET', path, api: API_BASE })
    }
    // Still refused after a refresh, or the portal session expired: the sign-in is over. A password check keeps it.
    if (live && (isExpiredAccess(response) || (response.status === 401 && !keepSession))) session.expire()
    const key = failureMessageKey(response.status, code)
    const shown =
      response.status === 429 ? tooManyRequests(response, path === endpoints.login)
      : key ? i18n.t(key)
      : message
    throw new ApiError(response.status, shown, code)
  }
  return response
}

export async function apiGet<T>(path: string, signal?: AbortSignal): Promise<T> {
  return (await send(path, { signal })).json()
}

async function sendJson<T>(method: string, path: string, body?: unknown, options?: SendOptions): Promise<T> {
  const response = await send(
    path,
    {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    },
    options,
  )
  return response.json()
}

export function apiPost<T>(path: string, body?: unknown): Promise<T> {
  return sendJson<T>('POST', path, body)
}

/** Posts files as multipart form data. The browser sets the boundary, so no Content-Type is given. */
export async function apiPostForm<T>(path: string, form: FormData): Promise<T> {
  return (await send(path, { method: 'POST', body: form }, { timeoutMs: FILE_TIMEOUT_MS })).json()
}

export function apiPut<T>(path: string, body: unknown, options?: SendOptions): Promise<T> {
  return sendJson<T>('PUT', path, body, options)
}

export function apiDelete<T = unknown>(path: string): Promise<T> {
  return sendJson<T>('DELETE', path)
}

/** Sends a file as the raw request body, the way `PUT /me/photo` takes it. */
export async function apiPutFile(path: string, file: Blob): Promise<void> {
  await send(path, { method: 'PUT', headers: file.type ? { 'Content-Type': file.type } : undefined, body: file }, { timeoutMs: FILE_TIMEOUT_MS })
}

export async function apiGetBlob(path: string): Promise<Blob> {
  return (await send(path, {}, { timeoutMs: FILE_TIMEOUT_MS })).blob()
}

function fileNameFrom(header: string | null) {
  if (!header) return null
  const encoded = /filename\*=UTF-8''([^;]+)/i.exec(header)
  if (encoded) {
    try {
      return decodeURIComponent(encoded[1])
    } catch {
      // Fall through to the plain filename.
    }
  }
  return /filename="?([^";]+)"?/i.exec(header)?.[1] ?? null
}

/** A protected file fetched through the API, with the name the server gave it. */
export interface FetchedFile {
  blob: Blob
  name: string
}

export async function fetchFile(path: string, fallbackName: string, signal?: AbortSignal, onBytes?: (received: number) => void): Promise<FetchedFile> {
  const response = await send(path, { signal }, { timeoutMs: FILE_TIMEOUT_MS })
  const blob = signal && onBytes ? await readBody(response, signal, onBytes) : await response.blob()
  return { blob, name: fileNameFrom(response.headers.get('Content-Disposition')) ?? fallbackName }
}

/** Hands a file the app already holds to the browser as a save. */
export function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  document.body.appendChild(link)
  link.click()
  link.remove()
  // Revoked a moment later: some browsers start reading the URL only after click() returns.
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Downloads a protected file through the API and hands it to the browser as a save. */
export async function downloadFile(path: string, fallbackName: string) {
  const file = await fetchFile(path, fallbackName)
  saveBlob(file.blob, file.name)
}
