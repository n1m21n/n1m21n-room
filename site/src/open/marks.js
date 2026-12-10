// 35 physics round 2: what a knock leaves on the street, and who clears it. Pure (no three.js): the game draws it
// (main.js: debris, scuffs, a bin or two-wheeler lying where it fell), the sim keeps it, the save carries it.
//   down     a knocked bin or parked two-wheeler lies where it settled. A two-wheeler's owner stands it up by the
//            next day; a bin waits for the ward's sweeper. You can stand either up yourself (E)
//   debris   a hit or a crash leaves pieces (glass from a ride's lamp, plastic from a body panel) round the spot; the
//            ward's sweeper takes them with the bins
//   scuff    a crash's tyre and body mark on the road: no one cleans it, it wears off in SCUFF_DAYS
//   sweep    the ward's sweeper comes SWEEP.days after for a fully funded ward, later as its funding falls (council.js
//            fundedShare), never later than SWEEP.most days
// Every point is in the plan's frame (contact.js planAt); `day` is the game's day count.
import { fundedShare } from './agents/council.js';
import { planAt, owedTo } from './contact.js';
import { WORK_DAYS } from '../social/kit.js';
import { priceLevel } from './till.js';

export const SWEEP = { days: 1, most: 7, floor: 0.15 };
export const SCUFF_DAYS = 30;
export const DEBRIS = { hit: 5, crash: 14, r: { hit: 1.2, crash: 2.5 } };
const M = T => (T._marks ||= { down: new Map(), debris: [], scuffs: [] });
const wardAt = (T, p) => T._plan?.plan?.wardOf?.(p.x, p.z) ?? null;

export function sweepDays(T, ward) {
  const f = ward == null ? 1 : Math.max(SWEEP.floor, fundedShare(T, ward));
  return Math.min(SWEEP.most, Math.ceil(SWEEP.days / f - 1e-9));
}
// a knocked prop has settled: it lies here from this day
export function laidDown(T, { id, type, at, ry = 0, dx = 1, dz = 0, day, by = 'you' }) {
  const p = planAt(T, at); M(T).down.set(id, { id, type, x: p.x, z: p.z, ry, dx, dz, day, by, ward: wardAt(T, p) });
}
// a hit or a crash on the street: pieces round the spot, and a crash marks the road
export function struck(T, { at, band, day, mat = 'plastic', seed = 0 }) {
  if (band !== 'hit' && band !== 'crash') return null;
  const p = planAt(T, at);
  const same = M(T).debris.find(d => d.day === day && Math.hypot(d.x - p.x, d.z - p.z) < DEBRIS.r.hit);   // one knock is one heap (a scrape of frames, a second blow there)
  if (same && (same.band === 'crash' || band === 'hit')) return same;
  if (same) M(T).debris.splice(M(T).debris.indexOf(same), 1);
  const ward = wardAt(T, p), n = DEBRIS[band], r = DEBRIS.r[band], bits = [];
  let s = (seed >>> 0) || 1; const f = () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) >>> 0) / 2 ** 32);
  for (let i = 0; i < n; i++) { const a = f() * Math.PI * 2, d = r * Math.sqrt(f()); bits.push([p.x + Math.cos(a) * d, p.z + Math.sin(a) * d, f() * Math.PI]); }
  const d = { x: p.x, z: p.z, day, band, mat, ward, bits }; M(T).debris.push(d);
  if (band === 'crash') M(T).scuffs.push({ x: p.x, z: p.z, day, ry: f() * Math.PI, len: 2 + f() * 3 });
  return d;
}
// stood back up (by you, by its owner, by the sweeper)
export const stoodUp = (T, id) => M(T).down.delete(id);
// what is still there on a day
const downStays = (T, m, day) => day < m.day + (m.type === 'two' ? 1 : sweepDays(T, m.ward));
export function onStreet(T, day) {
  const K = M(T);
  for (const [id, m] of K.down) if (!downStays(T, m, day)) K.down.delete(id);
  K.debris = K.debris.filter(d => day < d.day + sweepDays(T, d.ward));
  K.scuffs = K.scuffs.filter(s => day < s.day + SCUFF_DAYS);
  return { down: [...K.down.values()], debris: K.debris, scuffs: K.scuffs };
}
// a market stall a ride runs into hard spills its goods on the road: the seller (the household nearest with a vendor
// in it) loses SPILL.days of their takings; you pay it, and what you can't they hold for the year (contact.js _owed)
export const SPILL = { days: 0.5, bits: 22, r: 1.6 };
export function sellerNear(T, at) {
  const E = T._plan?.E, p = planAt(T, at); if (!E || !p) return null; let best = null, bd = Infinity;
  for (const [id, H] of E.H) { const h = T.hh?.get(id); if (!h || !H.lot || ![...(h.members || [])].some(i => T.people[i]?.occ === 'vendor')) continue; const d = Math.hypot(H.lot.x - p.x, H.lot.z - p.z); if (d < bd) { bd = d; best = h; } }
  return best;
}
export function spilled(T, { at, band, day, id, pay = () => 0, seed = 0 }) {
  if (band !== 'hit' && band !== 'crash') return null;
  const K = M(T); K.spilt ||= new Map(); if (K.spilt.get(id) === day) return null; K.spilt.set(id, day);   // one spill a stall a day
  const p = planAt(T, at), h = sellerNear(T, at); let s = (seed >>> 0) || 7; const f = () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) >>> 0) / 2 ** 32);
  const bits = []; for (let i = 0; i < SPILL.bits; i++) { const a = f() * Math.PI * 2, d = SPILL.r * Math.sqrt(f()); bits.push([p.x + Math.cos(a) * d, p.z + Math.sin(a) * d, f() * Math.PI]); }
  K.debris.push({ x: p.x, z: p.z, day, band, mat: 'produce', ward: wardAt(T, p), bits, stall: id });
  if (!h) return { hh: null, bill: 0, paid: 0, short: 0 };
  const v = [...(h.members || [])].map(i => T.people[i]).find(q => q?.occ === 'vendor'), perDay = (v?.inc || 0) / WORK_DAYS * priceLevel(T);   // a day's takings
  const bill = Math.max(1, Math.round(perDay * SPILL.days)), paid = Math.max(0, Math.min(bill, pay(bill) || 0)), short = bill - paid;
  h.money = (h.money || 0) + paid;
  if (short > 0) { if (T._owed?.year !== T.year) T._owed = { year: T.year, m: new Map() }; T._owed.m.set(h.id, (T._owed.m.get(h.id) || 0) + short); (T._owed.what ||= new Map()).set(h.id, 'stall'); }
  return { hh: h.id, bill, paid, short };
}
// the spots walkers keep off: debris still lying from today or yesterday
export const freshSpots = (T, day) => M(T).debris.filter(d => day - d.day <= 1).map(d => ({ x: d.x, z: d.z, r: d.stall ? SPILL.r : DEBRIS.r[d.band] }));

