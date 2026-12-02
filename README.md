# Owambe

React (Vite) + Tailwind frontend, Supabase backend (database, login, photo storage, edge functions).

## Run it
```
npm install
npm run dev          # http://localhost:5173
node scripts/fetch-images.mjs   # once: downloads the landing page photos
```
`.env` needs `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. On Vercel, add the same two as environment variables.

## Edge functions (supabase/functions)
| Function | Purpose | Secrets it needs |
|---|---|---|
| `notify-email` | Emails each in-app notification | `RESEND_API_KEY`, `SITE_URL`, `EMAIL_FROM` (after domain verified), `REPLY_TO` (optional) |
| `newsletter` | Sends footer signups to MailerLite | `MAILERLITE_API_KEY`, `MAILERLITE_GROUP_ID` |
| `admin` | Admin control panel API (admin only) | none extra |
| `payments` | Paystack checkout, vendor payouts, escrow release, refunds | `PAYSTACK_SECRET_KEY`, `SITE_URL` |

Add secrets in Supabase: Edge Functions > Secrets.

## Setup checklist
- [ ] MailerLite: account, group, API token, double opt-in on, sender domain
- [ ] Resend: account, API key, verify domain, `EMAIL_FROM`
- [ ] Paystack (test mode): `PAYSTACK_SECRET_KEY`; test webhook URL `https://jqhbvrekwjpveqxrqiri.supabase.co/functions/v1/payments`; transfer OTP off
- [ ] Supabase Auth: Site URL, custom SMTP, leaked password protection, email confirmation on for launch
- [ ] Sign up as `owambe001@gmail.com`, then make that account admin (role `admin` in app_metadata)
- [ ] Review the Verification and Privacy pages (src/pages/Info.jsx) before launch
- [ ] Paystack live mode: business verification, live key and webhook, check escrow rules

## Commission
Owambe's commission is a percentage of the vendor's whole quote (default 10%), taken from the deposit. Change the default and set per-vendor rates (e.g. 5%) in `/admin/payments`.

## Admin
Admin is a Supabase user whose `app_metadata.role` is `admin` (set server-side only). The control panel is at `/admin`: overview, vendors (verify, suspend), users (make admin, suspend), bookings, reviews (delete), and payments (mode, deposit %, commission, held payments). Every change is recorded in `admin_log`. Backed by the `admin` edge function.

## Database
Tables: vendors, bookings, reviews, notifications, payments, vendor_payout, platform_settings, subscribers (signup log), newsletters (unused). All have row-level security; see `supabase/schema.sql` for a summary.
