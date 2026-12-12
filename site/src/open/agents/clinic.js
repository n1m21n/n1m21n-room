import { pw } from '../../pow.js';
// START_HERE step 5: a clinic's patients are agents. Nobody is sent to the doctor: people fall ill at the rate their
// ward's disease runs at (city_services.js, the sim's own prevalence), and each sick day the person (or, for a child, a
// grown-up of the household) weighs what care is worth (the sick days it saves) against the walk there and back with a
// body that is ill. Whoever finds it worth it goes, on a day the clinic they would walk to is open.
//   sickOn(T, id, day)        -> true while ill (null off the plan or for someone with no lot)
//   seesDoctorOn(T, id, day)  -> true on the day they go
//   clinicOf(T, p)            -> the clinic they would walk to (the nearest one the agents opened), or null
import { isHere, householdOf } from '../../social/town.js';
import { YEAR } from '../../world/events.js';
import { rngFor } from '../../sim/rng.js';
import { DRIVE_WEIGHTS } from '../../sim/reward.js';
import { cost, pickFirst, strainAfter, strainDeficit, BODY } from './laws.js';
import { isPlan, homeOf, nearestPlace, walkHoursOf } from './reach.js';
import { placeOf } from './known.js';
import { stateAt, simMinOf } from '../../world/hours.js';
import { KINDS, yearlyPrice } from './found.js';
import { purse, gap, shortCost } from './purse.js';
import { rainOn } from '../../world/sky.js';
import { strays } from './strays.js';
import { fundedShare } from './council.js';
import { swing } from '../../settings.js';
import { crowdOf } from '../../world/fabric.js';
import { roadNames } from '../../world/streetsigns.js';
import { lineD } from '../../world/townplan.js';
import { ties } from '../../social/graph.js';

// an acute illness (fever, a stomach bug, a cough) runs 3-7 days (WHO: acute diarrhoea and colds resolve within a
// week); care shortens it by a quarter (WHO/UNICEF 2004 joint statement: zinc + ORS shortens an episode ~25%)
export const SICK = { days: [3, 7], treated: 0.75 };
// 35 A (body -> nature): falling ill follows the rain. Stomach and fever illness run higher in the week after rain
// (standing water, fouled wells and drains): [lit, approximate] ~1.3x the risk in the week after a rainy day (Carlton et
// al. 2014, Int J Epidemiol, heavy rain and diarrhoea; Levy et al. 2016, Environ Sci Technol, review). The ward's yearly
// prevalence is kept: the onset rate is scaled by the day's weight over the year's mean weight
export const RAIN_SICK = { rr: 1.3, days: 7 };
// 35 A (body -> politics): the rain's excess risk grows where the ward's drains go uncleared: at a funded share f the excess
// is (2 - f) of the full rate's (fundedShare, council.js). (body -> play): the rain's hold follows the climate slider
export function wetWeight(T, f = 1) {
  const key = Math.round(Math.max(0, Math.min(1, f)) * 20) / 20;
  if (T._wetW?.year !== T.year) T._wetW = { year: T.year, m: new Map() };
  if (T._wetW.m.has(key)) return T._wetW.m.get(key);
  const rr = 1 + Math.max(0, swing('climate', RAIN_SICK.rr, 1) - 1) * (2 - key);
  const w = new Float64Array(YEAR); let last = -Infinity, s = 0;
  for (let d = 0; d < YEAR; d++) { if (rainOn(T.seed, T.year, d) > 0) last = d; w[d] = d - last < RAIN_SICK.days ? rr : 1; s += w[d]; }
  for (let d = 0; d < YEAR; d++) w[d] *= YEAR / s;
  T._wetW.m.set(key, w); return w;
}
// 35 A (body -> buildings): illness passes more in a crowded home. [lit] WHO Housing and Health Guidelines (2018), ch. 3:
// household crowding raises the risk of respiratory and stomach infections. Onset scales by (people per room)^k, set
// against the ward's mean so the ward keeps its prevalence [est k]
export const CROWD_SICK = { k: 0.5 };
// a clinic's two sittings (hours.js clinic: 10-13 and 18-21): someone ill goes to the first one open that day (the sooner
// seen, the more of the illness care takes off; they stay home that day)
export const SITTINGS = [[10, 13], [18, 21]];

const tempOf = t => 0.05 + 0.15 * (t?.N ?? 0.5);                       // the same morning noise as together.js
// 35 B rule 7: the nearest clinic the household knows of (known.js), not the nearest on the map
export const clinicOf = (T, p) => placeOf(T, 'clinic', p)?.place ?? null;
// the sitting open on a day at a clinic (the first one), or null if it is shut all day
export function sittingOn(T, c, day) {
  const f = { type: 'clinic', name: 'clinic', x: c.x, z: c.z };
  for (const s of SITTINGS) if (stateAt(f, simMinOf(T.year, ((day % YEAR) + YEAR) % YEAR, (s[0] + s[1]) / 2)).open) return s;
  return null;
}
// being ill is a deficit of the body (1 = fully ill, the census's own sick measure); the walk is paid by a body at its
// limit (no slack while ill): the trip's strain on top of a full week's
const ill = DRIVE_WEIGHTS.energy * cost(1);
const walkCost = h => DRIVE_WEIGHTS.energy * (cost(strainDeficit(strainAfter(BODY.weekHours, h))) - cost(strainDeficit(strainAfter(BODY.weekHours, 0))));

