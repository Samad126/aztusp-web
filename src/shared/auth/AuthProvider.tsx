import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { apiPost } from '@shared/api/client.ts'
import { endpoints } from '@shared/api/endpoints.ts'
import { session } from '@shared/api/session.ts'
import type { TokenResponse } from '@shared/api/types.ts'
import { clearApiCache } from '@shared/api/useApi.ts'
import { clearStoredApi } from '@shared/api/useStoredApi.ts'
import { DEMO_USERNAME } from '@shared/demo/student.ts'
import { AuthContext } from './AuthContext.ts'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [username, setUsername] = useState(() => session.username)
  const [demo, setDemo] = useState(() => session.demo)

  useEffect(() => {
    // The sign-in has ended (refresh refused or the portal session expired): drop back to the sign-in page.
    session.onUnauthorized(() => {
      clearApiCache()
      setUsername(null)
      setDemo(false)
    })
    return () => session.onUnauthorized(null)
  }, [])

  const login = useCallback(async (user: string, password: string) => {
    // The answer also sets the refresh cookie; the access token is kept in memory only.
    const { access_token, expires_in } = await apiPost<TokenResponse>(endpoints.login, { username: user, password })
    clearApiCache()
    clearStoredApi(user)
    session.start(user, access_token, expires_in)
    setDemo(false)
    setUsername(user)
  }, [])

  // Demo mode needs no login: the session only tells the app to answer from the sample data.
  const startDemo = useCallback(() => {
    clearApiCache()
    clearStoredApi()
    session.startDemo(DEMO_USERNAME)
    setDemo(true)
    setUsername(DEMO_USERNAME)
  }, [])

  const logout = useCallback(async () => {
    // A demo session has no portal session to end, so nothing is sent.
    if (!session.demo) {
      try {
        await apiPost(endpoints.logout)
      } catch {
        // The sign-in may already have ended; signing out locally is what matters. The refresh cookie is cleared
        // by the API on success, and a refused one is useless anyway.
      }
    }
    session.clear()
    clearApiCache()
    clearStoredApi()
    setDemo(false)
    setUsername(null)
  }, [])

  const value = useMemo(
    () => ({ username, demo, login, startDemo, logout }),
    [username, demo, login, startDemo, logout],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
