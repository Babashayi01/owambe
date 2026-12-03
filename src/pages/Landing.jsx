import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { getVendors } from '../lib/supabase.js'
import { VendorCard, Photo } from '../components.jsx'
import { STATES } from '../lib/states.js'

const cats = ['Catering','Photography','MCs','Aso-Ebi']
const why = [['Rigorous Verification','Vendors earn the Owambe Verified badge after our team reviews their business, portfolio and client references.'],['Verified Reviews','Only couples with a confirmed booking can review a vendor, and only after their event has taken place.'],['Track Every Request','Follow each booking request and get notified the moment a vendor responds.']]

export default function Landing() {
  const [vendors, setVendors] = useState([]), [q, setQ] = useState(''), [state, setState] = useState(''), nav = useNavigate()
  useEffect(() => { getVendors().then(setVendors) }, [])
  return (<>
    <section className="relative bg-gradient-to-br from-primary to-primary-container text-white py-16 sm:py-28">
      <img src="/images/hero.jpg" alt="" className="absolute inset-0 h-full w-full object-cover opacity-40" onError={e => { e.currentTarget.style.display = 'none' }} />
      <div className="relative mx-auto max-w-7xl px-6">
        <h1 className="font-serif text-4xl sm:text-5xl md:text-6xl font-bold max-w-2xl leading-tight">Verified Portfolios. Transparent Pricing. Real Bookings.</h1>
        <p className="mt-4 text-white/80">The Digital Heirloom of Nigerian Weddings.</p>
        <form onSubmit={e => { e.preventDefault(); nav(`/vendors?${new URLSearchParams({ ...(q && { q }), ...(state && { state }) })}`) }} className="mt-8 flex flex-col sm:flex-row gap-2 bg-white rounded-xl p-2 max-w-2xl">
          <input className="flex-1 px-3 text-on-surface outline-none" placeholder="What are you looking for?" value={q} onChange={e => setQ(e.target.value)} />
          <select aria-label="State" className="px-3 py-2 text-on-surface bg-transparent outline-none border-t sm:border-t-0 sm:border-l border-outline-variant" value={state} onChange={e => setState(e.target.value)}><option value="">All of Nigeria</option>{STATES.map(s => <option key={s}>{s}</option>)}</select>
          <button className="btn">Explore</button>
        </form>
      </div></section>
    <section className="mx-auto max-w-7xl px-4 sm:px-6 py-12 sm:py-16">
      <p className="text-xs tracking-widest text-secondary uppercase">Curation</p>
      <h2 className="font-serif text-3xl mb-6">Browse by Category</h2>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">{cats.map((c, i) =>
        <Link key={c} to={`/vendors?category=${c}`} className="relative h-56 rounded-xl overflow-hidden bg-primary p-4 flex flex-col justify-end text-white"><Photo src={`/images/cat-${c.toLowerCase()}.jpg`} className="absolute inset-0" /><span className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" /><small className="relative">0{i + 1}</small><b className="relative font-serif text-xl">{c}</b></Link>)}</div>
    </section>
    <section className="bg-surface-container py-16"><div className="mx-auto max-w-7xl px-6">
      <h2 className="font-serif text-3xl text-center mb-8">Why Book via Owambe?</h2>
      <div className="grid md:grid-cols-3 gap-6">{why.map(([t, d]) => <div key={t} className="card"><h3 className="font-serif text-lg">{t}</h3><p className="text-sm text-on-surface-variant mt-2">{d}</p></div>)}</div>
    </div></section>
    <section className="mx-auto max-w-7xl px-4 sm:px-6 py-12 sm:py-16">
      <h2 className="font-serif text-3xl mb-6">Featured Elite Vendors</h2>
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">{vendors.slice(0, 4).map(v => <VendorCard key={v.id} v={v} />)}</div>
    </section>
    <section className="bg-primary text-white text-center py-16">
      <h2 className="font-serif text-3xl sm:text-4xl px-4">Plan Your Dream Owambe Today</h2>
      <div className="mt-6 flex flex-col sm:flex-row gap-3 justify-center px-6"><Link to="/vendors" className="btn bg-gold text-on-surface">Start Your Search</Link><Link to="/how-it-works" className="btn-o text-white border-white/40">How it Works</Link></div>
    </section></>)
}
