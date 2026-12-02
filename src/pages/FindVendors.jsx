import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { getVendors } from '../lib/supabase.js'
import { VendorCard } from '../components.jsx'

export default function FindVendors() {
  const [sp, setSp] = useSearchParams(), [list, setList] = useState([]), [sort, setSort] = useState('rating')
  const category = sp.get('category') || '', q = sp.get('q') || ''
  useEffect(() => { getVendors({ category, q }).then(setList) }, [category, q])
  const sorted = [...list].sort((a, b) => sort === 'low' ? a.price_from - b.price_from : sort === 'high' ? b.price_from - a.price_from : b.rating - a.rating)
  return (<div className="mx-auto max-w-7xl px-4 sm:px-6 py-8 sm:py-10 grid md:grid-cols-[250px_1fr] gap-8">
    <aside className="card h-fit space-y-4">
      <h3 className="font-serif text-lg">Refine Search</h3>
      <select className="input" value={category} onChange={e => setSp(e.target.value ? { category: e.target.value } : {})}>
        <option value="">All categories</option>{['Catering','Photography','MCs','Aso-Ebi'].map(c => <option key={c}>{c}</option>)}</select>
      <input className="input" placeholder="Search name" value={q} onChange={e => setSp({ ...(category && { category }), q: e.target.value })} />
    </aside>
    <section>
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-end gap-3 mb-6">
        <div><h1 className="font-serif text-3xl">{list.length} {category || 'Vendors'}</h1><p className="text-on-surface-variant">Verified professionals for your digital heirloom.</p></div>
        <select className="input w-auto" value={sort} onChange={e => setSort(e.target.value)}><option value="rating">Highest Rated</option><option value="low">Price: Low to High</option><option value="high">Price: High to Low</option></select>
      </div>
      <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-5">{sorted.map(v => <VendorCard key={v.id} v={v} />)}</div>
    </section></div>)
}
