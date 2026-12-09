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
// obstacles ([{ x, w, lat? }]) hold them too (him on the road, a parked thing). Returns the ledger of the step.
// plan 21 C6, pass: a car kept waiting behind an obstacle (it stands within REACH metres of it, crawling) honks after
// HONK_S and after PASS_S pulls out sideways (c.pass, eased at PASS_V m/s, away from the obstacle's lat, as far as its
// width and the obstacle's need) and goes by; once it is clear of the obstacle it eases back into its lane. An obstacle
// only holds a car it would hit: one it is beside by the clearance (o.lat given) does not
export const HONK_S = 4, PASS_S = 6, PASS_V = 1.4, PASS_MAX = 3, REACH = 25, CLEAR = 0.25;
const need = (c, o) => ((o.lw ?? o.w) + (c.wid || 1.8)) / 2 + CLEAR;          // o.lw: an obstacle's width across the lane, if not its length
const beside = (c, o) => o.lat != null && Math.abs((c.lat || 0) + (c.pass || 0) - o.lat) >= need(c, o) - 0.02;
export function stepLane(cars, dir, x0, x1, dt, { stop = null, red = false, obstacles = [], pass = false } = {}) {
  const n = cars.length, span = x1 - x0, ledger = { stops: 0, minGap: Infinity, honks: 0, passing: 0 };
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
    let ahead = null, ad = Infinity;
    for (const o of obstacles) {
      if (o.own && o.own !== c) continue;                                 // one car's own stop (its claim in shared space) holds only it
      if (o.but === c) continue;                                          // a stop that holds all but one (a sneaker at a red)
      const d = (o.x - c.x) * dir;
      if (pass && !o.stop && d > -(c.len + o.w) / 2 && d < REACH && d < ad) { ad = d; ahead = o; }
      if (pass && beside(c, o)) continue;
      hold(o.x - dir * o.w / 2);
    }
    if (pass) {
      if (ahead && c.v < 1) c.held = (c.held || 0) + dt; else if (!ahead) c.held = 0;
      if (c.held >= (c.honkS ?? HONK_S) && !c.honked) { c.honked = true; ledger.honks++; }   // plan 28: a driver's own waits (temper), else the street's
      if (!ahead) c.honked = false;
      if (ahead && c.held >= (c.passS ?? PASS_S)) {                                        // pull out, away from the obstacle
        const side = Math.sign((c.lat || 0) - (ahead.lat ?? 0)) || -Math.sign(c.lat || 1);
        c.passTo = side * Math.min(PASS_MAX, Math.max(0, need(c, ahead) - Math.abs((c.lat || 0) - (ahead.lat ?? 0)) + 0.05));
        c.passX = ahead.x;
      }
      if (c.passX != null && (c.x - c.passX) * dir > (c.len + 2.2) / 2 + 1) { c.passTo = 0; c.passX = null; }   // clear of it: back in lane
      if (c.passTo != null) { c.pass = (c.pass || 0) + Math.max(-PASS_V * dt, Math.min(PASS_V * dt, c.passTo - (c.pass || 0))); if (!c.passTo && Math.abs(c.pass) < 0.01) { c.pass = 0; c.passTo = null; } }
      if (c.pass) ledger.passing++;
    }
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
