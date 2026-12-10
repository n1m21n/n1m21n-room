// Plan 25 · contact: one model for every touch (research/open-world/25-contact.md). Every moving thing is a body with a
// kind, a mass, a shape and a velocity; when two touch, the closing speed along the contact normal and the mass share
// give one impulse, and the response comes from a band picked by the closing speed, not from the pair.
// Pure functions: no scene, no state (main.js and townlife.js own the bodies).
import { STRAY } from './agents/strays.js';
import { rainOn } from '../world/sky.js';
import { ANSUR } from '../body.js';
import { householdOf, isHere } from '../social/town.js';
import { OCCUPATIONS, WORK_DAYS } from '../social/kit.js';
import { priceLevel } from './till.js';
import { spend } from './agents/purse.js';
import { takeContact } from './agents/temper.js';
import { ties } from '../social/graph.js';
import { fundedShare } from './agents/council.js';
import { HEALTH_KINDS } from '../social/econ/city_services.js';
import { nearestPlaceIf, placesNow } from './agents/reach.js';
import { roadNames } from '../world/streetsigns.js';
import { lineD } from '../world/townplan.js';
import { swing } from '../settings.js';

// kg: real kerb weights (a kei car 800, a saloon 1250, an SUV 1900; a scooter 110 + rider; a person 70)
export const MASS = {
  person: 70, bicycle: 90, cycle: 90, scooter: 180, motorbike: 230, moped: 160,
  kei: 820, hatch: 1050, sedan: 1250, taxi: 1250, wagon: 1350, coupe: 1350, suv: 1900, pickup: 2000, van: 1800,
  auto: 520, pedicab: 150, tempo: 1600, lorry: 9000, tanker: 11000, tractor: 2600, bus: 11000, car: 1250,
};
// 34 W14 (physics -> animals): a town dog weighs what the strays file says a street dog weighs (read on use: that file
// imports this one)
export const massOf = kind => kind === 'dog' ? STRAY.kg : MASS[kind] ?? 1250;
// 35 A (physics -> body): a town person's own weight in a knock, from their sex's stature in the body model (body.js,
// ANSUR II) at a body-mass index in the middle of the WHO normal range (18.5-25: BMI 22); a child by the height reached
// for their age (a shape: growth taken as straight from about 75 cm at one to the grown height at 18)
export const BMI = 22;
export function personKg(p, year) {
  if (!p) return MASS.person;
  const grown = ANSUR.stature[p.sex === 'f' ? 2 : 0] / 100, age = year != null && p.born != null ? year - p.born : 30;
  const h = age >= 18 ? grown : 0.75 + (grown - 0.75) * Math.max(0, age - 1) / 17;
  return BMI * h * h;
}
// 35 A (media -> physics): the day's knocks the town took, kept by day (main.js logs each blow on a person; the paper
// prints yesterday's: paper.js). Only the bands from a hit up: a person put down or a crash
// 35 A: o = { pid: the town person knocked (or riding the town ride that crashed), at: {x, z} where }; with them the
// knock reaches the rest of the town (each step below says which system):
//   society  their household is noted (k.who), and who they are to the paper's count
//   mind     whether they make a row of it (temper.js takeContact on their own traits): the paper counts the rows
//   space    the nearest place that will see to them (reach.js), by how bad: a hit to the clinic, a crash to the hospital
//   municipal  which places those are: the town's health kinds (city_services.js HEALTH_KINDS), least to most
//   media    the street it happened on, by its sign name (streetsigns.js), for the paper
//   markets  a crashed ride's repair: a mechanic's hours at the mechanic's day pay and the town's price level (till.js)
//   money    paid by the rider's household (purse.js spend); what it cannot pay it owes
//   play     the fortune slider (settings.js) sets how far luck moves that bill
export const REPAIR = { hours: { hit: 3, crash: 16 }, day: 8 };   // [est] a mechanic's hours to put a ride right
export function repairBill(T, band, u = 0.5) {
  const h = REPAIR.hours[band]; if (!h) return 0;
  const [a, b] = OCCUPATIONS.mechanic.inc, perH = (a + b) / 2 / (WORK_DAYS * REPAIR.day);
  return Math.max(0, Math.round(h * perH * priceLevel(T) * swing('fortune', 1 + (u - 0.5) * 0.5)));
}
export const CARE = { hit: ['dispensary', 'clinic', 'health centre'], crash: ['hospital', 'nursing home', 'health centre', 'clinic'] };
export function careFor(T, band, at) {
  if (!at) return null;
  for (const use of CARE[band] || []) { if (!HEALTH_KINDS.includes(use) || !placesNow(T, use).length) continue; const c = nearestPlaceIf(T, use, at, () => true); if (c) return { use, place: c }; }
  return null;
}
// 35: the game hands world points; the plan's z is the world's less the town's dz (towngen.js puts the plan at z + dz;
// main.js sets T._dz). Every plan lookup here takes planAt first
export const planAt = (T, at) => (at && T?._dz ? { x: at.x, z: at.z - T._dz } : at);
// 35 physics Society: a parked two-wheeler is someone's. Knock one over hard (hit or crash) and the household nearest
// that owns one comes out; you pay its repair (repairBill) out of what you carry, into their purse. What you cannot pay
// they hold against you for the year (T._owed; talk.js has them say it)
export function ownerOfParked(T, at) {
  const E = T._plan?.E, p = planAt(T, at); if (!E || !p) return null; let best = null, bd = Infinity;
  for (const [id, H] of E.H) { const h = T.hh?.get(id); if (!h || !H.lot || !(h.fleet || []).some(v => v.mode !== 'car')) continue; const d = Math.hypot(H.lot.x - p.x, H.lot.z - p.z); if (d < bd) { bd = d; best = h; } }
  return best;
}
export function parkedKnocked(T, band, { at, u = 0.5, pay = () => 0 } = {}) {
  if (band !== 'hit' && band !== 'crash') return null;
  const h = ownerOfParked(T, at); if (!h) return null;
  const bill = Math.max(1, Math.round(repairBill(T, band, u))), paid = Math.max(0, Math.min(bill, pay(bill) || 0)), short = bill - paid;
  h.money = (h.money || 0) + paid;
  if (short > 0) { if (T._owed?.year !== T.year) T._owed = { year: T.year, m: new Map() }; T._owed.m.set(h.id, (T._owed.m.get(h.id) || 0) + short); (T._owed.what ||= new Map()).set(h.id, 'two'); }
  return { hh: h.id, bill, paid, short };
}
export const owedTo = (T, hh) => (T._owed?.year === T.year && T._owed.m.get(hh)) || 0;
// 35 physics Life: where someone was knocked down or crashed, drivers go carefully for a week after (WARY: the days and
// their share of the wish-speed); the road indices of the plan, by day (knocked keeps them in k.roads)
export const WARY = { days: 7, slow: 0.75 };
export function waryRoads(T, day) {
  const out = new Set(); for (const [d, k] of T._knocks || []) if (day - d >= 0 && day - d < WARY.days) for (const r of k.roads || []) out.add(r);
  return out;
}
function roadAt(T, at) {
  const plan = T._plan?.plan; if (!plan || !at) return -1; let best = -1, bd = Infinity;
  plan.roads.forEach((R, i) => { const d = lineD(at.x, at.z, R.pts); if (d < bd) { bd = d; best = i; } });
  return bd < 30 ? best : -1;
}
export function streetAt(T, at) {
  const plan = T._plan?.plan; if (!plan || !at) return null;
  const names = (plan._names ||= roadNames(plan.roads)); let best = -1, bd = Infinity;
  plan.roads.forEach((R, i) => { const d = lineD(at.x, at.z, R.pts); if (d < bd) { bd = d; best = i; } });
  return best >= 0 && bd < 30 ? names[best]?.en ?? null : null;
}
export function knocked(T, band, day, o = {}) {
  if (o.at) o = { ...o, at: planAt(T, o.at) };
  if (band !== 'hit' && band !== 'crash') return;
  const K = (T._knocks ||= new Map()), k = K.get(day) || { down: 0, crash: 0, rows: 0, who: [], care: [], streets: [], paid: 0, crashed: [], roads: [] };
  { const ri = roadAt(T, o.at); if (ri >= 0 && !k.roads.includes(ri)) k.roads.push(ri); }
  if (band === 'crash') k.crash++; else k.down++; K.set(day, k);
  // 35 A (municipal -> physics): a crash breaks the street (kerb, post, rail); the ward mends it out of its keep (upkeep.js)
  const cw = band === 'crash' && o.at ? T._plan?.plan?.wardOf?.(o.at.x, o.at.z) : null;
  if (cw != null) { if (T._mend?.year !== T.year) T._mend = { year: T.year, m: new Map() }; T._mend.m.set(cw, (T._mend.m.get(cw) || 0) + repairBill(T, band, 0.5)); }
  if (K.size > 8) K.delete(K.keys().next().value);
  const p = o.pid != null ? T.people?.[o.pid] : null; if (!p || !isHere(p)) return k;
  const h = householdOf(T, p);
  k.who.push(p.id); if (band === 'crash') k.crashed.push(p.id);
  if (T._hurt?.year !== T.year) T._hurt = { year: T.year, m: new Map() }; T._hurt.m.set(p.id, (T._hurt.m.get(p.id) || 0) + HURT[band]);
  if (takeContact(p.traits || p.big5 || {}, band, 0) === 'shout') k.rows++;
  const c = careFor(T, band, o.at); if (c) k.care.push({ id: p.id, ...c });
  const st = streetAt(T, o.at); if (st) k.streets.push(st);
  if (o.ride) k.paid += spend(T, h, repairBill(T, band, ((p.id * 2654435761) >>> 0) / 2 ** 32));
  return k;
}
// 35 A (physics -> body via space): they are seen to that day at the place careFor gave (main.js shows them on its bench)
export const caredOn = (T, id, day) => !!T._knocks?.get(day)?.care.some(c => c.id === id);
// 35 A (physics -> shared): someone they are close to (social/graph.js, a tie of a sibling's or closer) was put down
// yesterday: they say so on their card (main.js worries). The ties are a year's, cached
export function friendKnocked(T, p, day) {
  const k = T._knocks?.get(day - 1); if (!k?.who.length) return null;
  if (T._ties?.year !== T.year) T._ties = { year: T.year, G: ties(T) };
  const mine = T._ties.G.get(p.id); if (!mine) return null;
  const id = k.who.find(i => i !== p.id && (mine.get(i) || 0) >= 0.6);
  return id == null ? null : `${T.people[id].name?.split(' ')[0] || 'one of ours'} was knocked down yesterday`;
}
// collision -> society: two who meet on the street and know each other (social/graph.js ties, a year's, cached) have a
// word: the tie's weight, 0 for strangers. MEET.secs: how long a word is at the closest tie (a household's), the
// weakest tie a nod of MEET.nod of that [est: a greeting in passing, a few seconds to half a minute]
export const MEET = { secs: 12, nod: 0.25 };
export function tieOf(T, a, b) {
  if (a == null || b == null || a === b || !T?.people) return 0;
  if (T._ties?.year !== T.year) T._ties = { year: T.year, G: ties(T) };
  return T._ties.G.get(a)?.get(b) || 0;
}
export const meetSecs = w => w <= 0 ? 0 : MEET.secs * Math.max(MEET.nod, w);
// 35 A (physics -> politics): a ward whose rate fell short keeps its roads less: they hold a tyre less well (potholes,
// loose grit). POTHOLE: the grip lost on a ward that kept nothing [est]
export const POTHOLE = 0.15;
export const gripAt = (T, x, z, wet) => { const w = T?._plan?.plan?.wardOf?.(x, z - (T?._dz || 0)); return gripFor(wet) * (1 - POTHOLE * (1 - (w == null ? 1 : fundedShare(T, w)))); };
export const mendOf = (T, ward) => (T._mend?.year === T.year && T._mend.m.get(ward)) || 0;
export const knocksOn = (T, day) => T._knocks?.get(day) || null;
// 34 W14 (physics -> nature): a wet road holds a tyre or a sliding body at about 0.6 of its dry grip (dry asphalt
// 0.7-0.8, wet 0.4-0.5: Wallman and Astrom 2001, VTI friction review). Any rain wets it; a downpour floods it a little more.
export const GRIP = { wet: 0.6, flood: 0.5 };
// wet: how wet the road is, 0 dry to 1 under water (main.js WET: it wets in minutes and dries over hours)
export const gripFor = wet => 1 - (1 - (wet > 0.8 ? GRIP.flood : GRIP.wet)) * Math.min(1, 4 * wet);
export const gripOn = (seed, year, doy) => gripFor(rainOn(seed, year, doy));

