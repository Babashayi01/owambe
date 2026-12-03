import { createContext, useContext, useEffect, useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { supabase } from './lib/supabase.js'

const Ctx = createContext(null)
export const useAuth = () => useContext(Ctx)
const demoKey = 'owambe_demo_user'   // used only when Supabase env vars are missing
const norm = u => u && { id: u.id, email: u.email, name: u.user_metadata?.full_name || u.email, role: u.user_metadata?.role || 'couple', isAdmin: u.app_metadata?.role === 'admin' }

export function AuthProvider({ children }) {
  const [user, setUser] = useState(undefined) // undefined = still loading
  useEffect(() => {
    if (!supabase) { setUser(JSON.parse(localStorage.getItem(demoKey) || 'null')); return }
    supabase.auth.getSession().then(({ data }) => setUser(norm(data.session?.user) ?? null))
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setUser(norm(s?.user) ?? null))
    return () => data.subscription.unsubscribe()
  }, [])

  const api = {
    user,
    async signUp({ email, password, name, role, business, category, state }) {
      const meta = { full_name: name, role, business_name: business, category, state }
      if (!supabase) { const u = { id: email, email, name, role }; localStorage.setItem(demoKey, JSON.stringify(u)); setUser(u); return { confirm: false } }
      const { data, error } = await supabase.auth.signUp({ email, password, options: { data: meta } })
      if (error) throw error
      return { confirm: !data.session } // true when email confirmation is required
    },
    async signIn({ email, password }) {
      if (!supabase) { const u = { id: email, email, name: email.split('@')[0], role: email.includes('vendor') ? 'vendor' : 'couple' }; localStorage.setItem(demoKey, JSON.stringify(u)); setUser(u); return u }
      const { data, error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) throw error
      return norm(data.user)
    },
    async signOut() { if (supabase) await supabase.auth.signOut(); else { localStorage.removeItem(demoKey); setUser(null) } },
  }
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>
}

export function RequireAuth({ children, role, admin }) {
  const { user } = useAuth(), loc = useLocation()
  if (user === undefined) return <p className="p-10">Loading…</p>
  if (!user) return <Navigate to="/login" state={{ from: loc.pathname }} replace />
  if (admin && !user.isAdmin) return <Navigate to="/" replace />
  if (role && user.role !== role) return <Navigate to="/" replace />
  return children
}
