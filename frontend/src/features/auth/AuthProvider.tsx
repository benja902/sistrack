import { useQueryClient } from '@tanstack/react-query'
import { type ReactNode, useCallback, useEffect, useMemo, useState } from 'react'

import { setUnauthorizedHandler } from '@/services/http'

import { fetchCurrentUser, loginRequest, refreshRequest } from './api/auth.api'
import { AuthContext, type AuthStatus } from './auth-context'
import {
  getAccessToken,
  markSessionExpired,
  removeAccessToken,
  saveAccessToken,
  shouldRenewToken,
} from './auth-token'
import type { AuthUser, LoginCredentials } from './types/auth.types'

const renewalCheckIntervalMs = 5 * 60 * 1000

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [user, setUser] = useState<AuthUser | null>(null)
  const [status, setStatus] = useState<AuthStatus>(() => (
    getAccessToken() ? 'loading' : 'unauthenticated'
  ))

  const logout = useCallback(() => {
    removeAccessToken()
    setUser(null)
    setStatus('unauthenticated')
    queryClient.clear()
  }, [queryClient])

  // Any 401 on an authenticated request means the session is gone: leave a notice and go to login.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      markSessionExpired()
      logout()
    })
    return () => setUnauthorizedHandler(null)
  }, [logout])

  useEffect(() => {
    if (!getAccessToken()) return
    let cancelled = false

    fetchCurrentUser()
      .then((currentUser) => {
        if (cancelled) return
        setUser(currentUser)
        setStatus('authenticated')
      })
      .catch(() => {
        if (!cancelled) logout()
      })

    return () => {
      cancelled = true
    }
  }, [logout])

  // Sliding renewal: while the portal is in use, swap the token for a fresh one once half of it has elapsed.
  useEffect(() => {
    if (status !== 'authenticated') return
    let renewing = false

    const renewIfNeeded = async () => {
      const token = getAccessToken()
      if (!token || renewing || !shouldRenewToken(token)) return
      renewing = true
      try {
        const response = await refreshRequest()
        saveAccessToken(response.access_token)
      } catch {
        // A 401 is handled globally; network errors are retried on the next check.
      } finally {
        renewing = false
      }
    }

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') void renewIfNeeded()
    }

    void renewIfNeeded()
    const interval = window.setInterval(() => void renewIfNeeded(), renewalCheckIntervalMs)
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => {
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [status])

  // The login response already carries the user, so no second request is needed.
  const login = useCallback(async (credentials: LoginCredentials) => {
    const response = await loginRequest(credentials)
    saveAccessToken(response.access_token)
    setUser(response.user)
    setStatus('authenticated')
  }, [])

  const value = useMemo(
    () => ({ status, user, login, logout }),
    [login, logout, status, user],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
