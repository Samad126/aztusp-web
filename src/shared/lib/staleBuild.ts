// A tab left open across a deploy still runs the old build. Its code that loads on demand (the file previews, pdf.js,
// OCR) has file names with the old build's hash, and those files are gone from the server once the new build is out,
// so loading them fails. The page is reloaded once to pick up the new build; the URL keeps the student where they were.
import { lazy, type ComponentType } from 'react'

const KEY = 'aztusp-reloaded-for-new-build'
// A second failure this soon after reloading means the files are missing for another reason (offline, server down):
// show the error instead of reloading in a loop.
const LOOP_GUARD_MS = 30_000

let reloading = false

const CHUNK_ERROR =
  /dynamically imported module|Importing a module script failed|error loading dynamically imported module|Unable to preload CSS/i

export function isStaleBuildError(error: unknown): boolean {
  return error instanceof Error && CHUNK_ERROR.test(error.message)
}

/** Reloads the page unless it was just reloaded for this; says whether it did. */
export function reloadForNewBuild(): boolean {
  // Both Vite's event and the lazy wrapper below see the same failure: the second call finds the reload under way.
  if (reloading) return true
  try {
    const last = Number(sessionStorage.getItem(KEY) ?? 0)
    if (Date.now() - last < LOOP_GUARD_MS) return false
    sessionStorage.setItem(KEY, String(Date.now()))
  } catch {
    // No session storage (blocked): reload anyway; without it a loop can't be detected, but a failed load is rare.
  }
  reloading = true
  window.location.reload()
  return true
}

/**
 * React.lazy for code that loads on demand. When the old build's file is gone, it waits (showing the Suspense
 * fallback) while the page reloads, instead of throwing into the app's crash screen.
 */
// Same constraint as React.lazy, which takes components with any props.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function lazyWithReload<T extends ComponentType<any>>(load: () => Promise<{ default: T }>) {
  return lazy(() =>
    load().catch((error: unknown) => {
      if (isStaleBuildError(error) && reloadForNewBuild()) return new Promise<never>(() => {})
      throw error
    }),
  )
}

/** Every other on-demand import (pdf.js, OCR, the Office readers) fails through Vite's event: reload for those too. */
export function reloadOnStaleImports() {
  window.addEventListener('vite:preloadError', (event) => {
    const error = (event as Event & { payload?: unknown }).payload
    if (isStaleBuildError(error)) reloadForNewBuild()
  })
}
