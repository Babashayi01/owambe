import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../auth.jsx'
import { STATES } from '../lib/states.js'

export default function Signup() {
  const { signUp } = useAuth(), nav = useNavigate(), [sp] = useSearchParams()
  const [f, setF] = useState({ name: '', email: '', password: '', role: sp.get('role') === 'vendor' ? 'vendor' : 'couple', business: '', category: 'Catering', state: '' })
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false), [sent, setSent] = useState(false)
  const set = k => e => setF({ ...f, [k]: e.target.value })
  async function submit(e) {
    e.preventDefault(); setErr('')
    if (f.password.length < 8) return setErr('Password must be at least 8 characters.')
    setBusy(true)
    try { const r = await signUp(f); if (r.confirm) setSent(true); else nav(f.role === 'vendor' ? '/dashboard' : '/vendors', { replace: true }) }
    catch (x) { setErr(x.message); setBusy(false) }
  }
  if (sent) return <div className="mx-auto max-w-md px-4 py-16"><div className="card text-center"><h1 className="font-serif text-3xl">Check your email</h1><p className="mt-2 text-on-surface-variant">We sent a confirmation link to <b>{f.email}</b>. Confirm it, then <Link to="/login" className="text-primary font-semibold">log in</Link>.</p></div></div>
  return (<div className="mx-auto max-w-md px-4 sm:px-6 py-12 sm:py-16">
    <form onSubmit={submit} className="card space-y-4">
      <h1 className="font-serif text-3xl">Create your account</h1>
      <div className="grid grid-cols-2 gap-2" role="radiogroup">{[['couple','I\'m planning a wedding'],['vendor','I\'m a vendor']].map(([r, l]) =>
        <button type="button" key={r} onClick={() => setF({ ...f, role: r })} className={`rounded-lg border p-3 text-sm ${f.role === r ? 'border-gold ring-2 ring-gold bg-gold/10' : 'border-outline-variant'}`}>{l}</button>)}</div>
      {err && <p role="alert" className="text-sm text-error bg-red-50 rounded-lg p-3">{err}</p>}
      {f.role === 'vendor' && <p className="text-xs text-on-surface-variant">Listing is free. Owambe charges a 5 to 10% commission on bookings paid through the platform.</p>}
      <label className="block text-sm">Full name<input required className="input mt-1" value={f.name} onChange={set('name')} /></label>
      {f.role === 'vendor' && <>
        <label className="block text-sm">Business name<input required className="input mt-1" value={f.business} onChange={set('business')} /></label>
        <label className="block text-sm">Category<select className="input mt-1" value={f.category} onChange={set('category')}>{['Catering','Photography','MCs','Aso-Ebi'].map(c => <option key={c}>{c}</option>)}</select></label>
        <label className="block text-sm">State<select required className="input mt-1" value={f.state} onChange={set('state')}><option value="">Choose your state</option>{STATES.map(s => <option key={s}>{s}</option>)}</select></label></>}
      <label className="block text-sm">Email<input required type="email" autoComplete="email" className="input mt-1" value={f.email} onChange={set('email')} /></label>
      <label className="block text-sm">Password<input required type="password" autoComplete="new-password" className="input mt-1" value={f.password} onChange={set('password')} /></label>
      <button disabled={busy} className="btn w-full">{busy ? 'Creating…' : 'Sign Up'}</button>
      <p className="text-sm text-center text-on-surface-variant">Already have an account? <Link to="/login" className="text-primary font-semibold">Log in</Link></p>
    </form></div>)
}
