// 35 physics round 3 (Society): running into someone is a matter for the police. A hit or a crash on a person is booked
// when someone saw it (a walker within FINE.seen m) or when it was a crash (the struck report it themselves). The fine is
// the police outpost's traffic-fine line (till.js FEES) times FINE.band[band]; it waits at any police outpost and doubles
// once if left past FINE.days. Paid, it goes into the ward's year (council.js setFunded counts it with the rate), so the
// ward's sweeper and kept places are paid in part by what the street's blows cost. Pure: main.js passes who saw.
//   booked(T, { band, day, at, seen, pid })  -> the case, or null (a brush or a bump, or unseen and not a crash)
//   due(T, day)                              -> [{ ...case, amount now }], oldest first
//   settle(T, day, pay)                      -> { paid, cases }: pay(amount) -> what he paid; cases paid in full close
//   finesFor(T, ward)                        -> what the ward took in fines this year
import { FEES, priceLevel } from './till.js';
import { planAt } from './contact.js';

export const FINE = { band: { hit: 3, crash: 10 }, seen: 12, days: 30, late: 2 };
const F = T => { const S = (T._fines ||= { year: T.year, cases: [], n: 0, ward: new Map() }); if (S.year !== T.year) { S.year = T.year; S.ward = new Map(); } return S; };
const line = () => FEES['police outpost'].find(g => g.id === 'fine');   // read when booked: till.js and fines.js import each other through council.js
const wardAt = (T, p) => T._plan?.plan?.wardOf?.(p.x, p.z) ?? null;

export function booked(T, { band, day, at, seen = 0, pid = null }) {
  const k = FINE.band[band]; if (!k || !(seen > 0 || band === 'crash')) return null;
  const S = F(T), p = planAt(T, at) || { x: 0, z: 0 };
  const c = { id: ++S.n, day, band, pid, ward: wardAt(T, p), base: Math.max(1, Math.round(line().price * k * priceLevel(T))), paid: 0, seen };
  S.cases.push(c); return c;
}
const owing = (c, day) => c.base * (day - c.day > FINE.days ? FINE.late : 1) - c.paid;
export const due = (T, day) => F(T).cases.map(c => ({ ...c, amount: owing(c, day) })).filter(c => c.amount > 0);
export function settle(T, day, pay) {
  const S = F(T); let paid = 0; const closed = [];
  for (const c of S.cases) {
    const a = owing(c, day); if (a <= 0) continue;
    const got = Math.max(0, Math.min(a, pay(a) || 0)); if (!got) break;
    c.paid += got; paid += got; S.ward.set(c.ward, (S.ward.get(c.ward) || 0) + got);
    if (got === a) closed.push(c.id); else break;
  }
  S.cases = S.cases.filter(c => owing(c, day) > 0);
  return { paid, cases: closed };
}
export const finesFor = (T, ward) => (T._fines?.year === T.year ? T._fines.ward.get(ward) : 0) || 0;
// the save: open cases and the year's take
export const finesSave = T => { const S = F(T); return { year: S.year, cases: S.cases, n: S.n, ward: [...S.ward] }; };
export function finesRestore(T, j) {
  if (!j || !Array.isArray(j.cases)) return false;
  const S = F(T); S.cases = j.cases.filter(c => Number.isFinite(c.base) && Number.isFinite(c.day)); S.n = j.n || S.cases.length;
  if (j.year === T.year) S.ward = new Map(j.ward || []);
  return true;
}
