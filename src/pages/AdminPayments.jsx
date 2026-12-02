import { useEffect, useState } from 'react'
import { getSettings, getAllPayments, getVendors, getVendorCommissions, paymentsApi } from '../lib/supabase.js'
import { naira } from '../components.jsx'

const fmt = d => d ? new Date(d).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' }) : ''

export default function AdminPayments() {
  const [s, setS] = useState(null), [list, setList] = useState(null), [busy, setBusy] = useState(''), [msg, setMsg] = useState({ t: '', err: false })
  const load = () => { getSettings().then(setS); getAllPayments().then(setList) }
  useEffect(load, [])
  async function run(key, fn, ok) { setBusy(key); setMsg({ t: '', err: false }); try { await fn(); setMsg({ t: ok, err: false }); load() } catch (x) { setMsg({ t: x.message, err: true }) } finally { setBusy('') } }
  if (!s || !list) return <p className="p-10">Loading…</p>
  const held = list.filter(p => p.status === 'held')
  const total = st => list.filter(p => p.status === st).reduce((a, p) => a + p.amount, 0)
  const fees = st => list.filter(p => st.includes(p.status)).reduce((a, p) => a + p.fee, 0)
  const set = k => e => setS({ ...s, [k]: e.target.value })
  return (<div className="space-y-8">
    <h1 className="font-serif text-3xl sm:text-4xl">Payments</h1>
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">{[['Held in escrow', total('held')], ['Paid directly', total('paid')], ['Released', total('released')], ['Commission earned', fees(['paid', 'released'])], ['Commission pending (held)', fees(['held'])]].map(([l, v]) => <div key={l} className="card p-4"><p className="text-xs text-on-surface-variant">{l}</p><p className="font-serif text-2xl">{naira(v)}</p></div>)}</div>
    <form onSubmit={e => { e.preventDefault(); run('save', () => paymentsApi.saveSettings(s), 'Settings saved. They apply to new payments.') }} className="card space-y-4">
      <h2 className="font-serif text-xl">Payment settings</h2>
      <div className="grid sm:grid-cols-3 gap-4">
        <label className="text-sm">Mode<select className="input mt-1" value={s.payment_mode} onChange={set('payment_mode')}><option value="direct">Direct to vendor</option><option value="escrow">Escrow (Owambe holds)</option></select></label>
        <label className="text-sm">Deposit (% of quote)<input type="number" min="10" max="100" className="input mt-1" value={s.deposit_percent} onChange={set('deposit_percent')} /></label>
        <label className="text-sm">Commission (% of the quote)<input type="number" min="0" max="15" step="0.5" className="input mt-1" value={s.platform_fee_percent} onChange={set('platform_fee_percent')} /></label></div>
      <p className="text-xs text-on-surface-variant">{s.payment_mode === 'escrow' ? 'Escrow: money lands in your Paystack balance and is paid to vendors 24 hours after the event. Your Paystack balance must cover payouts.' : 'Direct: Paystack splits each payment and settles the vendor\'s share to their bank. Owambe never holds the money.'} Changing the mode only affects new payments.</p>
      <p className="text-xs text-on-surface-variant">Commission is a percentage of the vendor's whole quote (5 to 10% is typical), taken out of the deposit when the couple pays. With a {s.deposit_percent}% deposit, the highest rate you can set is {s.deposit_percent / 2}%.</p>
      <button disabled={busy === 'save'} className="btn">{busy === 'save' ? 'Saving…' : 'Save settings'}</button></form>
    {msg.t && <p role="status" className={`text-sm ${msg.err ? 'text-error' : 'text-secondary'}`}>{msg.t}</p>}
    <VendorRates defaultRate={s.platform_fee_percent} />
    <section><h2 className="font-serif text-2xl mb-3">Held payments</h2>
      {held.length ? <div className="space-y-3">{held.map(p => <div key={p.id} className="card py-4 space-y-2">
        <div className="flex flex-wrap justify-between gap-2"><span><b>{p.vendor_name}</b> · from {p.couple_name || 'couple'} · event {fmt(p.event_date)}</span><span><b>{naira(p.amount)}</b></span></div>
        <p className="text-sm text-on-surface-variant">{p.disputed ? 'Disputed by the couple. Not released automatically.' : `Releases automatically on ${fmt(p.release_due_at)}.`}</p>
        <div className="flex gap-2"><button disabled={!!busy} onClick={() => window.confirm('Pay this out to the vendor now?') && run(p.id, () => paymentsApi.release(p.id), 'Released to the vendor.')} className="btn">Release to vendor</button>
          <button disabled={!!busy} onClick={() => window.confirm('Refund this payment to the couple?') && run(p.id, () => paymentsApi.refund(p.id), 'Refund started.')} className="btn-o">Refund couple</button></div></div>)}</div>
        : <p className="text-sm text-on-surface-variant">Nothing is being held.</p>}</section>
    <section><h2 className="font-serif text-2xl mb-3">All payments</h2>
      <div className="space-y-2">{list.map(p => <div key={p.id} className="card py-3 flex flex-wrap justify-between gap-2 text-sm"><span><b>{p.vendor_name}</b> · {p.couple_name || 'couple'} · {p.mode}</span><span>{naira(p.amount)} · <span className="text-on-surface-variant">{p.status}</span></span></div>)}{!list.length && <p className="text-sm text-on-surface-variant">No payments yet.</p>}</div></section>
  </div>)
}

function VendorRates({ defaultRate }) {
  const [vendors, setVendors] = useState([]), [rates, setRates] = useState({}), [busy, setBusy] = useState(''), [msg, setMsg] = useState({ t: '', err: false })
  useEffect(() => { getVendors().then(setVendors); getVendorCommissions().then(r => setRates(Object.fromEntries(r.map(x => [x.vendor_id, String(x.percent)])))) }, [])
  async function save(v) {
    setBusy(v.id); setMsg({ t: '', err: false })
    try { await paymentsApi.setVendorCommission(v.id, rates[v.id] ?? ''); setMsg({ t: rates[v.id] ? `${v.name}: ${rates[v.id]}% saved.` : `${v.name}: back to the default rate.`, err: false }) }
    catch (x) { setMsg({ t: x.message, err: true }) } finally { setBusy('') }
  }
  return (<section><h2 className="font-serif text-2xl mb-1">Vendor rates</h2>
    <p className="text-sm text-on-surface-variant mb-3">Leave a rate empty to use the default ({defaultRate}%). Set one to give a specific vendor a different rate, for example 5%.</p>
    {msg.t && <p role="status" className={`text-sm mb-2 ${msg.err ? 'text-error' : 'text-secondary'}`}>{msg.t}</p>}
    <div className="space-y-2">{vendors.map(v => <div key={v.id} className="card py-3 flex flex-wrap items-center justify-between gap-3 text-sm"><span><b>{v.name}</b> · {v.category}</span>
      <span className="flex items-center gap-2"><input type="number" min="0" max="15" step="0.5" placeholder={String(defaultRate)} aria-label={`Commission rate for ${v.name}`} className="input w-24" value={rates[v.id] ?? ''} onChange={e => setRates({ ...rates, [v.id]: e.target.value })} />%
        <button disabled={busy === v.id} onClick={() => save(v)} className="btn-o">{busy === v.id ? 'Saving…' : 'Save'}</button></span></div>)}
      {!vendors.length && <p className="text-sm text-on-surface-variant">No vendors yet.</p>}</div></section>)
}
