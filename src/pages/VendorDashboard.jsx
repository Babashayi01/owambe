import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, Link, useOutletContext } from 'react-router-dom'
import { getLeads, getMyVendor, saveVendorPhoto, updateVendor, setBookingStatus, getVendorPayments, getMyPayout, paymentsApi, getSettings, getMyCommission, getPortfolio, addPortfolioPhotos, updatePortfolioItem, deletePortfolioItem } from '../lib/supabase.js'
import { useAuth } from '../auth.jsx'
import { VendorPhoto, naira, useScrollActive } from '../components.jsx'
import { STATES } from '../lib/states.js'

const nav = [['', 'Overview'], ['leads', 'Incoming Leads'], ['calendar', 'Calendar'], ['portfolio', 'Portfolio'], ['earnings', 'Earnings'], ['settings', 'Profile Settings']]
const tone = { pending: 'bg-gold/20 text-secondary', reviewing: 'bg-surface-container', responded: 'bg-surface-container', confirmed: 'bg-green-100 text-green-800', declined: 'bg-red-50 text-error' }
const label = { pending: 'New', reviewing: 'In review', responded: 'Responded', confirmed: 'Confirmed', declined: 'Declined' }
const fmt = d => new Date(d + 'T00:00').toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' })
const Empty = ({ title, children }) => <div className="card text-center py-10"><h3 className="font-serif text-xl">{title}</h3><p className="text-sm text-on-surface-variant mt-2 max-w-md mx-auto">{children}</p></div>

export default function VendorDashboard() {
  const navRef = useRef(null); useScrollActive(navRef)
  const { user } = useAuth(), [leads, setLeads] = useState(null), [me, setMe] = useState(null)
  useEffect(() => { getMyVendor(user).then(async v => { setMe(v); setLeads(v ? await getLeads(v.id) : []) }) }, [user])
  const cls = ({ isActive }) => `px-3 py-2.5 rounded-lg shrink-0 ${isActive ? 'bg-primary text-white' : 'text-on-surface-variant hover:bg-surface-container'}`
  return (<div className="mx-auto max-w-7xl px-4 sm:px-6 py-8 sm:py-10 grid grid-cols-[minmax(0,1fr)] md:grid-cols-[220px_minmax(0,1fr)] gap-4 md:gap-8">
    <aside className="card h-fit min-w-0 p-2 md:p-6"><b className="font-serif text-lg mb-3 hidden md:block">Vendor Hub</b>
      <nav ref={navRef} className="flex md:flex-col gap-1 text-sm overflow-x-auto whitespace-nowrap">{nav.map(([p, l]) => <NavLink key={l} to={p ? `/dashboard/${p}` : '/dashboard'} end={p === ''} className={cls}>{l}</NavLink>)}</nav></aside>
    <section className="min-w-0"><Outlet context={{ me, setMe, leads: leads ?? [], setLeads, loading: leads === null }} /></section>
  </div>)
}

const Head = ({ title, me }) => <div className="flex flex-wrap gap-3 justify-between items-center mb-6"><h1 className="font-serif text-3xl sm:text-4xl">{title}</h1>{me && <Link to={`/vendors/${me.id}`} className="btn-o">View public profile</Link>}</div>

export function Overview() {
  const { me, leads, loading } = useOutletContext()
  const n = s => leads.filter(l => l.status === s).length
  const stats = [['New requests', n('pending'), 'Waiting for your reply'], ['Confirmed bookings', n('confirmed'), 'Dates in your calendar'], ['Rating', me?.rating ? `${me.rating} / 5` : 'No reviews yet', me?.review_count ? `${me.review_count} verified review${me.review_count > 1 ? 's' : ''}` : 'From couples after their event']]
  return (<><Head title="Welcome Back" me={me} />
    {me?.suspended && <div role="alert" className="card mb-4 text-sm bg-red-50 text-error">Your listing is currently hidden from the site. Please contact Owambe at owambe001@gmail.com.</div>}
    <div className="grid sm:grid-cols-3 gap-4">{stats.map(([l, v, s]) => <div key={l} className="card"><p className="text-sm text-on-surface-variant">{l}</p><p className="font-serif text-3xl">{loading ? '…' : v}</p><p className="text-xs text-secondary">{s}</p></div>)}</div>
    <div className="flex justify-between items-center mt-8 mb-3"><h2 className="font-serif text-2xl">Latest requests</h2><Link to="/dashboard/leads" className="text-sm text-primary font-semibold py-2">See all</Link></div>
    {leads.length ? <LeadList items={leads.slice(0, 3)} readOnly /> : <Empty title="No requests yet">When couples send you a booking request it will show up here.</Empty>}</>)
}

