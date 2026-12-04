import { useState } from 'react'
import { Link } from 'react-router-dom'
import { subscribe } from './lib/supabase.js'

const cats = ['Catering', 'Photography', 'MCs', 'Aso-Ebi']
const company = [['/how-it-works', 'How it Works'], ['/verification', 'Verification Process'], ['/privacy', 'Privacy Policy']]
const CONTACT = 'owambe001@gmail.com'
const socials = [
  ['Instagram', 'https://instagram.com/owambe001', <svg key="i" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="0.6" fill="currentColor" /></svg>],
  ['X (Twitter)', 'https://x.com/owambe001', <svg key="x" width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" /></svg>],
]
const a = 'block py-1.5 md:py-0.5 hover:text-primary'

function Subscribe() {
  const [email, setEmail] = useState(''), [hp, setHp] = useState(''), [state, setState] = useState({ busy: false, msg: '', err: false })
  async function submit(e) {
    e.preventDefault(); setState({ busy: true, msg: '', err: false })
    try { await subscribe(email, hp); setEmail(''); setState({ busy: false, msg: 'Thanks for subscribing! Check your inbox for a confirmation email.', err: false }) }
    catch (x) { setState({ busy: false, msg: x.message, err: true }) }
  }
  return (<form onSubmit={submit} className="mt-2 space-y-2">
    <p>Get wedding planning tips and elite vendor updates.</p>
    <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" value={hp} onChange={e => setHp(e.target.value)} />
    <div className="flex gap-2"><input required type="email" aria-label="Email address" placeholder="Email address" className="input min-w-0" value={email} onChange={e => setEmail(e.target.value)} />
      <button disabled={state.busy} className="btn shrink-0">{state.busy ? '…' : 'Join'}</button></div>
    {state.msg && <p role="status" className={state.err ? 'text-error' : 'text-secondary'}>{state.msg}</p>}
  </form>)
}

export default function Footer() {
  return (<footer className="bg-surface-container mt-20 py-12 text-sm text-on-surface-variant">
    <div className="mx-auto max-w-7xl px-4 sm:px-6 grid gap-8 grid-cols-2 md:grid-cols-4">
      <div className="col-span-2 md:col-span-1"><Link to="/" className="font-serif text-xl text-primary">Owambe</Link><p className="mt-2">© 2026 Owambe. The Digital Heirloom of Nigerian Weddings.</p>
        <div className="mt-3 flex gap-2">{socials.map(([n, href, icon]) => <a key={n} href={href} target="_blank" rel="noopener noreferrer" aria-label={`Owambe on ${n}`} title={`@owambe001 on ${n}`} className="h-10 w-10 grid place-items-center rounded-full border border-outline-variant hover:text-primary hover:border-primary">{icon}</a>)}</div></div>
      <div><b className="text-on-surface block mb-1">Services</b>{cats.map(c => <Link key={c} to={`/vendors?category=${c}`} className={a}>{c}</Link>)}</div>
      <div><b className="text-on-surface block mb-1">Company</b>{company.map(([to, l]) => <Link key={to} to={to} className={a}>{l}</Link>)}<a href={`mailto:${CONTACT}`} className={a}>Contact</a></div>
      <div className="col-span-2 md:col-span-1"><b className="text-on-surface">Subscribe</b><Subscribe /></div>
    </div></footer>)
}
