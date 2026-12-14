// Service worker for the installable app. It keeps the app shell and the built files on the device, so the app
// still opens without a connection. API responses and profile photos are never stored: they hold the student's data.

const CACHE = 'aztusp-shell'
const INDEX = '/index.html'

// Vite names built files with a content hash, so a changed file gets a new path listed in index.html.
function assetPaths(html) {
  return [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((match) => match[1])
}

// Stores the index.html that was just fetched, the files it links to, and drops the files of earlier builds.
async function refreshShell(response) {
  const cache = await caches.open(CACHE)
  const assets = assetPaths(await response.clone().text())
  await cache.put(INDEX, response)

  const stored = await cache.keys()
  const storedPaths = stored.map((request) => new URL(request.url).pathname)
  await Promise.all([
    ...assets.filter((path) => !storedPaths.includes(path)).map((path) => cache.add(path)),
    ...stored
      .filter((_, index) => storedPaths[index].startsWith('/assets/') && !assets.includes(storedPaths[index]))
      .map((request) => cache.delete(request)),
  ])
}

self.addEventListener('install', (event) => {
  // Fetch the shell now, so the files are kept even when the first visit is the only one before going offline.
  event.waitUntil(
    fetch(INDEX, { cache: 'no-cache' })
      .then((response) => response.ok && refreshShell(response))
      .catch(() => {})
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim())
})

// Pages: try the network so a new deploy shows at once, and fall back to the stored shell when offline.
// A deploy replaces the web container, and for a second or two nothing answers: the proxy in front (and Cloudflare)
// reply 502/503/504 or 520-527. That is not the page, so it gets one retry and then the stored shell, like being offline.
const GATEWAY_ERROR = new Set([502, 503, 504, 520, 521, 522, 523, 524, 525, 526, 527])
const GATEWAY_RETRY_MS = 1500

// no-cache: ask the server even when the browser's HTTP cache thinks its copy is fresh, or a deploy goes unseen.
const fetchPage = (request) => fetch(request, { cache: 'no-cache' })

async function networkFirst(request) {
  let response
  try {
    response = await fetchPage(request)
    if (GATEWAY_ERROR.has(response.status)) {
      await new Promise((resolve) => setTimeout(resolve, GATEWAY_RETRY_MS))
      response = await fetchPage(request)
    }
  } catch {
    response = null
  }
  if (response?.ok) {
    refreshShell(response.clone()).catch(() => {})
    return response
  }
  if (response && !GATEWAY_ERROR.has(response.status)) return response
  // Offline, or the server is between containers: open the app from the stored shell. Its own requests go to the API,
  // which is a separate service, so it usually works as normal.
  const cache = await caches.open(CACHE)
  return (await cache.match(INDEX)) ?? response ?? Response.error()
}

// Built files are named by their content, so a stored copy never goes out of date.
async function cacheFirst(request) {
  const cache = await caches.open(CACHE)
  const cached = await cache.match(request)
  if (cached) return cached

  const response = await fetch(request)
  if (response.ok) cache.put(request, response.clone()).catch(() => {})
  return response
}

// Icons and the manifest: answer from the store at once and refresh it in the background.
async function staleWhileRevalidate(request) {
  const cache = await caches.open(CACHE)
  const cached = await cache.match(request)
  const refresh = fetch(request).then((response) => {
    if (response.ok || response.type === 'opaque') cache.put(request, response.clone()).catch(() => {})
    return response
  })

  if (cached) {
    refresh.catch(() => {})
    return cached
  }
  return refresh
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return

  const url = new URL(request.url)
  if (url.origin === self.location.origin) {
    // The API is on its own origin, but keep same-origin /api requests out of the store as well.
    if (url.pathname.startsWith('/api/')) return
    // The text-recognition files are large and never change under their path (it carries the version): the browser's
    // own cache keeps them, a second copy here would only add downloads.
    if (url.pathname.startsWith('/ocr/')) return

    if (request.mode === 'navigate') event.respondWith(networkFirst(request))
    else if (url.pathname.startsWith('/assets/')) event.respondWith(cacheFirst(request))
    else event.respondWith(staleWhileRevalidate(request))
  }
  // Everything else, the API and profile photos included, goes straight to the network.
})
