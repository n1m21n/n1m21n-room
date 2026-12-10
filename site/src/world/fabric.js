// 35 A · buildings: the home a household lives in, as the people in it meet it: its rooms, its floor and the stairs up,
// its ground floor in a downpour, its wear, its doorstep, and the neighbours under the same roof. Each is a line the
// person card can show (main.js), and each reads the system it comes from:
//   society    how many live in it (social/town.js)                              -> roomsOf, crowdSeen (temper.js)
//   body       how fast the one climbing walks (gait.js): the old feel the flights -> stairsSeen
//   physics    a wet stair holds a foot less well (contact.js gripFor)           -> stairsSeen
//   politics   the ward's drains are cleared on its rate (council.js fundedShare): a ground floor floods when short
//   money      a flat past its first thirty years needs work a household short of its year cannot pay (purse.js)
//   animals    a street dog lies up at the gate (strays.js)
//   shared     the neighbours on the same lot they count as their own (social/graph.js ties)
import { BANDS } from './townplan.js';
import { rainOn } from './sky.js';
import { YEAR } from './events.js';
import { isHere, ageOf } from '../social/town.js';
import { gaitOf } from '../open/agents/gait.js';
import { gripFor } from '../open/contact.js';
import { fundedShare } from '../open/agents/council.js';
import { purse, gap } from '../open/agents/purse.js';
import { strays } from '../open/agents/strays.js';
import { ties } from '../social/graph.js';

// rooms: a flat's lived-in floor (share of its area) over the least habitable room ([lit] National Building Code 2016,
// Part 3: 9.5 m2). Over ROOMS.over to a room they feel it: a felt mark, below UN-Habitat's more-than-three (severe),
// which no household of this town reaches (the most is six in a two-room core flat)
export const ROOMS = { m2: 9.5, share: 0.6, over: 2 };
const lotOf = (T, h) => T._plan?.E.H.get(h.id)?.lot || null;
export function roomsOf(T, h) {
  const L = lotOf(T, h), b = L && BANDS[L.band]; if (!b || !b.flat) return 0;
  return Math.max(1, Math.floor(b.flat * ROOMS.share / ROOMS.m2));
}
const hereIn = (T, h) => [...h.members].map(i => T.people[i]).filter(p => p && isHere(p));
// the floor a household lives on: the lot's own storeys (or its band's middle), the home's place among them by its id
export function floorOf(T, h) {
  const L = lotOf(T, h), b = L && BANDS[L.band]; if (!L) return null;
  const n = L.floors || (b ? Math.round((b.floors[0] + b.floors[1]) / 2) : 1);
  return ((Math.imul(h.id + 1, 2654435761) >>> 0) % Math.max(1, n));
}
// [lit] slow: comfortable gait under 1 m/s is the clinical mark of a frail walker (Studenski et al. 2011, JAMA 305:50,
// gait speed and survival); grip: under this share of dry grip a wet tread is felt as slippery [est]
export const STAIRS = { slow: 1.0, grip: 0.8 };
export function stairsSeen(T, p, day) {
  const h = T.hh?.get(p.hh), f = h && floorOf(T, h); if (!f) return null;
  const slow = gaitOf(ageOf(T, p), p.sex) < STAIRS.slow;
  const wet = gripFor(rainOn(T.seed, T.year, ((day % YEAR) + YEAR) % YEAR)) < STAIRS.grip;
  if (!slow && !wet) return null;
  const up = `${f} flight${f > 1 ? 's' : ''} up`;
  return slow && wet ? `${up}, and the stairs are wet today` : slow ? `${up}: the stairs are hard now` : `${up} on wet stairs today`;
}
// a ground floor takes water in a downpour when the ward's drains are blocked: the heavier the rain, the less a short
// rate it takes [est] DAMP.rain: the rain at which an unkept drain (no rate came in) backs up; a fully kept one only in
// the heaviest (the sky's top, 1)
export const DAMP = { rain: 0.5 };
export function dampSeen(T, p, day) {
  const h = T.hh?.get(p.hh), L = h && lotOf(T, h); if (!L || floorOf(T, h) !== 0) return null;
  const r = rainOn(T.seed, T.year, ((day % YEAR) + YEAR) % YEAR);
  return r > 0 && r >= DAMP.rain + (1 - DAMP.rain) * fundedShare(T, L.ward) ? 'water in at the ground floor: the drains are blocked' : null;
}
// [est] a building's first major repairs (roof, plumbing, plaster) fall due at about thirty years
export const WEAR = { years: 30 };
export function wornSeen(T, p) {
  const h = T.hh?.get(p.hh), L = h && lotOf(T, h); if (!L || T.year - (L.era || T.year) < WEAR.years) return null;
  const P = purse(T, h); return P && gap(P.have, P.need) > 0 ? `the flat is ${T.year - L.era} years old and needs work we can't pay for` : null;
}
// a dog lying up within a few steps of the lot's front (strays.js places each round its site)
export const GATE = 8;
export function dogAtGate(T, p) {
  const h = T.hh?.get(p.hh), L = h && lotOf(T, h); if (!L) return null;
  return strays(T).some(g => Math.hypot(g.x - L.x, g.z - L.z) < GATE) ? 'a street dog sleeps at our gate' : null;
}
// neighbours: people of other homes close by with a tie of their own (a cousin or closer by blood, or met)
// close by: within a lot or two of home (lived-in lots sit ~23 m apart, centre to centre, on the plan) [est]
export const NEAR_HOME = { m: 40 };
export function neighboursOf(T, p) {
  const h = T.hh?.get(p.hh), L = h && lotOf(T, h); if (!L) return 0;
  if (T._ties?.year !== T.year) T._ties = { year: T.year, G: ties(T) };
  const mine = T._ties.G.get(p.id); if (!mine) return 0;
  let n = 0; for (const [id, w] of mine) { const q = T.people[id]; if (!q || q.hh === p.hh || w <= 0) continue; const M = T._plan.E.H.get(q.hh)?.lot; if (M && Math.hypot(M.x - L.x, M.z - L.z) < NEAR_HOME.m) n++; }
  return n;
}
export const crowdOf = (T, h) => { const rooms = roomsOf(T, h); return rooms ? { n: hereIn(T, h).length, rooms } : null; };
// 35 A (money -> buildings): a household that owns a flat past its first WEAR.years puts by for its repairs each year,
// FIX.m2 a square metre of it [est] (purse.js adds it to the year's need)
export const FIX = { m2: 20 };
export function upkeepOf(T, h) {
  const L = lotOf(T, h), b = L && BANDS[L.band]; if (!h?.owns || !b?.flat || T.year - (L.era ?? T.year) < WEAR.years) return 0;
  return b.flat * FIX.m2;
}
