import { useQuery, useQueryClient } from '@tanstack/react-query'
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { SESSION_ENDED, api, tokenStore, type User } from './api'

type Auth = {
  token: string | null
  user: User | undefined
  logIn: (email: string, password: string) => Promise<void>
  register: (email: string, password: string) => Promise<void>
  logOut: () => void
}

const AuthContext = createContext<Auth | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [token, setToken] = useState(tokenStore.get)

  const { data: user } = useQuery({
    queryKey: ['me', token],
    queryFn: () => api<User>('/api/auth/me'),
    enabled: token !== null,
  })

  const logOut = useCallback(() => {
    tokenStore.clear()
    setToken(null)
    queryClient.clear() // nothing from the last user's session should show for the next one
  }, [queryClient])

  useEffect(() => {
    window.addEventListener(SESSION_ENDED, logOut)
    return () => window.removeEventListener(SESSION_ENDED, logOut)
  }, [logOut])

  async function logIn(email: string, password: string) {
    const { access_token } = await api<{ access_token: string }>('/api/auth/login', {
      method: 'POST',
      body: { email, password },
    })
    tokenStore.set(access_token)
    setToken(access_token)
  }

  async function register(email: string, password: string) {
    await api('/api/auth/register', { method: 'POST', body: { email, password } })
    await logIn(email, password)
  }

  return (
    <AuthContext.Provider value={{ token, user, logIn, register, logOut }}>{children}</AuthContext.Provider>
  )
}

// oxlint-disable-next-line react/only-export-components -- the hook belongs with its provider
export function useAuth(): Auth {
  const auth = useContext(AuthContext)
  if (!auth) throw new Error('useAuth must be used inside <AuthProvider>')
  return auth
}
