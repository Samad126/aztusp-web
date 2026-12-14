import { markPageLeaving } from '@shared/lib/errorReporting.ts'

// The built page loads one entry script whose name carries a hash of the build, so a new name means a new deploy.
const ENTRY_SCRIPT = /<script[^>]+type="module"[^>]+src="(\/assets\/[^"]+\.js)"/
// The build last reloaded into. If the reload still came back with the old build (the page request failed and the
// stored copy was shown), reloading again would only repeat that, so it is tried once per build.
const RELOADED_FOR = 'aztusp-reloaded-for'

/** Registers the service worker that makes the app installable and keeps its shell available offline. */
export function registerServiceWorker() {
  // Production only: in development the files change on every save, and a cached copy would show stale code.
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return

  window.addEventListener('load', () => {
    // Without a service worker the app still works online, so a failed registration is not shown to the user.
    navigator.serviceWorker.register('/sw.js').catch(() => {})
  })
  watchForNewBuild()
}

function currentEntry() {
  return document.querySelector<HTMLScriptElement>('script[type="module"][src*="/assets/"]')?.getAttribute('src') ?? null
}

/**
 * An installed app is resumed from the background instead of being loaded again, so it would run the build it was
 * opened with for days. When it comes back to the front it checks whether a newer build is out and reloads into it.
 */
function watchForNewBuild() {
  let checking = false
  document.addEventListener('visibilitychange', async () => {
    if (document.visibilityState !== 'visible' || checking || !navigator.onLine) return
    const running = currentEntry()
    if (!running) return
    checking = true
    try {
      const response = await fetch('/index.html', { cache: 'no-cache' })
      const latest = response.ok ? ENTRY_SCRIPT.exec(await response.text())?.[1] : undefined
      if (latest && latest !== running && reloadOnceFor(latest)) {
        markPageLeaving()
        window.location.reload()
      }
    } catch {
      // Offline or the server is down: keep running this build and check again next time.
    } finally {
      checking = false
    }
  })
}

function reloadOnceFor(build: string) {
  try {
    if (sessionStorage.getItem(RELOADED_FOR) === build) return false
    sessionStorage.setItem(RELOADED_FOR, build)
  } catch {
    // Storage blocked (private mode): reload anyway, the page request almost always gets the new build.
  }
  return true
}