function LeadList({ items, readOnly }) {
  const { me, leads, setLeads } = useOutletContext(), [busy, setBusy] = useState(''), [err, setErr] = useState(''), [quoting, setQuoting] = useState(''), [quote, setQuote] = useState(''), [rate, setRate] = useState(null)
  useEffect(() => { if (me) Promise.all([getSettings(), getMyCommission(me.id)]).then(([s, c]) => setRate(c ?? Number(s.platform_fee_percent))) }, [me?.id])
  async function act(id, status, q) {
    setBusy(id); setErr('')
    try { await setBookingStatus(id, status, q); setLeads(leads.map(l => l.id === id ? { ...l, status, ...(q ? { quote_amount: q } : {}) } : l)); setQuoting('') } catch (x) { setErr(x.message) } finally { setBusy('') }
  }
  return (<div className="space-y-3">{err && <p role="alert" className="text-sm text-error">{err}</p>}{items.map(l => (
    <div key={l.id} className="card py-4 space-y-3">
      <div className="flex flex-wrap justify-between gap-2"><div><b>{l.couple_name || 'Couple'}</b><p className="text-sm text-on-surface-variant">{fmt(l.event_date)} · {l.guests} guests · {l.tier} tier · Ref {l.ref}</p></div>
        <span className={`h-fit text-xs rounded-full px-3 py-1 ${tone[l.status]}`}>{label[l.status]}</span></div>
      {l.notes && <p className="text-sm whitespace-pre-line">{l.notes}</p>}
      {l.quote_amount && <p className="text-sm"><b>Your quote:</b> {naira(l.quote_amount)}</p>}
      {!readOnly && l.status !== 'confirmed' && l.status !== 'declined' && (quoting === l.id
        ? <form onSubmit={e => { e.preventDefault(); act(l.id, 'confirmed', Number(quote)) }} className="flex flex-wrap gap-2 items-end">
            <label className="text-sm">Your quote for this booking (₦)<input required autoFocus type="number" min="1000" step="1000" className="input mt-1 w-52" value={quote} onChange={e => setQuote(e.target.value)} /></label>
            <button disabled={busy === l.id} className="btn">{busy === l.id ? 'Confirming…' : 'Confirm with this quote'}</button>
            <button type="button" onClick={() => setQuoting('')} className="btn-o">Cancel</button>
            {rate != null && Number(quote) > 0 && <p className="basis-full text-xs text-on-surface-variant">Owambe commission ({rate}% of the quote): <b>{naira(Math.round(quote * rate / 100))}</b>, taken from the deposit when the couple pays. There is no other fee to you from Owambe.</p>}</form>
        : <div className="flex gap-2"><button disabled={busy === l.id} onClick={() => { setQuoting(l.id); setQuote('') }} className="btn">Confirm booking</button>
            <button disabled={busy === l.id} onClick={() => act(l.id, 'declined')} className="btn-o">Decline</button></div>)}
    </div>))}</div>)
}

export function Leads() {
  const { me, leads, loading } = useOutletContext()
  return (<><Head title="Incoming Leads" me={me} />
    {me && !me.payout_ready && <div className="card mb-4 text-sm bg-gold/10">Add your bank details in <Link to="/dashboard/settings" className="text-primary font-semibold">Profile Settings</Link> so couples can pay you their deposit.</div>}
    {loading ? <p>Loading…</p> : leads.length ? <LeadList items={leads} /> : <Empty title="No requests yet">When couples send you a booking request it will show up here. A complete profile with a photo helps you get found.</Empty>}</>)
}

