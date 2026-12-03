import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { getVendor, getReviews } from '../lib/supabase.js'
import { naira, Verified, VendorPhoto, Stars, placeOf } from '../components.jsx'

const tiers = [['Intimate Gala', 1], ['Signature Owambe', 1.8], ['Royal Production', 3]]

export default function VendorProfile() {
  const { id } = useParams(), [v, setV] = useState(undefined), [reviews, setReviews] = useState([])
  useEffect(() => { getVendor(id).then(setV); getReviews(id).then(setReviews) }, [id])
  if (v === undefined) return <p className="p-10">Loading…</p>
  if (!v) return <p className="p-10">This vendor is not available. <Link to="/vendors" className="text-primary font-semibold">Browse vendors</Link></p>
  return (<div className="mx-auto max-w-5xl px-4 sm:px-6 py-8 sm:py-10">
    <VendorPhoto v={v} className="h-48 sm:h-72 w-full rounded-xl" />
    <div className="mt-6 flex flex-wrap justify-between gap-4">
      <div><span className="text-xs tracking-widest uppercase text-secondary">{v.category}</span>
        <h1 className="font-serif text-3xl sm:text-4xl">{v.name}</h1>
        <p className="text-on-surface-variant mt-1">{placeOf(v)}{v.rating ? ` · ★ ${v.rating} (${v.review_count} review${v.review_count === 1 ? '' : 's'})` : ''}</p></div>
      <div className="flex items-start gap-3">{v.verified && <Verified />}<Link to={`/vendors/${v.id}/book`} className="btn">Request a Booking</Link></div>
    </div>
    <h2 className="font-serif text-2xl mt-10">The Heirloom Standard</h2>
    <p className="mt-2 text-on-surface-variant max-w-3xl">{v.bio}</p>
    {v.price_from > 0 && <><h2 className="font-serif text-2xl mt-10">Transparent Tiers</h2>
    <div className="grid md:grid-cols-3 gap-4 mt-4">{tiers.map(([n, m]) =>
      <div key={n} className="card"><h3 className="font-serif">{n}</h3><p className="text-2xl mt-2">{naira(Math.round(v.price_from * m))}</p><p className="text-xs text-on-surface-variant">Estimated, by guest count and service level</p></div>)}</div></>}
    <h2 className="font-serif text-2xl mt-10">Reviews</h2>
    <p className="text-sm text-on-surface-variant mt-1">From couples with a confirmed, completed booking.</p>
    <div className="mt-4 space-y-3">{reviews.length ? reviews.map(r => (
      <div key={r.id} className="card py-4"><div className="flex flex-wrap justify-between gap-2"><b>{r.reviewer_name || 'Couple'}</b><Stars n={r.rating} /></div>
        {r.body && <p className="text-sm text-on-surface-variant mt-2 whitespace-pre-line">{r.body}</p>}
        <p className="text-xs text-outline mt-2">{new Date(r.created_at).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' })}</p></div>))
      : <p className="text-sm text-on-surface-variant">No reviews yet.</p>}</div>
  </div>)
}