// the save: the marks, the wary roads (contact.js _knocks road lists) and what is owed (contact.js _owed)
export const SAVE_KEY = 'n1m21n.world.marks.v1';
export function saveOf(T) {
  const K = M(T);
  return { year: T.year, down: [...K.down.values()], debris: K.debris, scuffs: K.scuffs,
    roads: [...(T._knocks || [])].map(([d, k]) => [d, k.roads || []]),
    owed: T._owed?.year === T.year ? [...T._owed.m] : [], what: T._owed?.year === T.year ? [...(T._owed.what || [])] : [] };
}
// a save is kept only if it reads as one: arrays where arrays go, numbers where points go (a hand-edited or older save is dropped, not half-read)
const okPt = m => m && Number.isFinite(m.x) && Number.isFinite(m.z) && Number.isFinite(m.day);
export function restore(T, j) {
  if (!j || typeof j !== 'object' || !Array.isArray(j.down) || !Array.isArray(j.debris) || !Array.isArray(j.scuffs)) return false;
  j = { ...j, down: j.down.filter(m => okPt(m) && typeof m.id === 'string' && (m.type === 'bin' || m.type === 'two')), debris: j.debris.filter(d => okPt(d) && Array.isArray(d.bits)), scuffs: j.scuffs.filter(okPt) };
  const K = M(T); K.down = new Map((j.down || []).map(m => [m.id, m])); K.debris = j.debris || []; K.scuffs = j.scuffs || [];
  const N = (T._knocks ||= new Map());
  for (const [d, roads] of j.roads || []) { const k = N.get(d) || { down: 0, crash: 0, rows: 0, who: [], care: [], streets: [], paid: 0, crashed: [], roads: [] }; k.roads = [...new Set([...(k.roads || []), ...roads])]; N.set(d, k); }
  if (j.year === T.year && j.owed?.length) { T._owed = { year: T.year, m: new Map(j.owed), what: new Map(j.what || []) }; }
  return true;
}
export { owedTo };