export function CalendarPage() {
  const { me, leads } = useOutletContext()
  const booked = leads.filter(l => l.status === 'confirmed').sort((a, b) => a.event_date.localeCompare(b.event_date))
  const groups = booked.reduce((g, l) => { const k = new Date(l.event_date + 'T00:00').toLocaleDateString('en-NG', { month: 'long', year: 'numeric' }); (g[k] ||= []).push(l); return g }, {})
  return (<><Head title="Calendar" me={me} />
    {booked.length ? Object.entries(groups).map(([m, ls]) => <div key={m} className="mb-6"><h2 className="font-serif text-xl mb-2">{m}</h2>
      <div className="space-y-2">{ls.map(l => <div key={l.id} className="card py-3 flex justify-between"><span><b>{fmt(l.event_date)}</b> · {l.couple_name || 'Couple'}</span><span className="text-sm text-on-surface-variant">{l.guests} guests</span></div>)}</div></div>)
      : <Empty title="No confirmed bookings yet">Dates you confirm from Incoming Leads will appear here.</Empty>}</>)
}

export function Earnings() {
  const { me } = useOutletContext(), [list, setList] = useState(null)
  useEffect(() => { if (me) getVendorPayments(me.id).then(setList) }, [me?.id])
  const sum = st => (list ?? []).filter(p => p.status === st).reduce((a, p) => a + p.amount - p.fee, 0)
  const cards = [['Paid directly to you', sum('paid')], ['Held by Owambe', sum('held')], ['Released to you', sum('released')]]
  const lab = { paid: 'Paid to you', held: 'Held until after the event', released: 'Released', refunded: 'Refunded' }
  return (<><Head title="Earnings" me={me} />
    <div className="grid sm:grid-cols-3 gap-4">{cards.map(([l, v]) => <div key={l} className="card"><p className="text-sm text-on-surface-variant">{l}</p><p className="font-serif text-3xl">{list ? naira(v) : '…'}</p></div>)}</div>
    <p className="text-xs text-on-surface-variant mt-2">Amounts are your share of each deposit after Owambe's commission, before payment-processing charges.</p>
    <h2 className="font-serif text-2xl mt-8 mb-3">Deposits</h2>
    {list?.length ? <div className="space-y-2">{list.map(p => <div key={p.id} className="card py-3 flex flex-wrap justify-between gap-2 text-sm"><span><b>{p.couple_name || 'Couple'}</b> · event {fmt(p.event_date)}</span><span>{naira(p.amount - p.fee)} <span className="text-on-surface-variant">after {naira(p.fee)} commission{p.commission_percent ? ` (${p.commission_percent}%)` : ''} · {lab[p.status]}</span></span></div>)}</div>
      : <Empty title="No deposits yet">When a couple pays the deposit for a booking you confirmed, it will be listed here.</Empty>}</>)
}

