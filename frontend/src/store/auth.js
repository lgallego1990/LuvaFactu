import { create } from 'zustand'
import { createClient } from '@supabase/supabase-js'

export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY
)

const useAuthStore = create((set) => ({
  session: null,
  user:    null,
  role:    'user',
  loading: true,

  init: () => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      set({
        session,
        user:    session?.user ?? null,
        role:    session?.user?.app_metadata?.role || 'user',
        loading: false,
      })
    })

    supabase.auth.onAuthStateChange((_event, session) => {
      set({
        session,
        user:    session?.user ?? null,
        role:    session?.user?.app_metadata?.role || 'user',
        loading: false,
      })
    })
  },

  login: async (email, password) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) throw error
    set({
      session: data.session,
      user:    data.user,
      role:    data.user?.app_metadata?.role || 'user',
    })
    return data
  },

  logout: async () => {
    await supabase.auth.signOut()
    set({ session: null, user: null, role: 'user' })
  },
}))

export default useAuthStore
