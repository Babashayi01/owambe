import { useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
export const naira = n => '₦' + Number(n).toLocaleString('en-NG')
export const Verified = () => <span className="text-xs font-semibold text-secondary bg-gold/15 rounded-full px-2.5 py-1">✓ Owambe Verified</span>
export function VendorCard({ v }) {
  return (<div className="card p-0 overflow-hidden flex flex-col">
    <VendorPhoto v={v} className="h-40 w-full" />
    <div className="p-5 flex-1 flex flex-col gap-2">
      <div className="flex justify-between"><span className="text-[11px] tracking-widest uppercase text-secondary">{v.category}</span>{v.verified && <Verified />}</div>
      <h3 className="font-serif text-lg">{v.name}</h3>
      <p className="text-sm text-on-surface-variant">{v.rating ? `★ ${v.rating}${v.review_count ? ` (${v.review_count})` : ''}` : 'New'} · {placeOf(v)}</p>
      <p className="text-sm">{v.price_from ? <>From <b>{naira(v.price_from)}</b></> : 'Price on request'}</p>
      <Link to={`/vendors/${v.id}`} className="btn-o mt-auto">View Portfolio</Link>
    </div></div>)
}

export const imgFor = v => v.image_url || `/images/cat-${v.category.toLowerCase().replace(/[^a-z]+/g, '-')}.jpg`
export const Photo = ({ src, className = '', ...p }) => (
  <div className={`bg-gradient-to-br from-primary-container to-primary overflow-hidden ${className}`}>
    <img src={src} alt="" loading="lazy" className="h-full w-full object-cover" onError={e => { e.currentTarget.style.display = 'none' }} {...p} />
  </div>)

// A vendor's own photo only. Until they upload one, show a neutral placeholder (never a stock photo).
export const VendorPhoto = ({ v, className = '' }) => v.image_url
  ? <img src={v.image_url} alt={v.name} loading="lazy" className={`object-cover ${className}`} />
  : <div className={`grid place-items-center text-center text-white bg-gradient-to-br from-primary-container to-primary ${className}`}>
      <div><div className="font-serif text-4xl">{v.name.split(' ').slice(0, 2).map(w => w[0]).join('')}</div><div className="text-xs tracking-widest uppercase opacity-70">{v.category}</div></div></div>

export const Stars = ({ n }) => <span role="img" aria-label={`${n} out of 5`} className="text-gold tracking-tight">{'★'.repeat(n)}<span className="text-outline-variant">{'★'.repeat(5 - n)}</span></span>

// "Ikeja GRA, Lagos": the area the vendor typed plus their state, without repeating the state
export const placeOf = v => v.location && v.state && !v.location.toLowerCase().includes(v.state.toLowerCase().replace(' (fct)', '')) ? `${v.location}, ${v.state}` : (v.location || v.state || '')

// In a horizontally scrolling tab strip, scroll the current tab into view when the page changes
export function useScrollActive(ref) {
  const { pathname } = useLocation()
  useEffect(() => { ref.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ inline: 'center', block: 'nearest' }) }, [pathname])
}
