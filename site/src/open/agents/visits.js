// START_HERE steps 4-5: who is inside a shop or clinic the agents opened, at an hour. Nobody is written in: the people inside are
// the agents whose own day (social/day.js dayOf) has them buying at that shop then. Their day comes from what they chose
// in the sim (together.js: who went out that day, who worked how long), so a shop is busy when its buyers are free and
// empty when they are asleep.
//   visitsOn(T, day)            -> Map(lot -> [{ id, t0, t1 }])   every buying visit that day, by the plan lot visited
//   insideAt(T, lot, day, hour) -> the visits under way at that hour
import { dayOf } from '../../social/day.js';
import { isHere } from '../../social/town.js';
import { catchment } from './market.js';
import { rng, childSeed, hash32 } from '../../world/seed.js';

// the acts that put someone inside a place (day.js): buying at a shop, seeing the doctor at a clinic (agents/clinic.js)
const VISITS = new Set(['buying', 'seeing the doctor', 'calling on a friend', 'meeting friends']);   // step 16: a call, inside the tie's home; step 17: with ties at a shop or ground
export function visitsOn(T, day) {
  T._visits ??= new Map(); if (T._visits.has(day)) return T._visits.get(day);
  if (T._visits.size > 8) T._visits.clear();
  const by = new Map();
  for (const p of T.people) {
    if (!isHere(p)) continue;
    for (const s of dayOf(T, p, day)) {
      const lot = VISITS.has(s.act) && s.chunk?.lot; if (!lot) continue;     // on the plan the place visited is a lot
      let a = by.get(lot); if (!a) by.set(lot, a = []); a.push({ id: p.id, t0: s.t0, t1: s.t1 });
    }
  }
  T._visits.set(day, by); return by;
}
export const insideAt = (T, lot, day, hour) => (visitsOn(T, day).get(lot) || []).filter(v => hour >= v.t0 && hour < v.t1);

// 35 Markets r1 (Life): the sampled households are a few of the homes that shop at a grocer; the rest of its homes
// (market.js catchment) are statistical. They shop as the sampled ones do: the sampled homes' own buying visits under
// way at this quarter hour, town-wide, a home (RATE), times the statistical homes. The fraction left is a seeded draw
// per shop and quarter hour (the same answer every time it is asked). Returns { sample: [visits], more: n }
const Q = 4;                                                                       // quarter hours: the visits' grain
function rate(T, day) {
  T._buyRate ??= new Map(); if (T._buyRate.has(day)) return T._buyRate.get(day);
  if (T._buyRate.size > 8) T._buyRate.clear();
  // one shopper a household (whoever of it is buying), buying only: a call on friends at the shop is not a home's shopping
  const bins = new Float64Array(24 * Q), homes = T._plan?.E?.H?.size || 1, seen = new Map();
  for (const p of T.people) {
    if (!isHere(p) || p.hh == null) continue;
    for (const s of dayOf(T, p, day)) {
      if (s.act !== 'buying' || s.chunk?.lot?.use !== 'grocer') continue;
      for (let b = Math.max(0, Math.floor(s.t0 * Q)); b < Math.min(24 * Q, Math.ceil(s.t1 * Q)); b++) { const k = p.hh * 128 + b; if (!seen.has(k)) { seen.set(k, 1); bins[b]++; } }
    }
  }
  for (let b = 0; b < bins.length; b++) bins[b] /= homes;
  T._buyRate.set(day, bins); return bins;
}
export function crowdAt(T, lot, day, hour) {
  const sample = insideAt(T, lot, day, hour), C = catchment(T, `lot:${Math.round(lot.x)},${Math.round(lot.z)}`);
  const stat = Math.max(0, C.flats - C.sampled), b = Math.min(24 * Q - 1, Math.max(0, Math.floor(hour * Q))), e = stat * rate(T, day)[b];
  const frac = e - Math.floor(e), u = rng(childSeed(hash32(`${Math.round(lot.x)},${Math.round(lot.z)}`), `crowd/${day}/${b}`)).f();
  return { sample, more: Math.floor(e) + (u < frac ? 1 : 0) };
}
