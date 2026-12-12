import { dm } from '../../pow.js';
// Plan 32 step 4: the agents found their meeting grounds (MEET in found.js). Belonging is only measured by the daily
// agents (together.js), so a ward cannot weigh a ground from a formula the way it weighs a clinic: it tries one.
// Each round, every ward that wants one proposes a ground on the free home lot nearest where the ties of its lonely
// people live (each tie weighted by the tie and by how lonely the person is). The town then lives some years with all
// the proposed grounds, and each ward keeps its ground only if the belonging it took off its own people is worth more
// than what it costs them:
//   relief  the fall in felt belonging (L2: deficit², social weight) per sampled adult of the ward, everyone in it: the
//           people who met at the ground and the ties they no longer meet elsewhere because of it (step 16: crediting
//           only those who met there kept grounds that left the ward lonelier as a whole)
//   cost    the lot's rent and the keeper's pay per head of the ward, felt as a rise in each household's money deficit
// Rounds go on until no ward keeps one.
//   meetRounds(E, T, plan, { years }) -> [{ use, lot, ward, year, value }]  (also on plan.founded)
// Step 16 (communication): the same trial for a street phone. A ward puts one up on the street nearest its lonely
// people's homes (weighted by how far they live from their ties: those are the ties a call saves a walk to), lives with
// it, and keeps it only if its people's felt belonging fell by more than the line rent costs them.
//   boothRounds(E, T, plan, { years }) -> [{ x, z, lot, ward, year, value }]  (also on plan.booths)
import { restDays, PHONE } from './together.js';
import { onPlan, homeOf } from './reach.js';
import { MEET, yearlyPrice } from './found.js';
import { purse, gap } from './purse.js';
import { cost } from './laws.js';
import { foundOn, unfound } from '../../world/townplan.js';
import { DRIVE_WEIGHTS } from '../../sim/reward.js';
import { YEAR } from '../../world/events.js';
import { knocksOn } from '../contact.js';
import { ties } from '../../social/graph.js';
import { bitYesterday } from './strays.js';
const ENV = typeof process !== 'undefined' ? process.env : {};   // lab switches (node A/B runs); none in the browser

// a ward's people and its felt belonging in the last year (sampled adults)
function byWard(T, E, R) {
  const W = new Map();
  for (const a of R.A) {
    const H = E.H.get(a.p.hh), w = H?.lot?.ward; if (w == null) continue;
    const o = W.get(w) || W.set(w, { felt: 0, f2: 0, n: 0, A: [] }).get(w), f = (a.fs || 0) / YEAR;
    o.felt += f; o.f2 += f * f; o.n++; o.A.push(a);
  }
  return W;
}
const Z95 = 1.96;
// rounds of trials: each ward proposes a site, the town lives with all of them, each ward keeps its own only if the fall
// in its people's felt belonging beats what it costs them and the run-to-run swing of its sample
function rounds(E, T, plan, { years, seed, propose, stand, drop, price }) {
  const lots = plan.lots, kept = [], run = () => { onPlan(T, E, plan); return restDays(T, { years, from: -(years - 1) * YEAR, seed }); };
  const purses = new Map(); for (const [id, H] of E.H) { const h = T.hh.get(id), p = h && purse(T, h); if (p && H.lot) purses.set(id, { ...p, ward: H.lot.ward }); }
  const pop = new Map(); for (const L of lots) if (L.era <= T.year && L.people > 0) pop.set(L.ward, (pop.get(L.ward) || 0) + L.people);
  let R = run(), before = byWard(T, E, R);
  for (;;) {
    const tries = [];
    for (const [ward, o] of before) { const t = propose(ward, o, R); if (t) tries.push(t); }
    if (!tries.length) break;
    for (const t of tries) stand(t, true);
    R = run(); const after = byWard(T, E, R);
    for (const t of tries) stand(t, false);
    let any = 0;
    for (const t of tries) {
      const b = before.get(t.ward), n = pop.get(t.ward) || 1;
      const a = after.get(t.ward), relief = a ? DRIVE_WEIGHTS.social * (b.felt / b.n - a.felt / a.n) : 0;
      // a ward of a few sampled adults swings from run to run by itself: the fall counts only past that swing, the
      // standard error of the difference of the two means at the usual 95% bar (Z95)
      const v = o => Math.max(0, o.f2 / o.n - (o.felt / o.n) ** 2) / o.n, se = a ? DRIVE_WEIGHTS.social * Math.sqrt(v(b) + v(a)) : 0;
      const perHead = price / n, who = [...purses.values()].filter(p => p.ward === t.ward);
      const ppl = who.reduce((s, p) => s + p.n, 0) || 1;
      const pay = who.reduce((s, p) => s + p.n * (cost(gap(p.have - perHead * p.n, p.need)) - cost(gap(p.have, p.need))), 0) / ppl;
      const value = relief - pay - Z95 * se; if (ENV.MEET_DEBUG) console.error(`${seed} ward ${t.ward} lot ${t.lot}: relief ${relief.toFixed(4)} pay ${pay.toFixed(5)} se ${se.toFixed(4)} (before ${(b.felt / b.n).toFixed(3)}, n ${b.n})`);
      if (value > 0) { t.year = T.year; t.value = +value.toFixed(4); stand(t, true); kept.push(t); any++; } else drop(t);
    }
    if (!any) break;
    R = run(); before = byWard(T, E, R);
  }
  onPlan(T, E, plan);
  return kept;
}
const lived = E => new Set([...E.H.values()].filter(H => H.lot).map(H => `${H.lot.x},${H.lot.z}`));
// the lot of the ward nearest a weighted set of points
function nearestLot(lots, ward, pts, ok) {
  let lot = -1, bd = Infinity;
  lots.forEach((L, i) => { if (L.ward !== ward || !ok(L)) return; const d = pts.reduce((s, [x, z, w]) => s + w * dm.hypot(L.x - x, L.z - z), 0); if (d < bd) { bd = d; lot = i; } });
  return lot;
}

