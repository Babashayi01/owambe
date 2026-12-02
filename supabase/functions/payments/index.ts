// Owambe payments via Paystack. Two modes, switched by an admin in `platform_settings`:
//  direct: the deposit is split at payment time and goes straight to the vendor's Paystack subaccount.
//  escrow: the deposit is collected by Owambe, held, then transferred to the vendor 24h after the event (or earlier on the couple's release).
// Commission: Owambe's cut is a percentage of the agreed price (the vendor's quote), taken out of the deposit.
//  The rate is the vendor's own rate in `vendor_commission` if set, otherwise `platform_settings.platform_fee_percent`.
// Secrets: PAYSTACK_SECRET_KEY, SITE_URL. Paystack webhook URL: <project>/functions/v1/payments (event: charge.success).
import { createClient } from 'npm:@supabase/supabase-js@2'

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
const KEY = Deno.env.get('PAYSTACK_SECRET_KEY')
const SITE = (Deno.env.get('SITE_URL') ?? '').replace(/\/$/, '')
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' }
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...cors, 'Content-Type': 'application/json' } })
const naira = (n: number) => '\u20A6' + n.toLocaleString('en-NG')
class Fail extends Error { status: number; constructor(m: string, status = 400) { super(m); this.status = status } }

async function ps(path: string, method = 'GET', body?: unknown) {
  const r = await fetch('https://api.paystack.co' + path, { method, headers: { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined })
  const j = await r.json().catch(() => ({}))
  if (!r.ok || j.status === false) { console.error('Paystack', path, r.status, j.message); throw new Fail(j.message || 'Paystack request failed', 502) }
  return j
}
async function validSig(raw: string, sig: string) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(KEY!), { name: 'HMAC', hash: 'SHA-512' }, false, ['sign'])
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(raw)))
  return [...mac].map((b) => b.toString(16).padStart(2, '0')).join('') === sig
}
const notify = (user_id: string | null | undefined, booking_id: string, title: string, body: string) => user_id ? db.from('notifications').insert({ user_id, booking_id, title, body }) : null
const settings = async () => (await db.from('platform_settings').select('*').eq('id', true).single()).data!
async function vendorOwner(vendor_id: string) { return (await db.from('vendors').select('owner_id').eq('id', vendor_id).maybeSingle()).data?.owner_id }

// Confirms a payment with Paystack (never trusts the webhook body) and marks it paid or held. Safe to run many times.
async function settle(reference: string) {
  const { data: p } = await db.from('payments').select('*').eq('reference', reference).maybeSingle()
  if (!p || p.status !== 'pending') return p
  const v = (await ps(`/transaction/verify/${encodeURIComponent(reference)}`)).data
  if (v.status === 'failed') { await db.from('payments').update({ status: 'failed' }).eq('id', p.id).eq('status', 'pending'); return { ...p, status: 'failed' } }
  if (v.status !== 'success') return p
  if (v.amount !== p.amount * 100) { console.error('Amount mismatch', reference, v.amount, p.amount); await db.from('payments').update({ status: 'failed' }).eq('id', p.id).eq('status', 'pending'); return { ...p, status: 'failed' } }
  const status = p.mode === 'escrow' ? 'held' : 'paid'
  const { error } = await db.from('payments').update({ status, paid_at: new Date().toISOString() }).eq('id', p.id).eq('status', 'pending')
  if (error) { console.error('Could not mark paid', error.message); return p }
  await notify(p.couple_id, p.booking_id, 'Payment received', `Your ${naira(p.amount)} deposit to ${p.vendor_name} was received${status === 'held' ? ' and is held securely until after your event' : ''}.`)
  await notify(await vendorOwner(p.vendor_id), p.booking_id, 'Deposit paid', `${p.couple_name ?? 'A couple'} paid a ${naira(p.amount)} deposit${status === 'held' ? ' (held by Owambe until 24 hours after the event)' : ''}. Your share after Owambe's commission is ${naira(p.amount - p.fee)}.`)
  return { ...p, status }
}

