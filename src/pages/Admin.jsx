import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet } from 'react-router-dom'
import { adminApi } from '../lib/supabase.js'
import { naira, Stars, useScrollActive } from '../components.jsx'

const nav = [['', 'Overview'], ['vendors', 'Vendors'], ['users', 'Users'], ['bookings', 'Bookings'], ['reviews', 'Reviews'], ['payments', 'Payments']]
const fmt = d => d ? new Date(d).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'
const Pill = ({ children, tone = 'bg-surface-container' }) => <span className={`text-xs rounded-full px-2.5 py-1 ${tone}`}>{children}</span>
const good = 'bg-green-100 text-green-800', warn = 'bg-gold/20 text-secondary', bad = 'bg-red-50 text-error'

function useAdmin(action, params = {}, deps = []) {
  const [data, setData] = useState(null), [err, setErr] = useState('')
  const load = () => adminApi(action, params).then(d => { setErr(''); setData(d) }).catch(x => setErr(x.message))
  useEffect(() => { setData(null); load() }, deps)
  return { data, err, load }
}
function useDo(reload) {
  const [busy, setBusy] = useState(''), [msg, setMsg] = useState({ t: '', err: false })
  const run = async (key, action, params, ok, confirmText) => {
    if (confirmText && !window.confirm(confirmText)) return
    setBusy(key); setMsg({ t: '', err: false })
    try { await adminApi(action, params); setMsg({ t: ok, err: false }); await reload() } catch (x) { setMsg({ t: x.message, err: true }) } finally { setBusy('') }
  }
  return { run, busy, msg }
}
const Msg = ({ msg }) => msg.t ? <p role="status" className={`text-sm mb-3 ${msg.err ? 'text-error' : 'text-secondary'}`}>{msg.t}</p> : null
const Wait = ({ d }) => d.err ? <p role="alert" className="text-sm text-error">{d.err}</p> : <p>Loading…</p>
const H1 = ({ children }) => <h1 className="font-serif text-3xl sm:text-4xl mb-6">{children}</h1>

export function AdminLayout() {
  const navRef = useRef(null); useScrollActive(navRef)
  const cls = ({ isActive }) => `px-3 py-2.5 rounded-lg shrink-0 ${isActive ? 'bg-primary text-white' : 'text-on-surface-variant hover:bg-surface-container'}`
  return (<div className="mx-auto max-w-7xl px-4 sm:px-6 py-8 sm:py-10 grid grid-cols-[minmax(0,1fr)] md:grid-cols-[220px_minmax(0,1fr)] gap-4 md:gap-8">
    <aside className="card h-fit min-w-0 p-2 md:p-6"><b className="font-serif text-lg mb-3 hidden md:block">Admin</b>
      <nav ref={navRef} className="flex md:flex-col gap-1 text-sm overflow-x-auto whitespace-nowrap">
        {nav.map(([p, l]) => <NavLink key={l} to={p ? `/admin/${p}` : '/admin'} end={p === ''} className={cls}>{l}</NavLink>)}
        <a href="https://dashboard.mailerlite.com" target="_blank" rel="noopener noreferrer" className="px-3 py-2 text-on-surface-variant hover:text-primary">Newsletter ↗</a></nav></aside>
    <section className="min-w-0"><Outlet /></section></div>)
}

