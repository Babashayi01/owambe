import { useEffect, useState } from 'react'
import { Routes, Route, Link, NavLink, useNavigate, useLocation } from 'react-router-dom'
import { useAuth, RequireAuth } from './auth.jsx'
import Landing from './pages/Landing.jsx'
import FindVendors from './pages/FindVendors.jsx'
import VendorProfile from './pages/VendorProfile.jsx'
import RequestBooking from './pages/RequestBooking.jsx'
import BookingStatus from './pages/BookingStatus.jsx'
import VendorDashboard, { Overview, Leads, CalendarPage, Earnings, Settings, Portfolio } from './pages/VendorDashboard.jsx'
import MyBookings from './pages/MyBookings.jsx'
import Bell from './Bell.jsx'
import Footer from './Footer.jsx'
import { HowItWorks, Verification, Privacy, NewsletterStatus } from './pages/Info.jsx'
import AdminPayments from './pages/AdminPayments.jsx'
import { AdminLayout, AdminOverview, AdminVendors, AdminUsers, AdminBookings, AdminReviews } from './pages/Admin.jsx'
import Login from './pages/Login.jsx'
import Signup from './pages/Signup.jsx'

const links = [['/vendors','Find Vendors'],['/vendors?category=Aso-Ebi','Aso Ebi']]

function Header() {
  const { user, signOut } = useAuth(), [open, setOpen] = useState(false), nav = useNavigate()
  const close = () => setOpen(false), mine = user?.role === 'couple'
  const out = async () => { await signOut(); close(); nav('/') }
  const cta = user?.role === 'vendor'
    ? <Link to="/dashboard" onClick={close} className="btn">Dashboard</Link>
    : <Link to="/signup?role=vendor" onClick={close} className="btn">List Your Business</Link>
  return (<header className="sticky top-0 z-20 bg-surface/95 backdrop-blur border-b border-outline-variant/50">
    <div className="mx-auto max-w-7xl px-4 sm:px-6 h-16 flex items-center justify-between">
      <Link to="/" onClick={close} className="font-serif text-2xl font-bold text-primary">Owambe</Link>
      <nav className="hidden md:flex gap-6 text-sm">{links.map(([to, l]) => <NavLink key={l} to={to} className="text-on-surface-variant hover:text-primary">{l}</NavLink>)}</nav>
      <div className="hidden md:flex items-center gap-4 text-sm">
        {user ? <>{mine && <Link to="/bookings" className="hover:text-primary">My Bookings</Link>}{user.isAdmin && <Link to="/admin" className="hover:text-primary">Admin</Link>}<Bell /><span className="text-on-surface-variant">Hi, {user.name.split(' ')[0]}</span><button onClick={out} className="hover:text-primary">Log Out</button></> : <Link to="/login" className="hover:text-primary">Log In</Link>}
        {cta}</div>
      <div className="md:hidden flex items-center">{user && <Bell />}
      <button className="p-2 -mr-2" aria-label="Menu" aria-expanded={open} onClick={() => setOpen(!open)}>
        <svg width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2">{open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M3 6h18M3 12h18M3 18h18" />}</svg></button></div>
    </div>
    {open && <div className="md:hidden border-t border-outline-variant/50 bg-surface px-4 py-2 flex flex-col text-sm [&>*]:py-3">
      {links.map(([to, l]) => <Link key={l} to={to} onClick={close}>{l}</Link>)}
      {mine && <Link to="/bookings" onClick={close}>My Bookings</Link>}
      {user?.isAdmin && <Link to="/admin" onClick={close}>Admin</Link>}
      {user ? <button onClick={out} className="text-left">Log Out ({user.name.split(' ')[0]})</button> : <><Link to="/login" onClick={close}>Log In</Link><Link to="/signup" onClick={close}>Sign Up</Link></>}
      {cta}</div>}
  </header>)
}

export default function App() {
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo(0, 0) }, [pathname]) // footer links start each page at the top
  return (<div className="min-h-screen flex flex-col overflow-x-hidden">
    <Header />
    <main className="flex-1"><Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/vendors" element={<FindVendors />} />
      <Route path="/vendors/:id" element={<VendorProfile />} />
      <Route path="/vendors/:id/book" element={<RequireAuth><RequestBooking /></RequireAuth>} />
      <Route path="/bookings" element={<RequireAuth><MyBookings /></RequireAuth>} />
      <Route path="/bookings/:id" element={<RequireAuth><BookingStatus /></RequireAuth>} />
      <Route path="/dashboard" element={<RequireAuth role="vendor"><VendorDashboard /></RequireAuth>}>
        <Route index element={<Overview />} />
        <Route path="leads" element={<Leads />} />
        <Route path="calendar" element={<CalendarPage />} />
        <Route path="portfolio" element={<Portfolio />} />
        <Route path="earnings" element={<Earnings />} />
        <Route path="settings" element={<Settings />} />
      </Route>
      <Route path="/how-it-works" element={<HowItWorks />} />
      <Route path="/verification" element={<Verification />} />
      <Route path="/privacy" element={<Privacy />} />
      <Route path="/newsletter/:state" element={<NewsletterStatus />} />
      <Route path="/admin" element={<RequireAuth admin><AdminLayout /></RequireAuth>}>
        <Route index element={<AdminOverview />} />
        <Route path="vendors" element={<AdminVendors />} />
        <Route path="users" element={<AdminUsers />} />
        <Route path="bookings" element={<AdminBookings />} />
        <Route path="reviews" element={<AdminReviews />} />
        <Route path="payments" element={<AdminPayments />} />
      </Route>
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />
    </Routes></main>
    <Footer />
  </div>)
}
