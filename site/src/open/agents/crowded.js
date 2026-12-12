import { dm } from '../../pow.js';
// Plan 31 T4, the crowded shape (L5): leaving when everyone leaves costs more. No rush-hour table: each commuter picks
// a departure slot each morning by what they expect it to cost (L3), and learns each slot's delay only from the trips
// they actually made (L4, L6). The road is Vickrey's bottleneck (1969): a point queue that serves `capacity` vehicles
// an hour. What the rush looks like (how early it starts, how peaked it is) is whatever the commuters settle on.
//   cost of a trip = alpha * (free time + queue delay) + beta * minutes early + gamma * minutes late
//   commute(agents, { capacity, days, slotMin, from, to, weights, seed }) -> { departures per slot, delay per slot,
//     peakOverMean, span, meanDelay, slotMin, from }
//   agent { want: hour they must be there, free: free-flow hours, felt?: their own scale on alpha (mind), traits? }
import { rngFor } from '../../sim/rng.js';
import { choose, learn } from './laws.js';
import { isPlan, homeOf, workplaceOf } from './reach.js';
import { isHere } from '../../social/town.js';
import { commuteOf } from '../../social/travel.js';
import { DAY } from '../../social/day.js';
import { rng, childSeed } from '../../world/seed.js';
import { lanes } from '../../world/roadspec.js';

// [lit] Small 1982 (scheduling of consumer activities, work trips): the cost of an hour early is ~0.61 of an hour in
// the car, an hour late ~2.4 of it. Vickrey's equilibrium needs beta < alpha < ... which these satisfy.
export const SCHED = { alpha: 1, beta: 0.61, gamma: 2.4 };
// L4 rate and L3 noise from the person, the same mapping as together.js (a steady open mind learns faster, a nervous
// one is noisier); noise is in hours of felt cost
const rateOf = t => 0.05 + 0.1 * (t.O ?? 0.5);
const tempOf = t => 0.02 + 0.06 * (t.N ?? 0.5);

export function commute(agents, { capacity = 1800, days = 200, slotMin = 5, from = 5, to = 11, weights = SCHED, seed = 'crowd', keep = 20 } = {}) {
  const dt = slotMin / 60, n = Math.round((to - from) / dt), r = rngFor(seed, 0), perSlot = capacity * dt;
  const A = agents.map(a => ({
    ...a, E: new Float32Array(n),                                             // expected queue delay per slot, hours; starts at "the road is free"
    rate: rateOf(a.traits || {}), temp: tempOf(a.traits || {}), felt: a.felt ?? 1,
  }));
  const dep = new Float64Array(n), del = new Float64Array(n), pick = new Int32Array(A.length), vals = new Float64Array(n);
  for (let d = 0; d < days; d++) {
    const count = new Float64Array(n);
    for (let i = 0; i < A.length; i++) {
      const a = A[i], al = weights.alpha * a.felt;
      for (let k = 0; k < n; k++) {
        const t = from + (k + 0.5) * dt, arr = t + a.free + a.E[k];
        vals[k] = -(al * (a.free + a.E[k]) + weights.beta * Math.max(0, a.want - arr) + weights.gamma * Math.max(0, arr - a.want));
      }
      pick[i] = choose(vals, a.temp, r.next()); count[pick[i]]++;
    }
    // the bottleneck: a queue that drains perSlot vehicles a slot; a slot's delay is the queue ahead plus half its own
    const delay = new Float64Array(n); let Q = 0;
    for (let k = 0; k < n; k++) { delay[k] = (Q + count[k] / 2) / capacity; Q = Math.max(0, Q + count[k] - perSlot); }
    for (let i = 0; i < A.length; i++) learn([A[i].E], [pick[i]], delay[pick[i]], A[i].rate);
    if (d >= days - keep) for (let k = 0; k < n; k++) { dep[k] += count[k] / keep; del[k] += delay[k] / keep; }
  }
  // the rush: peak departure rate over the mean rate across the span holding the middle 90% of departures
  const N = A.length; let c = 0, lo = 0, hi = n - 1;
  for (let k = 0; k < n; k++) { c += dep[k]; if (c < 0.05 * N) lo = k + 1; if (c <= 0.95 * N) hi = k + 1; }
  hi = Math.min(n - 1, hi);
  const span = (hi - lo + 1) * dt, mean = 0.9 * N / span, peak = Math.max(...dep) / dt;
  const meanDelay = dep.reduce((s, x, k) => s + x * del[k], 0) / N;
  return { dep: [...dep], delay: [...del], pick: [...pick], peakOverMean: peak / mean, span, meanDelay, slotMin, from };   // pick: each one's slot on the last day
}

