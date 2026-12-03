import { createClient } from '@supabase/supabase-js'
const url = import.meta.env.VITE_SUPABASE_URL, key = import.meta.env.VITE_SUPABASE_ANON_KEY
export const supabase = url && key ? createClient(url, key) : null

// Sample data used until Supabase env vars are set, so the UI works out of the box.
export const sample = [
  { id:'1', name:'Dami Olukoya Studios', category:'Photography', location:'Victoria Island, Lagos', state:'Lagos', rating:4.9, price_from:850000, verified:true, bio:'Cinematic wedding photography.' },
  { id:'2', name:'The Wedding Mall', category:'Photography', location:'Ikeja GRA, Lagos', state:'Lagos', rating:4.8, price_from:1200000, verified:true, bio:'Full-service wedding coverage.' },
  { id:'3', name:'Zaphire Event Artistry', category:'Catering', location:'Victoria Island, Lagos', state:'Lagos', rating:4.9, price_from:1500000, verified:true, bio:'Architects of memories: Nigerian culinary heritage, modern presentation.' },
  { id:'4', name:'MC Silvervoice', category:'MCs', location:'Abuja / Nationwide', state:'Abuja (FCT)', rating:5.0, price_from:400000, verified:true, bio:'Master of ceremonies for grand Owambes.' },
]

const demoKey = 'owambe_demo_vendor' // demo mode only: the signed-in vendor's profile lives in this browser
const demoVendor = () => JSON.parse(localStorage.getItem(demoKey) || 'null')
const demoList = () => [...sample, demoVendor()].filter(Boolean)

export async function getMyVendor(user) {
  if (!supabase) return demoVendor() || (localStorage.setItem(demoKey, JSON.stringify({ id: 'me', name: user.name, category: 'Catering', location: 'Lagos', rating: 0, price_from: 0, verified: false, bio: '' })), demoVendor())
  return (await supabase.from('vendors').select('*').eq('owner_id', user.id).limit(1).maybeSingle()).data
}

// Shrinks the photo in the browser (max 1600px wide JPEG) so uploads stay small and fast
function resize(file) {
  return new Promise((res, rej) => {
    const img = new Image(), url = URL.createObjectURL(file)
    img.onload = () => {
      const s = Math.min(1, 1600 / img.width), c = document.createElement('canvas')
      c.width = img.width * s; c.height = img.height * s
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url)
      c.toBlob(b => b ? res(b) : rej(new Error('Could not read that image.')), 'image/jpeg', 0.85)
    }
    img.onerror = () => rej(new Error('That file is not a valid image.'))
    img.src = url
  })
}

// Only these fields can be edited by a vendor (the database enforces the same list)
export async function updateVendor(vendor, f) {
  const fields = { name: f.name.trim(), category: f.category, location: f.location.trim(), state: f.state || null, bio: f.bio.trim(), price_from: f.price_from === '' ? null : Number(f.price_from) }
  if (!supabase) { const v = { ...demoVendor(), ...fields }; localStorage.setItem(demoKey, JSON.stringify(v)); return v }
  const { data, error } = await supabase.from('vendors').update(fields).eq('id', vendor.id).select().single()
  if (error) throw error
  return data
}

export async function saveVendorPhoto(vendor, file) {
  const blob = await resize(file)
  if (!supabase) {
    const url = await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(blob) })
    localStorage.setItem(demoKey, JSON.stringify({ ...demoVendor(), image_url: url })); return url
  }
  const path = `${vendor.owner_id}/${vendor.id}.jpg`
  const up = await supabase.storage.from('vendor-photos').upload(path, blob, { upsert: true, contentType: 'image/jpeg' })
  if (up.error) throw up.error
  const url = supabase.storage.from('vendor-photos').getPublicUrl(path).data.publicUrl + '?t=' + Date.now()
  const { error } = await supabase.from('vendors').update({ image_url: url }).eq('id', vendor.id)
  if (error) throw error
  return url
}