export function AdminOverview() {
  const d = useAdmin('overview')
  if (!d.data) return <Wait d={d} />
  const o = d.data, m = o.money
  const cards = [['Accounts', o.accounts], ['Vendors', o.vendors, `${o.verified} verified · ${o.suspended} suspended`], ['Bookings', o.bookings, `${o.pending} new · ${o.confirmed} confirmed`], ['Reviews', o.reviews],
    ['Newsletter signups', o.subscribers], ['Commission earned', naira(m.commissionEarned), `${naira(m.commissionPending)} pending`], ['Held in escrow', naira(m.held)], ['Paid directly or released', naira(m.paid + m.released)]]
  return (<><H1>Overview</H1>
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">{cards.map(([l, v, s]) => <div key={l} className="card p-4"><p className="text-xs text-on-surface-variant">{l}</p><p className="font-serif text-2xl">{v}</p>{s && <p className="text-xs text-secondary mt-1">{s}</p>}</div>)}</div>
    <h2 className="font-serif text-2xl mt-8 mb-3">Recent admin activity</h2>
    {o.recent.length ? <div className="space-y-2">{o.recent.map(r => <div key={r.id} className="card py-3 flex flex-wrap justify-between gap-2 text-sm"><span><b>{r.admin_email}</b> {r.action}: {r.target}</span><span className="text-on-surface-variant">{fmt(r.created_at)}</span></div>)}</div>
      : <p className="text-sm text-on-surface-variant">Nothing yet. Changes you make here are recorded.</p>}</>)
}

export function AdminVendors() {
  const d = useAdmin('vendors_list'), [q, setQ] = useState(''), { run, busy, msg } = useDo(d.load)
  if (!d.data) return <Wait d={d} />
  const list = d.data.vendors.filter(v => `${v.name} ${v.owner_email ?? ''}`.toLowerCase().includes(q.toLowerCase()))
  return (<><H1>Vendors</H1>
    <input className="input mb-4" placeholder="Search by business name or email" value={q} onChange={e => setQ(e.target.value)} /><Msg msg={msg} />
    <div className="space-y-3">{list.map(v => <div key={v.id} className="card py-4 space-y-3">
      <div className="flex flex-wrap justify-between gap-2"><div><b className="font-serif text-lg">{v.name}</b><p className="text-sm text-on-surface-variant">{v.category} · {v.location || 'No location'} · {v.owner_email || 'no owner'}</p></div>
        <div className="flex flex-wrap gap-1.5 h-fit">{v.verified && <Pill tone={good}>Verified</Pill>}{v.suspended && <Pill tone={bad}>Suspended</Pill>}{v.payout_ready ? <Pill>Payouts set</Pill> : <Pill tone={warn}>No payout account</Pill>}{v.commission != null && <Pill>{v.commission}% rate</Pill>}<Pill>{v.review_count ? `★ ${v.rating} (${v.review_count})` : 'No reviews'}</Pill></div></div>
      <div className="flex flex-wrap gap-2"><Link to={`/vendors/${v.id}`} className="btn-o">View profile</Link>
        <button disabled={!!busy} onClick={() => run(v.id, 'set_verified', { vendor_id: v.id, value: !v.verified }, v.verified ? 'Badge removed.' : `${v.name} is now verified.`, v.verified ? `Remove the Verified badge from ${v.name}?` : `Give ${v.name} the Verified badge? Only do this after your checks.`)} className="btn-o">{v.verified ? 'Remove badge' : 'Verify'}</button>
        <button disabled={!!busy} onClick={() => run(v.id, 'set_vendor_suspended', { vendor_id: v.id, value: !v.suspended }, v.suspended ? 'Vendor reinstated.' : 'Vendor hidden from the site.', v.suspended ? undefined : `Suspend ${v.name}? They will disappear from search and their profile page.`)} className="btn-o">{v.suspended ? 'Reinstate' : 'Suspend'}</button></div></div>)}
      {!list.length && <p className="text-sm text-on-surface-variant">No vendors found.</p>}</div></>)
}