export function Settings() {
  const { me, setMe } = useOutletContext()
  const [busy, setBusy] = useState(false), [msg, setMsg] = useState(''), [f, setF] = useState(null), [saving, setSaving] = useState(false), [saved, setSaved] = useState('')
  useEffect(() => { if (me) setF({ name: me.name || '', category: me.category, location: me.location || '', state: me.state || '', bio: me.bio || '', price_from: me.price_from ?? '' }) }, [me?.id])
  if (!me || !f) return <p>Loading…</p>
  const set = k => e => { setF({ ...f, [k]: e.target.value }); setSaved('') }
  async function save(e) {
    e.preventDefault(); setSaving(true); setSaved('')
    try { setMe({ ...me, ...(await updateVendor(me, f)) }); setSaved('Saved. Your listing is updated.') } catch (x) { setSaved(x.message) } finally { setSaving(false) }
  }
  async function upload(e) {
    const file = e.target.files[0]; if (!file) return
    setBusy(true); setMsg('')
    try { const url = await saveVendorPhoto(me, file); setMe({ ...me, image_url: url }); setMsg('Photo updated. It now shows on your card and profile.') } catch (x) { setMsg(x.message) } finally { setBusy(false); e.target.value = '' }
  }
  return (<><Head title="Profile Settings" me={me} /><div className="space-y-6">
    <div className="card flex flex-col sm:flex-row gap-5 items-start">
      <VendorPhoto v={me} className="h-32 w-full sm:w-56 rounded-lg shrink-0" />
      <div><h2 className="font-serif text-xl">Profile photo</h2>
        <p className="text-sm text-on-surface-variant mt-1">This is the only photo couples see on your vendor card and profile banner. Use a landscape image (about 1600 × 600), under 5 MB.</p>
        <label className="btn mt-3 cursor-pointer">{busy ? 'Uploading…' : me.image_url ? 'Replace photo' : 'Upload photo'}<input type="file" accept="image/*" className="hidden" disabled={busy} onChange={upload} /></label>
        {msg && <p role="status" className="text-sm mt-2 text-secondary">{msg}</p>}</div></div>
    <form onSubmit={save} className="card space-y-4"><h2 className="font-serif text-xl">Business details</h2>
      <div className="grid sm:grid-cols-2 gap-4">
        <label className="text-sm">Business name<input required maxLength={80} className="input mt-1" value={f.name} onChange={set('name')} /></label>
        <label className="text-sm">Category<select className="input mt-1" value={f.category} onChange={set('category')}>{['Catering', 'Photography', 'MCs', 'Aso-Ebi'].map(c => <option key={c}>{c}</option>)}</select></label>
        <label className="text-sm">State<select required className="input mt-1" value={f.state} onChange={set('state')}><option value="">Choose your state</option>{STATES.map(s => <option key={s}>{s}</option>)}</select></label>
        <label className="text-sm">Area or city<input maxLength={80} placeholder="e.g. Victoria Island" className="input mt-1" value={f.location} onChange={set('location')} /></label>
        <label className="text-sm">Starting price (₦)<input type="number" min="0" step="1000" className="input mt-1" value={f.price_from} onChange={set('price_from')} /></label></div>
      <label className="block text-sm">About your business<textarea rows="4" maxLength={600} className="input mt-1" placeholder="What makes your work special? Couples read this on your profile." value={f.bio} onChange={set('bio')} /><span className="text-xs text-on-surface-variant">{f.bio.length}/600</span></label>
      <div className="flex items-center gap-3"><button disabled={saving} className="btn">{saving ? 'Saving…' : 'Save changes'}</button>{saved && <p role="status" className="text-sm text-secondary">{saved}</p>}</div></form>
    <PayoutCard me={me} setMe={setMe} />
  </div></>)
}

