import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { getVendors } from '../lib/supabase.js'
import { VendorCard } from '../components.jsx'
import { STATES } from '../lib/states.js'

export default function FindVendors() {
  const [sp, setSp] = useSearchParams(), [list, setList] = useState([]), [sort, setSort] = useState('rating')
  const category = sp.get('category') || '', q = sp.get('q') || '', state = sp.get('state') || ''
  useEffect(() => { getVendors({ category, q, state }).then(setList) }, [category, q, state])
  const update = (k, v) => { const n = new URLSearchParams(sp); v ? n.set(k, v) : n.delete(k); setSp(n, { replace: true }) } // change one filter, keep the others
  const sorted = [...list].sort((a, b) => sort === 'low' ? a.price_from - b.price_from : sort === 'high' ? b.price_from - a.price_from : b.rating - a.rating)
  return (<div className="mx-auto max-w-7xl px-4 sm:px-6 py-8 sm:py-10 grid md:grid-cols-[250px_1fr] gap-8">
    <aside className="card h-fit grid grid-cols-2 md:grid-cols-1 gap-3 p-4 md:p-6">
      <h3 className="font-serif text-lg hidden md:block">Refine Search</h3>
      <select className="input" value={category} onChange={e => update('category', e.target.value)}>
        <option value="">All categories</option>{['Catering','Photography','MCs','Aso-Ebi'].map(c => <option key={c}>{c}</option>)}</select>
      <select aria-label="State" className="input" value={state} onChange={e => update('state', e.target.value)}>
        <option value="">All of Nigeria</option>{STATES.map(s => <option key={s}>{s}</option>)}</select>
      <input className="input col-span-2 md:col-span-1" placeholder="Search name" value={q} onChange={e => update('q', e.target.value)} />
      {(category || state || q) && <button onClick={() => setSp({}, { replace: true })} className="col-span-2 md:col-span-1 text-left text-sm text-primary font-semibold py-2">Clear filters</button>}
    </aside>
    <section>
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-end gap-3 mb-6">
        <div><h1 className="font-serif text-3xl">{list.length} {category || 'Vendors'}{state ? ` in ${state}` : ''}</h1><p className="text-on-surface-variant">{list.length ? 'Verified professionals for your digital heirloom.' : 'No vendors match yet. Try another state or category.'}</p></div>
        <select className="input w-auto" value={sort} onChange={e => setSort(e.target.value)}><option value="rating">Highest Rated</option><option value="low">Price: Low to High</option><option value="high">Price: High to Low</option></select>
      </div>
      <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-5">{sorted.map(v => <VendorCard key={v.id} v={v} />)}</div>
    </section></div>)
}
