import { create } from 'zustand'

const TOKEN_KEY = 'luva_token'

function parseToken(token) {
  try {
    return JSON.parse(atob(token.split('.')[1]))
  } catch {
    return null
  }
}

const useAuthStore = create((set) => ({
  token:   null,
  user:    null,
  role:    'user',
  loading: true,

  init: () => {
    const token = localStorage.getItem(TOKEN_KEY)
    if (!token) { set({ loading: false }); return }
    const payload = parseToken(token)
    if (!payload || payload.exp * 1000 < Date.now()) {
      localStorage.removeItem(TOKEN_KEY)
      set({ loading: false })
      return
    }
    set({
      token,
      user:    { id: payload.id, email: payload.email },
      role:    payload.role || 'user',
      loading: false,
    })
  },

  login: async (email, password) => {
    const res  = await fetch('/api/auth/login', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ email, password }),
    })
    const data = await res.json()
    if (!res.ok) throw new Error(data.error || 'Error al iniciar sesión')
    localStorage.setItem(TOKEN_KEY, data.token)
    set({
      token: data.token,
      user:  data.user,
      role:  data.user.role || 'user',
      loading: false,
    })
    return data
  },

  logout: () => {
    localStorage.removeItem(TOKEN_KEY)
    set({ token: null, user: null, role: 'user' })
  },
}))

export default useAuthStore
