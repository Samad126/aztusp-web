// In dev, requests go through the Vite proxy (same origin); in production they hit the API host directly.
import i18n from '../i18n/index.ts'
import { demoResponse } from '../demo/respond.ts'
import { session } from './session.ts'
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
  /** A 401 from a password check means the site rejected the password, not that the token expired. */
  keepSession?: boolean
}

async function send(path: string, init: RequestInit = {}, { keepSession = false }: SendOptions = {}) {
  const headers = new Headers(init.headers)
  if (session.token) headers.set('Authorization', `Bearer ${session.token}`)

  let response: Response
  try {
    // A demo session gets its answers from the sample data, so no request leaves the browser.
    response = session.demo
      ? demoResponse(init.method ?? 'GET', path)
      : await fetch(API_BASE + path, { ...init, headers })
  } catch (error) {
    // An aborted request is not a failure: let the caller see it as an abort and stay quiet.
    if (init.signal?.aborted) throw error
    reportNetworkError(error, { method: init.method ?? 'GET', path, api: API_BASE })
    throw new ApiError(0, i18n.t('error.network'))
  }

  if (!response.ok) {
    let message = response.statusText || 'Request failed'
    try {
      const body = await response.json()
      if (typeof body?.detail === 'string') message = body.detail
      // A 422 lists each invalid field with an English message, so show one translated line instead.
      else if (Array.isArray(body?.detail)) message = i18n.t('error.invalid')
    } catch {
      // Non-JSON error body (e.g. a gateway page): keep the status text.
    }
    // 4xx answers (bad login, not found, invalid input) are expected; only server failures are reported.
    if (response.status >= 500 && !session.demo) {
      reportServerError(response.status, message, { method: init.method ?? 'GET', path, api: API_BASE })
    }
    if (response.status === 401 && session.token && !keepSession) session.expire()
    if (response.status === 502 || response.status === 504) message = i18n.t('error.portal')
    throw new ApiError(response.status, message)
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

/** Downloads a protected file through the API and hands it to the browser as a save. */
export async function downloadFile(path: string, fallbackName: string) {
  const response = await send(path)
  const blob = await response.blob()
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileNameFrom(response.headers.get('Content-Disposition')) ?? fallbackName
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}
