import { useEffect, useState } from 'react'
import { handleRedirectCallback, isLoggedIn, logout as doLogout } from '../lib/auth'

type AuthStatus = 'checking' | 'authed' | 'anon'

export function useAuth() {
  const [status, setStatus] = useState<AuthStatus>('checking')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        await handleRedirectCallback()
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e))
      }
      if (!cancelled) setStatus(isLoggedIn() ? 'authed' : 'anon')
    })()
    return () => {
      cancelled = true
    }
  }, [])

  function logout() {
    doLogout()
    setStatus('anon')
  }

  return { status, error, logout }
}
