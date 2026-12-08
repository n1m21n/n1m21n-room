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
  return { dep: [...dep], delay: [...del], peakOverMean: peak / mean, span, meanDelay, slotMin, from };
}

// Vickrey's equilibrium for identical commuters: the early side leaves at capacity * alpha / (alpha - beta), so the
// peak over the mean rate is alpha / (alpha - beta) and the rush lasts N / capacity hours
export const vickrey = (w = SCHED, N = 0, capacity = 1800) => ({ peakOverMean: w.alpha / (w.alpha - w.beta), span: N / capacity });