// the band by closing speed (m/s): brush, bump, hit, crash (plan 25 §2)
export const BANDS = [['brush', 1], ['bump', 4], ['hit', 10], ['crash', Infinity]];
export const band = v => BANDS.find(([, top]) => v < top)[0];
// two people (plan 25 C2): bodies give, so the bands sit higher: a walk into someone is a brush (under 3 m/s), a run
// a bump (3-7), a sprint into someone running at you, or a shove, puts one down (7-12), past that a crash
export const PEOPLE = [['brush', 3], ['bump', 7], ['hit', 12], ['crash', Infinity]];
export const bandPeople = v => PEOPLE.find(([, top]) => v < top)[0];

// two bodies along one normal (1-D): velocities along it before (v1, v2: positive = toward +normal), masses, restitution.
// Returns the velocities along the normal after; momentum is kept, the closing speed comes back times e.
export function impulse1D(m1, v1, m2, v2, e = 0.2) {
  const P = m1 * v1 + m2 * v2, M = m1 + m2;
  return [(P - m2 * e * (v1 - v2)) / M, (P - m1 * e * (v2 - v1)) / M];
}

// a body hits a fixed solid (wall, building, tree): only the mover's normal speed changes
export const intoFixed = (vn, e = 0.2) => -vn * e;

// 35 A (money -> physics, society -> physics): a knock that puts someone down costs them days: HURT working days by band
// [est] a hard knock a day off; a crash's sprain or fracture about a working week (purse.js takes them off the year's pay;
// social/day.js keeps them home after a crash)
export const HURT = { hit: 1, crash: 5 };
export const hurtDaysKnown = (T, id) => (T._hurt?.year === T.year && T._hurt.m.get(id)) || 0;
export function restsAfterKnock(T, id, day) { for (let d = day - HURT.crash + 1; d < day; d++) if (T._knocks?.get(d)?.crashed?.includes(id)) return true; return false; }
