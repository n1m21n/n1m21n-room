// Motorbike kit from fundamentals: a bike is a handful of numbers (wheelbase, wheel sizes, steering rake, steering head
// height, tank length / width / height, seat length and height, engine tilt) and the parts are placed on the lines those
// numbers make (steering axis, main tube, swingarm), so any seed gives a new bike and a style is a range per number.
// Frame: metres, +z forward, y up, origin on the ground midway between the axles (same as kits/vehicles.js).
// The front end (fork, wheel, fender, lamp, bars) hangs in a group on the raked steering axis; rotating that group's y
// steers it. One mesh per colour, per moving part.
import * as THREE from 'three';
import { rng, childSeed } from '../seed.js';
import { fuse } from '../assets/kit.js';
import { loft } from './cars.js';

const TYRE = '#1E1A2E', DARK = '#26232F', CHROME = '#D5D8E0', ALU = '#A9ADB8', LAMP = '#FBF8E8', TAIL = '#E8263F', AMBER = '#F2A23A';

// each style is a range per fundamental (min, max)
export const BIKE_STYLES = {
  commuter: { Rf: [0.29, 0.31], Rr: [0.29, 0.31], wb: [1.24, 1.3], rake: [0.44, 0.48], hY: [0.86, 0.92], tankL: [0.42, 0.48], tankW: [0.13, 0.15], tankH: [0.11, 0.14],
    seatL: [0.66, 0.74], seatW: [0.12, 0.135], seatY: [0.77, 0.8], tilt: [0.3, 0.5], barW: [0.34, 0.37], barRise: [0.12, 0.16],
    paint: { '#E8263F': 3, '#141026': 4, '#2E3BDB': 3, '#9EA3AE': 2, '#7A1F2E': 2, '#FBF8E8': 1 } },
  classic:  { Rf: [0.33, 0.35], Rr: [0.31, 0.33], wb: [1.36, 1.42], rake: [0.46, 0.5], hY: [0.96, 1.0], tankL: [0.5, 0.56], tankW: [0.15, 0.17], tankH: [0.15, 0.18],
    seatL: [0.62, 0.7], seatW: [0.13, 0.15], seatY: [0.79, 0.81], tilt: [0.05, 0.15], barW: [0.37, 0.4], barRise: [0.16, 0.22],
    paint: { '#141026': 3, '#7A1F2E': 3, '#4F5A3A': 2, '#E9E4D6': 2, '#24305E': 2, '#5C5F68': 2 } },
  street:   { Rf: [0.3, 0.31], Rr: [0.3, 0.32], wb: [1.33, 1.38], rake: [0.42, 0.45], hY: [0.92, 0.97], tankL: [0.46, 0.52], tankW: [0.17, 0.19], tankH: [0.15, 0.17],
    seatL: [0.62, 0.7], seatW: [0.11, 0.13], seatY: [0.8, 0.82], tilt: [0.25, 0.4], barW: [0.36, 0.39], barRise: [0.05, 0.09],
    paint: { '#E8263F': 3, '#2E3BDB': 3, '#141026': 3, '#F2643A': 2, '#FBF8E8': 2, '#3FC1B0': 1 } },
};

export function planBike(seed, opts = {}) {
  const r = rng(childSeed(seed, 'bike'));
  const style = opts.style || r.weighted({ commuter: 4, classic: 2, street: 3 }), S = BIKE_STYLES[style];
  const c = { seed, kind: 'motorbike', style };
  for (const [k, v] of Object.entries(S)) if (Array.isArray(v)) c[k] = r.range(v[0], v[1]);
  c.paint = r.weighted(S.paint);
  c.frame = style === 'classic' ? (r.chance(0.5) ? c.paint : DARK) : DARK;
  c.engine = style === 'street' ? r.pick([DARK, ALU]) : r.pick([ALU, ALU, DARK]);
  c.seatC = r.pick(style === 'classic' ? ['#141026', '#6B4E3A', '#3A2418'] : ['#141026', '#141026', '#3A2E50', '#8A1F3D']);
  c.wheels = style === 'classic' ? 'spoke' : style === 'street' ? 'alloy' : r.pick(['spoke', 'alloy']);
  c.rim = c.wheels === 'spoke' ? CHROME : r.pick([DARK, DARK, '#C9CCD6', '#E8263F']);
  c.lamp = style === 'street' ? 'cowl' : r.pick(style === 'classic' ? ['round'] : ['round', 'rect']);
  c.stripe = style !== 'classic' && r.chance(0.5) ? r.pick(['#FBF8E8', '#F4D35E', '#C9CCD6', '#E8263F']) : null;
  c.split = style === 'classic' && r.chance(0.5);                       // sprung rider seat + pillion pad
  c.crash = style === 'commuter' && r.chance(0.4);                      // leg guard
  c.len = c.wb + c.Rf + c.Rr + (style === 'street' ? 0.06 : 0.12);
  return c;
}

