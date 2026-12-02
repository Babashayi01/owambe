import { useEffect, useState } from 'react'
import { newsletterAdmin } from '../lib/supabase.js'

export default function AdminNewsletter() {
  const [stats, setStats] = useState(null), [f, setF] = useState({ subject: '', body: '' }), [busy, setBusy] = useState(''), [msg, setMsg] = useState({ t: '', err: false })
  const load = () => newsletterAdmin({ action: 'stats' }).then(setStats).catch(x => setMsg({ t: x.message, err: true }))
  useEffect(() => { load() }, [])
  async function send(test) {
    if (!test && !window.confirm(`Send "${f.subject}" to ${stats?.confirmed ?? 0} subscribers? This cannot be undone.`)) return
    setBusy(test ? 'test' : 'all'); setMsg({ t: '', err: false })
    try { const r = await newsletterAdmin({ action: 'send', test, ...f }); setMsg({ t: test ? 'Test sent to your own email.' : `Sent to ${r.sent} subscribers.`, err: false }); if (!test) { setF({ subject: '', body: '' }); load() } }
    catch (x) { setMsg({ t: x.message, err: true }) } finally { setBusy('') }
  }
  const cards = stats ? [['Confirmed', stats.confirmed], ['Awaiting confirmation', stats.pending], ['Unsubscribed', stats.unsubscribed]] : []
  const ok = f.subject.trim() && f.body.trim().length >= 10
  return (<div className="mx-auto max-w-3xl px-4 sm:px-6 py-8 sm:py-10">
    <h1 className="font-serif text-3xl sm:text-4xl">Newsletter</h1>
    <div className="grid grid-cols-3 gap-3 mt-6">{cards.map(([l, n]) => <div key={l} className="card p-4"><p className="text-xs text-on-surface-variant">{l}</p><p className="font-serif text-3xl">{n}</p></div>)}</div>
    <div className="card mt-6 space-y-4"><h2 className="font-serif text-xl">Write a newsletter</h2>
      <label className="block text-sm">Subject<input maxLength={150} className="input mt-1" value={f.subject} onChange={e => setF({ ...f, subject: e.target.value })} /></label>
      <label className="block text-sm">Message<textarea rows="10" className="input mt-1" placeholder="Write plain text. Leave a blank line between paragraphs. An unsubscribe link is added automatically." value={f.body} onChange={e => setF({ ...f, body: e.target.value })} /></label>
      {msg.t && <p role="status" className={`text-sm ${msg.err ? 'text-error' : 'text-secondary'}`}>{msg.t}</p>}
      <div className="flex flex-wrap gap-3">
        <button disabled={!ok || !!busy} onClick={() => send(true)} className="btn-o">{busy === 'test' ? 'Sending…' : 'Send test to me'}</button>
        <button disabled={!ok || !!busy || !stats?.confirmed} onClick={() => send(false)} className="btn">{busy === 'all' ? 'Sending…' : `Send to ${stats?.confirmed ?? 0} subscribers`}</button></div>
      <p className="text-xs text-on-surface-variant">Always send yourself a test first. Only subscribers who confirmed their email receive it.</p></div>
    {stats?.recent?.length > 0 && <div className="mt-8"><h2 className="font-serif text-xl mb-3">Recently sent</h2>
      <div className="space-y-2">{stats.recent.map(n => <div key={n.id} className="card py-3 flex flex-wrap justify-between gap-2 text-sm"><b>{n.subject}</b><span className="text-on-surface-variant">{n.recipients} recipients · {new Date(n.created_at).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' })}</span></div>)}</div></div>}
  </div>)
}