export function meetRounds(E, T, plan, { years = 5, seed = 'meet' } = {}) {
  plan.founded ||= [];
  const lots = plan.lots, home = lived(E);
  return rounds(E, T, plan, { years, seed, price: yearlyPrice(MEET),
    propose(ward, o, R) {                                  // where the ties of the ward's lonely people live
      const pts = [];
      for (const a of o.A) { const b = Math.min(1, a.belong); if (!b) continue; for (const [j, w] of a.link) { const h = homeOf(T, R.A[j].p); if (h) pts.push([h.x, h.z, w * b]); } }
      if (!pts.length) return null;
      const lot = nearestLot(lots, ward, pts, L => L.use === 'home' && L.era <= T.year && !home.has(`${L.x},${L.z}`));
      if (lot < 0) return null; foundOn(lots[lot], MEET.use); return { use: MEET.use, lot, ward };
    },
    stand(t, on) { if (on) plan.founded.push(t); else plan.founded.splice(plan.founded.indexOf(t), 1); },
    drop(t) { unfound(lots[t.lot]); },
  });
}

export function boothRounds(E, T, plan, { years = 5, seed = 'booth' } = {}) {
  plan.booths ||= [];
  const lots = plan.lots, has = new Set(plan.booths.map(q => q.ward));
  return rounds(E, T, plan, { years, seed, price: PHONE.upkeep,
    propose(ward, o) {                                     // the lonely people's own homes, weighted by the walk to their ties
      if (has.has(ward)) return null;
      const pts = [];
      for (const a of o.A) { const b = Math.min(1, a.belong); if (!b || !a.ties?.length) continue; const h = homeOf(T, a.p); if (!h) continue;
        pts.push([h.x, h.z, b * a.ties.reduce((s, t) => s + t.w * t.trip, 0)]); }
      if (!pts.length) return null;
      const lot = nearestLot(lots, ward, pts, L => L.era <= T.year && L.people > 0);
      if (lot < 0) return null; has.add(ward); return { x: lots[lot].x, z: lots[lot].z, lot, ward };
    },
    stand(t, on) { if (on) plan.booths.push(t); else plan.booths.splice(plan.booths.indexOf(t), 1); },
    drop(t) { has.delete(t.ward); },
  });
}

// 35 A (shared -> physics): someone close to them (a sibling's tie or closer, social/graph.js) from another home was
// knocked down yesterday (contact.js): they go round that evening (social/day.js lays the walk and the visit)
// or bitten by a street dog yesterday (strays.js bitYesterday): the same call. -> { q, why } or null
export function visitOn(T, p, day) {
  if (T._ties?.year !== T.year) T._ties = { year: T.year, G: ties(T) };
  const mine = T._ties.G.get(p.id); if (!mine) return null;
  const close = i => i !== p.id && (mine.get(i) || 0) >= 0.6 && T.people[i] && T.people[i].hh !== p.hh;
  const k = knocksOn(T, day - 1), id = k?.who.find(close);
  if (id != null) return { q: T.people[id], why: 'knocked down yesterday' };
  for (const [i] of mine) if (close(i) && bitYesterday(T, i, day)) return { q: T.people[i], why: 'bitten by a dog yesterday' };
  return null;
}
