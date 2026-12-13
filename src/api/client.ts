// In dev, requests go through the Vite proxy (same origin); in production they hit the API host directly.
import i18n from '../i18n/index.ts'
import { demoResponse } from '../demo/respond.ts'
import { session } from './session.ts'
import { endpoints } from './endpoints.ts'
import type { TokenResponse } from './types.ts'
import { reportNetworkError, reportServerError } from '../lib/errorReporting.ts'

export const API_BASE: string =
  import.meta.env.VITE_API_URL ?? (import.meta.env.DEV ? '' : 'https://aztuapi.alakbaroff.com')

export function isAbort(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError'
}

export class ApiError extends Error {
  status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

interface SendOptions {
  /** A 401 from a password check means the site rejected the password, not that the sign-in ended. */
  keepSession?: boolean
}

// Refreshed this long before it runs out, so a request never leaves with a token that expires on the way.
const REFRESH_MARGIN_MS = 30_000
// Shared by every tab of the site: they use the same refresh cookie, so they take turns swapping it.
const REFRESH_LOCK = 'aztusp-refresh'

let refreshing: Promise<void> | null = null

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
  let body: TokenResponse | null = null
  try {
    const response = await fetch(API_BASE + endpoints.refresh, {
      method: 'POST',
      credentials: 'include',
      headers: { 'X-Requested-With': 'aztusp' },
    })
    if (response.ok) body = (await response.json()) as TokenResponse
  } catch {
    // No answer (offline, or blocked, as by CORS): handled below like a refused one unless the browser is offline.
  }
  if (session.generation !== started) return
  if (body?.access_token && typeof body.expires_in === 'number') {
    session.setAccess(body.access_token, body.expires_in)
    return
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new ApiError(0, i18n.t('error.network'))
  session.expire()
  throw new ApiError(401, i18n.t('error.sessionEnded'))
}

async function errorMessage(response: Response) {
  let message = response.statusText || 'Request failed'
  try {
    const body = await response.json()
    if (typeof body?.detail === 'string') message = body.detail
    // A 422 lists each invalid field with an English message, so show one translated line instead.
    else if (Array.isArray(body?.detail)) message = i18n.t('error.invalid')
  } catch {
    // Non-JSON error body (e.g. a gateway page): keep the status text.
  }
  return message
}

/** A 401 that a new access token fixes, as opposed to an expired portal session or a rejected password. */
function isExpiredAccess(response: Response) {
  return response.status === 401 && (response.headers.get('WWW-Authenticate') ?? '').includes('invalid_token')
}

async function attempt(path: string, init: RequestInit) {
  const headers = new Headers(init.headers)
  if (session.accessToken) headers.set('Authorization', `Bearer ${session.accessToken}`)
  // Only the auth endpoints get the refresh cookie (it is scoped to them anyway); login and logout set and clear it.
  const credentials: RequestCredentials = path.startsWith(AUTH_PREFIX) ? 'include' : 'same-origin'
  try {
    // A demo session gets its answers from the sample data, so no request leaves the browser.
    return session.demo
      ? demoResponse(init.method ?? 'GET', path)
      : await fetch(API_BASE + path, { ...init, headers, credentials })
  } catch (error) {
    // An aborted request is not a failure: let the caller see it as an abort and stay quiet.
    if (init.signal?.aborted) throw error
    reportNetworkError(error, { method: init.method ?? 'GET', path, api: API_BASE })
    throw new ApiError(0, i18n.t('error.network'))
  }
}

const AUTH_PREFIX = '/api/v1/auth/'

async function send(path: string, init: RequestInit = {}, { keepSession = false }: SendOptions = {}) {
  // Logging in needs no token; every other call of a signed-in student does.
  const live = session.signedIn && !session.demo && path !== endpoints.login
  if (live && session.accessExpiring(REFRESH_MARGIN_MS)) await refreshAccess()

  const sentWith = session.accessToken
  let response = await attempt(path, init)
  if (live && isExpiredAccess(response) && session.signedIn) {
    // Refused anyway (revoked, or the clock was off). Another request may have refreshed meanwhile; else refresh now.
    if (session.accessToken === sentWith) await refreshAccess()
    response = await attempt(path, init)
  }

  if (!response.ok) {
    const message = await errorMessage(response)
    // 4xx answers (bad login, not found, invalid input) are expected; only server failures are reported.
    if (response.status >= 500 && !session.demo) {
      reportServerError(response.status, message, { method: init.method ?? 'GET', path, api: API_BASE })
    }
    // Still refused after a refresh, or the portal session expired: the sign-in is over. A password check keeps it.
    if (live && (isExpiredAccess(response) || (response.status === 401 && !keepSession))) session.expire()
    const shown = response.status === 502 || response.status === 504 ? i18n.t('error.portal') : message
    throw new ApiError(response.status, shown)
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
  return (await send(path, { method: 'POST', body: form })).json()
}

export function apiPut<T>(path: string, body: unknown, options?: SendOptions): Promise<T> {
  return sendJson<T>('PUT', path, body, options)
}

export function apiDelete<T = unknown>(path: string): Promise<T> {
  return sendJson<T>('DELETE', path)
}

/** Sends a file as the raw request body, the way `PUT /me/photo` takes it. */
export async function apiPutFile(path: string, file: Blob): Promise<void> {
  await send(path, { method: 'PUT', headers: file.type ? { 'Content-Type': file.type } : undefined, body: file })
}

export async function apiGetBlob(path: string): Promise<Blob> {
  return (await send(path)).blob()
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

export async function fetchFile(path: string, fallbackName: string, signal?: AbortSignal): Promise<FetchedFile> {
  const response = await send(path, { signal })
  return { blob: await response.blob(), name: fileNameFrom(response.headers.get('Content-Disposition')) ?? fallbackName }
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
