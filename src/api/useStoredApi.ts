import { useCallback, useEffect, useState } from 'react'
import { isAbort } from './client.ts'
import { session } from './session.ts'
import { fetchCached } from './useApi.ts'

// Responses kept in localStorage so a page can open on the last copy at once, while a fresh one loads in the background.
const PREFIX = 'userhelper-cache:'
// A copy older than this is not shown any more: it would be a timetable from a past semester, and it is personal data.
const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000

interface Stored<T> {
  at: number
  data: T
}

/** Per student, so a second account on the same browser never sees the first one's copy. A demo session stores nothing. */
function storageKey(name: string, path: string) {
  if (session.demo || !session.username) return null
  return `${PREFIX}${session.username}:${name}:${path}`
}

function readStored<T>(key: string | null): Stored<T> | null {
  if (!key) return null
  try {
    const raw = window.localStorage.getItem(key)
    if (raw === null) return null
    const parsed = JSON.parse(raw) as Stored<T>
    const valid = typeof parsed?.at === 'number' && parsed.data !== undefined
    return valid && Date.now() - parsed.at < MAX_AGE_MS ? parsed : null
  } catch {
    // Blocked storage or a damaged entry: load as if nothing was saved.
    return null
  }
}

function writeStored<T>(key: string | null, data: T, at: number) {
  if (!key) return
  try {
    window.localStorage.setItem(key, JSON.stringify({ at, data }))
  } catch {
    // Blocked or full: the copy just won't be there next time.
  }
}

/**
 * Drops the saved responses of everyone but `keep`, or all of them when no username is given. Sign-out drops all, and a
 * sign-in drops other students' copies, so a shared computer never keeps someone's data after their session expired.
 */
export function clearStoredApi(keep?: string) {
  const kept = keep === undefined ? null : `${PREFIX}${keep}:`
  try {
    const keys: string[] = []
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i)
      if (key?.startsWith(PREFIX) && !(kept && key.startsWith(kept))) keys.push(key)
    }
    keys.forEach((key) => window.localStorage.removeItem(key))
  } catch {
    // Storage blocked: there is nothing saved to remove.
  }
}

interface State<T> {
  path: string
  /** What the page shows: the saved copy until the student applies a newer one. */
  shown?: T
  /** When `shown` was last confirmed by the API. */
  shownAt?: number
  /** A newer response that differs from `shown`, waiting for the student to apply it. */
  update?: T
  updateAt?: number
  checking: boolean
  error?: Error
}

function initialState<T>(path: string, key: string | null): State<T> {
  const stored = readStored<T>(key)
  return { path, shown: stored?.data, shownAt: stored?.at, checking: true }
}

/**
 * Like `useApi`, but opens on the copy saved in this browser and checks the API in the background. When the answer
 * differs, it is offered as `update` instead of replacing what the student is looking at. It is saved at once, so the
 * next visit opens on it either way.
 */
export function useStoredApi<T>(path: string, name: string) {
  const key = storageKey(name, path)
  const [state, setState] = useState<State<T>>(() => initialState<T>(path, key))
  const [nonce, setNonce] = useState(0)

  // Another path (the view changed): start over from its own saved copy.
  let current = state
  if (state.path !== path) {
    current = initialState<T>(path, key)
    setState(current)
  }

  useEffect(() => {
    const controller = new AbortController()
    fetchCached<T>(path, nonce > 0, controller.signal)
      .then((data) => {
        const at = Date.now()
        writeStored(key, data, at)
        setState((previous) => {
          if (previous.path !== path) return previous
          const base = { ...previous, checking: false, error: undefined }
          if (previous.shown === undefined || JSON.stringify(previous.shown) === JSON.stringify(data)) {
            return { ...base, shown: data, shownAt: at, update: undefined, updateAt: undefined }
          }
          return { ...base, update: data, updateAt: at }
        })
      })
      .catch((error: Error) => {
        if (isAbort(error)) return
        setState((previous) => (previous.path === path ? { ...previous, checking: false, error } : previous))
      })
    return () => controller.abort()
  }, [path, key, nonce])

  const applyUpdate = useCallback(() => {
    setState((previous) =>
      previous.update === undefined
        ? previous
        : { ...previous, shown: previous.update, shownAt: previous.updateAt, update: undefined, updateAt: undefined },
    )
  }, [])

  /** Asks the API again, past the in-memory cache. */
  const reload = useCallback(() => {
    setState((previous) => ({ ...previous, checking: true, error: undefined }))
    setNonce((value) => value + 1)
  }, [])

  return {
    data: current.shown,
    savedAt: current.shownAt,
    update: current.update,
    applyUpdate,
    /** True while the API is being asked, including the background check behind a saved copy. */
    checking: current.checking,
    error: current.error,
    /** True only while there is nothing to show yet. */
    loading: current.shown === undefined && !current.error,
    reload,
  }
}