// Escrow payout to the vendor. Claims the payment first so it can never be paid out twice.
async function release(id: string, check: (p: Record<string, any>) => void) {
  const { data: p } = await db.from('payments').select('*').eq('id', id).maybeSingle()
  if (!p || p.mode !== 'escrow' || p.status !== 'held') throw new Fail('This payment is not being held.')
  check(p)
  const { data: claimed } = await db.from('payments').update({ status: 'released', released_at: new Date().toISOString() }).eq('id', id).eq('status', 'held').select('id')
  if (!claimed?.length) throw new Fail('This payment was already released.')
  try {
    const { data: po } = await db.from('vendor_payout').select('*').eq('vendor_id', p.vendor_id).maybeSingle()
    if (!po) throw new Fail('The vendor has no payout account.')
    const rec = (await ps('/transferrecipient', 'POST', { type: 'nuban', name: po.account_name, account_number: po.account_number, bank_code: po.bank_code, currency: 'NGN' })).data.recipient_code
    const tref = 'rel-' + p.reference.toLowerCase().replace(/[^a-z0-9]/g, '')
    await ps('/transfer', 'POST', { source: 'balance', amount: (p.amount - p.fee) * 100, recipient: rec, reason: `Owambe booking ${p.reference}`, reference: tref })
    await db.from('payments').update({ transfer_reference: tref }).eq('id', id)
  } catch (e) {
    await db.from('payments').update({ status: 'held', released_at: null }).eq('id', id) // payout failed: put it back
    throw e
  }
  await notify(await vendorOwner(p.vendor_id), p.booking_id, 'Payment released', `${naira(p.amount - p.fee)} from ${p.couple_name ?? 'a couple'} (after Owambe's commission) is on its way to your bank account.`)
  return { ok: true }
}

async function releaseDue() {
  const { data } = await db.from('payments').select('id').eq('status', 'held').eq('disputed', false).lte('release_due_at', new Date().toISOString()).limit(25)
  let done = 0
  for (const r of data ?? []) { try { await release(r.id, () => {}); done++ } catch (e) { console.error('Auto-release failed', r.id, (e as Error).message) } }
  return { released: done }
}

