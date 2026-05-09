import { create } from 'zustand'

const TOKEN_KEY  = 'luva_token'
const DEVICE_KEY = 'luva_device_token'

function parseToken(token) {
  try { return JSON.parse(atob(token.split('.')[1])) } catch { return null }
}

const useAuthStore = create((set, get) => ({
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
    set({ token, user: { id: payload.id, email: payload.email }, role: payload.role || 'user', loading: false })
  },

  // Devuelve { requires_2fa, partial_token } o lanza error
  login: async (email, password) => {
    const device_token = localStorage.getItem(DEVICE_KEY)
    const res  = await fetch('/api/auth/login', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ email, password, device_token }),
    })
    const data = await res.json()
    if (!res.ok) throw new Error(data.error || 'Error al iniciar sesión')

    if (data.requires_2fa) return { requires_2fa: true, partial_token: data.partial_token }

    localStorage.setItem(TOKEN_KEY, data.token)
    set({ token: data.token, user: data.user, role: data.user.role || 'user', loading: false })
    return { requires_2fa: false }
  },

  verify2fa: async (partial_token, code, trust_device) => {
    const res  = await fetch('/api/auth/verify-2fa', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ partial_token, code, trust_device }),
    })
    const data = await res.json()
    if (!res.ok) throw new Error(data.error || 'Código incorrecto')

    if (data.device_token) localStorage.setItem(DEVICE_KEY, data.device_token)
    localStorage.setItem(TOKEN_KEY, data.token)
    set({ token: data.token, user: data.user, role: data.user.role || 'user', loading: false })
  },

  logout: () => {
    localStorage.removeItem(TOKEN_KEY)
    set({ token: null, user: null, role: 'user' })
  },
}))

export default useAuthStore
