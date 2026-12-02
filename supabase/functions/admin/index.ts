// Owambe admin control panel API. Every call must come from a signed-in admin (app_metadata.role = 'admin',
// which users cannot edit themselves). Every change is written to `admin_log`.
import { createClient } from 'npm:@supabase/supabase-js@2'

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' }
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...cors, 'Content-Type': 'application/json' } })
class Fail extends Error { status: number; constructor(m: string, status = 400) { super(m); this.status = status } }
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const id = (v: unknown) => { if (typeof v !== 'string' || !UUID.test(v)) throw new Fail('Invalid id.'); return v }

const log = (a: any, action: string, target: string, detail = '') => db.from('admin_log').insert({ admin_id: a.id, admin_email: a.email, action, target, detail })
const count = async (table: string, f: (q: any) => any = (q) => q) => (await f(db.from(table).select('*', { count: 'exact', head: true }))).count ?? 0
async function allUsers() { const { data } = await db.auth.admin.listUsers({ page: 1, perPage: 200 }); return data?.users ?? [] }
const isAdmin = (u: any) => u.app_metadata?.role === 'admin'

async function act(action: string, b: Record<string, any>, me: any) {
  switch (action) {
    case 'overview': {
      const [vendors, verified, suspended, bookings, pending, confirmed, reviews, subscribers] = await Promise.all([
        count('vendors'), count('vendors', (q) => q.eq('verified', true)), count('vendors', (q) => q.eq('suspended', true)),
        count('bookings'), count('bookings', (q) => q.eq('status', 'pending')), count('bookings', (q) => q.eq('status', 'confirmed')),
        count('reviews'), count('subscribers'),
      ])
      const { data: pays } = await db.from('payments').select('status,amount,fee').in('status', ['paid', 'held', 'released'])
      const sum = (st: string[], k: 'amount' | 'fee') => (pays ?? []).filter((p) => st.includes(p.status)).reduce((a, p) => a + p[k], 0)
      const { data: recent } = await db.from('admin_log').select('*').order('created_at', { ascending: false }).limit(10)
      const { data: list } = await db.auth.admin.listUsers({ page: 1, perPage: 1 })
      return { accounts: (list as any)?.total ?? 0, vendors, verified, suspended, bookings, pending, confirmed, reviews, subscribers,
        money: { held: sum(['held'], 'amount'), paid: sum(['paid'], 'amount'), released: sum(['released'], 'amount'), commissionEarned: sum(['paid', 'released'], 'fee'), commissionPending: sum(['held'], 'fee') }, recent: recent ?? [] }
    }
    case 'vendors_list': {
      const [{ data: vs }, users, { data: rates }] = await Promise.all([db.from('vendors').select('*').order('created_at', { ascending: false }).limit(300), allUsers(), db.from('vendor_commission').select('*')])
      const email = new Map(users.map((u) => [u.id, u.email])), rate = new Map((rates ?? []).map((r) => [r.vendor_id, r.percent]))
      return { vendors: (vs ?? []).map((v) => ({ ...v, owner_email: email.get(v.owner_id) ?? null, commission: rate.get(v.id) ?? null })) }
    }
    case 'set_verified': {
      const vid = id(b.vendor_id), value = !!b.value
      const { data: v } = await db.from('vendors').update({ verified: value }).eq('id', vid).select('name,owner_id').maybeSingle()
      if (!v) throw new Fail('Vendor not found.', 404)
      await log(me, value ? 'verified vendor' : 'removed verified badge', v.name)
      if (value && v.owner_id) await db.from('notifications').insert({ user_id: v.owner_id, title: 'You are now Owambe Verified', body: 'Our team reviewed your business. The Verified badge now shows on your listing.' })
      return { ok: true }
    }
    case 'set_vendor_suspended': {
      const vid = id(b.vendor_id), value = !!b.value
      const { data: v } = await db.from('vendors').update({ suspended: value }).eq('id', vid).select('name').maybeSingle()
      if (!v) throw new Fail('Vendor not found.', 404)
      await log(me, value ? 'suspended vendor' : 'reinstated vendor', v.name)
      return { ok: true }
    }
    case 'users_list': {
      const users = await allUsers()
      return { users: users.map((u) => ({ id: u.id, email: u.email, name: u.user_metadata?.full_name ?? null, role: u.user_metadata?.role ?? 'couple', is_admin: isAdmin(u),
        banned: !!u.banned_until && new Date(u.banned_until) > new Date(), confirmed: !!u.email_confirmed_at, created_at: u.created_at, last_sign_in_at: u.last_sign_in_at })), truncated: users.length >= 200 }
    }
    case 'set_admin': {
      const uid = id(b.user_id), value = !!b.value
      const users = await allUsers(), target = users.find((u) => u.id === uid)
      if (!target) throw new Fail('User not found.', 404)
      if (!value && (uid === me.id || users.filter(isAdmin).length <= 1)) throw new Fail('You cannot remove the last admin, or your own admin access.')
      if (value && !target.email_confirmed_at) throw new Fail('That account has not confirmed its email yet.')
      const { error } = await db.auth.admin.updateUserById(uid, { app_metadata: { role: value ? 'admin' : null } })
      if (error) throw new Fail('Could not change the role.', 500)
      await log(me, value ? 'made admin' : 'removed admin', target.email ?? uid)
      return { ok: true }
    }
    case 'set_user_suspended': {
      const uid = id(b.user_id), value = !!b.value
      if (uid === me.id) throw new Fail('You cannot suspend your own account.')
      const { data } = await db.auth.admin.getUserById(uid)
      if (!data?.user) throw new Fail('User not found.', 404)
      if (value && isAdmin(data.user)) throw new Fail('Remove admin access before suspending an admin.')
      const { error } = await db.auth.admin.updateUserById(uid, { ban_duration: value ? '87600h' : 'none' })
      if (error) throw new Fail('Could not change the account.', 500)
      await log(me, value ? 'suspended account' : 'reactivated account', data.user.email ?? uid)
      return { ok: true }
    }
    case 'bookings_list': {
      let q = db.from('bookings').select('id,ref,couple_name,event_date,guests,tier,status,quote_amount,created_at,vendors(name)').order('created_at', { ascending: false }).limit(200)
      if (b.status) q = q.eq('status', String(b.status))
      return { bookings: (await q).data ?? [] }
    }
    case 'reviews_list': {
      return { reviews: (await db.from('reviews').select('id,rating,body,reviewer_name,created_at,vendors(name)').order('created_at', { ascending: false }).limit(100)).data ?? [] }
    }
    case 'delete_review': {
      const rid = id(b.review_id)
      const { data: r } = await db.from('reviews').select('vendor_id,reviewer_name,rating').eq('id', rid).maybeSingle()
      if (!r) throw new Fail('Review not found.', 404)
      await db.from('reviews').delete().eq('id', rid)
      const { data: rs } = await db.from('reviews').select('rating').eq('vendor_id', r.vendor_id)
      const n = rs?.length ?? 0, avg = n ? Math.round((rs!.reduce((a, x) => a + x.rating, 0) / n) * 10) / 10 : 0
      await db.from('vendors').update({ rating: avg, review_count: n }).eq('id', r.vendor_id)
      await log(me, 'deleted review', `${r.reviewer_name ?? 'couple'} (${r.rating} stars)`)
      return { ok: true }
    }
  }
  throw new Fail('Unknown action.')
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer /i, '')
    const { data } = await db.auth.getUser(jwt)
    const me = data?.user
    if (!me || !isAdmin(me)) return json({ error: 'Not allowed.' }, 403)
    const body = await req.json().catch(() => ({}))
    return json(await act(String(body.action ?? ''), body, me))
  } catch (e) {
    if (e instanceof Fail) return json({ error: e.message }, e.status)
    console.error(e); return json({ error: 'Something went wrong.' }, 500)
  }
})