function PayoutCard({ me, setMe }) {
  const [banks, setBanks] = useState([]), [banksErr, setBanksErr] = useState(''), [po, setPo] = useState(undefined), [f, setF] = useState({ bank_code: '', account_number: '' })
  const [busy, setBusy] = useState(false), [msg, setMsg] = useState({ t: '', err: false }), [edit, setEdit] = useState(false)
  useEffect(() => { getMyPayout(me.id).then(setPo); paymentsApi.banks().then(r => setBanks(r.banks)).catch(x => setBanksErr(x.message)) }, [me.id])
  async function save(e) {
    e.preventDefault(); setBusy(true); setMsg({ t: '', err: false })
    try {
      const r = await paymentsApi.savePayout({ ...f, bank_name: banks.find(b => b.code === f.bank_code)?.name })
      setPo(await getMyPayout(me.id)); setMe({ ...me, payout_ready: true }); setEdit(false); setMsg({ t: `Saved. Deposits will be paid out to ${r.account_name}.`, err: false })
    } catch (x) { setMsg({ t: x.message, err: true }) } finally { setBusy(false) }
  }
  return (<div className="card space-y-4"><h2 className="font-serif text-xl">Payout account</h2>
    <p className="text-sm text-on-surface-variant">Couples pay their deposit through Owambe and it is paid out to this account. We check the account name with your bank.</p>
    {po && !edit
      ? <div className="text-sm"><b>{po.account_name}</b> · {po.bank_name} ••••{po.account_number.slice(-4)}<button onClick={() => setEdit(true)} className="ml-3 text-primary font-semibold">Change</button></div>
      : <form onSubmit={save} className="grid sm:grid-cols-2 gap-4">
          <label className="text-sm">Bank<select required className="input mt-1" value={f.bank_code} onChange={e => setF({ ...f, bank_code: e.target.value })}><option value="">{banksErr ? 'Banks unavailable' : banks.length ? 'Choose your bank' : 'Loading banks…'}</option>{banks.map(b => <option key={b.code} value={b.code}>{b.name}</option>)}</select></label>
          <label className="text-sm">Account number<input required inputMode="numeric" maxLength={10} pattern="[0-9]{10}" title="10 digits" className="input mt-1" value={f.account_number} onChange={e => setF({ ...f, account_number: e.target.value.replace(/\D/g, '') })} /></label>
          <div className="sm:col-span-2 flex gap-3"><button disabled={busy} className="btn">{busy ? 'Checking…' : 'Save payout account'}</button>{po && <button type="button" onClick={() => setEdit(false)} className="btn-o">Cancel</button>}</div></form>}
    {banksErr && !po && <p className="text-sm text-error">{banksErr}</p>}
    {msg.t && <p role="status" className={`text-sm ${msg.err ? 'text-error' : 'text-secondary'}`}>{msg.t}</p>}</div>)
}

const MAX_PHOTOS = 40

function PortfolioCard({ item, onSaved, onDeleted }) {
  const [edit, setEdit] = useState(false), [f, setF] = useState({ title: item.title || '', caption: item.caption || '', event_date: item.event_date || '' }), [busy, setBusy] = useState(''), [err, setErr] = useState('')
  async function save(e) { e.preventDefault(); setBusy('save'); setErr(''); try { onSaved(await updatePortfolioItem(item.id, f)); setEdit(false) } catch (x) { setErr(x.message) } finally { setBusy('') } }
  async function remove() { if (!window.confirm('Delete this photo from your portfolio?')) return; setBusy('del'); setErr(''); try { await deletePortfolioItem(item); onDeleted(item.id) } catch (x) { setErr(x.message); setBusy('') } }
  return (<div className="card p-0 overflow-hidden">
    <img src={item.image_url} alt={item.title || 'Portfolio photo'} loading="lazy" className="h-44 w-full object-cover" />
    <div className="p-4 space-y-2 text-sm">
      {edit ? <form onSubmit={save} className="space-y-2">
          <input maxLength={80} placeholder="Title" aria-label="Title" className="input" value={f.title} onChange={e => setF({ ...f, title: e.target.value })} />
          <textarea rows="3" maxLength={500} placeholder="About this event or dish" aria-label="Caption" className="input" value={f.caption} onChange={e => setF({ ...f, caption: e.target.value })} />
          <input type="date" aria-label="Event date" className="input" value={f.event_date} onChange={e => setF({ ...f, event_date: e.target.value })} />
          <div className="flex gap-2"><button disabled={!!busy} className="btn">{busy === 'save' ? 'Saving…' : 'Save'}</button><button type="button" onClick={() => setEdit(false)} className="btn-o">Cancel</button></div></form>
        : <>{item.title && <b className="block">{item.title}</b>}{item.event_date && <p className="text-xs text-on-surface-variant">{fmt(item.event_date)}</p>}{item.caption && <p className="text-on-surface-variant whitespace-pre-line">{item.caption}</p>}
          {!item.title && !item.caption && <p className="text-xs text-on-surface-variant">No title or caption yet.</p>}
          <div className="flex gap-2 pt-1"><button onClick={() => setEdit(true)} className="btn-o">Edit</button><button disabled={!!busy} onClick={remove} className="btn-o">{busy === 'del' ? 'Deleting…' : 'Delete'}</button></div></>}
      {err && <p role="alert" className="text-error">{err}</p>}</div></div>)
}