export async function getVendors({ category, q, state } = {}) {
  if (!supabase) return demoList().filter(v => (!category || v.category === category) && (!state || v.state === state) && (!q || v.name.toLowerCase().includes(q.toLowerCase())))
  let r = supabase.from('vendors').select('*').order('rating', { ascending: false })
  if (category) r = r.eq('category', category)
  if (state) r = r.eq('state', state)
  if (q) r = r.ilike('name', `%${q}%`)
  return (await r).data ?? []
}
export async function getVendor(id) {
  if (!supabase) return demoList().find(v => v.id === id)
  return (await supabase.from('vendors').select('*').eq('id', id).single()).data
}
export async function createBooking(b) {
  if (!supabase) return { id: 'demo', ref: 'OW-' + Math.floor(1000 + Math.random() * 9000) }
  const { data, error } = await supabase.from('bookings').insert(b).select().single()
  if (error) throw error
  return data
}
export async function getBooking(id) {
  if (!supabase) return { ref: 'OW-8821', status: 'reviewing', event_date: '2026-12-14', guests: 450, vendors: sample[2] }
  return (await supabase.from('bookings').select('*, vendors(*)').eq('id', id).single()).data
}
export async function getLeads(vendorId) {
  if (!supabase) return [] // demo mode has no real bookings
  return (await supabase.from('bookings').select('*').eq('vendor_id', vendorId).order('created_at', { ascending: false })).data ?? []
}
export async function setBookingStatus(id, status, quote) {
  if (!supabase) throw new Error('Connect Supabase to manage bookings.')
  const { data, error } = await supabase.from('bookings').update({ status, ...(quote ? { quote_amount: quote } : {}) }).eq('id', id).select().single()
  if (error) throw new Error(error.message)
  return data
}

// Couple: all of my booking requests, newest first (demo mode has none)
export async function getMyBookings(userId) {
  if (!supabase) return []
  return (await supabase.from('bookings').select('*, vendors(name, category, image_url)').eq('couple_id', userId).order('created_at', { ascending: false })).data ?? []
}
export async function getNotifications() {
  if (!supabase) return []
  return (await supabase.from('notifications').select('*').order('created_at', { ascending: false }).limit(15)).data ?? []
}
export async function markNotificationsRead(ids) {
  if (!supabase || !ids.length) return
  await supabase.from('notifications').update({ read: true }).in('id', ids)
}

// Newsletter signup: the function emails a confirmation link (double opt-in)
export async function subscribe(email, website = '') {
  if (!supabase) return
  const { error } = await supabase.functions.invoke('newsletter', { body: { action: 'subscribe', email, website } })
  if (error) {
    let m = 'Could not subscribe. Please try again.'
    try { m = (await error.context.json()).error || m } catch { /* keep default */ }
    throw new Error(m)
  }
}

export async function getReviews(vendorId) {
  if (!supabase) return []
  return (await supabase.from('reviews').select('*').eq('vendor_id', vendorId).order('created_at', { ascending: false })).data ?? []
}
export async function getReviewForBooking(bookingId) {
  if (!supabase) return null
  return (await supabase.from('reviews').select('*').eq('booking_id', bookingId).maybeSingle()).data
}
export async function createReview(r) {
  if (!supabase) throw new Error('Connect Supabase to leave reviews.')
  const { data, error } = await supabase.from('reviews').insert(r).select().single()
  if (error) throw new Error(error.code === '23505' ? 'You have already reviewed this booking.' : 'Could not save your review. It can only be left after your event date.')
  return data
}

