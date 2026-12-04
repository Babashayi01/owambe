import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { getBooking, getReviewForBooking, createReview, getSettings, getPaymentForBooking, paymentsApi } from '../lib/supabase.js'
import { Stars, naira } from '../components.jsx'

const steps = [['Request Submitted','Your requirements are logged on the secure portal.'],['Vendor Reviewing','The vendor is checking staffing, inventory and your date.'],['Confirmed','Direct line opens once the vendor confirms.']]
const idx = { pending: 0, reviewing: 1, responded: 1, confirmed: 2, declined: 1 }

function PaymentBox({ b }) {
  const [s, setS] = useState(null), [p, setP] = useState(undefined), [busy, setBusy] = useState(''), [err, setErr] = useState(''), [sp, setSp] = useSearchParams()
  const load = () => getPaymentForBooking(b.id).then(setP)
  useEffect(() => {
    getSettings().then(setS)
    ;(async () => { if (sp.get('paid')) { try { await paymentsApi.verify(b.id) } catch { /* the webhook will settle it */ } setSp({}, { replace: true }) } load() })()
  }, [b.id])
  async function run(name, fn) { setBusy(name); setErr(''); try { await fn() } catch (x) { setErr(x.message); setBusy('') } }
  if (!b.quote_amount) return <div className="card mt-6 text-sm text-on-surface-variant">Waiting for {b.vendors?.name} to send a quote. You can pay your deposit here once they do.</div>
  if (!s || p === undefined) return null
  const today = new Date().toLocaleDateString('en-CA'), date = d => new Date(d).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' })
  if (p) return (<div className="card mt-6 space-y-3"><b className="font-serif text-lg">Your deposit</b>
    {p.status === 'paid' && <p className="text-sm">{naira(p.amount)} paid. It went straight to {b.vendors?.name}.</p>}
    {p.status === 'held' && <><p className="text-sm">{naira(p.amount)} is held securely by Owambe. It is paid to {b.vendors?.name} automatically on {date(p.release_due_at)}, 24 hours after your event{p.disputed ? '. It is on hold while Owambe reviews your report.' : '.'}</p>
      <div className="flex flex-wrap gap-2">
        {p.event_date <= today && <button disabled={!!busy} onClick={() => run('rel', async () => { await paymentsApi.release(p.id); await load(); setBusy('') })} className="btn">{busy === 'rel' ? 'Releasing…' : 'Release to vendor now'}</button>}
        {!p.disputed && <button disabled={!!busy} onClick={() => run('dis', async () => { await paymentsApi.dispute(p.id); await load(); setBusy('') })} className="btn-o">{busy === 'dis' ? 'Sending…' : 'Report a problem'}</button>}</div></>}
    {p.status === 'released' && <p className="text-sm">{naira(p.amount)} was paid out to {b.vendors?.name} on {date(p.released_at)}.</p>}
    {p.status === 'refunded' && <p className="text-sm">This deposit was refunded to you.</p>}
    {err && <p role="alert" className="text-sm text-error">{err}</p>}</div>)
  const amount = Math.round(b.quote_amount * s.deposit_percent / 100)
  return (<div className="card mt-6 space-y-3"><b className="font-serif text-lg">Pay your deposit</b>
    <p className="text-sm text-on-surface-variant">{b.vendors?.name}'s quote is {naira(b.quote_amount)}. Deposit ({s.deposit_percent}%): <b className="text-on-surface">{naira(amount)}</b>. {s.payment_mode === 'escrow' ? 'Your payment is held by Owambe and paid to the vendor 24 hours after your event.' : 'Your payment goes straight to the vendor.'} Cards are processed securely by Paystack.</p>
    {b.vendors?.payout_ready
      ? <button disabled={!!busy} onClick={() => run('pay', async () => { window.location.href = (await paymentsApi.pay(b.id)).url })} className="btn">{busy === 'pay' ? 'Opening checkout…' : `Pay ${naira(amount)}`}</button>
      : <p className="text-sm text-secondary">This vendor is still setting up how they receive payments. Check back soon.</p>}
    {err && <p role="alert" className="text-sm text-error">{err}</p>}</div>)
}

