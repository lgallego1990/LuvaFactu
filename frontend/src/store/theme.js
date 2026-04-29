import { create } from 'zustand'

const stored = typeof localStorage !== 'undefined' && localStorage.getItem('luva-day-mode') === 'true'

const useThemeStore = create((set) => ({
  dayMode: stored,
  toggle: () => set(s => {
    const next = !s.dayMode
    localStorage.setItem('luva-day-mode', String(next))
    return { dayMode: next }
  }),
}))

export default useThemeStore
