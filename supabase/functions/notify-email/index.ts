// Emails a notification to its recipient. Called by a database trigger whenever a row is added to `notifications`.
// Safe by design: it only ever sends the stored title/body of an existing, not-yet-emailed notification, once.
// Secrets (set in Supabase > Edge Functions > Secrets): RESEND_API_KEY, SITE_URL, EMAIL_FROM (optional).
import { createClient } from 'npm:@supabase/supabase-js@2'

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!))
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json' } })

Deno.serve(async (req) => {
  const { record } = await req.json().catch(() => ({ record: null }))
  const id = record?.id
  if (typeof id !== 'string') return json({ error: 'missing id' }, 400)

  const resendKey = Deno.env.get('RESEND_API_KEY')
  if (!resendKey) return json({ skipped: 'RESEND_API_KEY is not set' })

  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
  const { data: n } = await db.from('notifications').select('*').eq('id', id).is('emailed_at', null).maybeSingle()
  if (!n) return json({ skipped: 'nothing to send' })

  const { data: u } = await db.auth.admin.getUserById(n.user_id)
  const to = u?.user?.email
  if (!to) return json({ skipped: 'no email address' })

  const site = (Deno.env.get('SITE_URL') ?? '').replace(/\/$/, '')
  const path = u.user.user_metadata?.role === 'vendor' ? '/dashboard/leads' : `/bookings/${n.booking_id}`
  const button = site
    ? `<p style="margin:24px 0"><a href="${esc(site + path)}" style="background:#521830;color:#fff;padding:12px 22px;border-radius:8px;text-decoration:none;font-weight:600">View on Owambe</a></p>`
    : ''
  const html = `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;color:#1d1b19">
    <h1 style="font-family:Georgia,serif;color:#521830;font-size:26px">Owambe</h1>
    <h2 style="font-size:18px">${esc(n.title)}</h2>
    <p style="color:#524347;line-height:1.5">${esc(n.body ?? '')}</p>${button}
    <p style="color:#847377;font-size:12px">You are receiving this because of activity on your Owambe account.</p></div>`

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${resendKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: Deno.env.get('EMAIL_FROM') ?? 'Owambe <onboarding@resend.dev>', reply_to: Deno.env.get('REPLY_TO') ?? 'owambe001@gmail.com', to, subject: n.title, html }),
  })
  if (!res.ok) { console.error('Resend error', res.status, await res.text()); return json({ error: 'send failed' }, 502) }

  await db.from('notifications').update({ emailed_at: new Date().toISOString() }).eq('id', id)
  return json({ sent: true })
})
