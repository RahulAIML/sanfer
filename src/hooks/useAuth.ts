import { useState, useCallback, useEffect } from 'react'
import type { AuthUser, LoginCredentials } from '../lib/auth-types'

const TOKEN_KEY = 'auth_token'
const USER_KEY = 'auth_user'

export function useAuth() {
  const [user, setUser] = useState<AuthUser | null>(() => {
    try {
      const stored = localStorage.getItem(USER_KEY)
      return stored ? JSON.parse(stored) : null
    } catch {
      return null
    }
  })
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(TOKEN_KEY))
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const login = useCallback(async (credentials: LoginCredentials) => {
    setIsLoading(true)
    setError(null)
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(credentials),
      })

      if (!response.ok) {
        const data = await response.json().catch(() => ({}))
        // Credential and validation messages are shown as before; server-side
        // failures (5xx) get a friendly message instead of a technical one.
        if (response.status >= 500) {
          throw new Error('Sign-in is not available right now. Please try again in a few minutes.')
        }
        throw new Error(data.message || 'Login failed')
      }

      const data = await response.json()
      const newToken = data.token
      const newUser = data.user

      setToken(newToken)
      setUser(newUser)
      localStorage.setItem(TOKEN_KEY, newToken)
      localStorage.setItem(USER_KEY, JSON.stringify(newUser))

      return { token: newToken, user: newUser }
    } catch (err) {
      // A network failure surfaces as a browser TypeError ("Failed to fetch").
      const message = err instanceof TypeError
        ? 'Sign-in is not available right now. Please check your connection and try again.'
        : err instanceof Error ? err.message : 'Login failed'
      setError(message)
      throw err
    } finally {
      setIsLoading(false)
    }
  }, [])

  const logout = useCallback(async () => {
    setIsLoading(true)
    try {
      await fetch('/api/auth/logout', { method: 'POST' })
    } catch (err) {
      console.warn('Logout API failed:', err)
    } finally {
      // Clear every key this origin holds, not just the credentials. The
      // dashboard persists API responses to localStorage to paint instantly on
      // reload, so removing only the token would leave the previous user's
      // business data readable to whoever opens the browser next.
      try {
        localStorage.clear()
        sessionStorage.clear()
      } catch {
        // Private-mode or blocked storage — the reload below still drops it.
        localStorage.removeItem(TOKEN_KEY)
        localStorage.removeItem(USER_KEY)
      }
      setToken(null)
      setUser(null)
      setIsLoading(false)
      // A full document load, rather than a client-side route change, so the
      // in-memory React Query cache is discarded along with the stored copy.
      window.location.assign('/login')
    }
  }, [])

  const isAuthenticated = Boolean(token && user)

  return {
    user,
    token,
    isAuthenticated,
    isLoading,
    error,
    login,
    logout,
  }
}