// ---- Payments (all money actions run inside the "payments" function)
async function callPayments(action, extra = {}) {
  if (!supabase) throw new Error('Connect Supabase to use payments.')
  const { data, error } = await supabase.functions.invoke('payments', { body: { action, ...extra } })
  if (error) { let m = 'Payments are unavailable right now.'; try { m = (await error.context.json()).error || m } catch { /* keep default */ } throw new Error(m) }
  return data
}
export const paymentsApi = {
  banks: () => callPayments('banks'),
  savePayout: p => callPayments('save_payout', p),
  pay: booking_id => callPayments('pay', { booking_id }),
  verify: booking_id => callPayments('verify', { booking_id }),
  release: payment_id => callPayments('release', { payment_id }),
  dispute: payment_id => callPayments('dispute', { payment_id }),
  refund: payment_id => callPayments('refund', { payment_id }),
  saveSettings: s => callPayments('save_settings', s),
  setVendorCommission: (vendor_id, percent) => callPayments('set_vendor_commission', { vendor_id, percent }),
}
const defaults = { payment_mode: 'direct', platform_fee_percent: 0, deposit_percent: 30 }
export async function getSettings() {
  if (!supabase) return defaults
  return (await supabase.from('platform_settings').select('*').eq('id', true).maybeSingle()).data ?? defaults
}
export async function getPaymentForBooking(bookingId) {
  if (!supabase) return null
  const { data } = await supabase.from('payments').select('*').eq('booking_id', bookingId).in('status', ['paid', 'held', 'released', 'refunded']).order('created_at', { ascending: false }).limit(1)
  return data?.[0] ?? null
}
export async function getVendorPayments(vendorId) {
  if (!supabase) return []
  return (await supabase.from('payments').select('*').eq('vendor_id', vendorId).in('status', ['paid', 'held', 'released', 'refunded']).order('created_at', { ascending: false })).data ?? []
}
export async function getMyPayout(vendorId) {
  if (!supabase) return null
  return (await supabase.from('vendor_payout').select('*').eq('vendor_id', vendorId).maybeSingle()).data
}
export async function getAllPayments() {
  if (!supabase) return []
  return (await supabase.from('payments').select('*').in('status', ['paid', 'held', 'released', 'refunded']).order('created_at', { ascending: false }).limit(100)).data ?? []
}

// A vendor's own commission rate (null means the default rate applies)
export async function getMyCommission(vendorId) {
  if (!supabase) return null
  const { data } = await supabase.from('vendor_commission').select('percent').eq('vendor_id', vendorId).maybeSingle()
  return data ? Number(data.percent) : null
}
export async function getVendorCommissions() {
  if (!supabase) return []
  return (await supabase.from('vendor_commission').select('*')).data ?? []
}

// Admin control panel (the function rejects anyone who is not an admin)
export async function adminApi(action, extra = {}) {
  if (!supabase) throw new Error('Connect Supabase to use the admin tools.')
  const { data, error } = await supabase.functions.invoke('admin', { body: { action, ...extra } })
  if (error) { let m = 'Something went wrong.'; try { m = (await error.context.json()).error || m } catch { /* keep default */ } throw new Error(m) }
  return data
}

// ---- Vendor portfolio (photos with an optional title, caption and event date)
export async function getPortfolio(vendorId) {
  if (!supabase) return []
  return (await supabase.from('portfolio_items').select('*').eq('vendor_id', vendorId).order('created_at', { ascending: false })).data ?? []
}
export async function addPortfolioPhotos(vendor, files, meta) {
  if (!supabase) throw new Error('Connect Supabase to add portfolio photos.')
  const added = []
  for (const file of files) {
    const blob = await resize(file)
    const path = `${vendor.owner_id}/portfolio/${crypto.randomUUID()}.jpg`
    const up = await supabase.storage.from('vendor-photos').upload(path, blob, { contentType: 'image/jpeg' })
    if (up.error) throw new Error('Could not upload one of the photos. Please try again.')
    const image_url = supabase.storage.from('vendor-photos').getPublicUrl(path).data.publicUrl
    const { data, error } = await supabase.from('portfolio_items').insert({ vendor_id: vendor.id, image_url, storage_path: path, title: meta.title?.trim() || null, caption: meta.caption?.trim() || null, event_date: meta.event_date || null }).select().single()
    if (error) { await supabase.storage.from('vendor-photos').remove([path]); throw new Error(error.message) }
    added.push(data)
  }
  return added
}
export async function updatePortfolioItem(id, f) {
  const { data, error } = await supabase.from('portfolio_items').update({ title: f.title.trim() || null, caption: f.caption.trim() || null, event_date: f.event_date || null }).eq('id', id).select().single()
  if (error) throw new Error(error.message)
  return data
}
export async function deletePortfolioItem(item) {
  const { error } = await supabase.from('portfolio_items').delete().eq('id', item.id)
  if (error) throw new Error(error.message)
  await supabase.storage.from('vendor-photos').remove([item.storage_path])
}
