import { Link, useParams } from 'react-router-dom'

const Page = ({ title, intro, children }) => (<div className="mx-auto max-w-3xl px-4 sm:px-6 py-10 sm:py-14">
  <h1 className="font-serif text-4xl">{title}</h1><p className="text-on-surface-variant mt-3">{intro}</p><div className="mt-8 space-y-8">{children}</div></div>)
const Sec = ({ h, children }) => <section><h2 className="font-serif text-2xl mb-2">{h}</h2><div className="text-on-surface-variant space-y-2">{children}</div></section>
const Steps = ({ items }) => <ol className="space-y-3">{items.map(([t, d], i) => <li key={t} className="card flex gap-4"><span className="h-8 w-8 shrink-0 rounded-full bg-primary text-white grid place-items-center text-sm">{i + 1}</span><div><b className="text-on-surface">{t}</b><p className="text-sm">{d}</p></div></li>)}</ol>

export function HowItWorks() {
  return (<Page title="How Owambe works" intro="Owambe connects couples with trusted Nigerian wedding vendors, from request to confirmed date, in one place.">
    <Sec h="For couples"><Steps items={[['Browse vendors', 'Search catering, photography, MCs and Aso-Ebi, and compare profiles, photos and starting prices.'], ['Send a booking request', 'Tell the vendor your date, guest count, budget tier and vision. You need a free account to do this.'], ['Track the reply', 'Follow every request under My Bookings. You get a notification when the vendor responds, confirms or declines.']]} />
      <Link to="/vendors" className="btn">Find vendors</Link></Sec>
    <Sec h="For vendors"><Steps items={[['Create your profile', 'Sign up as a vendor, add your photo, location, bio and starting price.'], ['Receive requests', 'Couples\' requests arrive in your dashboard and you are notified straight away.'], ['Confirm your dates', 'Confirm or decline each request. Confirmed bookings appear in your calendar.']]} />
      <p className="text-sm">Listing is free. Owambe charges a commission of 5 to 10% of the agreed price, taken from the deposit when the couple pays through Owambe. Your exact rate is shown whenever you send a quote.</p>
      <Link to="/signup?role=vendor" className="btn">List your business</Link></Sec>
    <Sec h="Payments"><p>When a vendor confirms your booking they send you a quote, and you pay a deposit securely through Owambe with your card. Payments are processed by Paystack. Depending on how Owambe is set up, the deposit either goes straight to the vendor or is held by Owambe and paid to the vendor 24 hours after your event. You always see which before you pay, and you can report a problem if your deposit is being held.</p></Sec></Page>)
}

export function Verification() {
  return (<Page title="Verification process" intro="The Owambe Verified badge tells couples a vendor has been reviewed by our team. Here is what we look at.">
    <Sec h="What we check"><Steps items={[['Identity and business details', 'We confirm who runs the business and that it is a real, operating vendor.'], ['Portfolio audit', 'We review past work to confirm it is the vendor\'s own and matches what they offer.'], ['Client references', 'We speak to previous clients about their experience.'], ['Pricing transparency', 'Starting prices on the profile must reflect what the vendor really charges.'], ['Ongoing review', 'Couple reviews and complaints are monitored and the badge can be removed.']]} /></Sec>
    <Sec h="Good to know"><p>Vendors cannot give themselves the badge. It is awarded only by the Owambe team after review, and a vendor without it can still be listed on the site.</p></Sec></Page>)
}

export function Privacy() {
  return (<Page title="Privacy policy" intro="Last updated 30 November 2026. This explains what Owambe collects and how it is used.">
    <Sec h="What we collect"><p>Your name, email address and password when you create an account (passwords are stored securely and never visible to us). For couples: the details you put in booking requests, such as event date, guest count, budget tier and your message. For vendors: your business profile, photo and bookings you receive. If you join our newsletter: your email address, which you confirm by clicking a link we email you. Newsletter emails are sent through MailerLite.</p></Sec>
    <Sec h="How we use it"><p>To run your account, send your requests to vendors, show you notifications about your bookings, and, if you subscribed, send occasional wedding tips and vendor news. Every newsletter has an unsubscribe link that works in one click.</p></Sec>
    <Sec h="Who sees it"><p>When you send a booking request, the vendor you chose sees your name and the request details. Vendor profiles and photos are public. We do not sell your personal information.</p></Sec>
    <Sec h="Payments"><p>Card payments are processed by Paystack. Owambe never sees or stores your card number. We keep a record of each payment (amount, date, status) and, for vendors, the bank account used for payouts.</p></Sec>
    <Sec h="Where it is stored"><p>Your data is stored with our hosting and database provider, Supabase, and protected by access rules so users can only see what they are meant to.</p></Sec>
    <Sec h="Your rights"><p>You can ask to see, correct or delete the personal information we hold about you, in line with the Nigeria Data Protection Act 2023. Contact: <a className="text-primary font-semibold" href="mailto:owambe001@gmail.com">owambe001@gmail.com</a>.</p></Sec></Page>)
}

const msgs = {
  confirmed: ['You are subscribed', 'Thank you for confirming. Wedding planning tips and vendor news will land in your inbox.'],
  unsubscribed: ['You are unsubscribed', 'You will not receive any more newsletters from Owambe. Sorry to see you go.'],
  invalid: ['This link is not valid', 'It may have expired or already been used. You can subscribe again from the footer of any page.'],
}
export function NewsletterStatus() {
  const { state } = useParams(), [t, d] = msgs[state] ?? msgs.invalid
  return <Page title={t} intro={d}><Link to="/" className="btn">Back to Owambe</Link></Page>
}
