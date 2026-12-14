import { readStorage, writeStorage } from '@shared/lib/storage.ts'

const USER_KEY = 'userhelper-username'
const DEMO_KEY = 'userhelper-demo'
// Held the API token before access tokens moved to memory. Only a demo marker is read from it, once, then it is dropped.
const LEGACY_TOKEN_KEY = 'userhelper-token'
// What the legacy key held for a demo session. A demo session is now marked by DEMO_KEY.
const LEGACY_DEMO_TOKEN = 'demo'

/*
 * The access token (a 15-minute JWT) lives only in memory, so injected scripts cannot lift it from storage. The
 * 30-day refresh token is an httpOnly cookie the browser sends to /api/v1/auth only, so this code never sees it.
 * localStorage keeps just the username and the demo flag, so a reload knows a refresh is worth trying.
 */
const legacy = readStorage(LEGACY_TOKEN_KEY)
if (legacy !== null) {
  if (legacy === LEGACY_DEMO_TOKEN) writeStorage(DEMO_KEY, '1')
  writeStorage(LEGACY_TOKEN_KEY, null)
}

let username = readStorage(USER_KEY)
let demo = username !== null && readStorage(DEMO_KEY) === '1'
let accessToken: string | null = null
let expiresAt = 0
// Bumped whenever the session starts or ends, so a refresh that finishes after that is dropped.
let generation = 0
let unauthorizedHandler: (() => void) | null = null
// Set when the sign-in ended by itself (not by signing out), so the sign-in page can say why the student is there.
let endedNotice = false

export const session = {
  /** Whether a student (or the demo) is signed in on this browser. A live session may still need a refresh first. */
  get signedIn() {
    return username !== null
  },
  get username() {
    return username
  },
  get demo() {
    return demo
  },
  get accessToken() {
    return accessToken
  },
  get generation() {
    return generation
  },
  /** Whether the access token is missing or runs out within `marginMs`. */
  accessExpiring(marginMs: number) {
    return accessToken === null || Date.now() >= expiresAt - marginMs
  },
  start(nextUsername: string, nextAccessToken: string, expiresIn: number) {
    generation += 1
    username = nextUsername
    demo = false
    session.setAccess(nextAccessToken, expiresIn)
    writeStorage(USER_KEY, nextUsername)
    writeStorage(DEMO_KEY, null)
  },
  startDemo(nextUsername: string) {
    generation += 1
    username = nextUsername
    demo = true
    accessToken = null
    expiresAt = 0
    writeStorage(USER_KEY, nextUsername)
    writeStorage(DEMO_KEY, '1')
  },
  /** Stores a new access token. The expiry is counted on this clock, so a wrong system clock does not matter. */
  setAccess(nextAccessToken: string, expiresIn: number) {
    accessToken = nextAccessToken
    expiresAt = Date.now() + expiresIn * 1000
  },
  clear() {
    generation += 1
    username = null
    demo = false
    accessToken = null
    expiresAt = 0
    writeStorage(USER_KEY, null)
    writeStorage(DEMO_KEY, null)
  },
  /** Called when the sign-in has ended for good (refresh refused, or the portal session expired). */
  onUnauthorized(handler: (() => void) | null) {
    unauthorizedHandler = handler
  },
  /** Ends the session after the API refuses it, and tells the app so it can return to the sign-in page. */
  expire() {
    if (username === null) return
    session.clear()
    endedNotice = true
    unauthorizedHandler?.()
  },
  /** Whether the last session ended by itself; reading it resets it, so the notice shows once. */
  takeEndedNotice() {
    const ended = endedNotice
    endedNotice = false
    return ended
  },
}
