export const TIME_SLOTS = [
  "06:00-07:00", "07:00-08:00", "08:00-09:00",
  "17:00-18:00", "18:00-19:00", "19:00-20:00", "20:00-21:00"
];
export const PEAK_SLOTS = ["18:00-19:00", "19:00-20:00", "20:00-21:00"];
export const EQUIPMENT_FEE = 100;

export const initialFacilities = [
  { id:"AX01", sport:"Badminton", centre:"Indiranagar Arena", rate:400, courts:4, area:"East Bengaluru", surface:"Wooden court", tag:"Most booked", image:"https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?auto=format&fit=crop&w=1000&q=85", description:"Four bright indoor courts with a proper warm-up area." },
  { id:"AX02", sport:"Tennis", centre:"Indiranagar Arena", rate:600, courts:2, area:"East Bengaluru", surface:"Hard court", tag:"Book ahead", image:"https://images.unsplash.com/photo-1595435934249-5df7ed86e1c0?auto=format&fit=crop&w=1000&q=85", description:"A clean hard court for focused rallies and weekend sets." },
  { id:"AX03", sport:"Football", centre:"Koramangala Turf", rate:1200, courts:2, area:"South Bengaluru", surface:"5-a-side turf", tag:"Bring your team", image:"https://images.unsplash.com/photo-1529900748604-07564a03e7a6?auto=format&fit=crop&w=1000&q=85", description:"A compact, well-lit turf built for fast five-a-side games." },
  { id:"AX04", sport:"Cricket Nets", centre:"Whitefield Sports Hub", rate:500, courts:3, area:"East Bengaluru", surface:"Practice nets", tag:"Good for practice", image:"https://images.unsplash.com/photo-1531415074968-036ba1b575da?auto=format&fit=crop&w=1000&q=85", description:"Three practice lanes for batting sessions and drills." },
  { id:"AX05", sport:"Badminton", centre:"Malleshwaram Club", rate:350, courts:3, area:"North Bengaluru", surface:"Indoor court", tag:"Good value", image:"https://images.unsplash.com/photo-1613918431703-aa50889e3be1?auto=format&fit=crop&w=1000&q=85", description:"A friendly neighbourhood club with three indoor courts." },
  { id:"AX06", sport:"Basketball", centre:"Koramangala Turf", rate:700, courts:2, area:"South Bengaluru", surface:"Full court", tag:"Open runs", image:"https://images.unsplash.com/photo-1546519638-68e109498ffc?auto=format&fit=crop&w=1000&q=85", description:"A full-size court for pick-up games and shooting practice." }
];

export function feeFor(facility, slot, equipment) {
  const base = facility.rate * (PEAK_SLOTS.includes(slot) ? 1.2 : 1);
  return Math.round((base + (equipment ? EQUIPMENT_FEE : 0)) * 100) / 100;
}
export function todayString() {
  const d = new Date();
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}
export function makeId(prefix="AX") {
  return prefix + Math.floor(100000 + Math.random() * 900000);
}
export function getAvailability(facility, date, slot, bookings) {
  const used = bookings.filter(b => b.facilityId === facility.id && b.date === date &&
    b.slot === slot && b.status === "CONFIRMED").length;
  return Math.max(0, facility.courts - used);
}
export async function hashPassword(password, salt) {
  const data = new TextEncoder().encode(salt + password);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, "0")).join("");
}
export function readStore(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
  catch { return fallback; }
}
export function writeStore(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}
