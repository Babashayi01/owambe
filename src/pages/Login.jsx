import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth.jsx'

export default function Login() {
  const { signIn } = useAuth(), nav = useNavigate(), loc = useLocation()
  const [f, setF] = useState({ email: '', password: '' }), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  async function submit(e) {
    e.preventDefault(); setBusy(true); setErr('')
    try { const u = await signIn(f); nav(loc.state?.from || (u.role === 'vendor' ? '/dashboard' : '/vendors'), { replace: true }) }
    catch (x) { setErr(x.message); setBusy(false) }
  }
  return (<div className="mx-auto max-w-md px-4 sm:px-6 py-12 sm:py-16">
    <form onSubmit={submit} className="card space-y-4">
      <h1 className="font-serif text-3xl">Welcome back</h1>
      <p className="text-sm text-on-surface-variant">Log in to manage your bookings.</p>
      {err && <p role="alert" className="text-sm text-error bg-red-50 rounded-lg p-3">{err}</p>}
      <label className="block text-sm">Email<input required type="email" autoComplete="email" className="input mt-1" value={f.email} onChange={e => setF({ ...f, email: e.target.value })} /></label>
      <label className="block text-sm">Password<input required type="password" autoComplete="current-password" className="input mt-1" value={f.password} onChange={e => setF({ ...f, password: e.target.value })} /></label>
      <button disabled={busy} className="btn w-full">{busy ? 'Logging in…' : 'Log In'}</button>
      <p className="text-sm text-center text-on-surface-variant">New to Owambe? <Link to="/signup" className="text-primary font-semibold">Create an account</Link></p>
    </form></div>)
}
