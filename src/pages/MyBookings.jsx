import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getMyBookings } from '../lib/supabase.js'
import { useAuth } from '../auth.jsx'

const tone = { pending: 'bg-gold/20 text-secondary', reviewing: 'bg-surface-container', responded: 'bg-surface-container', confirmed: 'bg-green-100 text-green-800', declined: 'bg-red-50 text-error' }
const label = { pending: 'Request sent', reviewing: 'In review', responded: 'Vendor responded', confirmed: 'Confirmed', declined: 'Declined' }
const fmt = d => new Date(d + 'T00:00').toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' })

export default function MyBookings() {
  const { user } = useAuth(), [list, setList] = useState(null)
  useEffect(() => { getMyBookings(user.id).then(setList) }, [user])
  return (<div className="mx-auto max-w-3xl px-4 sm:px-6 py-8 sm:py-10">
    <h1 className="font-serif text-3xl sm:text-4xl">My Bookings</h1>
    <p className="text-on-surface-variant mt-1">Track every request you've sent and see when a vendor replies.</p>
    <div className="mt-6 space-y-3">{list === null ? <p>Loading…</p> : list.length ? list.map(b => (
      <Link key={b.id} to={`/bookings/${b.id}`} className="card flex flex-wrap items-center justify-between gap-3 hover:border-gold">
        <div><b className="font-serif text-lg">{b.vendors?.name}</b><p className="text-sm text-on-surface-variant">{b.vendors?.category} · {fmt(b.event_date)} · {b.guests} guests · Ref {b.ref}</p></div>
        <span className={`text-xs rounded-full px-3 py-1 ${tone[b.status]}`}>{label[b.status]}</span></Link>))
      : <div className="card text-center py-10"><h3 className="font-serif text-xl">No bookings yet</h3><p className="text-sm text-on-surface-variant mt-2">Find a vendor and send your first request.</p><Link to="/vendors" className="btn mt-4">Find Vendors</Link></div>}</div>
  </div>)
}