// Vickrey's equilibrium for identical commuters: the early side leaves at capacity * alpha / (alpha - beta), so the
// peak over the mean rate is alpha / (alpha - beta) and the rush lasts N / capacity hours
export const vickrey = (w = SCHED, N = 0, capacity = 1800) => ({ peakOverMean: w.alpha / (w.alpha - w.beta), span: N / capacity });

// ---- 35 B, T4.2: the town's own morning rush. The sim's people are a sample of the plan's (gameOnPlan seats a
// household file on the plan's lots; the ledger scales the same way), so each commuter who rides to a job in the city
// stands for `scale` of the plan's people. They leave town by the way out nearest home (the radials' outer ends and
// the coast highway), and each way out is a bottleneck of its lanes at saturation flow. Each commuter's start is
// their employer's, drawn once (day.js DAY.workStart); when they leave is learned by commute() above, at their way out.
//   townRush(T) -> Map personId -> { want, leave, free, delay, exit } (cached per year), or null off the plan
//   rushOf(T, p) -> that person's entry, or null (walkers, in-town jobs and bus riders do not queue at a way out)
// [lit] a lane at saturation flow: ~1800 passenger-car units an hour (HCM 2010); a two-wheeler or a cycle is 0.5 of a
// car on an urban road (IRC:106-1990). A bus rider rides someone else's vehicle: not counted here
export const LANE = { pcuH: 1800 };
export const PCU = { two: 0.5, cycle: 0.5, car: 1 };
export function townRush(T) {
  if (!isPlan(T)) return null;
  const W = T._plan; if (W.rush?.year === T.year) return W.rush.by;
  const plan = W.plan, here = T.people.filter(isHere), lotPeople = plan.lots.reduce((s, L) => s + (L.people || 0), 0);
  const scale = here.length ? lotPeople / here.length : 1;
  // the ways out: each radial's outer end (one way out, its lanes outbound) and the highway (two ways, each end)
  const exits = [];
  for (const R of plan.roads) {
    if (R.kind === 'radial') { const a = R.pts[0], b = R.pts[R.pts.length - 1], o = dm.hypot(a[0], a[1]) > dm.hypot(b[0], b[1]) ? a : b; exits.push({ x: o[0], z: o[1], lanes: lanes(R).length, k: exits.length }); }
    if (R.kind === 'highway') for (const o of [R.pts[0], R.pts[R.pts.length - 1]]) exits.push({ x: o[0], z: o[1], lanes: lanes(R).length, k: exits.length });
  }
  const by = new Map(), groups = new Map();
  for (const p of here) {
    const mode = p.mode || 'walk'; if (!PCU[mode]) continue;
    const wp = workplaceOf(T, p); if (wp) continue;                     // a job in town: no way out to queue at
    const free = commuteOf(T, p), home = homeOf(T, p); if (!free || !home) continue;
    let ex = null, bd = Infinity; for (const e of exits) { const d = dm.hypot(e.x - home.x, e.z - home.z); if (d < bd) { bd = d; ex = e; } }
    if (!ex) continue;
    const want = DAY.workStart[0] + rng(childSeed(T.seed, `start/${p.id}`)).f() * (DAY.workStart[1] - DAY.workStart[0]);
    const a = { id: p.id, want, free, traits: p.traits, pcu: PCU[mode] };
    (groups.get(ex) || groups.set(ex, []).get(ex)).push(a);
  }
  for (const [ex, A] of groups) {
    // in the sample's units: a commuter is scale x pcu car units, so the way out serves lanes x pcuH / (scale x pcu)
    const pcu = A.reduce((s, a) => s + a.pcu, 0) / A.length, cap = ex.lanes * LANE.pcuH / (scale * pcu);
    const out = commute(A, { capacity: cap, days: 200, from: 5, to: 11, seed: `rush/${T.seed}/${T.year}/${ex.k}` });
    A.forEach((a, i) => { const k = out.pick[i], t = out.from + (k + 0.5) * out.slotMin / 60; by.set(a.id, { want: a.want, leave: t, free: a.free, delay: out.delay[k], exit: ex.k }); });
  }
  W.rush = { year: T.year, by }; return by;
}
export const rushOf = (T, p) => townRush(T)?.get(p.id) ?? null;
