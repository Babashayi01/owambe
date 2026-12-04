import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { getVendor, getReviews, getPortfolio } from '../lib/supabase.js'
import { naira, Verified, VendorPhoto, Stars, placeOf } from '../components.jsx'

const tiers = [['Intimate Gala', 1], ['Signature Owambe', 1.8], ['Royal Production', 3]]

export default function VendorProfile() {
  const { id } = useParams(), [v, setV] = useState(undefined), [reviews, setReviews] = useState([]), [items, setItems] = useState([]), [open, setOpen] = useState(-1)
  useEffect(() => { getVendor(id).then(setV); getReviews(id).then(setReviews); getPortfolio(id).then(setItems) }, [id])
  if (v === undefined) return <p className="p-10">Loading…</p>
  if (!v) return <p className="p-10">This vendor is not available. <Link to="/vendors" className="text-primary font-semibold">Browse vendors</Link></p>
  return (<div className="mx-auto max-w-5xl px-4 sm:px-6 py-8 sm:py-10">
    <VendorPhoto v={v} className="h-48 sm:h-72 w-full rounded-xl" />
    <div className="mt-6 flex flex-wrap justify-between gap-4">
      <div><span className="text-xs tracking-widest uppercase text-secondary">{v.category}</span>
        <h1 className="font-serif text-3xl sm:text-4xl">{v.name}</h1>
        <p className="text-on-surface-variant mt-1">{placeOf(v)}{v.rating ? ` · ★ ${v.rating}${v.review_count ? ` (${v.review_count} review${v.review_count === 1 ? '' : 's'})` : ''}` : ''}</p></div>
      <div className="flex items-start gap-3">{v.verified && <Verified />}<Link to={`/vendors/${v.id}/book`} className="btn">Request a Booking</Link></div>
    </div>
    <h2 className="font-serif text-2xl mt-10">The Heirloom Standard</h2>
    <p className="mt-2 text-on-surface-variant max-w-3xl">{v.bio}</p>
    {v.price_from > 0 && <><h2 className="font-serif text-2xl mt-10">Transparent Tiers</h2>
    <div className="grid md:grid-cols-3 gap-4 mt-4">{tiers.map(([n, m]) =>
      <div key={n} className="card"><h3 className="font-serif">{n}</h3><p className="text-2xl mt-2">{naira(Math.round(v.price_from * m))}</p><p className="text-xs text-on-surface-variant">Estimated, by guest count and service level</p></div>)}</div></>}
    {items.length > 0 && <><h2 className="font-serif text-2xl mt-10">Portfolio</h2>
      <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-3">{items.map((p, i) => (
        <button key={p.id} onClick={() => setOpen(i)} aria-label={p.title ? `Open photo: ${p.title}` : 'Open photo'} className="group relative aspect-square overflow-hidden rounded-lg bg-surface-container text-left">
          <img src={p.image_url} alt={p.title || `${v.name} portfolio photo`} loading="lazy" className="h-full w-full object-cover transition group-hover:scale-105" />
          {p.title && <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-2 text-xs text-white">{p.title}</span>}</button>))}</div></>}
    {open >= 0 && <Lightbox items={items} i={open} setI={setOpen} />}
    <h2 className="font-serif text-2xl mt-10">Reviews</h2>
    <p className="text-sm text-on-surface-variant mt-1">From couples with a confirmed, completed booking.</p>
    <div className="mt-4 space-y-3">{reviews.length ? reviews.map(r => (
      <div key={r.id} className="card py-4"><div className="flex flex-wrap justify-between gap-2"><b>{r.reviewer_name || 'Couple'}</b><Stars n={r.rating} /></div>
        {r.body && <p className="text-sm text-on-surface-variant mt-2 whitespace-pre-line">{r.body}</p>}
        <p className="text-xs text-outline mt-2">{new Date(r.created_at).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' })}</p></div>))
      : <p className="text-sm text-on-surface-variant">No reviews yet.</p>}</div>
  </div>)
}

function Lightbox({ items, i, setI }) {
  const p = items[i], close = () => setI(-1), go = d => setI((i + d + items.length) % items.length)
  useEffect(() => {
    const k = e => { if (e.key === 'Escape') close(); if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1) }
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k)
  }, [i])
  const stop = e => e.stopPropagation(), btn = 'h-10 w-10 grid place-items-center rounded-full bg-white/15 text-white text-xl hover:bg-white/25'
  return (<div role="dialog" aria-modal="true" aria-label="Portfolio photo" className="fixed inset-0 z-50 bg-black/90 flex flex-col items-center justify-center gap-3 p-4" onClick={close}>
    <button onClick={close} aria-label="Close" className={`${btn} absolute top-4 right-4`}>×</button>
    <img src={p.image_url} alt={p.title || ''} className="max-h-[72vh] max-w-full object-contain" onClick={stop} />
    <div className="text-center text-white max-w-xl" onClick={stop}>
      {p.title && <b>{p.title}</b>}{p.event_date && <span className="text-sm text-white/70"> · {new Date(p.event_date + 'T00:00').toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' })}</span>}
      {p.caption && <p className="text-sm text-white/80 mt-1 whitespace-pre-line">{p.caption}</p>}</div>
    {items.length > 1 && <div className="flex items-center gap-4" onClick={stop}><button onClick={() => go(-1)} aria-label="Previous photo" className={btn}>‹</button><span className="text-xs text-white/70">{i + 1} / {items.length}</span><button onClick={() => go(1)} aria-label="Next photo" className={btn}>›</button></div>}
  </div>)
}
