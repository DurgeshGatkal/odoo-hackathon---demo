import { useQueryClient } from '@tanstack/react-query'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import * as api from './api'
import { OdooError, setSessionExpiredHandler } from './odoo'
import type { User } from './types'

interface Auth {
  user: User | null
  status: 'loading' | 'ready' | 'offline'
  retry: () => void
  /** True after pressing Log out, as opposed to a session that ended by itself. */
  signedOut: boolean
  /** Resolves to true when this is the same person as before (or the first login). */
  login: (email: string, password: string) => Promise<boolean>
  logout: () => Promise<void>
}

const AuthContext = createContext<Auth | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [user, setUser] = useState<User | null>(null)
  const [status, setStatus] = useState<Auth['status']>('loading')
  const [signedOut, setSignedOut] = useState(false)
  const lastUid = useRef<number | null>(null)

  // Raised by each check and login, so a slow older answer is ignored
  const turn = useRef(0)

  const load = useCallback(async () => {
    const mine = ++turn.current
    setStatus('loading')
    try {
      const found = await api.currentUser()
      if (mine !== turn.current) return
      if (found) lastUid.current = found.uid
      setUser(found)
      setStatus('ready')
    } catch (error) {
      if (mine !== turn.current) return
      setStatus(error instanceof OdooError && error.type === 'session' ? 'ready' : 'offline')
    }
  }, [])

  useEffect(() => {
    setSessionExpiredHandler(() => setUser(null))
    void load()
  }, [load])

  const login = useCallback(async (email: string, password: string) => {
    const found = await api.login(email, password)
    turn.current++
    setStatus('ready')
    const same = lastUid.current === null || lastUid.current === found.uid
    lastUid.current = found.uid
    // Never show one person's cached data to the next
    queryClient.clear()
    setSignedOut(false)
    setUser(found)
    return same
  }, [queryClient])

  const logout = useCallback(async () => {
    try {
      await api.logout()
    } catch (error) {
      // An already ended session is as good as logged out
      if (!(error instanceof OdooError && error.type === 'session')) throw error
    }
    setSignedOut(true)
    setUser(null)
    queryClient.clear()
  }, [queryClient])

  const value = useMemo(() => ({ user, status, retry: () => void load(), signedOut, login, logout }), [user, status, load, signedOut, login, logout])
  return <AuthContext value={value}>{children}</AuthContext>
}

export function useAuth() {
  const auth = useContext(AuthContext)
  if (!auth) throw new Error('useAuth must be used inside AuthProvider')
  return auth
}

/** The logged-in user, for pages that are only reachable after login. */
export function useUser() {
  const { user } = useAuth()
  if (!user) throw new Error('This page needs a logged-in user')
  return user
}
