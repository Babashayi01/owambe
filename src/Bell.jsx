import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getNotifications, markNotificationsRead } from './lib/supabase.js'
import { useAuth } from './auth.jsx'

const ago = d => { const m = Math.round((Date.now() - new Date(d)) / 60000); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago` }

export default function Bell() {
  const { user } = useAuth(), nav = useNavigate(), [items, setItems] = useState([]), [open, setOpen] = useState(false)
  const load = () => getNotifications().then(setItems)
  useEffect(() => {
    load(); const t = setInterval(load, 30000)           // check for new activity every 30 seconds
    window.addEventListener('focus', load)
    return () => { clearInterval(t); window.removeEventListener('focus', load) }
  }, [])
  const unread = items.filter(i => !i.read)
  async function go(n) {
    setOpen(false); await markNotificationsRead([n.id]); load()
    nav(user.role === 'vendor' ? '/dashboard/leads' : `/bookings/${n.booking_id}`)
  }
  async function readAll() { await markNotificationsRead(unread.map(i => i.id)); load() }
  return (<div className="relative">
    <button aria-label={`Notifications${unread.length ? `, ${unread.length} unread` : ''}`} onClick={() => setOpen(!open)} className="relative p-2 rounded-full hover:bg-surface-container">
      <svg width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M5 16V10a6 6 0 0112 0v6l2 2H3zM9 20a2 2 0 004 0" /></svg>
      {unread.length > 0 && <span className="absolute top-0.5 right-0 min-w-[18px] h-[18px] px-1 rounded-full bg-primary text-white text-[11px] grid place-items-center">{unread.length}</span>}</button>
    {open && <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] bg-white border border-outline-variant rounded-xl shadow-lg z-30">
      <div className="flex justify-between items-center px-4 py-3 border-b border-outline-variant/60"><b className="text-sm">Notifications</b>{unread.length > 0 && <button onClick={readAll} className="text-xs text-primary font-semibold">Mark all read</button>}</div>
      <div className="max-h-80 overflow-y-auto">{items.length ? items.map(n => (
        <button key={n.id} onClick={() => go(n)} className={`w-full text-left px-4 py-3 border-b border-outline-variant/40 hover:bg-surface-container ${n.read ? '' : 'bg-gold/10'}`}>
          <p className="text-sm font-semibold">{n.title}</p><p className="text-xs text-on-surface-variant">{n.body}</p><p className="text-[11px] text-outline mt-1">{ago(n.created_at)}</p></button>))
        : <p className="px-4 py-6 text-sm text-on-surface-variant text-center">Nothing yet. Updates about your bookings will appear here.</p>}</div></div>}
  </div>)
}
