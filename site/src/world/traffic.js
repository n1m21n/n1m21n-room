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
  if (wet) for (const k in WET_DRIVE) d[k] *= WET_DRIVE[k];
  return d;
}
const WET_DRIVE = { v0: 0.82, T: 1.3, a: 0.85 };                         // [lit] rain: lower speeds, longer headways
// 34 nature -> collision: the road gets wet or dries under cars already out, so their drivers change with it (and back)
export function weatherOn(cars, wet) {
  for (const c of cars) if (!!c.wet !== wet) { const d = { ...c.d }; for (const k in WET_DRIVE) d[k] = wet ? d[k] * WET_DRIVE[k] : d[k] / WET_DRIVE[k]; c.d = d; c.wet = wet; }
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
// plan 33 step 14c, one lane's width shared: a body follows only the one ahead it would touch (their sides closer than
// half their widths and the clearance), so bodies narrow enough stand side by side in one lane and wide ones queue in a
// line. One held close behind (within its following distance) edges across its lane (band: [lo, hi] of c.pass, the
// lane's own width less its half width) to where the room ahead is longest, if that is SEEP_GAIN more than where it is,
// and never across one beside it. No rule per kind: the width decides ([lit] Indo-HCM 2017 and Arasan & Koshy 2005:
// two-wheelers fill the gaps in a lane's width and stand abreast at the line in mixed traffic). One about to turn
// (c.lineUp: +1 or -1, the side of the lane its turn leaves by, set from its driver's plan) keeps to that side and waits
// there in turn: two abreast turning to one exit would each stand in the other's way, and the other side stays free for
// those going on
export const SEEP_GAIN = 1, SEEP_STEP = 0.2, SEEP_V = 0.3;             // m; m; m/s across at a stand (+ half its speed)
const latOf = c => (c.lat || 0) + (c.pass || 0), widOf = c => c.wid || 1.8;
const sideOf = c => { const a = latOf(c), b = c.passTo != null ? (c.lat || 0) + c.passTo : a; return [Math.min(a, b), Math.max(a, b)]; };
const touch = (a0, a1, wa, b, wb, k = CLEAR) => { const [b0, b1] = sideOf(b); return a0 - wa / 2 < b1 + wb / 2 + k && b0 - wb / 2 < a1 + wa / 2 + k; };
// anything in the lane alongside c (within its length) whose side is within reach of lateral L (bodies and obstacles
// with a place across the lane): the test every move across uses
const alongside = (c, L, dir, cars, obstacles, pad) => cars.some(o => o !== c && Math.abs((o.x - c.x) * dir) < (o.len + c.len) / 2 + 0.3 && Math.abs(latOf(o) - L) < (widOf(o) + widOf(c)) / 2 + pad && Math.abs(latOf(o) - L) < Math.abs(latOf(o) - latOf(c)) + 1e-9)
  || obstacles.some(o => o.lat != null && Math.abs((o.x - c.x) * dir) < (o.w + c.len) / 2 + 0.3 && Math.abs(o.lat - L) < ((o.lw ?? o.w) + widOf(c)) / 2 + pad && Math.abs(o.lat - L) < Math.abs(o.lat - latOf(c)) + 1e-9);
export function stepLane(cars, dir, x0, x1, dt, { stop = null, red = false, obstacles = [], pass = false, band = null, side = CLEAR, wary = 1 } = {}) {   // wary: drivers' wish-speed share past a fresh crash (contact.js WARY)   // side: the clearance kept side to side in a lane
  const n = cars.length, span = x1 - x0, ledger = { stops: 0, minGap: Infinity, honks: 0, passing: 0, seep: 0 };
  if (!n) return ledger;
  const ord = cars.map((c, k) => k).sort((a, b) => (cars[a].x - cars[b].x) * dir);   // rear to front
  const rank = new Map(ord.map((k, i) => [cars[k], i]));
  // the nearest ahead whose side would touch c's, were c across from lo to hi
  const leadOf = (c, lo, hi) => { let best = null, bd = Infinity;
    for (const o of cars) { if (o === c || !touch(lo, hi, widOf(c), o, widOf(o), side)) continue;
      let raw = (o.x - c.x) * dir; if (rank.get(o) < rank.get(c)) raw += span;   // behind it: the ring's seam, its front follows its back
      if (raw < bd) { bd = raw; best = o; } }
    return best ? { o: best, gap: bd - (best.len + c.len) / 2 } : null; };
  if (pass && band) for (let k = n - 1; k >= 0; k--) {                     // front first: the one nearer the line picks its place first
    const c = cars[ord[k]]; if (c.passX != null || c.hit) continue;       // going round something: that move has its own way
    if (c.lineUp) { const w = widOf(c), to = c.lineUp > 0 ? Math.max(0, band[1] - w / 2 - CLEAR / 2) : Math.min(0, band[0] + w / 2 + CLEAR / 2);
      if (Math.abs((c.passTo ?? c.pass ?? 0) - to) > 1e-3) { c.passTo = to; c.seep = true; } continue; }   // about to turn: it keeps to the side it turns to
    const p0 = c.pass || 0, here = leadOf(c, latOf(c), latOf(c)), want = c.d.s0 + c.v * c.d.T + c.len;
    if (!here || here.gap > want) continue;                               // nothing close ahead: it keeps its place
    const w = widOf(c), lo = Math.min(p0, band[0] + w / 2 + CLEAR / 2), hi = Math.max(p0, band[1] - w / 2 - CLEAR / 2);
    const roomAt = p => { const L = (c.lat || 0) + p, a = leadOf(c, L, L); let g = a ? a.gap : Infinity;
      for (const o of obstacles) { if (o.stop || o.lat == null) continue; if (Math.abs(L - o.lat) >= ((o.lw ?? o.w) + w) / 2 + CLEAR) continue;
        const d = (o.x - c.x) * dir - (c.len + o.w) / 2; if (d > -0.5) g = Math.min(g, d); }
      return g; };
    const blocked = p => { const a = Math.min(latOf(c), (c.lat || 0) + p), b = Math.max(latOf(c), (c.lat || 0) + p);   // its way across
      return cars.some(o => o !== c && Math.abs((o.x - c.x) * dir) < (o.len + c.len) / 2 + 0.5 && touch(a, b, w, o, widOf(o), side))
        || obstacles.some(o => o.lat != null && Math.abs((o.x - c.x) * dir) < (o.w + c.len) / 2 + 0.5 && o.lat + (o.lw ?? o.w) / 2 + CLEAR > a - w / 2 && o.lat - (o.lw ?? o.w) / 2 - CLEAR < b + w / 2); };
    const g0 = roomAt(p0); let best = p0, bg = g0;                       // the longest room; of equal ones, the nearest
    for (let p = lo; p <= hi + 1e-6; p += SEEP_STEP) { if (Math.abs(p - p0) < 1e-6) continue; const g = roomAt(p);
      if (g < g0 + SEEP_GAIN || blocked(p)) continue;
      if (g > bg || (g === bg && Math.abs(p - p0) < Math.abs(best - p0))) { best = p; bg = g; } }
    if (best !== p0) { c.passTo = best; c.seep = true; ledger.seep++; }
  }
  const acc = new Array(n);
  for (let k = 0; k < n; k++) {
    const c = cars[ord[k]], [s0, s1] = sideOf(c), lead = n > 1 ? leadOf(c, s0, s1) : null;
    let gap = lead ? lead.gap : 1e9, dv = lead ? c.v - lead.o.v : 0;
    if (lead) ledger.minGap = Math.min(ledger.minGap, gap);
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
        c.seep = false; c.passTo = side * Math.min(PASS_MAX, Math.max(0, need(c, ahead) - Math.abs((c.lat || 0) - (ahead.lat ?? 0)) + 0.05));
        c.passX = ahead.x;
      }
      if (c.passX != null && (c.x - c.passX) * dir > (c.len + 2.2) / 2 + 1) { c.passTo = 0; c.passX = null; }   // clear of it: back in lane
      if (c.passTo != null) { const pv = c.seep ? Math.min(PASS_V, SEEP_V + c.v / 2) : PASS_V, p0 = c.pass || 0, p1 = p0 + Math.max(-pv * dt, Math.min(pv * dt, c.passTo - p0));
        // never sideways into one alongside (any move across: round something, back into lane, across its lane)
        if (!alongside(c, (c.lat || 0) + p1, dir, cars, obstacles, Math.max(0.05, side - 0.2))) c.pass = p1; if (!c.passTo && Math.abs(c.pass) < 0.01) { c.pass = 0; c.passTo = null; } }
      if (c.pass && !c.seep) ledger.passing++;
    }
    acc[k] = idm(wary < 1 ? { ...c.d, v0: c.d.v0 * wary } : c.d, c.v, gap, dv);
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
