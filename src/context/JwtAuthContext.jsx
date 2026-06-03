import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { apiGet, apiPost } from '../lib/apiClient.js'

export const JWT_TOKEN_KEY = 'french_srs_jwt_token'

const JwtAuthContext = createContext(null)

export function JwtAuthProvider({ children }) {
  const [loading, setLoading] = useState(true)
  const [enabled, setEnabled] = useState(false)
  const [allowRegistration, setAllowRegistration] = useState(false)
  const [token, setToken] = useState(() => localStorage.getItem(JWT_TOKEN_KEY) || '')
  const [user, setUser] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    async function init() {
      try {
        const status = await apiGet('/auth/status', { subject: undefined })
        if (!active) return
        const nextEnabled = Boolean(status?.enabled)
        setEnabled(nextEnabled)
        setAllowRegistration(Boolean(status?.allowRegistration))

        if (!nextEnabled) {
          localStorage.removeItem(JWT_TOKEN_KEY)
          setToken('')
          setUser(null)
          setError('')
          return
        }

        const stored = localStorage.getItem(JWT_TOKEN_KEY)
        if (!stored) {
          setToken('')
          setUser(null)
          return
        }

        setToken(stored)
        const me = await apiGet('/auth/me', { subject: undefined })
        if (!active) return
        setUser(me?.user || null)
      } catch {
        if (!active) return
        localStorage.removeItem(JWT_TOKEN_KEY)
        setToken('')
        setUser(null)
      } finally {
        if (active) setLoading(false)
      }
    }

    init()

    return () => {
      active = false
    }
  }, [])

  const value = useMemo(
    () => ({
      loading,
      enabled,
      allowRegistration,
      token,
      user,
      error,
      isAuthenticated: !enabled || Boolean(token && user),
      async login(username, password) {
        setError('')
        const payload = await apiPost('/auth/login', {
          username,
          password,
        })
        const nextToken = String(payload?.token || '')
        if (!nextToken) {
          throw new Error('Login failed: missing token in response')
        }
        localStorage.setItem(JWT_TOKEN_KEY, nextToken)
        setToken(nextToken)
        setUser(payload?.user || { username })
        return payload
      },
      async register(username, password) {
        setError('')
        const payload = await apiPost('/auth/register', {
          username,
          password,
        })
        const nextToken = String(payload?.token || '')
        if (!nextToken) {
          throw new Error('Registration failed: missing token in response')
        }
        localStorage.setItem(JWT_TOKEN_KEY, nextToken)
        setToken(nextToken)
        setUser(payload?.user || { username })
        return payload
      },
      logout() {
        localStorage.removeItem(JWT_TOKEN_KEY)
        setToken('')
        setUser(null)
        setError('')
      },
      setError,
    }),
    [enabled, allowRegistration, loading, token, user, error],
  )

  return <JwtAuthContext.Provider value={value}>{children}</JwtAuthContext.Provider>
}

export function useJwtAuth() {
  const context = useContext(JwtAuthContext)
  if (!context) {
    throw new Error('useJwtAuth must be used inside JwtAuthProvider')
  }
  return context
}