// step 9 (31 T5, exchange): the clinic is paid by the visit. Its fee is what keeps it open, its year's rent and its
// doctor's pay (found.js yearlyPrice), over the visits it gets in a year: the people it serves (its ward's people over
// the ward's clinics) times the illnesses each has a year (the ward's disease over the mean illness) times the share of
// the ill who come. That share is the patients' answer to the fee, so the two sides settle together (L5): the year is
// run at a fee, the share who came sets the next fee, until the fee stops moving
let CLINIC;   // read on first use: found.js may still be loading (it imports paper.js, which reads this file)
export const SETTLE = { rounds: 8, tol: 0.01 };                         // tool: a fixed-point search, not behaviour
export function townSick(T) {
  CLINIC ||= KINDS.find(k => k.use === 'clinic');
  if (!isPlan(T)) return null;
  if (T._sick?.year === T.year) return T._sick;
  let u = 1, S = null;
  for (let k = 0; k < SETTLE.rounds; k++) { S = sickYear(T, u); if (Math.abs(S.uptake - u) < SETTLE.tol) break; u = Math.max(SETTLE.tol, S.uptake); }
  return (T._sick = S);
}
function sickYear(T, uptake) {
  const W = T._plan, E = W.E, wards = E.services?.wards || [], plan = W.plan;
  const byN = new Map(plan.wards.map((w, i) => [w.n, wards[i]])), mean = wards.reduce((s, w) => s + w.disease * w.pop, 0) / Math.max(1, wards.reduce((s, w) => s + w.pop, 0));
  const L = (SICK.days[0] + SICK.days[1]) / 2, nClin = new Map(); for (const Lt of plan.lots) if (Lt.use === 'clinic') nClin.set(Lt.ward, (nClin.get(Lt.ward) || 0) + 1);
  const fees = new Map(), feeOf = c => { if (!fees.has(c)) { const w = byN.get(c.lot?.ward), served = (w?.pop || 0) / (nClin.get(c.lot?.ward) || 1), visits = served * ((w?.disease ?? mean) * YEAR / L) * uptake; fees.set(c, visits > 0 ? yearlyPrice(CLINIC) / visits : Infinity); } return fees.get(c); };
  const spent = new Map(), purses = new Map(), purseOf = h => { if (!purses.has(h.id)) purses.set(h.id, purse(T, h)); return purses.get(h.id); };
  // what paying the fee costs the household: the rise in its money deficit for the year (the census's money want, felt
  // by everyone in it), after what it has already paid the clinic this year
  const feeCost = (h, fee) => (h ? shortCost(purseOf(h), fee, spent.get(h.id) || 0) : 0);   // 35 A: purse.js shortCost (money -> mind)
  const r = rngFor('sick', T.seed), at = new Map();
  // crowding's weight per home, and its mean per ward (CROWD_SICK)
  const cw = new Map(), wardW = new Map();
  for (const p of T.people) {
    if (!isHere(p)) continue; const H = E.H.get(p.hh); if (!H?.lot) continue;
    if (!cw.has(p.hh)) { const h = T.hh.get(p.hh), c = h && crowdOf(T, h); cw.set(p.hh, c && c.rooms ? pw(Math.max(1, c.n) / c.rooms, CROWD_SICK.k) : 1); }
    const s = wardW.get(H.lot.ward) || [0, 0]; s[0] += cw.get(p.hh); s[1]++; wardW.set(H.lot.ward, s);
  }
  let ep = 0, went = 0, ill0 = 0, paid = 0;
  for (const p of T.people) {
    if (!isHere(p)) continue;
    const H = E.H.get(p.hh); if (!H?.lot) continue;
    const prev = byN.get(H.lot.ward)?.disease ?? mean, c = clinicOf(T, p), trip = c ? 2 * (walkHoursOf(T, p, homeOf(T, p), c) ?? Infinity) : Infinity;   // at their own pace (gait.js)
    // who weighs the visit: the person, or for a child a grown-up of the household
    const h = householdOf(T, p), chooser = T.year - p.born >= 15 ? p : h && [...h.members].map(i => T.people[i]).find(q => q !== p && isHere(q) && T.year - q.born >= 15);
    const k = new Uint8Array(YEAR), fee = c ? feeOf(c) : Infinity, wetW = wetWeight(T, fundedShare(T, H.lot.ward)), ws = wardW.get(H.lot.ward), crowd = ws ? cw.get(p.hh) / (ws[0] / ws[1]) : 1;
    for (let d = 0; d < YEAR; d++) {
      if (!(r.next() < prev / L * wetW[d] * crowd)) continue;                // onsets keep the ward's prevalence: rate = prevalence / mean length, by the rain (wetWeight)
      const len = Math.round(SICK.days[0] + r.next() * (SICK.days[1] - SICK.days[0])); ep++; if (chooser && isFinite(trip)) ill0++;
      let seen = false;
      for (let j = 0; j < len && d + j < YEAR; j++) {
        k[d + j] |= 1;
        if (seen || !chooser || !isFinite(trip) || !sittingOn(T, c, d + j)) continue;
        const saved = (len - j) * (1 - SICK.treated);                  // the sick days care would take off what is left
        if (pickFirst(saved * ill - walkCost(trip) - feeCost(h, fee), tempOf(chooser.traits), r.next())) { k[d + j] |= 2; seen = true; went++; paid += fee; if (h) spent.set(h.id, (spent.get(h.id) || 0) + fee); }
      }
      d += len - 1;
    }
    at.set(p.id, k);
  }
  const fs = [...fees.values()].filter(isFinite);
  return { year: T.year, at, episodes: ep, visits: went, uptake: ill0 ? went / ill0 : 0, fee: fs.length ? fs.reduce((s, x) => s + x, 0) / fs.length : 0, paid };
}
const bit = (T, id, day, b) => { const k = townSick(T)?.at.get(id); return k ? !!(k[((day % YEAR) + YEAR) % YEAR] & b) : null; };
export const sickOn = (T, id, day) => bit(T, id, day, 1);
export const seesDoctorOn = (T, id, day) => bit(T, id, day, 2);
// 35 A (money -> body): the days a person was down sick in the last worked year, read only from what was already worked
// (never works it: the year's sickness weighs the fee against the purse, so the purse must not ask for it)
export function sickDaysKnown(T, id) {
  const S = T._sick; if (!S) return 0;
  if (!S.days) { S.days = new Map(); for (const [pid, k] of S.at) { let n = 0; for (let d = 0; d < k.length; d++) n += k[d] & 1; if (n) S.days.set(pid, n); } }
  return S.days.get(id) || 0;
}

