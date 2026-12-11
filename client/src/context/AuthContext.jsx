import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { api, getToken, setToken } from '../lib/api'
import { connectSocket, disconnectSocket } from '../lib/socket'

const AuthContext = createContext(null)

export function AuthProvider ({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const token = getToken()
    if (!token) {
      setLoading(false)
      return
    }
    api('/auth/me')
      .then(({ user }) => {
        setUser(user)
        connectSocket(token)
      })
      .catch(() => setToken(null))
      .finally(() => setLoading(false))
  }, [])

  const finish = useCallback(({ token, user }) => {
    setToken(token)
    connectSocket(token)
    setUser(user)
  }, [])

  const login = useCallback(
    async (email, password) => finish(await api('/auth/login', { method: 'POST', body: { email, password } })),
    [finish]
  )

  const register = useCallback(
    async (name, email, password) => finish(await api('/auth/register', { method: 'POST', body: { name, email, password } })),
    [finish]
  )

  const logout = useCallback(() => {
    disconnectSocket()
    setToken(null)
    setUser(null)
  }, [])

  const value = useMemo(() => ({ user, loading, login, register, logout }), [user, loading, login, register, logout])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export const useAuth = () => useContext(AuthContext)