// ---------------------------------------------------------------------------------------------- helpers
const sgn = Math.sign; export const pw = (v, e) => sgn(v) * Math.abs(v) ** e, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
// superellipse ring at z (outward when the loft runs toward +z)
export const ring = (z, cx, cy, a, b, e = 3, M = 16) => Array.from({ length: M }, (_, j) => { const t = -(j / M) * Math.PI * 2; return [cx + a * pw(Math.cos(t), 2 / e), cy + b * pw(Math.sin(t), 2 / e), z]; });
export const zs = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);
export const tube = (F, pts, r, seg = 24) => F.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), seg, r, 6, false));
// either face of a thin part reads (the toon materials cull back faces)
const both = (F, geo) => { const b = geo.clone(); b.setIndex(geo.index ? Array.from(geo.index.array).reverse() : null); F.add(geo); F.add(b); };
// a fender: a curved band on a circle of radius r about (y0, z0), from angle a0 to a1 (0 = +z, PI/2 = up), w wide
export function fender(F, y0, z0, r, a0, a1, w, n = 14) {
  const rings = zs(a0, a1, n).map(a => {
    const cy = y0 + Math.sin(a) * r, cz = z0 + Math.cos(a) * r, ny = Math.sin(a), nz = Math.cos(a);
    return Array.from({ length: 10 }, (_, j) => { const t = (j / 10) * Math.PI * 2, x = w / 2 * pw(Math.cos(t), 0.4), d = 0.012 * pw(Math.sin(t), 0.6) - 0.025 * (1 - Math.abs(Math.cos(t)) ** 2) * 0; return [x, cy + ny * d - ny * 0.03 * (x / (w / 2)) ** 2, cz + nz * d - nz * 0.03 * (x / (w / 2)) ** 2]; });
  });
  F.add(loft(rings, true, true));
}

export function bikeWheel(R, w, style, rim, disc) {
  const g = new THREE.Group(), T = fuse(), M = fuse(), rr = R - 0.075;
  const prof = [[rr, -w * 0.3], [R - w * 0.32, -w / 2], [R - 0.012, -w * 0.32], [R, 0], [R - 0.012, w * 0.32], [R - w * 0.32, w / 2], [rr, w * 0.3]].map(([a, b]) => new THREE.Vector2(a, b));
  T.add(new THREE.LatheGeometry(prof, 24), [0, 0, 0], [0, 0, -Math.PI / 2]);
  M.add(new THREE.TorusGeometry(rr, 0.014, 5, 24), [0, 0, 0], [0, Math.PI / 2, 0]);                      // rim
  M.add(new THREE.CylinderGeometry(0.045, 0.045, w * 1.1, 10), [0, 0, 0], [0, 0, Math.PI / 2]);           // hub
  if (style === 'spoke') for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2, x = k % 2 ? 0.02 : -0.02; M.add(new THREE.BoxGeometry(0.005, rr - 0.04, 0.005), [x, Math.cos(a) * (rr + 0.04) / 2, Math.sin(a) * (rr + 0.04) / 2], [a, 0, 0]); }
  else for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; M.add(new THREE.BoxGeometry(0.022, rr - 0.03, 0.03), [0, Math.cos(a) * (rr + 0.03) / 2, Math.sin(a) * (rr + 0.03) / 2], [a, 0, 0]); }
  const parts = [T.mesh(TYRE, { mat: 'rubber', ink: 0.006 }), M.mesh(rim, { ink: 0.002, mat: 'metal' })];
  if (disc) { const D = fuse(); D.add(new THREE.CylinderGeometry(R * 0.5, R * 0.5, 0.006, 22), [disc, 0, 0], [0, 0, Math.PI / 2]); parts.push(D.mesh(CHROME, { ink: 0.002, mat: 'metal' })); }
  g.add(...parts); return g;
}