// 35 A (body -> animals): bitten by a street dog. [lit] Sudarshan et al. 2007 (Int J Infect Dis, the national rabies
// survey): ~17.4 million bites a year from ~25 million dogs, ~0.7 bites per dog a year. Here the ward's own dogs (strays.js)
// over the ward's people: more dogs, more bites. Everyone bitten goes for the vaccine course; [lit] WHO Essen schedule,
// doses on days 0, 3, 7, 14 and 28 (WHO 2018 position paper), each a trip to the clinic on its sitting day.
//   bites(T) -> Map id -> first-dose day (this year);  bittenOn(T, id, day) -> a dose day today (null off the plan)
export const BITE = { perDog: 0.7, doses: [0, 3, 7, 14, 28] };
export function bites(T) {
  if (!isPlan(T)) return null;
  if (T._bites?.year === T.year) return T._bites.m;
  const plan = T._plan.plan, pop = new Map(), dogs = new Map(), m = new Map();
  for (const L of plan.lots) if (L.era <= T.year && L.people > 0) pop.set(L.ward, (pop.get(L.ward) || 0) + L.people);
  for (const d of strays(T)) dogs.set(d.ward, (dogs.get(d.ward) || 0) + 1);
  const r = rngFor('bite', T.seed, T.year);
  for (const p of T.people) {
    if (!isHere(p)) continue; const ward = T._plan.E.H.get(p.hh)?.lot?.ward; if (ward == null || !pop.get(ward)) continue;
    const q = BITE.perDog * (dogs.get(ward) || 0) / pop.get(ward);   // a year's chance
    if (r.next() < q) m.set(p.id, Math.floor(r.next() * YEAR));
  }
  T._bites = { year: T.year, m }; return m;
}
export function bittenOn(T, id, day) {
  const B = bites(T); if (!B) return null; const d0 = B.get(id); if (d0 == null) return false;
  const d = ((day % YEAR) + YEAR) % YEAR; return BITE.doses.includes(d - d0);
}

// 35 A (body -> shared): the close ties (a sibling's tie or closer, social/graph.js) who call on someone down sick today,
// from other homes and well themselves; the person card counts them
export function callersOn(T, id, day) {
  const p = T.people[id]; if (!p || !sickOn(T, id, day)) return 0;
  if (T._ties?.year !== T.year) T._ties = { year: T.year, G: ties(T) };
  let n = 0; for (const [j, w] of T._ties.G.get(id) || []) { const q = T.people[j]; if (w >= 0.6 && q && q.hh !== p.hh && isHere(q) && !sickOn(T, j, day)) n++; }
  return n;
}
// 35 A (body -> media): the street the clinic stands on, by the street signs' names: the card says where it is
export function clinicStreet(T, c) {
  const plan = T._plan?.plan; if (!plan || !c) return null;
  const names = (plan._names ||= roadNames(plan.roads)); let best = -1, bd = Infinity;
  plan.roads.forEach((R, i) => { const d = lineD(c.x, c.z, R.pts); if (d < bd) { bd = d; best = i; } });
  return best >= 0 ? names[best]?.en ?? null : null;
}
