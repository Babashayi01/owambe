// Newsletter signups go to MailerLite, which handles the confirmation email, unsubscribe links and sending campaigns.
// The API key stays here, never in the browser.
// Secrets: MAILERLITE_API_KEY, MAILERLITE_GROUP_ID (optional: the MailerLite group new subscribers join).
// The `subscribers` table is only a small signup log used to slow down repeat and mass signups.
import { createClient } from 'npm:@supabase/supabase-js@2'

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
const KEY = Deno.env.get('MAILERLITE_API_KEY')
const GROUP = Deno.env.get('MAILERLITE_GROUP_ID')
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' }
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  const body = await req.json().catch(() => ({}))
  if (body.action !== 'subscribe') return json({ error: 'Unknown action.' }, 400)
  if (body.website) return json({ ok: true }) // bots fill the hidden field

  const email = String(body.email ?? '').trim().toLowerCase()
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 254) return json({ error: 'Please enter a valid email address.' }, 400)
  if (!KEY) return json({ error: 'Newsletter signups are not available yet. Please try again soon.' }, 503)

  const { data: row } = await db.from('subscribers').select('last_sent_at').eq('email', email).maybeSingle()
  if (row?.last_sent_at && Date.now() - new Date(row.last_sent_at).getTime() < 10 * 60 * 1000) return json({ ok: true }) // same address again within 10 minutes
  const { count } = await db.from('subscribers').select('id', { count: 'exact', head: true }).gte('created_at', new Date(Date.now() - 3600_000).toISOString())
  if ((count ?? 0) > 300) return json({ error: 'Too many signups right now. Please try again later.' }, 429)

  const r = await fetch('https://connect.mailerlite.com/api/subscribers', {
    method: 'POST',
    headers: { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ email, ...(GROUP ? { groups: [GROUP] } : {}) }),
  })
  if (r.status === 422) return json({ error: 'Please enter a valid email address.' }, 400)
  if (!r.ok) { console.error('MailerLite', r.status, await r.text()); return json({ error: 'Could not subscribe right now. Please try again later.' }, 502) }

  await db.from('subscribers').upsert({ email, last_sent_at: new Date().toISOString() }, { onConflict: 'email' })
  return json({ ok: true })
})