export function Portfolio() {
  const { me } = useOutletContext(), [items, setItems] = useState(null), [files, setFiles] = useState([]), [fileKey, setFileKey] = useState(0)
  const [f, setF] = useState({ title: '', caption: '', event_date: '' }), [busy, setBusy] = useState(false), [msg, setMsg] = useState({ t: '', err: false })
  useEffect(() => { if (me) getPortfolio(me.id).then(setItems) }, [me?.id])
  if (!me || !items) return <p>Loading…</p>
  async function add(e) {
    e.preventDefault(); setMsg({ t: '', err: false })
    if (!files.length) return setMsg({ t: 'Choose at least one photo.', err: true })
    if (items.length + files.length > MAX_PHOTOS) return setMsg({ t: `You can have ${MAX_PHOTOS} photos. You have ${items.length}, so you can add ${MAX_PHOTOS - items.length} more.`, err: true })
    setBusy(true)
    try { const added = await addPortfolioPhotos(me, files, f); setItems([...added.slice().reverse(), ...items]); setFiles([]); setFileKey(k => k + 1); setF({ title: '', caption: '', event_date: '' }); setMsg({ t: `${added.length} photo${added.length > 1 ? 's' : ''} added. They now show on your public profile.`, err: false }) }
    catch (x) { setMsg({ t: x.message, err: true }) } finally { setBusy(false) }
  }
  return (<><Head title="Portfolio" me={me} />
    <form onSubmit={add} className="card space-y-4">
      <div><h2 className="font-serif text-xl">Add to your portfolio</h2><p className="text-sm text-on-surface-variant mt-1">Show couples your best work: dishes, setups, weddings you have covered. Choose one or many photos. The title, caption and date apply to all the photos you add together, and you can edit each one afterwards.</p></div>
      <label className="block text-sm">Photos (JPG, PNG or WebP)<input key={fileKey} type="file" accept="image/*" multiple className="input mt-1" onChange={e => setFiles([...e.target.files])} /></label>
      {files.length > 0 && <p className="text-xs text-on-surface-variant">{files.length} photo{files.length > 1 ? 's' : ''} selected</p>}
      <div className="grid sm:grid-cols-2 gap-4">
        <label className="text-sm">Title (optional)<input maxLength={80} placeholder="e.g. Jollof and grilled platter, Adeola's wedding" className="input mt-1" value={f.title} onChange={e => setF({ ...f, title: e.target.value })} /></label>
        <label className="text-sm">Event date (optional)<input type="date" className="input mt-1" value={f.event_date} onChange={e => setF({ ...f, event_date: e.target.value })} /></label></div>
      <label className="block text-sm">Caption (optional)<textarea rows="3" maxLength={500} placeholder="Tell couples about this event or dish: guests, venue, what you provided" className="input mt-1" value={f.caption} onChange={e => setF({ ...f, caption: e.target.value })} /></label>
      {msg.t && <p role="status" className={`text-sm ${msg.err ? 'text-error' : 'text-secondary'}`}>{msg.t}</p>}
      <div className="flex flex-wrap items-center gap-3"><button disabled={busy} className="btn">{busy ? 'Uploading…' : 'Add to portfolio'}</button><span className="text-xs text-on-surface-variant">{items.length} of {MAX_PHOTOS} photos used. Only upload photos you own or have permission to show.</span></div></form>
    <h2 className="font-serif text-2xl mt-8 mb-3">Your portfolio</h2>
    {items.length ? <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">{items.map(it => <PortfolioCard key={it.id} item={it} onSaved={u => setItems(items.map(x => x.id === u.id ? u : x))} onDeleted={id => setItems(items.filter(x => x.id !== id))} />)}</div>
      : <Empty title="No portfolio photos yet">Add photos above. Vendors with a portfolio get far more booking requests.</Empty>}</>)
}
