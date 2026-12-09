// START_HERE steps 4-5: who is inside a shop or clinic the agents opened, at an hour. Nobody is written in: the people inside are
// the agents whose own day (social/day.js dayOf) has them buying at that shop then. Their day comes from what they chose
// in the sim (together.js: who went out that day, who worked how long), so a shop is busy when its buyers are free and
// empty when they are asleep.
//   visitsOn(T, day)            -> Map(lot -> [{ id, t0, t1 }])   every buying visit that day, by the plan lot visited
//   insideAt(T, lot, day, hour) -> the visits under way at that hour
import { dayOf } from '../../social/day.js';
import { isHere } from '../../social/town.js';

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
