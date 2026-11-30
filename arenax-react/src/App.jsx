import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowRight, ArrowUpRight, CalendarDays, Check, ChevronDown, CircleHelp,
  Clock3, Dumbbell, MapPin, Menu, Search, ShieldCheck, SlidersHorizontal,
  Sparkles, Ticket, Trophy, UserRound, X, LogOut, LayoutDashboard, CreditCard
} from "lucide-react";
import { menuItems } from "./menu.js";
import {
  EQUIPMENT_FEE, TIME_SLOTS, PEAK_SLOTS, initialFacilities, feeFor,
  todayString, makeId, getAvailability, hashPassword, readStore, writeStore
} from "./script.js";

const money = n => `₹${Number(n).toLocaleString("en-IN")}`;
const blankAuth = { username:"", fullName:"", phone:"", password:"" };

function App() {
  const [facilities] = useState(() => readStore("arenax_facilities", initialFacilities));
  const [users, setUsers] = useState(() => readStore("arenax_users", {}));
  const [bookings, setBookings] = useState(() => readStore("arenax_bookings", []));
  const [currentUser, setCurrentUser] = useState(() => readStore("arenax_session", null));
  const [activeTab, setActiveTab] = useState("discover");
  const [mobileMenu, setMobileMenu] = useState(false);
  const [query, setQuery] = useState("");
  const [sportFilter, setSportFilter] = useState("All sports");
  const [selectedFacility, setSelectedFacility] = useState(null);
  const [authMode, setAuthMode] = useState(null);
  const [auth, setAuth] = useState(blankAuth);
  const [notice, setNotice] = useState(null);
  const [bookingForm, setBookingForm] = useState({ date:todayString(), slot:"18:00-19:00", equipment:false, payment:"UPI" });
  const [showPayment, setShowPayment] = useState(false);
  const [bookingDone, setBookingDone] = useState(null);
  const [lookupId, setLookupId] = useState("");

  useEffect(() => writeStore("arenax_users", users), [users]);
  useEffect(() => writeStore("arenax_bookings", bookings), [bookings]);
  useEffect(() => writeStore("arenax_session", currentUser), [currentUser]);

  const filtered = useMemo(() => facilities.filter(f => {
    const matchesSport = sportFilter === "All sports" || f.sport === sportFilter;
    const term = query.toLowerCase();
    const matchesText = !term || `${f.sport} ${f.centre} ${f.area}`.toLowerCase().includes(term);
    return matchesSport && matchesText;
  }), [facilities, sportFilter, query]);

  const myBookings = bookings.filter(b => b.username === currentUser?.username)
    .sort((a,b) => b.createdAt - a.createdAt);

  function flash(message, type="success") {
    setNotice({message,type});
    window.setTimeout(() => setNotice(null), 3600);
  }
  function openAuth(mode) { setAuthMode(mode); setAuth(blankAuth); setMobileMenu(false); }
  async function submitAuth(e) {
    e.preventDefault();
    const username = auth.username.trim().toLowerCase();
    try {
      if (authMode === "register") {
        if (!/^[a-z0-9_]{3,}$/.test(username)) throw new Error("Use at least 3 letters, numbers or underscores for your username.");
        if (users[username]) throw new Error("That username is already registered.");
        if (!auth.fullName.trim() || !/^[a-zA-Z ]+$/.test(auth.fullName.trim())) throw new Error("Enter a valid full name.");
        if (!/^\d{10}$/.test(auth.phone)) throw new Error("Enter a 10-digit phone number.");
        if (auth.password.length < 6) throw new Error("Password must be at least 6 characters.");
        const salt = crypto.getRandomValues(new Uint8Array(8));
        const saltHex = [...salt].map(v=>v.toString(16).padStart(2,"0")).join("");
        const passwordHash = await hashPassword(auth.password, saltHex);
        const next = {...users, [username]:{name:auth.fullName.trim(), phone:auth.phone, salt:saltHex, passwordHash}};
        setUsers(next); setCurrentUser({username,name:auth.fullName.trim()});
        flash("Your ArenaX account is ready. Welcome in.");
      } else {
        const user = users[username];
        if (!user) throw new Error("We couldn't find that username.");
        const attempt = await hashPassword(auth.password, user.salt);
        if (attempt !== user.passwordHash) throw new Error("That password doesn't match. Try again.");
        setCurrentUser({username,name:user.name});
        flash(`Good to see you, ${user.name.split(" ")[0]}.`);
      }
      setAuthMode(null);
    } catch (err) { flash(err.message, "error"); }
  }
  function logout() { setCurrentUser(null); setActiveTab("discover"); flash("You have been signed out."); }
  function available(f, slot) { return getAvailability(f, bookingForm.date, slot, bookings); }
  function startBooking(f) {
    setSelectedFacility(f);
    setBookingForm({date:todayString(),slot:"18:00-19:00",equipment:false,payment:"UPI"});
    setBookingDone(null);
  }
  function continueToPayment() {
    if (!currentUser) { setSelectedFacility(null); openAuth("login"); flash("Log in before confirming a reservation.", "error"); return; }
    if (!bookingForm.date || bookingForm.date < todayString()) { flash("Choose today or a future date.", "error"); return; }
    if (available(selectedFacility, bookingForm.slot) < 1) { flash("That slot has just filled up. Choose another time.", "error"); return; }
    const duplicate = bookings.some(b => b.username === currentUser.username && b.facilityId === selectedFacility.id &&
      b.date === bookingForm.date && b.slot === bookingForm.slot && b.status === "CONFIRMED");
    if (duplicate) { flash("You already have this facility and time booked.", "error"); return; }
    setShowPayment(true);
  }
  function confirmBooking() {
    const fee = feeFor(selectedFacility, bookingForm.slot, bookingForm.equipment);
    const booking = {
      id:makeId(), username:currentUser.username, facilityId:selectedFacility.id,
      sport:selectedFacility.sport, centre:selectedFacility.centre, area:selectedFacility.area,
      date:bookingForm.date, slot:bookingForm.slot, equipment:bookingForm.equipment,
      fee, payment:bookingForm.payment, paymentRef:makeId("PAY"), status:"CONFIRMED",
      createdAt:Date.now()
    };
    setBookings(prev => [booking, ...prev]);
    setShowPayment(false); setBookingDone(booking); setActiveTab("bookings");
    flash("Booking confirmed. You're all set.");
  }
  function cancelBooking(id) {
    const booking = bookings.find(b=>b.id===id);
    if (!booking || booking.status !== "CONFIRMED") return;
    const days = Math.floor((new Date(`${booking.date}T00:00:00`) - new Date(`${todayString()}T00:00:00`)) / 86400000);
    const refund = Math.round(booking.fee * (days > 1 ? 1 : 0.8) * 100) / 100;
    setBookings(prev => prev.map(b=>b.id===id ? {...b,status:"CANCELLED",refund} : b));
    flash(`Booking cancelled. Simulated refund: ${money(refund)}.`);
  }

  return <div className="app-shell">
    <header className="topbar">
      <a className="brand" href="#" onClick={e=>{e.preventDefault();setActiveTab("discover");}}>
        <span className="brand-mark"><span></span><span></span><span></span></span>
        <span>arena<span className="brand-x">x</span><small>SPORTS CLUBS, BOOKED BETTER</small></span>
      </a>
      <nav className={`nav-links ${mobileMenu ? "nav-open" : ""}`}>
        {menuItems.map(item=><button key={item.id} className={activeTab===item.id?"nav-link active":"nav-link"} onClick={()=>{setActiveTab(item.id);setMobileMenu(false);}}>{item.label}</button>)}
      </nav>
      <div className="top-actions">
        {currentUser ? <div className="user-pill"><span className="avatar">{currentUser.name.charAt(0).toUpperCase()}</span><span className="user-name">{currentUser.name.split(" ")[0]}</span><button aria-label="Sign out" className="icon-button" onClick={logout}><LogOut size={16}/></button></div>
        : <><button className="text-button login-button" onClick={()=>openAuth("login")}>Log in</button><button className="button button-dark button-small" onClick={()=>openAuth("register")}>Create account <ArrowUpRight size={15}/></button></>}
      </div>
      <button className="mobile-toggle" onClick={()=>setMobileMenu(!mobileMenu)} aria-label="Toggle menu">{mobileMenu?<X/>:<Menu/>}</button>
    </header>

    <main>
      {activeTab==="discover" && <>
        <section className="hero">
          <div className="hero-copy">
            <div className="eyebrow"><span className="eyebrow-line"></span> YOUR GAME. YOUR TIME.</div>
            <h1>Make time<br/>for <em>play.</em></h1>
            <p className="hero-lede">Good games start with a great place to play. Find your court, pick your slot and get out there.</p>
            <button className="button button-orange" onClick={()=>document.getElementById("venues")?.scrollIntoView({behavior:"smooth"})}>Find a place to play <ArrowRight size={17}/></button>
            <div className="hero-note"><span className="note-dot"></span> Six venues. Five ways to play. One easy booking.</div>
          </div>
          <div className="hero-visual">
            <img src="https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?auto=format&fit=crop&w=1400&q=90" alt="Indoor badminton court"/>
            <div className="photo-caption"><span>01 / THE COURT IS YOURS</span><strong>Less planning.<br/>More playing.</strong></div>
            <div className="floating-stamp"><Trophy size={18}/><span>MAKE<br/>IT COUNT</span></div>
          </div>
          <div className="hero-index">BENGALURU <span>·</span> EST. FOR THE GAME</div>
        </section>

        <section className="quick-stats">
          <div><strong>06</strong><span>SPORTS VENUES</span></div><div><strong>05</strong><span>SPORTS TO CHOOSE</span></div><div><strong>07</strong><span>DAILY TIME SLOTS</span></div><div className="stats-aside">A little less scrolling.<br/>A lot more playing.</div>
        </section>

        <section className="venues-section" id="venues">
          <div className="section-heading">
            <div><div className="eyebrow">PICK YOUR PLAYGROUND</div><h2>Find your <em>next game.</em></h2></div>
            <p>From a quick hit after class to a full team session, there's a spot waiting.</p>
          </div>
          <div className="filter-bar">
            <div className="search-box"><Search size={18}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search sport, venue or area"/></div>
            <div className="filter-select"><SlidersHorizontal size={16}/><select value={sportFilter} onChange={e=>setSportFilter(e.target.value)}><option>All sports</option>{["Badminton","Tennis","Football","Cricket Nets","Basketball"].map(s=><option key={s}>{s}</option>)}</select><ChevronDown size={15}/></div>
            <span className="result-count">{filtered.length} PLACES TO PLAY</span>
          </div>
          {filtered.length ? <div className="venue-grid">{filtered.map((f,i)=><article className="venue-card" key={f.id}>
            <button className="venue-image" onClick={()=>startBooking(f)} aria-label={`Book ${f.sport} at ${f.centre}`}><img src={f.image} alt={f.sport}/><span className="venue-tag">{f.tag}</span><span className="image-arrow"><ArrowUpRight size={19}/></span></button>
            <div className="venue-info"><div className="venue-meta"><span>{f.sport.toUpperCase()}</span><span>{f.id}</span></div><h3>{f.centre}</h3><p className="venue-description">{f.description}</p><div className="venue-location"><MapPin size={14}/>{f.area}<span className="meta-divider">·</span>{f.surface}</div><div className="venue-bottom"><div><strong>{money(f.rate)}</strong><small> / hour onwards</small></div><button className="book-link" onClick={()=>startBooking(f)}>Book a slot <ArrowRight size={16}/></button></div></div>
          </article>)}</div> : <div className="empty-state"><Search size={26}/><h3>No courts found</h3><p>Try another sport or search term.</p><button className="text-button" onClick={()=>{setQuery("");setSportFilter("All sports");}}>Clear filters</button></div>}
        </section>

        <section className="how-section" id="how">
          <div className="how-title"><div className="eyebrow">NO BACK-AND-FORTH</div><h2>Three steps.<br/><em>Game on.</em></h2><p>We've kept the booking process simple, so you can spend your energy on the game.</p></div>
          <div className="steps">
            <div className="step"><span>01</span><div className="step-icon"><Search/></div><h3>Find your spot</h3><p>Browse sports and venues around Bengaluru. Check the location, court type and hourly rate.</p></div>
            <div className="step"><span>02</span><div className="step-icon"><CalendarDays/></div><h3>Pick a time</h3><p>Choose a date and an available slot. Peak-hour rates are shown before you confirm.</p></div>
            <div className="step"><span>03</span><div className="step-icon"><Ticket/></div><h3>You're booked</h3><p>Confirm the simulated payment and keep your unique booking ID handy.</p></div>
          </div>
        </section>
      </>}

      {activeTab==="bookings" && <section className="dashboard-section">
        <div className="dashboard-heading"><div><div className="eyebrow">YOUR ARENAX ACCOUNT</div><h1>Your games,<br/><em>in one place.</em></h1></div><div className="dashboard-welcome"><span className="avatar large">{currentUser?.name?.charAt(0).toUpperCase() || <UserRound/>}</span><div><small>PLAYER PROFILE</small><strong>{currentUser?.name || "Guest player"}</strong><span>{currentUser ? "Ready for your next game" : "Log in to see your bookings"}</span></div></div></div>
        {!currentUser ? <div className="login-prompt"><div className="step-icon"><UserRound/></div><h2>First, let's get you signed in.</h2><p>Your confirmed bookings will show up here.</p><button className="button button-dark" onClick={()=>openAuth("login")}>Log in to ArenaX <ArrowRight size={16}/></button></div> :
          <><div className="booking-summary"><div><span>ALL BOOKINGS</span><strong>{myBookings.length.toString().padStart(2,"0")}</strong></div><div><span>UPCOMING / CONFIRMED</span><strong>{myBookings.filter(b=>b.status==="CONFIRMED").length.toString().padStart(2,"0")}</strong></div><div><span>COMPLETED / CANCELLED</span><strong>{myBookings.filter(b=>b.status!=="CONFIRMED").length.toString().padStart(2,"0")}</strong></div></div>
          <div className="booking-list-heading"><h2>Booking history</h2><button className="text-button" onClick={()=>setActiveTab("discover")}>Find another game <ArrowRight size={15}/></button></div>
          {myBookings.length ? <div className="booking-list">{myBookings.map(b=><article className="booking-row" key={b.id}><div className="booking-date"><strong>{new Date(`${b.date}T00:00:00`).toLocaleDateString("en-IN",{day:"2-digit"})}</strong><span>{new Date(`${b.date}T00:00:00`).toLocaleDateString("en-IN",{month:"short"}).toUpperCase()}</span></div><div className="booking-main"><span className="venue-meta">{b.sport.toUpperCase()} · {b.id}</span><h3>{b.centre}</h3><p><CalendarDays size={14}/>{b.date}<Clock3 size={14}/>{b.slot}</p></div><div className="booking-price"><strong>{money(b.fee)}</strong><span className={b.status==="CONFIRMED"?"status-confirmed":"status-cancelled"}>{b.status}</span></div>{b.status==="CONFIRMED" && <button className="cancel-button" onClick={()=>cancelBooking(b.id)}>Cancel booking</button>}{b.status==="CANCELLED" && <div className="refund-label">Refund: {money(b.refund || 0)}</div>}</article>)}</div> : <div className="empty-state"><Ticket size={28}/><h3>No bookings yet</h3><p>Your next good game is only a few clicks away.</p><button className="button button-orange" onClick={()=>setActiveTab("discover")}>Explore venues <ArrowRight size={16}/></button></div>}</>}
      </section>}

      {activeTab==="how" && <section className="how-page"><div className="eyebrow">THE ARENAX WAY</div><h1>Less admin.<br/><em>More action.</em></h1><p className="how-intro">ArenaX brings local sports facilities and players together in one straightforward booking experience.</p><div className="how-detail-grid"><div><span>01 / DISCOVER</span><Search/><h2>Choose a place</h2><p>Filter by sport or search by venue and neighbourhood. Each listing includes its hourly rate and facility details.</p></div><div><span>02 / CHECK</span><CalendarDays/><h2>See what's free</h2><p>Availability is calculated for each facility, date and hourly slot. Full slots and duplicate reservations are blocked.</p></div><div><span>03 / CONFIRM</span><CreditCard/><h2>Know the price</h2><p>Peak slots carry a 20% surcharge. Add a rental kit for ₹100. The total is visible before simulated payment.</p></div><div><span>04 / MANAGE</span><ShieldCheck/><h2>Stay in control</h2><p>View or cancel your own reservations. The demo applies a 100% refund more than one day ahead, otherwise 80%.</p></div></div><div className="notice-panel"><CircleHelp/><div><strong>A note about this demo</strong><p>Payments are simulated and no money is collected. Data is stored in this browser using localStorage, so it is intended for demonstration rather than real multi-user booking.</p></div></div></section>}
    </main>

    <footer className="footer"><div className="footer-brand"><span className="brand-mark"><span></span><span></span><span></span></span><strong>arenax<span>x</span></strong></div><p>Find your court. Find your people. Play more.</p><div className="footer-bottom"><span>© 2026 ARENAX SPORTS RESERVATION</span><span>MADE FOR THE LOVE OF THE GAME <span className="footer-star">✳</span></span></div></footer>

    {selectedFacility && <div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget){setSelectedFacility(null);setShowPayment(false);setBookingDone(null);}}}>
      <div className="booking-modal">
        <button className="modal-close" onClick={()=>{setSelectedFacility(null);setShowPayment(false);setBookingDone(null);}}><X/></button>
        {bookingDone ? <div className="confirmation-view"><div className="success-mark"><Check/></div><div className="eyebrow">IT'S OFFICIAL</div><h2>Game <em>on.</em></h2><p>Your booking is confirmed. Keep this ID for your records.</p><div className="ticket-card"><div className="ticket-top"><span>ARENAX / BOOKING CONFIRMATION</span><span className="status-confirmed">CONFIRMED</span></div><strong className="ticket-id">{bookingDone.id}</strong><div className="ticket-details"><span>{bookingDone.sport}<b>{bookingDone.centre}</b></span><span>{bookingDone.date}<b>{bookingDone.slot}</b></span><span>PAID<b>{money(bookingDone.fee)}</b></span></div><small>PAYMENT REF · {bookingDone.paymentRef}</small></div><button className="button button-dark full-button" onClick={()=>{setSelectedFacility(null);setBookingDone(null);setActiveTab("bookings");}}>View my bookings <ArrowRight size={16}/></button></div> :
        <><div className="modal-image"><img src={selectedFacility.image} alt={selectedFacility.sport}/><span>{selectedFacility.sport.toUpperCase()} · {selectedFacility.id}</span></div><div className="modal-content"><div className="eyebrow">RESERVE YOUR COURT</div><h2>{selectedFacility.centre}</h2><p className="modal-subtitle"><MapPin size={14}/>{selectedFacility.area} <span>·</span> {selectedFacility.surface}</p>
          <label className="field-label">Choose a date</label><input className="date-input" type="date" min={todayString()} value={bookingForm.date} onChange={e=>setBookingForm({...bookingForm,date:e.target.value})}/>
          <div className="slot-heading"><label className="field-label">Available time slots</label><span>1 HOUR EACH</span></div><div className="slot-grid">{TIME_SLOTS.map(slot=>{const count=getAvailability(selectedFacility,bookingForm.date,slot,bookings);return <button key={slot} disabled={count===0} className={`slot-option ${bookingForm.slot===slot?"selected":""} ${PEAK_SLOTS.includes(slot)?"peak":""}`} onClick={()=>setBookingForm({...bookingForm,slot})}><strong>{slot.slice(0,5)}</strong><small>{count===0?"Full":`${count} left`}</small>{PEAK_SLOTS.includes(slot)&&<i>PEAK</i>}</button>})}</div>
          <label className="addon-row"><span className="addon-check"><input type="checkbox" checked={bookingForm.equipment} onChange={e=>setBookingForm({...bookingForm,equipment:e.target.checked})}/><span></span></span><span><strong>Add rental kit</strong><small>Useful gear for your session</small></span><b>+ ₹{EQUIPMENT_FEE}</b></label>
          <div className="price-breakdown"><span>Base rate {PEAK_SLOTS.includes(bookingForm.slot)?"(+20% peak rate)":""}</span><strong>{money(selectedFacility.rate * (PEAK_SLOTS.includes(bookingForm.slot)?1.2:1))}</strong>{bookingForm.equipment&&<><span>Rental kit</span><strong>{money(EQUIPMENT_FEE)}</strong></>}<div className="total-line"><span>Total for 1 hour</span><strong>{money(feeFor(selectedFacility,bookingForm.slot,bookingForm.equipment))}</strong></div></div>
          <button className="button button-orange full-button" onClick={continueToPayment}>Continue to payment <ArrowRight size={17}/></button><p className="secure-note"><ShieldCheck size={13}/> Simulated checkout · No real payment is taken</p>
        </div></>}
      </div>
    </div>}

    {showPayment && <div className="modal-backdrop payment-backdrop"><div className="payment-modal"><button className="modal-close" onClick={()=>setShowPayment(false)}><X/></button><div className="eyebrow">ONE LAST STEP</div><h2>Confirm & <em>play.</em></h2><p>Choose a demo payment method for your reservation.</p><div className="payment-total"><span>AMOUNT TO PAY</span><strong>{money(feeFor(selectedFacility,bookingForm.slot,bookingForm.equipment))}</strong></div><div className="payment-options">{["UPI","CARD","NETBANKING"].map(p=><button className={bookingForm.payment===p?"payment-choice chosen":"payment-choice"} onClick={()=>setBookingForm({...bookingForm,payment:p})}><span className="radio-dot"></span>{p==="UPI"?"UPI":p==="CARD"?"Credit / debit card":"Net banking"}{bookingForm.payment===p&&<Check size={16}/>}</button>)}</div><button className="button button-dark full-button" onClick={confirmBooking}>Pay {money(feeFor(selectedFacility,bookingForm.slot,bookingForm.equipment))} (demo) <ArrowRight size={16}/></button><small className="demo-disclaimer">This is a front-end demonstration. No payment gateway is connected.</small></div></div>}

    {authMode && <div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setAuthMode(null);}}><div className="auth-modal"><button className="modal-close" onClick={()=>setAuthMode(null)}><X/></button><div className="eyebrow">{authMode==="register"?"JOIN THE CLUB":"WELCOME BACK"}</div><h2>{authMode==="register"?"Let's get you":"Good to see"}<br/><em>{authMode==="register"?"in the game.":"you again."}</em></h2><p>{authMode==="register"?"Create an account to reserve courts and manage your bookings.":"Sign in to pick up where you left off."}</p><form onSubmit={submitAuth} className="auth-form">
      <label>Username<input required minLength="3" value={auth.username} onChange={e=>setAuth({...auth,username:e.target.value})} placeholder="e.g. court_side_owais" autoComplete="username"/></label>
      {authMode==="register"&&<><label>Full name<input required value={auth.fullName} onChange={e=>setAuth({...auth,fullName:e.target.value})} placeholder="Your name" autoComplete="name"/></label><label>Phone number<input required inputMode="numeric" maxLength="10" value={auth.phone} onChange={e=>setAuth({...auth,phone:e.target.value.replace(/\D/g,"")})} placeholder="10-digit mobile number"/></label></>}
      <label>Password<input required type="password" minLength="6" value={auth.password} onChange={e=>setAuth({...auth,password:e.target.value})} placeholder="At least 6 characters" autoComplete={authMode==="register"?"new-password":"current-password"}/></label>
      <button className="button button-orange full-button" type="submit">{authMode==="register"?"Create my account":"Log in"} <ArrowRight size={16}/></button></form><div className="auth-switch">{authMode==="register"?"Already have an account?":"New to ArenaX?"} <button onClick={()=>openAuth(authMode==="register"?"login":"register")}>{authMode==="register"?"Log in":"Create an account"}</button></div><div className="auth-foot"><ShieldCheck size={14}/> Passwords are hashed in this browser demo.</div></div></div>}

    {notice && <div className={`toast ${notice.type==="error"?"toast-error":""}`}><span>{notice.type==="error"?<CircleHelp size={17}/>:<Check size={17}/>}</span>{notice.message}<button onClick={()=>setNotice(null)}><X size={15}/></button></div>}
  </div>;
}
export default App;
