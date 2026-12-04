// Street traffic, the kernel shape: a kit of driver parameters, seeded per driver, one pure step.
//   IDM (Treiber, Hennecke & Helbing 2000): dv/dt = a [1 - (v/v0)^4 - (s*/s)^2],  s* = s0 + vT + v dv / (2 sqrt(ab))
//   Signals at a mid-block zebra: a two-phase pelican crossing, cycle from Webster (1958) C0 = (1.5 Lost + 5) / (1 - Y)
// Cars on one lane run on a ring (the chunk's street wraps round), so the frontmost follows the rearmost.
import { rng, childSeed } from './seed.js';

// [lit] urban IDM ranges (Treiber & Kesting, Traffic Flow Dynamics, table 11.2), per driver; two-wheelers keep less gap
export const DRIVER = {
  car: { v0: [8.5, 13], T: [1.0, 1.8], a: [1.0, 1.6], b: [1.5, 2.2], s0: [1.5, 2.5] },
  two: { v0: [8, 12], T: [0.7, 1.2], a: [1.4, 2.2], b: [2.0, 3.0], s0: [0.8, 1.4] },
};
export function driverOf(seed, ride, wet = false) {
  const K = DRIVER[ride === 'car' ? 'car' : 'two'], r = rng(childSeed(seed, 'driver')), d = {};
  for (const k in K) d[k] = r.range(...K[k]);
  if (wet) { d.v0 *= 0.82; d.T *= 1.3; d.a *= 0.85; }                    // [lit] rain: lower speeds, longer headways
  return d;
}
export function idm(d, v, gap, dv) {
  const s = Math.max(0.1, gap), ss = d.s0 + Math.max(0, v * d.T + v * dv / (2 * Math.sqrt(d.a * d.b)));
  return d.a * (1 - (v / d.v0) ** 4 - (ss / s) ** 2);
}

// [lit] Webster: lost time per phase ~4 s, flow ratio y = q / s (saturation flow ~1800 veh/h/lane); the walk phase
// must let a walker cross at 1.2 m/s plus a 2 s start
export function signalFor(seed, road, flow = 300) {
  const r = rng(childSeed(seed, 'signal')), Y = Math.min(0.7, flow / 1800), lost = 2 * 4;
  const walk = Math.max(7, road / 1.2 + 2), C = Math.min(90, Math.max(walk + 3 + 2 * 2 + 20, (1.5 * lost + 5) / (1 - Y)));   // [lit] vehicle green at least ~20 s
  return { C, walk, amber: 3, clear: 2, green: C - walk - 3 - 2 * 2, offset: r.range(0, C) };
}
// phase at time t: 'go' (cars), 'amber', 'clear' (all red), 'walk' (people), 'clear'
export function phaseOf(sig, t) {
  const u = (t + sig.offset) % sig.C;
  if (u < sig.green) return 'go';
  if (u < sig.green + sig.amber) return 'amber';
  if (u < sig.green + sig.amber + sig.clear) return 'clear';
  if (u < sig.green + sig.amber + sig.clear + sig.walk) return 'walk';
  return 'clear';
}

// one lane: cars [{ x, v, len, d }] moving along dir on a ring [x0, x1); the stop line (if any) holds them on red,
// obstacles ([{ x, w }]) hold them too (him on the road, a parked thing). Returns the ledger of the step.
export function stepLane(cars, dir, x0, x1, dt, { stop = null, red = false, obstacles = [] } = {}) {
  const n = cars.length, span = x1 - x0, ledger = { stops: 0, minGap: Infinity };
  if (!n) return ledger;
  const ord = cars.map((c, k) => k).sort((a, b) => (cars[a].x - cars[b].x) * dir);   // rear to front
  const acc = new Array(n);
  for (let k = 0; k < n; k++) {
    const c = cars[ord[k]], lead = cars[ord[(k + 1) % n]];
    let gap = n > 1 ? ((lead.x - c.x) * dir + span) % span - (lead.len + c.len) / 2 : 1e9, dv = n > 1 ? c.v - lead.v : 0;
    if (n > 1 && gap < -0.5 && ord.length > 1) gap += span;                // the ring's seam
    ledger.minGap = Math.min(ledger.minGap, gap);
    const hold = x => { const g = (x - c.x) * dir - c.len / 2; if (g > -0.5 && g < gap) { gap = Math.max(0.1, g); dv = c.v; } };
    if (stop != null && red) { const g = (stop - c.x) * dir - c.len / 2; if (g > -0.3) hold(stop); }   // past the line on amber: carry on
    for (const o of obstacles) hold(o.x - dir * o.w / 2);
    acc[k] = idm(c.d, c.v, gap, dv);
  }
  for (let k = 0; k < n; k++) {
    const c = cars[ord[k]], was = c.v;
    c.v = Math.max(0, c.v + acc[k] * dt);
    c.x += dir * (was + c.v) / 2 * dt;
    if (was > 0.3 && c.v <= 0.3) ledger.stops++;
    if (c.x >= x1) c.x -= span; else if (c.x < x0) c.x += span;
  }
  return ledger;
}