function ReviewBox({ b, rv, setRv }) {
  const [n, setN] = useState(0), [body, setBody] = useState(''), [busy, setBusy] = useState(false), [err, setErr] = useState('')
  const today = new Date().toLocaleDateString('en-CA') // YYYY-MM-DD in the visitor's timezone
  if (rv === undefined) return null
  if (rv) return <div className="card mt-6"><b className="font-serif text-lg">Your review</b><div className="mt-1"><Stars n={rv.rating} /></div>{rv.body && <p className="text-sm text-on-surface-variant mt-2 whitespace-pre-line">{rv.body}</p>}</div>
  if (b.event_date > today) return <div className="card mt-6 text-sm text-on-surface-variant">You'll be able to review {b.vendors?.name} after your event on {new Date(b.event_date + 'T00:00').toLocaleDateString('en-NG', { day: 'numeric', month: 'long', year: 'numeric' })}.</div>
  async function submit(e) {
    e.preventDefault(); if (!n) return setErr('Please choose a star rating.')
    setBusy(true); setErr('')
    try { setRv(await createReview({ booking_id: b.id, rating: n, body: body.trim() || null })) } catch (x) { setErr(x.message); setBusy(false) }
  }
  return (<form onSubmit={submit} className="card mt-6 space-y-3">
    <b className="font-serif text-lg">How was {b.vendors?.name}?</b>
    <div className="flex gap-1" role="radiogroup" aria-label="Rating">{[1, 2, 3, 4, 5].map(i => <button type="button" key={i} role="radio" aria-checked={n === i} aria-label={`${i} star${i > 1 ? 's' : ''}`} onClick={() => setN(i)} className={`text-3xl leading-none ${i <= n ? 'text-gold' : 'text-outline-variant'}`}>★</button>)}</div>
    <textarea rows="3" maxLength={1000} className="input" placeholder="Tell other couples about your experience (optional)" value={body} onChange={e => setBody(e.target.value)} />
    {err && <p role="alert" className="text-sm text-error">{err}</p>}
    <button disabled={busy} className="btn">{busy ? 'Posting…' : 'Post review'}</button>
  </form>)
}

export default function BookingStatus() {
  const { id } = useParams(), [b, setB] = useState(null)
  const [rv, setRv] = useState(undefined)
  useEffect(() => { getBooking(id).then(setB); getReviewForBooking(id).then(setRv) }, [id])
  if (!b) return <p className="p-10">Loading…</p>
  const cur = idx[b.status] ?? 1
  return (<div className="mx-auto max-w-3xl px-4 sm:px-6 py-8 sm:py-10">
    <p className="text-sm text-on-surface-variant"><Link to="/bookings" className="text-primary font-semibold">My Bookings</Link> / Ref #{b.ref ?? id}</p>
    <h1 className="font-serif text-4xl mt-2">{b.status === 'declined' ? 'Request declined' : b.status === 'confirmed' ? 'Booking confirmed!' : 'Request Sent!'}</h1>
    <p className="text-on-surface-variant mt-2">{b.status === 'declined' ? <><b>{b.vendors?.name}</b> can't take this date. Browse other vendors to find a match.</> : <>We've sent your requirements to <b>{b.vendors?.name}</b>.</>}</p>
    <div className="card mt-8 space-y-6">{steps.map(([t, d], i) => (
      <div key={t} className="flex gap-4"><div className={`h-8 w-8 shrink-0 rounded-full grid place-items-center text-sm ${i <= cur ? 'bg-primary text-white' : 'bg-surface-container'}`}>{i < cur || b.status === 'confirmed' ? '✓' : i + 1}</div>
        <div><b>Step {i + 1} · {t}</b>{i === cur && <span className="ml-2 text-xs text-secondary">Active</span>}<p className="text-sm text-on-surface-variant">{d}</p></div></div>))}</div>
    {b.status === 'confirmed' && <PaymentBox b={b} />}
    {b.status === 'confirmed' && <ReviewBox b={b} rv={rv} setRv={setRv} />}
    <div className="card mt-6 text-sm">{new Date(b.event_date + 'T00:00').toLocaleDateString('en-NG', { day: 'numeric', month: 'long', year: 'numeric' })} · {b.guests} guests</div>
  </div>)
}