export function AdminUsers() {
  const d = useAdmin('users_list'), [q, setQ] = useState(''), { run, busy, msg } = useDo(d.load)
  if (!d.data) return <Wait d={d} />
  const list = d.data.users.filter(u => `${u.email} ${u.name ?? ''}`.toLowerCase().includes(q.toLowerCase()))
  return (<><H1>Users</H1>
    <input className="input mb-4" placeholder="Search by name or email" value={q} onChange={e => setQ(e.target.value)} /><Msg msg={msg} />
    {d.data.truncated && <p className="text-xs text-on-surface-variant mb-3">Showing the first 200 accounts.</p>}
    <div className="space-y-3">{list.map(u => <div key={u.id} className="card py-4 space-y-3">
      <div className="flex flex-wrap justify-between gap-2"><div><b>{u.name || u.email}</b><p className="text-sm text-on-surface-variant">{u.email} · joined {fmt(u.created_at)} · last seen {fmt(u.last_sign_in_at)}</p></div>
        <div className="flex flex-wrap gap-1.5 h-fit"><Pill>{u.role}</Pill>{u.is_admin && <Pill tone={good}>Admin</Pill>}{u.banned && <Pill tone={bad}>Suspended</Pill>}{!u.confirmed && <Pill tone={warn}>Email not confirmed</Pill>}</div></div>
      <div className="flex flex-wrap gap-2">
        <button disabled={!!busy} onClick={() => run(u.id, 'set_admin', { user_id: u.id, value: !u.is_admin }, u.is_admin ? 'Admin access removed.' : `${u.email} is now an admin.`, u.is_admin ? `Remove admin access from ${u.email}?` : `Make ${u.email} an admin? They will be able to control the whole site, including payments.`)} className="btn-o">{u.is_admin ? 'Remove admin' : 'Make admin'}</button>
        <button disabled={!!busy} onClick={() => run(u.id, 'set_user_suspended', { user_id: u.id, value: !u.banned }, u.banned ? 'Account reactivated.' : 'Account suspended.', u.banned ? undefined : `Suspend ${u.email}? They will not be able to log in.`)} className="btn-o">{u.banned ? 'Reactivate' : 'Suspend'}</button></div></div>)}
      {!list.length && <p className="text-sm text-on-surface-variant">No users found.</p>}</div></>)
}

const label = { pending: 'New', reviewing: 'In review', responded: 'Responded', confirmed: 'Confirmed', declined: 'Declined' }
export function AdminBookings() {
  const [status, setStatus] = useState(''), d = useAdmin('bookings_list', { status }, [status])
  return (<><H1>Bookings</H1>
    <select className="input w-auto mb-4" value={status} onChange={e => setStatus(e.target.value)}><option value="">All statuses</option>{Object.entries(label).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
    {!d.data ? <Wait d={d} /> : <div className="space-y-2">{d.data.bookings.map(b => <div key={b.id} className="card py-3 flex flex-wrap justify-between gap-2 text-sm">
      <span><b>{b.vendors?.name ?? 'Vendor'}</b> · {b.couple_name || 'couple'} · {fmt(b.event_date)} · {b.guests} guests · Ref {b.ref}</span>
      <span className="flex gap-2 items-center">{b.quote_amount ? naira(b.quote_amount) : ''}<Pill tone={b.status === 'confirmed' ? good : b.status === 'declined' ? bad : warn}>{label[b.status]}</Pill></span></div>)}
      {!d.data.bookings.length && <p className="text-sm text-on-surface-variant">No bookings found.</p>}</div>}</>)
}

export function AdminReviews() {
  const d = useAdmin('reviews_list'), { run, busy, msg } = useDo(d.load)
  if (!d.data) return <Wait d={d} />
  return (<><H1>Reviews</H1><Msg msg={msg} />
    <div className="space-y-3">{d.data.reviews.map(r => <div key={r.id} className="card py-4 space-y-2">
      <div className="flex flex-wrap justify-between gap-2"><span><b>{r.reviewer_name || 'Couple'}</b> on <b>{r.vendors?.name}</b></span><span className="flex gap-3 items-center"><Stars n={r.rating} /><span className="text-xs text-on-surface-variant">{fmt(r.created_at)}</span></span></div>
      {r.body && <p className="text-sm text-on-surface-variant whitespace-pre-line">{r.body}</p>}
      <button disabled={!!busy} onClick={() => run(r.id, 'delete_review', { review_id: r.id }, 'Review deleted and the vendor rating updated.', 'Delete this review permanently? Only remove reviews that break your rules.')} className="btn-o">Delete review</button></div>)}
      {!d.data.reviews.length && <p className="text-sm text-on-surface-variant">No reviews yet.</p>}</div></>)
}
