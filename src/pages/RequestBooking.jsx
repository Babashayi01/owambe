import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { getVendor, createBooking } from '../lib/supabase.js'
import { useAuth } from '../auth.jsx'

export default function RequestBooking() {
  const { user } = useAuth(), { id } = useParams(), nav = useNavigate(), [v, setV] = useState(null), [busy, setBusy] = useState(false)
  const [f, setF] = useState({ event_date: '', guests: '', tier: 'Gold', notes: '' })
  const set = k => e => setF({ ...f, [k]: e.target.value })
  useEffect(() => { getVendor(id).then(setV) }, [id])
  async function submit(e) {
    e.preventDefault(); setBusy(true)
    try { const b = await createBooking({ vendor_id: id, couple_name: user.name, ...f, guests: Number(f.guests) }); nav(`/bookings/${b.id}`) }
    catch (err) { alert(err.message); setBusy(false) }
  }
  return (<form onSubmit={submit} className="mx-auto max-w-3xl px-4 sm:px-6 py-8 sm:py-10 space-y-6">
    <h1 className="font-serif text-4xl">Request a Booking{v && <span className="block text-lg text-on-surface-variant mt-1">{v.name}</span>}</h1>
    <div className="grid sm:grid-cols-2 gap-4">
      <label>Event Date<input required type="date" className="input mt-1" value={f.event_date} onChange={set('event_date')} /></label>
      <label>Guests<input required type="number" min="1" className="input mt-1" value={f.guests} onChange={set('guests')} /></label>
    </div>
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">{[['Silver','₦₦','Intimate & refined'],['Gold','₦₦₦','Signature Owambe'],['Platinum','₦₦₦+','Bespoke royal']].map(([t, s, d]) =>
      <button type="button" key={t} onClick={() => setF({ ...f, tier: t })} className={`card text-left ${f.tier === t ? 'ring-2 ring-gold' : ''}`}><b>{t}</b> {s}<p className="text-xs text-on-surface-variant">{d}</p></button>)}</div>
    <label className="block">Wedding Vision & Details<textarea rows="5" className="input mt-1" placeholder="Venue, traditional & white wedding dates, Aso Ebi needs…" value={f.notes} onChange={set('notes')} /></label>
    <button disabled={busy} className="btn w-full">{busy ? 'Sending…' : 'SEND BOOKING REQUEST'}</button>
    <p className="text-xs text-center text-on-surface-variant">Your request goes straight to the vendor. If they confirm, you can pay your deposit securely through Owambe.</p>
  </form>)
}
