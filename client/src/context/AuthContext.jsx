import { createContext, useContext, useState, useEffect } from 'react'
import { apiUrl } from '../lib/api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  // `loading` stays true until the /auth/me check resolves so the app
  // doesn't flash an unauthenticated state on every page reload.
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch(apiUrl('/api/auth/me'), { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => { if (data?.user) setUser(data.user) })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  async function register(email, displayName, password, passwordConfirm) {
    const r = await fetch(apiUrl('/api/auth/register'), {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email,
        display_name: displayName,
        password,
        password_confirm: passwordConfirm,
      }),
    })
    const data = await r.json()
    if (r.ok) setUser(data.user)
    return { ok: r.ok, data }
  }

  async function login(email, password) {
    const r = await fetch(apiUrl('/api/auth/login'), {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    })
    const data = await r.json()
    if (r.ok) setUser(data.user)
    return { ok: r.ok, data }
  }

  async function logout() {
    await fetch(apiUrl('/api/auth/logout'), {
      method: 'POST',
      credentials: 'include',
    })
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, register }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}