// ---------------------------------------------------------------------------------------------- build
export function buildBike(c) {
  const g = new THREE.Group(); g.name = `bike:${c.style}:${c.seed}`;
  const F = { paint: fuse(), frame: fuse(), chrome: fuse(), engine: fuse(), seat: fuse(), dark: fuse(), tail: fuse(), amber: fuse(), plate: fuse(), stripe: fuse() };
  const S = { paint: fuse(), chrome: fuse(), dark: fuse(), lamp: fuse(), amber: fuse() };      // steered parts
  const street = c.style === 'street', classic = c.style === 'classic';
  const zF = c.wb / 2, zR = -c.wb / 2, cr = Math.cos(c.rake), sr = Math.sin(c.rake);
  const Lf = (c.hY - c.Rf) / cr, H = [0, c.hY, zF - Lf * sr];                                      // steering head (top)
  const zPiv = zR + 0.52, yPiv = 0.42, zEng = (zPiv + zF - c.Rf) / 2 + 0.02;

  // wheels
  const rear = bikeWheel(c.Rr, street ? 0.15 : 0.11, c.wheels, c.rim, 0); rear.position.set(0, c.Rr, zR); g.add(rear);
  const front = bikeWheel(c.Rf, street ? 0.12 : 0.09, c.wheels, c.rim, c.style === 'commuter' && c.wheels === 'spoke' ? 0 : 0.055);

  // tank: a lofted teardrop sitting on the main tube, wide at the front third
  const zT1 = H[2] - 0.06, zT0 = zT1 - c.tankL, yb = z => c.hY - 0.12 + (z - zT1) / (zT0 - zT1) * (c.seatY - 0.12 - (c.hY - 0.12));
  const tankRings = zs(zT0, zT1, 14).map(z => {
    const u = (z - zT0) / (zT1 - zT0), s = clamp(u < 0.62 ? u / 0.62 : (1 - u) / 0.38), k = (1 - (1 - s) ** 2.2) ** 0.45;
    const a = c.tankW * Math.max(0.18, k) * (classic ? 1 : 0.92 + 0.08 * u), b = c.tankH * Math.max(0.25, (1 - (1 - s) ** 2) ** 0.5);
    return ring(z, 0, yb(z) + b * 0.75, a, b, classic ? 2.4 : 3.2);
  });
  F.paint.add(loft(tankRings));
  if (c.stripe) F.stripe.add(loft(zs(zT0 + 0.08, zT1 - 0.06, 8).map(z => { const u = (z - zT0) / (zT1 - zT0), s = clamp(u < 0.62 ? u / 0.62 : (1 - u) / 0.38), k = (1 - (1 - s) ** 2.2) ** 0.45; const b = c.tankH * Math.max(0.25, (1 - (1 - s) ** 2) ** 0.5); return ring(z, 0, yb(z) + b * 0.75, c.tankW * Math.max(0.18, k) * 0.92 + 0.006, 0.025, 2.4, 12); })));
  if (classic) for (const sx of [-1, 1]) F.chrome.ball(1, [sx * c.tankW * 0.82, yb(zT0 + c.tankL * 0.5) + c.tankH * 0.6, zT0 + c.tankL * 0.5], [0.02, 0.06, 0.1], 10);     // knee pads
  if (street) for (const sx of [-1, 1]) F.paint.ball(1, [sx * (c.tankW * 0.82), c.hY - 0.2, zT1 - 0.06], [0.035, 0.1, 0.15], 10);          // tank shrouds
  F.chrome.cyl(0.035, 0.035, 0.02, [0, yb(zT1 - c.tankL * 0.35) + c.tankH * 1.72, zT1 - c.tankL * 0.35], [0, 0, 0], 10);                                                   // filler cap

  // seat: a long rounded slab from the tank back; street seats step up for the pillion
  const zS1 = zT0 + 0.04, zS0 = zS1 - c.seatL, seatTop = z => c.seatY + (street ? (z < zS1 - c.seatL * 0.55 ? 0.06 : 0) : 0.025 * (zS1 - z) / c.seatL);
  const seatRing = z => { const u = (z - zS0) / (zS1 - zS0), a = c.seatW * Math.max(0.3, (1 - Math.min(1, Math.abs(2 * u - 1)) ** 5) ** 0.3) * (street ? 0.8 + 0.2 * u : 1), b = 0.045; return ring(z, 0, seatTop(z) - b, a, b, 3); };
  if (c.split) {
    F.seat.add(loft(zs(zS1 - 0.32, zS1, 8).map(z => ring(z, 0, c.seatY + 0.03, c.seatW * (0.75 + 0.25 * Math.max(0, Math.sin(Math.PI * (z - zS1 + 0.32) / 0.32)) ** 0.3), 0.04, 3))));
    for (const sx of [-1, 1]) F.chrome.add(new THREE.CylinderGeometry(0.018, 0.018, 0.12, 8), [sx * 0.07, c.seatY - 0.05, zS1 - 0.3]);   // seat springs
    F.seat.add(loft(zs(zS0, zS0 + 0.26, 6).map(z => ring(z, 0, c.seatY - 0.01, c.seatW * 0.85, 0.035, 3))));
  } else F.seat.add(loft(zs(zS0, zS1, 12).map(seatRing)));

  // side panels / tail under the seat
  const zP1 = zS1 - 0.04, zP0 = street ? zS0 - 0.08 : zS0 + 0.1;
  F.paint.add(loft(zs(zP0, zP1, 10).map(z => { const u = (z - zP0) / (zP1 - zP0); return street
    ? ring(z, 0, c.seatY - 0.1 + 0.07 * (1 - u), 0.11 * (0.35 + 0.65 * Math.sqrt(clamp(u))), 0.07 * (0.5 + 0.5 * u), 2.6)
    : ring(z, 0, c.seatY - 0.13, 0.115 * Math.max(0.35, Math.max(0, Math.sin(Math.PI * clamp(u * 1.1))) ** 0.4), 0.09, 4); })));

  // frame: main tube, down tube and cradle, seat rails, swingarm, shocks
  const fr = classic ? 0.024 : 0.021, yRail = c.seatY - 0.12;
  tube(F.frame, [H, [0, c.hY - 0.1, H[2] - 0.15], [0, yRail + 0.02, zT0 - 0.04], [0, yPiv + 0.12, zPiv + 0.05], [0, yPiv, zPiv]], fr);
  tube(F.frame, [H, [0, c.hY - 0.3, H[2] - 0.05], [0, 0.3, zEng + 0.2], [0, 0.2, zEng], [0, 0.24, zPiv + 0.12], [0, yPiv, zPiv]], fr);
  for (const sx of [-1, 1]) tube(F.frame, [[sx * 0.07, yRail, zT0 - 0.02], [sx * 0.1, yRail + 0.02, zS0 + 0.15], [sx * 0.08, yRail + 0.05, zS0 - (street ? 0.06 : 0)]], 0.015);
  for (const sx of [-1, 1]) {
    F.frame.rod([sx * 0.1, c.Rr, zR], [sx * 0.1, yPiv, zPiv], 0.022, 0.022, 6);                                   // swingarm
    if (!street || sx > 0) {
      const a = [sx * 0.12, c.Rr + 0.06, zR + 0.1], b = [sx * 0.11, yRail + 0.03, zS0 + 0.22], m = a.map((v, i) => v + (b[i] - v) * 0.3), n = a.map((v, i) => v + (b[i] - v) * 0.8);
      F.chrome.rod(a, b, 0.012, 0.012, 6); F.dark.rod(m, n, 0.03, 0.03, 10);                                          // shock + spring
    }
  }
  F.frame.rod(H, [0, H[1] - 0.15 * cr, H[2] + 0.15 * sr], 0.032, 0.032, 10);                                       // head tube
  // chain guard and sprockets on the left
  F.dark.rod([-0.14, c.Rr + 0.05, zR + 0.02], [-0.14, yPiv + 0.05, zPiv - 0.04], 0.03, 0.03, 4);
  F.engine.add(new THREE.CylinderGeometry(0.1, 0.1, 0.01, 18), [-0.12, c.Rr, zR], [0, 0, Math.PI / 2]);

  // engine: crankcase, finned cylinder leaning forward by tilt, side covers, exhaust on the right
  F.engine.ball(1, [0, 0.36, zEng - 0.04], [0.13, 0.14, 0.22], 14);
  F.engine.add(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 16), [-0.12, 0.35, zEng + 0.02], [0, 0, Math.PI / 2]);
  F.engine.add(new THREE.CylinderGeometry(0.08, 0.08, 0.05, 16), [0.12, 0.33, zEng - 0.08], [0, 0, Math.PI / 2]);
  const ax = [0, Math.cos(c.tilt), Math.sin(c.tilt)], base = [0, 0.44, zEng + 0.05], ch = (classic ? 0.26 : 0.2);
  const along = t => base.map((v, i) => v + ax[i] * t);
  F.engine.add(new THREE.CylinderGeometry(0.06, 0.07, ch, 12), along(ch / 2), [c.tilt, 0, 0]);
  for (let k = 0; k < (classic ? 9 : 6); k++) F.engine.add(new THREE.CylinderGeometry(0.1, 0.1, 0.01, 14), along(0.03 + k * (ch - 0.05) / ((classic ? 9 : 6) - 1)), [c.tilt, 0, 0]);
  F.engine.add(new THREE.BoxGeometry(0.16, 0.05, 0.16), along(ch + 0.02), [c.tilt, 0, 0]);
  const port = along(0.06).map((v, i) => i === 2 ? v + 0.08 : v);
  const ex = [[0.03, port[1], port[2]], [0.09, 0.3, port[2] + 0.04], [0.14, 0.24, zEng - 0.12], [0.16, 0.3, zPiv - 0.1]];
  tube(F.chrome, ex, 0.024, 20);
  const m0 = [0.17, 0.3, zPiv - 0.12], m1 = [0.17, street ? 0.42 : 0.36, zR + (street ? 0.25 : 0.1)];
  F.chrome.rod(m0, m1, 0.045, street ? 0.07 : 0.055, 12);
  if (street) F.dark.add(loft(zs(zEng - 0.1, zEng + 0.22, 6).map(z => ring(z, 0, 0.2, 0.15, 0.06, 2.4))));    // belly pan
  if (c.crash) tube(F.chrome, [[-0.2, 0.3, zEng + 0.12], [-0.24, 0.5, zEng + 0.16], [0, 0.62, zEng + 0.22], [0.24, 0.5, zEng + 0.16], [0.2, 0.3, zEng + 0.12]], 0.016);

  // rear: fender or tail hugger, tail light, plate, indicators, grab rail
  const rf = c.Rr + 0.05, onRear = (a, out = 0) => [c.Rr + Math.sin(a) * (rf + out), zR + Math.cos(a) * (rf + out)];
  if (street) fender(F.dark, c.Rr, zR, c.Rr + 0.04, 0.9, 2.0, 0.16, 8);
  else fender(F.paint, c.Rr, zR, rf, classic ? 0.75 : 1.0, classic ? 3.5 : 3.25, classic ? 0.17 : 0.15);
  const [yTl, zTl] = street ? [c.seatY - 0.03, zS0 - 0.1] : onRear(2.3, 0.03);
  F.tail.add(new THREE.BoxGeometry(street ? 0.12 : 0.1, 0.05, 0.05), [0, yTl, zTl]);
  const [yPl, zPl] = street ? [c.Rr + 0.36, zR - 0.18] : onRear(2.75, 0.06);
  F.plate.add(new THREE.BoxGeometry(0.2, 0.12, 0.01), [0, yPl, zPl], [-0.3, 0, 0]);
  if (street) tube(F.dark, [[0, c.seatY - 0.12, zS0], [0, yPl + 0.05, zPl + 0.04]], 0.02, 4);
  for (const sx of [-1, 1]) { F.dark.add(new THREE.CylinderGeometry(0.008, 0.008, 0.1, 6), [sx * 0.1, yPl + 0.08, zPl + 0.06], [0, 0, Math.PI / 2]); F.amber.ball(0.025, [sx * 0.16, yPl + 0.08, zPl + 0.06], [1, 1, 1.4], 8); }
  if (!street) tube(F.chrome, [[-0.12, c.seatY - 0.06, zS0 + 0.2], [-0.13, c.seatY - 0.04, zS0 - 0.02], [0, c.seatY - 0.03, zS0 - 0.08], [0.13, c.seatY - 0.04, zS0 - 0.02], [0.12, c.seatY - 0.06, zS0 + 0.2]], 0.012);
  // footpegs, kickstand
  const zPeg = zPiv + 0.08;
  for (const sx of [-1, 1]) F.dark.add(new THREE.CylinderGeometry(0.014, 0.014, 0.12, 6), [sx * 0.2, 0.32, zPeg], [0, 0, Math.PI / 2]);
  tube(F.dark, [[-0.11, 0.3, zPiv + 0.02], [-0.22, 0.02, zPiv - 0.06]], 0.012, 2);

  // front end, in the steered group: origin on the front axle, local y up the fork
  const steerPivot = new THREE.Group(); steerPivot.position.set(0, c.Rf, zF); steerPivot.rotation.x = -c.rake; g.add(steerPivot);
  const steer = new THREE.Group(); steerPivot.add(steer);
  front.rotation.x = c.rake; steer.add(front);                                                     // wheel stays upright
  const ft = 0.088;
  for (const sx of [-1, 1]) {
    S.chrome.add(new THREE.CylinderGeometry(0.019, 0.019, Lf - 0.2, 10), [sx * ft, 0.2 + (Lf - 0.2) / 2 + 0.06, 0]);
    S[street || classic ? 'dark' : 'chrome'].add(new THREE.CylinderGeometry(0.026, 0.024, 0.34, 10), [sx * ft, 0.14, 0]);
    if (classic) S.dark.add(new THREE.CylinderGeometry(0.03, 0.03, 0.14, 10), [sx * ft, Lf - 0.34, 0]);     // gaiters
  }
  S.dark.add(new THREE.BoxGeometry(0.24, 0.03, 0.06), [0, Lf + 0.04, -0.01]); S.dark.add(new THREE.BoxGeometry(0.24, 0.03, 0.06), [0, Lf - 0.12, -0.01]);   // clamps
  // front fender (in the wheel's plane, which the fork tilts with)
  const FF = fuse(); fender(FF, 0, 0, c.Rf + 0.04, Math.PI / 2 - (street ? 0.5 : classic ? 1.2 : 1.0), Math.PI / 2 + (street ? 0.35 : classic ? 0.95 : 0.7), classic ? 0.14 : 0.12, 10);
  const ffm = FF.mesh(street ? DARK : c.paint, { ink: 0.004, mat: 'paint' }); ffm.rotation.x = c.rake; steer.add(ffm);
  // headlamp: round bucket (chrome or paint), rect, or a street cowl
  const lampY = Lf - 0.2, lampZ = 0.16;
  if (c.lamp === 'cowl') {
    S.paint.add(loft(zs(lampZ - 0.2, lampZ + 0.04, 6).map(z => { const u = (z - lampZ + 0.2) / 0.24; return ring(z, 0, lampY + 0.04 * u, 0.13 * (1 - 0.25 * u), 0.12 * (1 - 0.35 * u), 2.4, 14); })));
    S.lamp.add(new THREE.BoxGeometry(0.15, 0.05, 0.02), [0, lampY + 0.03, lampZ + 0.04], [-0.3, 0, 0]);
    S.dark.add(new THREE.BoxGeometry(0.16, 0.08, 0.02), [0, lampY + 0.13, lampZ - 0.03], [-0.6, 0, 0]);    // visor
  } else if (c.lamp === 'rect') {
    S.paint.add(new THREE.BoxGeometry(0.22, 0.16, 0.14), [0, lampY, lampZ - 0.05]);
    S.lamp.add(new THREE.BoxGeometry(0.17, 0.1, 0.02), [0, lampY, lampZ + 0.03]);
  } else {
    (classic ? S.chrome : S.paint).add(new THREE.CylinderGeometry(0.095, 0.075, 0.14, 16), [0, lampY, lampZ - 0.05], [Math.PI / 2, 0, 0]);
    S.lamp.add(new THREE.CylinderGeometry(0.085, 0.085, 0.01, 16), [0, lampY, lampZ + 0.025], [Math.PI / 2, 0, 0]);
    S.chrome.add(new THREE.TorusGeometry(0.09, 0.008, 4, 18), [0, lampY, lampZ + 0.022]);
  }
  for (const sx of [-1, 1]) { S.dark.add(new THREE.CylinderGeometry(0.008, 0.008, 0.12, 6), [sx * 0.12, lampY - 0.02, lampZ - 0.08], [0, 0, Math.PI / 2]); S.amber.ball(0.024, [sx * 0.18, lampY - 0.02, lampZ - 0.08], [1, 1, 1.4], 8); }
  // speedo, handlebar, grips, levers, mirrors
  S.dark.add(new THREE.CylinderGeometry(0.05, 0.05, 0.05, 14), [0, Lf + 0.09, -0.02], [-0.5, 0, 0]);
  const bw = c.barW, br = c.barRise, bars = [[-bw, Lf + 0.06 + br, -0.16], [-bw * 0.55, Lf + 0.07 + br, -0.1], [-0.08, Lf + 0.06, -0.02], [0.08, Lf + 0.06, -0.02], [bw * 0.55, Lf + 0.07 + br, -0.1], [bw, Lf + 0.06 + br, -0.16]];
  tube(street ? S.dark : S.chrome, bars, 0.012, 24);
  for (const sx of [-1, 1]) {
    S.dark.add(new THREE.CylinderGeometry(0.018, 0.018, 0.11, 8), [sx * (bw - 0.03), Lf + 0.06 + br, -0.155], [0, 0, Math.PI / 2 + sx * 0.12]);
    tube(S.chrome, [[sx * (bw - 0.13), Lf + 0.07 + br, -0.12], [sx * (bw - 0.02), Lf + 0.06 + br, -0.06]], 0.006, 2);
    tube(S.chrome, [[sx * (bw - 0.15), Lf + 0.08 + br, -0.12], [sx * (bw - 0.05), Lf + 0.2 + br, -0.15]], 0.007, 2);
    S.dark.ball(1, [sx * (bw - 0.03), Lf + 0.23 + br, -0.15], [0.06, 0.042, 0.015], 10);
  }

  // meshes
  const B = { paint: [c.paint, 'paint'], frame: [c.frame, 'paint'], chrome: [CHROME, 'metal'], engine: [c.engine, 'metal'], seat: [c.seatC, 'vinyl'], dark: [DARK, 'rubber'], tail: [TAIL, null, true], amber: [AMBER, null, true], plate: ['#F4F1E6', 'paint'], stripe: [c.stripe || LAMP, 'paint'] };
  for (const [k, [col, mat, unlit]] of Object.entries(B)) if (F[k].count) g.add(F[k].mesh(col, { ink: k === 'chrome' || k === 'frame' ? 0.0025 : 0.004, ...(mat ? { mat } : {}), ...(unlit ? { unlit: true } : {}) }));
  const SB = { paint: [c.paint, 'paint'], chrome: [CHROME, 'metal'], dark: [DARK, 'rubber'], lamp: [LAMP, null, true], amber: [AMBER, null, true] };
  for (const [k, [col, mat, unlit]] of Object.entries(SB)) if (S[k].count) steer.add(S[k].mesh(col, { ink: k === 'chrome' ? 0.0025 : 0.004, ...(mat ? { mat } : {}), ...(unlit ? { unlit: true } : {}) }));

  // rider points in the bike frame (steer group at rest)
  const toW = ([x, y, z]) => [x, c.Rf + y * cr + z * sr, zF - y * sr + z * cr];
  const seatZ = c.split ? zS1 - 0.18 : zS1 - 0.22;
  return { g, wheels: [{ m: rear, R: c.Rr }, { m: front, R: c.Rf }], steer: [steer], wb: c.wb, R: c.Rr, len: c.len,
    seat: [0, c.seatY + 0.02, seatZ], bars: [toW([-bw + 0.03, Lf + 0.06 + br, -0.155]), toW([bw - 0.03, Lf + 0.06 + br, -0.155])], pegs: [0, 0.32, zPeg],
    ride: 'motorbike', maxV: street ? 27 : classic ? 22 : 20, acc: street ? 8 : 6, brake: 9, steerMax: 0.5, radius: 0.55, camDist: 5.2, mass: 2, lean: 1.1 };
}