async function act(action: string, b: Record<string, any>, user: any) {
  const admin = user.app_metadata?.role === 'admin'
  switch (action) {
    case 'banks': {
      const out: { name: string; code: string }[] = []; let next = ''
      for (let i = 0; i < 5; i++) {
        const j = await ps(`/bank?country=nigeria&currency=NGN&perPage=100&use_cursor=true${next ? `&next=${next}` : ''}`)
        out.push(...j.data.map((x: any) => ({ name: x.name, code: String(x.code) }))); next = j.meta?.next; if (!next) break
      }
      return { banks: out }
    }
    case 'save_payout': {
      const { data: v } = await db.from('vendors').select('id,name').eq('owner_id', user.id).limit(1).maybeSingle()
      if (!v) throw new Fail('Only vendors can add payout details.', 403)
      const acct = String(b.account_number ?? '').replace(/\D/g, ''), code = String(b.bank_code ?? '')
      if (acct.length !== 10 || !code) throw new Fail('Choose a bank and enter your 10-digit account number.')
      const account_name: string = (await ps(`/bank/resolve?account_number=${acct}&bank_code=${encodeURIComponent(code)}`)).data.account_name
      const { data: ex } = await db.from('vendor_payout').select('subaccount_code').eq('vendor_id', v.id).maybeSingle()
      let sub = ex?.subaccount_code
      if (sub) await ps(`/subaccount/${sub}`, 'PUT', { business_name: v.name, settlement_bank: code, account_number: acct })
      else sub = (await ps('/subaccount', 'POST', { business_name: v.name, settlement_bank: code, account_number: acct, percentage_charge: 0 })).data.subaccount_code
      await db.from('vendor_payout').upsert({ vendor_id: v.id, bank_code: code, bank_name: String(b.bank_name ?? '').slice(0, 80), account_number: acct, account_name, subaccount_code: sub, updated_at: new Date().toISOString() })
      await db.from('vendors').update({ payout_ready: true }).eq('id', v.id)
      return { account_name, last4: acct.slice(-4) }
    }
    case 'pay': {
      if (!SITE) throw new Fail('SITE_URL is not set.', 503)
      const { data: bk } = await db.from('bookings').select('*, vendors(id,name)').eq('id', b.booking_id).maybeSingle()
      if (!bk || bk.couple_id !== user.id) throw new Fail('Booking not found.', 404)
      if (bk.status !== 'confirmed' || !bk.quote_amount) throw new Fail('The vendor has not confirmed with a quote yet.')
      const { data: po } = await db.from('vendor_payout').select('subaccount_code').eq('vendor_id', bk.vendor_id).maybeSingle()
      if (!po) throw new Fail('This vendor has not set up payouts yet.')
      const { data: done } = await db.from('payments').select('id').eq('booking_id', bk.id).in('status', ['paid', 'held', 'released']).limit(1)
      if (done?.length) throw new Fail('The deposit for this booking is already paid.')
      const s = await settings()
      const { data: vc } = await db.from('vendor_commission').select('percent').eq('vendor_id', bk.vendor_id).maybeSingle()
      const rate = Number(vc?.percent ?? s.platform_fee_percent)
      const amount = Math.round(bk.quote_amount * s.deposit_percent / 100), fee = Math.round(bk.quote_amount * rate / 100) // commission is on the whole deal, taken from the deposit
      if (fee > amount / 2) throw new Fail('The commission is too large for this deposit. Please contact Owambe.', 500)
      const reference = 'OW-' + crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      const due = new Date(new Date(`${bk.event_date}T00:00:00+01:00`).getTime() + 2 * 86400_000).toISOString() // 24h after the end of the event day (Lagos time)
      const { data: row, error } = await db.from('payments').insert({ booking_id: bk.id, vendor_id: bk.vendor_id, couple_id: user.id, vendor_name: bk.vendors.name, couple_name: bk.couple_name, event_date: bk.event_date, amount, fee, commission_percent: rate, deal_amount: bk.quote_amount, mode: s.payment_mode, reference, release_due_at: due }).select('id').single()
      if (error) throw new Fail('Could not start the payment.', 500)
      const init: Record<string, unknown> = { email: user.email, amount: amount * 100, currency: 'NGN', reference, callback_url: `${SITE}/bookings/${bk.id}?paid=1`, metadata: { booking_id: bk.id, payment_id: row.id } }
      if (s.payment_mode === 'direct') Object.assign(init, { subaccount: po.subaccount_code, transaction_charge: fee * 100, bearer: 'subaccount' })
      return { url: (await ps('/transaction/initialize', 'POST', init)).data.authorization_url }
    }
    case 'verify': {
      const { data } = await db.from('payments').select('reference').eq('booking_id', b.booking_id).eq('couple_id', user.id).eq('status', 'pending').order('created_at', { ascending: false }).limit(1)
      const p = data?.[0] ? await settle(data[0].reference) : null
      return { status: p?.status ?? null }
    }
    case 'release': return release(b.payment_id, (p) => {
      if (admin) return
      if (p.couple_id !== user.id) throw new Fail('Not allowed.', 403)
      if (p.event_date > new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Lagos' })) throw new Fail('You can release the payment once your event has taken place.')
    })
    case 'dispute': {
      const { data: p } = await db.from('payments').select('*').eq('id', b.payment_id).eq('couple_id', user.id).eq('status', 'held').maybeSingle()
      if (!p) throw new Fail('Nothing to report on this payment.')
      await db.from('payments').update({ disputed: true }).eq('id', p.id)
      await notify(await vendorOwner(p.vendor_id), p.booking_id, 'Payment under review', `${p.couple_name ?? 'A couple'} reported a problem. The payment is on hold while Owambe reviews it.`)
      return { ok: true }
    }
    case 'refund': {
      if (!admin) throw new Fail('Not allowed.', 403)
      const { data: claimed } = await db.from('payments').update({ status: 'refunded' }).eq('id', b.payment_id).eq('status', 'held').select('*')
      const p = claimed?.[0]; if (!p) throw new Fail('Only held payments can be refunded.')
      try { await ps('/refund', 'POST', { transaction: p.reference }) } catch (e) { await db.from('payments').update({ status: 'held' }).eq('id', p.id); throw e }
      await notify(p.couple_id, p.booking_id, 'Payment refunded', `Your ${naira(p.amount)} deposit to ${p.vendor_name} is being refunded.`)
      await notify(await vendorOwner(p.vendor_id), p.booking_id, 'Payment refunded', `The ${naira(p.amount)} deposit from ${p.couple_name ?? 'a couple'} was refunded.`)
      return { ok: true }
    }
    case 'save_settings': {
      if (!admin) throw new Fail('Not allowed.', 403)
      const patch = { payment_mode: b.payment_mode, platform_fee_percent: Number(b.platform_fee_percent), deposit_percent: Math.round(Number(b.deposit_percent)) }
      if (!['direct', 'escrow'].includes(patch.payment_mode) || !(patch.platform_fee_percent >= 0 && patch.platform_fee_percent <= 15) || !(patch.deposit_percent >= 10 && patch.deposit_percent <= 100)) throw new Fail('Check the values: commission 0 to 15 percent, deposit 10 to 100 percent.')
      if (patch.platform_fee_percent > patch.deposit_percent / 2) throw new Fail('The commission is taken from the deposit, so it can be at most half of the deposit percentage. Raise the deposit or lower the commission.')
      const { error } = await db.from('platform_settings').update(patch).eq('id', true)
      if (error) throw new Fail('Could not save settings.', 500)
      return { ok: true }
    }
    case 'set_vendor_commission': {
      if (!admin) throw new Fail('Not allowed.', 403)
      if (b.percent === null || b.percent === '' || b.percent === undefined) { await db.from('vendor_commission').delete().eq('vendor_id', b.vendor_id); return { ok: true } } // back to the default rate
      const percent = Number(b.percent)
      if (!(percent >= 0 && percent <= 15)) throw new Fail('The rate must be between 0 and 15 percent.')
      const s = await settings()
      if (percent > s.deposit_percent / 2) throw new Fail('That rate is too high for the current deposit percentage.')
      const { error } = await db.from('vendor_commission').upsert({ vendor_id: b.vendor_id, percent })
      if (error) throw new Fail('Could not save the rate.', 500)
      return { ok: true }
    }
  }
  throw new Fail('Unknown action.')
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (!KEY) return json({ error: 'Payments are not set up yet.' }, 503)
  try {
    const raw = await req.text(), sig = req.headers.get('x-paystack-signature')
    if (sig) { // Paystack webhook
      if (!(await validSig(raw, sig))) return json({ error: 'bad signature' }, 401)
      const ev = JSON.parse(raw)
      if (ev.event === 'charge.success') await settle(ev.data.reference)
      return json({ ok: true })
    }
    const body = JSON.parse(raw || '{}')
    if (body.action === 'release_due') return json(await releaseDue()) // only does what the rules already allow, so it is safe to call from the hourly job
    const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer /i, '')
    const { data } = await db.auth.getUser(jwt)
    if (!data?.user) return json({ error: 'Please log in.' }, 401)
    return json(await act(body.action, body, data.user))
  } catch (e) {
    if (e instanceof Fail) return json({ error: e.message }, e.status)
    console.error(e); return json({ error: 'Something went wrong.' }, 500)
  }
})
