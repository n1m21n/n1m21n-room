// Car kit from fundamentals: a car is a handful of numbers (wheelbase, overhangs, track, wheel size, ground clearance,
// belt line, roof height, hood height, where the windscreen starts and how it rakes, how the roof ends) and the body is
// lofted from them, so any seed gives a new car and a style is only a range for each number.
// Frame: metres, +z forward, y up, origin on the ground midway between the axles (same as kits/vehicles.js).
// Parts: lower body (one smooth loft, superellipse sections, superellipse plan), greenhouse (glass loft sitting on the
// belt, narrowing toward the roof), roof skin + pillars in paint, dark wheel wells with a paint lip, bumpers as bands
// lofted just outside the body ends, lights placed on the real nose / tail surface. One mesh per colour.
import * as THREE from 'three';
import { rng, childSeed } from '../seed.js';
import { geoPart } from '../parts.js';
import { fuse } from '../assets/kit.js';
import { GLASS_LAYER } from '../../look.js';

// cabin trims (plan 24 V1): the seats and the door cards; the dash and the tub stay near black
const CABIN = ['#2A2530', '#3B3F4A', '#4E3B2E', '#8C7B6A', '#6E2630', '#C9B79A'], DASH = '#1A1720';
let CAR_GLASS = null, CAR_SCREEN = null;
const TYRE = '#1E1A2E', DARK = '#26232F', GLASS = '#2B3560', LAMP = '#FBF8E8', TAIL = '#E8263F', AMBER = '#F2A23A';
// paint (plan 24 V2): the shares on the town's streets (white about 4 in 10, silver and grey 1 in 4, then red, blue, black,
// brown), each with its finish: s solid under clearcoat, m metallic. The town's brights stay, but rare, as on a real road.
const PAINT = [
  ['#F2F0EA', 14, 's'], ['#E6E2D6', 5, 's'], ['#ECEEF0', 4, 'm'],                       // whites: plain, cream, pearl
  ['#B9BDC4', 10, 'm'], ['#8A8F98', 6, 'm'], ['#555A63', 4, 'm'],                       // silver, grey, gunmetal
  ['#17151D', 5, 's'], ['#1E2028', 2, 'm'],                                             // black
  ['#B3202C', 4, 's'], ['#7A1D2A', 2, 'm'], ['#24407A', 3, 'm'], ['#3C70B4', 2, 's'],  // red, maroon, blues
  ['#6B4A36', 2, 'm'], ['#C9B79A', 2, 's'], ['#3A5A44', 1, 'm'],                       // bronze, beige, green
  ['#E26A2C', 1, 's'], ['#E8C23A', 1, 's'], ['#2F8E8A', 1, 'm'], ['#C9356F', 0.5, 's'], // the town's brights
];
const PAINT_W = Object.fromEntries(PAINT.map((q, i) => [i, q[1]]));
// sun-faded: the old car's paint loses gloss and colour toward a chalky light grey
// one paint off the street mix (townlife repaints its traffic clones with it), faded on an old car
export const streetPaint = r => { const q = PAINT[r.weighted(PAINT_W)]; return r.f() > 0.82 ? fade(q[0]) : q[0]; };
const fade = hex => { const c = new THREE.Color(hex), h = {}; c.getHSL(h); c.setHSL(h.h, h.s * 0.55, Math.min(0.82, h.l * 0.86 + 0.12)); return '#' + c.getHexString(); };

// each style is a range per fundamental (min, max); tail: hatch | notch | fast | box | bed
export const CAR_STYLES = {
  hatch:  { wb: [2.35, 2.55], ohF: [0.68, 0.8], ohR: [0.48, 0.62], W: [1.64, 1.76], R: [0.29, 0.31], clr: [0.15, 0.18], belt: [0.88, 0.96], H: [1.42, 1.52], hood: [0.72, 0.8], cowl: [0.32, 0.48], rakeA: [0.72, 0.85], tail: 'hatch', rearRun: [0.3, 0.42], doors: 4, k: 5 },
  sedan:  { wb: [2.6, 2.8], ohF: [0.85, 0.95], ohR: [0.95, 1.1], W: [1.72, 1.82], R: [0.3, 0.32], clr: [0.15, 0.17], belt: [0.86, 0.93], H: [1.4, 1.48], hood: [0.7, 0.77], cowl: [0.55, 0.7], rakeA: [0.8, 0.92], tail: 'notch', deck: [0.62, 0.8], rakeC: [0.55, 0.7], doors: 4, k: 5 },
  wagon:  { wb: [2.6, 2.75], ohF: [0.85, 0.92], ohR: [0.95, 1.05], W: [1.74, 1.8], R: [0.3, 0.32], clr: [0.15, 0.17], belt: [0.88, 0.94], H: [1.45, 1.52], hood: [0.72, 0.78], cowl: [0.55, 0.68], rakeA: [0.8, 0.9], tail: 'box', rearRun: [0.16, 0.24], doors: 4, k: 5 },
  coupe:  { wb: [2.45, 2.6], ohF: [0.88, 0.98], ohR: [0.8, 0.95], W: [1.78, 1.86], R: [0.31, 0.33], clr: [0.12, 0.14], belt: [0.82, 0.88], H: [1.36, 1.42], hood: [0.66, 0.72], cowl: [0.7, 0.85], rakeA: [0.95, 1.1], tail: 'fast', fastRun: [0.95, 1.1], doors: 2, k: 4 },
  suv:    { wb: [2.6, 2.75], ohF: [0.82, 0.9], ohR: [0.8, 0.92], W: [1.82, 1.9], R: [0.36, 0.39], clr: [0.21, 0.24], belt: [1.1, 1.18], H: [1.68, 1.78], hood: [0.98, 1.05], cowl: [0.45, 0.58], rakeA: [0.65, 0.78], tail: 'box', rearRun: [0.14, 0.22], doors: 4, k: 6, clad: true },
  pickup: { wb: [3.0, 3.2], ohF: [0.85, 0.95], ohR: [1.1, 1.3], W: [1.84, 1.9], R: [0.37, 0.39], clr: [0.23, 0.26], belt: [1.08, 1.15], H: [1.76, 1.84], hood: [1.0, 1.06], cowl: [0.55, 0.65], rakeA: [0.6, 0.7], tail: 'bed', cab: [1.45, 1.75], doors: 4, k: 7, clad: true },
  van:    { wb: [3.0, 3.25], ohF: [0.55, 0.68], ohR: [0.8, 0.98], W: [1.9, 2.0], R: [0.32, 0.34], clr: [0.17, 0.2], belt: [1.02, 1.1], H: [1.95, 2.1], hood: [0.92, 1.0], cowl: [-0.3, -0.12], rakeA: [0.45, 0.6], tail: 'box', rearRun: [0.08, 0.12], doors: 3, k: 8 },
  bus:    { wb: [5.4, 5.8], ohF: [0.75, 0.85], ohR: [1.9, 2.2], W: [2.4, 2.5], R: [0.5, 0.52], clr: [0.24, 0.28], belt: [1.5, 1.6], H: [3.0, 3.2], hood: [1.45, 1.55], cowl: [-0.35, -0.2], rakeA: [0.35, 0.45], tail: 'box', rearRun: [0.04, 0.08], doors: 2, k: 10, clad: true },
  kei:    { wb: [2.28, 2.4], ohF: [0.32, 0.42], ohR: [0.28, 0.36], W: [1.44, 1.48], R: [0.26, 0.28], clr: [0.15, 0.17], belt: [0.92, 0.98], H: [1.6, 1.72], hood: [0.84, 0.9], cowl: [-0.12, 0.05], rakeA: [0.4, 0.52], tail: 'box', rearRun: [0.06, 0.1], doors: 4, k: 9 },
};
export const CAR_KINDS = [...Object.keys(CAR_STYLES).filter(k => k !== 'bus'), 'taxi'];   // a bus is the town's, driven by its drivers: never parked at a kerb

export function planCar(seed, opts = {}) {
  const r = rng(childSeed(seed, 'car')), kind = opts.kind || r.weighted({ hatch: 4, sedan: 4, wagon: 1, coupe: 1, suv: 3, pickup: 1, van: 1, kei: 2, taxi: 1 });
  const S = CAR_STYLES[kind === 'taxi' ? 'sedan' : kind], R = k => r.range(...S[k]);
  const c = { seed, kind, style: kind === 'taxi' ? 'sedan' : kind, tail: S.tail, k: S.k, doors: S.doors, clad: !!S.clad };
  for (const f of ['wb', 'ohF', 'ohR', 'W', 'R', 'clr', 'belt', 'H', 'hood', 'cowl', 'rakeA']) c[f] = R(f);
  for (const f of ['rearRun', 'deck', 'rakeC', 'fastRun', 'cab']) if (S[f]) c[f] = R(f);
  c.len = c.wb + c.ohF + c.ohR;
  { const q = kind === 'taxi' ? ['#F2C230', 1, 's'] : PAINT[r.weighted(PAINT_W)]; c.paint = q[0]; c.finish = q[2] === 'm' ? 'metallic' : 'carpaint'; }
  c.age = r.f();                                                                     // 0 new .. 1 old: older cars fade
  if (c.age > 0.82 && kind !== 'taxi') { c.paint = fade(c.paint); c.finish = 'oldpaint'; }
  c.family = r.pick(['bar', 'trap', 'split', 'chrome']);                              // the face: grille and intake set
  c.chrome = c.family === 'chrome' || r.chance(0.25);                                 // a bright strip under the side glass
  c.roof = kind === 'taxi' ? c.paint : r.chance(0.18) ? r.pick(['#FBF8E8', '#141026']) : c.paint;      // two-tone roof
  c.trim = c.clad || r.chance(0.4) ? DARK : c.paint;                                                   // bumpers: dark or body colour
  c.rim = r.pick(['#C9CCD6', '#C9CCD6', '#3A3744', '#E9E4D6']);
  c.rims = r.pick(['five', 'multi', 'steel', 'cap']);
  c.lamp = kind === 'kei' ? r.pick(['round', 'rect']) : r.pick(['rect', 'rect', 'slim', 'slim', 'round']);
  c.drl = c.lamp === 'slim' || (c.lamp === 'rect' && r.chance(0.4));                 // a daytime running strip under the lamp
  c.tails = S.tail === 'box' ? r.pick(['pair', 'tall', 'tall']) : r.pick(['pair', 'pair', 'bar']);
  c.rack = (kind === 'suv' || kind === 'wagon' || kind === 'van') && r.chance(0.45);
  c.sign = kind === 'taxi';
  c.round = r.range(0.04, 0.09);                                                                       // how soft the ends are
  return c;
}

// ---------------------------------------------------------------------------------------------- geometry helpers
const sgn = Math.sign, pw = (v, e) => sgn(v) * Math.abs(v) ** e;
const ease = t => t * t * (3 - 2 * t), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
// a loft through rings of equal point count (closed rings, or open strips); caps the two ends of closed lofts
export function loft(rings, closed = true, caps = closed) {
  const n = rings[0].length, pos = [], idx = [];
  for (const ring of rings) for (const p of ring) pos.push(p[0], p[1], p[2]);
  const m = closed ? n : n - 1;
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < m; j++) {
    const a = i * n + j, b = i * n + (j + 1) % n, c = (i + 1) * n + j, d = (i + 1) * n + (j + 1) % n;
    idx.push(a, c, b, b, c, d);
  }
  if (caps) for (const [ri, flip] of [[0, true], [rings.length - 1, false]]) {
    const ring = rings[ri], base = pos.length / 3, cx = ring.reduce((s, p) => s + p[0], 0) / n, cy = ring.reduce((s, p) => s + p[1], 0) / n, cz = ring.reduce((s, p) => s + p[2], 0) / n;
    pos.push(cx, cy, cz); for (const p of ring) pos.push(p[0], p[1], p[2]);
    for (let j = 0; j < n; j++) { const a = base + 1 + j, b = base + 1 + (j + 1) % n; flip ? idx.push(base, b, a) : idx.push(base, a, b); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  g.computeVertexNormals(); return g;
}

// ---------------------------------------------------------------------------------------------- the car's shape
// everything below reads one plan; shape() returns the functions the parts are placed with
function shape(c) {
  const zr = -(c.wb / 2 + c.ohR), zf = c.wb / 2 + c.ohF, zm = (zr + zf) / 2, hl = (zf - zr) / 2, W2 = c.W / 2;
  const zA = c.wb / 2 - c.cowl;                                   // windscreen base (cowl)
  const zRF = zA - c.rakeA;                                       // roof front
  let zRR, zE;                                                    // roof rear, rear glass base
  if (c.tail === 'notch') { zE = zr + c.deck; zRR = zE + c.rakeC; }
  else if (c.tail === 'fast') { zE = zr + 0.28; zRR = zE + c.fastRun; }
  else if (c.tail === 'bed') { zE = zRF - (c.cab - c.rakeA); zRR = zE + 0.06; }
  else { zE = zr + 0.04; zRR = zE + c.rearRun; }
  const plan = z => { const u = clamp(Math.abs(z - zm) / hl, 0, 1); return W2 * (1 - u ** c.k) ** (1 / c.k); };          // half width
  const endD = 0.32;                                                                                                   // end rounding zone
  const endT = z => Math.max(0, (z - (zf - endD)) / endD, ((zr + endD) - z) / endD);
  const hoodAt = z => z >= zA ? c.belt + (c.hood - c.belt) * ease(clamp((z - zA) / Math.max(0.2, zf - zA))) : c.belt;
  const top = z => { const t = clamp(endT(z)); return hoodAt(z) - c.round * 2.4 * (1 - Math.sqrt(1 - t * t)); };
  const bot = z => { const t = clamp(endT(z)); return c.clr + 0.03 + 0.12 * t * t; };
  const P = 6;                                                                                                         // section squareness
  const bodyX = (z, y) => { const b0 = bot(z), b1 = top(z), m = (b0 + b1) / 2, h = (b1 - b0) / 2, v = clamp(Math.abs(y - m) / h); return plan(z) * (1 - v ** P) ** (1 / P); };
  // greenhouse: height above the belt along z, and the half width of its base
  const gBase = c.belt - 0.03;
  const roofY = z => c.H - 0.035 * ((z - (zRF + zRR) / 2) / ((zRF - zRR) / 2 || 1)) ** 2;
  const gTop = z => {
    if (z >= zA || z <= zE - 1e-4) return gBase;
    if (z > zRF) { const t = (zA - z) / (zA - zRF); return gBase + (roofY(zRF) - gBase) * t ** 0.85; }
    if (z >= zRR) return roofY(z);
    const t = (z - zE) / (zRR - zE); return gBase + (roofY(zRR) - gBase) * (c.tail === 'box' || c.tail === 'bed' ? Math.sqrt(t) : t ** 0.8);
  };
  const tumble = c.tail === 'box' && c.style === 'van' ? 0.06 : c.style === 'coupe' ? 0.2 : 0.14;
  const gHW = z => bodyX(z, gBase) * 0.985;
  // a point on the greenhouse side surface: side sx, height fraction f (0 at belt, 1 at roof)
  const gP = 4;
  const gPoint = (z, sx, f, out = 0) => { const h = gTop(z) - gBase, y = gBase + h * f, a = gHW(z) * (1 - tumble * f); return [sx * (a * (1 - f ** gP) ** (1 / gP) + out), y + (f > 0.98 ? out : 0), z]; };
  return { zr, zf, zm, hl, W2, zA, zRF, zRR, zE, plan, top, bot, bodyX, gBase, gTop, gHW, tumble, gPoint, gP, roofY };
}

// ---------------------------------------------------------------------------------------------- build
export function buildCar(c) {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body); g.name = `car:${c.kind}:${c.seed}`;
  const s = shape(c), N = 40, M = 20;
  const zs = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * (0.5 - 0.5 * Math.cos(Math.PI * i / n)));   // denser at the ends
  const F = { paint: fuse(), roof: fuse(), glass: fuse(), dark: fuse(), trim: fuse(), lamp: fuse(), tail: fuse(), amber: fuse(), plate: fuse(), chrome: fuse() };

  // lower body
  const ring = (z, grow = 0, y0 = null, y1 = null) => {
    const b0 = y0 ?? s.bot(z), b1 = y1 ?? s.top(z), m = (b0 + b1) / 2, h = (b1 - b0) / 2 + grow, a = s.plan(z) + grow, out = [];
    for (let j = 0; j < M; j++) { const t = -(j / M) * Math.PI * 2; out.push([a * pw(Math.cos(t), 2 / 6), m + h * pw(Math.sin(t), 2 / 6), z]); }
    return out;
  };
  F.paint.add(loft(zs(s.zr, s.zf, N).map(z => ring(z))));

  // bumpers: bands lofted just outside each end (and full-length cladding on SUVs / pickups)
  const band = (za, zb, y0f, y1f, grow) => loft(zs(za, zb, 10).map(z => { const b0 = s.bot(z), b1 = s.top(z); return ring(z, grow, b0 + (b1 - b0) * y0f, b0 + (b1 - b0) * y1f); }));
  F.trim.add(band(s.zf - 0.32, s.zf, 0.0, 0.22, 0.014));
  F.trim.add(band(s.zr, s.zr + 0.32, 0.0, 0.22, 0.014));
  if (c.clad) F.dark.add(band(s.zr + 0.5, s.zf - 0.5, -0.02, 0.2, 0.018));

  // greenhouse (glass), roof skin, pillars
  const GN = 16;
  // closed greenhouse ring: walk the arch left-bottom -> top -> right-bottom using a half superellipse
  const gArch = (z, out = 0) => {
    const h = s.gTop(z) - s.gBase, a = s.gHW(z), pts = [];
    for (let j = 0; j <= GN; j++) {
      const t = Math.PI * (1 - j / GN), cx = pw(Math.cos(t), 2 / s.gP), sy = Math.abs(Math.sin(t)) ** (2 / s.gP);
      pts.push([cx * (a * (1 - s.tumble * sy) + out), s.gBase + h * sy + (sy > 0.5 ? out : 0), z]);
    }
    pts.push([a * 0.9, s.gBase - 0.04, z], [-a * 0.9, s.gBase - 0.04, z]);
    return pts;
  };
  const gz = zs(s.zE, s.zA, 34);
  F.glass.add(loft(gz.map(z => gArch(z))));
  // roof skin: the top of the arch, a hair outside, over the flat of the roof
  const roofStrip = z => { const h = s.gTop(z) - s.gBase, a = s.gHW(z), pts = []; for (let j = 0; j <= 12; j++) { const t = Math.PI * (0.84 - 0.68 * j / 12), cx = pw(Math.cos(t), 2 / s.gP), sy = Math.abs(Math.sin(t)) ** (2 / s.gP); pts.push([cx * (a * (1 - s.tumble * sy) + 0.012), s.gBase + h * sy + 0.012, z]); } return pts; };
  const rz0 = s.zRR + (c.tail === 'box' || c.tail === 'bed' ? 0.0 : 0.04), rz1 = s.zRF - 0.04;
  { const roof = loft(zs(rz0, rz1, 12).map(roofStrip), false, false); F.roof.add(roof);
    if (c.kind === 'bus') { const under = roof.clone(); under.index.array.reverse(); under.computeVertexNormals(); F.roof.add(under); } }   // a bus roof is above the eye: seen from below too
  // pillars follow the glass surface (tubes through sampled surface points)
  const pillar = (pts, r, tgt = F.roof) => { const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))); tgt.add(new THREE.TubeGeometry(curve, 10, r, 6, false)); };
  const sideLine = (zFrom, zTo, n = 10) => sx => Array.from({ length: n + 1 }, (_, i) => { const z = zFrom + (zTo - zFrom) * i / n, h = s.gTop(z) - s.gBase; return s.gPoint(z, sx, clamp(h / 0.06) * 0.86, 0.01); });
  for (const sx of [-1, 1]) {
    pillar(sideLine(s.zA - 0.01, s.zRF - 0.02)(sx), 0.032);                                                  // A
    pillar(sideLine(s.zRF, s.zRR)(sx), 0.022);                                                                // roof rail
    const thickC = c.tail === 'notch' || c.tail === 'fast' ? 0.045 : 0.06;
    pillar(sideLine(s.zRR + 0.02, s.zE + 0.01)(sx), thickC);                                                  // C / D
    const bus = c.kind === 'bus', even = bus || c.style === 'van';                // a bus: a window every 1.3 m or so
    const nB = bus ? Math.floor((s.zRF - s.zRR) / 1.3) - 1 : c.style === 'van' ? 2 : c.doors >= 4 ? 1 : 0;
    for (let k = 1; k <= nB; k++) { const z = s.zRF + (s.zRR - s.zRF) * (even ? k / (nB + 1) : 0.48); pillar([0, 0.5, 0.97].map(f => s.gPoint(z, sx, f, 0.008)), bus ? 0.055 : 0.04); }
    if (c.doors === 2 || c.tail === 'notch' || c.tail === 'hatch') { const z = s.zRR + (s.zRF - s.zRR) * 0.12; pillar([0, 0.5, 0.97].map(f => s.gPoint(z, sx, f, 0.008)), 0.05); }  // quarter glass split
  }
  // pickup: the cab's back wall in paint, the bed as a dark well on top of the rear body
  if (c.tail === 'bed') {
    const zb0 = s.zr + 0.12, zb1 = s.zE - 0.08, w = s.plan((zb0 + zb1) / 2) * 1.78;
    F.dark.box(w, 0.04, zb1 - zb0, [0, c.belt + 0.005, (zb0 + zb1) / 2]);
    F.paint.box(w + 0.1, 0.06, 0.06, [0, c.belt + 0.03, zb1 + 0.03]);
  }

  // wheel wells: dark half discs flush with the body side, a paint lip around each
  const zFA = c.wb / 2, zRA = -c.wb / 2;
  for (const za of [zFA, zRA]) for (const sx of [-1, 1]) {
    let Rw = Math.min(c.R * 1.24, s.zf - 0.1 - za, za - s.zr - 0.1);                 // fits inside the body ends
    for (let k = -10; k <= 10; k++) { const d = Rw * k / 10, room = s.top(za + d) - c.R - 0.06; if (room > 0) Rw = Math.min(Rw, Math.hypot(d, room)); }   // and under the hood slope
    const on = (u, v, out) => [sx * (s.bodyX(za + u, c.R + v) + out), c.R + v, za + u];
    const disc = new THREE.CircleGeometry(Rw, 20, 0, Math.PI), P = disc.attributes.position;
    for (let i = 0; i < P.count; i++) { const [x, y, z] = on(P.getX(i), P.getY(i), 0.01); P.setXYZ(i, x, y, z); }
    if (sx < 0) disc.index.array.reverse();
    disc.computeVertexNormals(); F.dark.add(disc);
    const back = disc.clone(); back.index.array.reverse(); back.computeVertexNormals(); F.dark.add(back);   // seen from either side
    const lip = Array.from({ length: 17 }, (_, i) => { const a = Math.PI * i / 16; return new THREE.Vector3(...on(Math.cos(a) * Rw, Math.sin(a) * Rw, 0.012)); });
    F.paint.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(lip), 20, 0.026, 5, false));
  }

  // door cut lines and handles, on the body side
  const cut = (z, sx) => { const y0 = s.bot(z) + 0.1, y1 = c.belt - 0.05; F.dark.box(0.012, y1 - y0, 0.012, [sx * (s.bodyX(z, (y0 + y1) / 2) + 0.002), (y0 + y1) / 2, z]); };
  for (const sx of [-1, 1]) {
    const zd0 = s.zA - 0.08, zB = s.zRF + (s.zRR - s.zRF) * 0.48;
    if (c.style !== 'van' && c.style !== 'kei') cut(zd0, sx);
    if (c.doors >= 4 || c.style === 'van') { cut(zB - 0.02, sx); cut(Math.max(s.zRR - 0.1, zRA + c.R * 1.25), sx); }
    else cut(Math.max(s.zRR, zRA + c.R * 1.3), sx);
    for (const z of c.doors >= 4 ? [zB - 0.2, s.zRR + 0.05] : [s.zRR + 0.15]) F.dark.box(0.03, 0.03, 0.14, [sx * (s.bodyX(z, c.belt - 0.12) + 0.01), c.belt - 0.12, z]);
    const mx = sx * (s.bodyX(s.zA - 0.1, c.belt - 0.02) + 0.13);                                       // mirrors: out on a stalk
    F.paint.box(0.14, 0.09, 0.06, [mx, c.belt + 0.07, s.zA - 0.1]);
    F.dark.box(0.1, 0.03, 0.03, [sx * (s.bodyX(s.zA - 0.1, c.belt - 0.02) + 0.03), c.belt + 0.01, s.zA - 0.1]);
    F.chrome.box(0.12, 0.07, 0.004, [mx, c.belt + 0.07, s.zA - 0.132]);
  }

  // nose and tail surface points: z where the plan reaches half width x
  const zAt = (x, end) => { const u = (1 - clamp(Math.abs(x) / s.W2) ** c.k) ** (1 / c.k); return s.zm + end * s.hl * u; };
  const lampY = (s.top(s.zf - 0.2) + s.bot(s.zf - 0.2)) / 2 + (s.top(s.zf - 0.2) - s.bot(s.zf - 0.2)) * 0.18;
  for (const sx of [-1, 1]) {
    const x = sx * s.W2 * (c.lamp === 'round' ? 0.62 : 0.66), z = zAt(x, 1) - 0.035;
    if (c.lamp === 'round') F.lamp.ball(0.085, [x, lampY, z], [1, 1, 0.55], 12);
    else if (c.lamp === 'slim') F.lamp.ball(0.2, [x, lampY + 0.04, z - 0.02], [1, 0.22, 0.4], 12);
    else F.lamp.ball(0.16, [x, lampY, z - 0.02], [1, 0.5, 0.45], 12);
    F.amber.ball(0.04, [sx * s.W2 * 0.86, lampY - 0.12, zAt(s.W2 * 0.86, 1) - 0.02], [1.2, 0.7, 0.6], 8);
    if (c.drl) F.lamp.ball(1, [sx * s.W2 * 0.6, lampY - 0.09, zAt(s.W2 * 0.6, 1) - 0.03], [0.13, 0.012, 0.03], 8);   // the running strip
  }
  // the face (plan 24 V2): one of four families, so a street of cars has faces, not one dark oval each
  const big = c.style === 'pickup' || c.style === 'suv', grilleW = s.W2 * (big ? 0.95 : 0.7);
  const gy = s.bot(s.zf) + 0.16 + (big ? 0.06 : 0), fz = zAt(0, 1) - 0.075, gh = 0.07 + (c.style === 'pickup' ? 0.04 : 0);
  if (c.family === 'bar') {                                       // a slim slot between the lamps, a wide intake low down
    F.dark.ball(1, [0, lampY - 0.02, zAt(0, 1) - 0.05], [grilleW * 0.9, 0.035, 0.07], 14);
    F.dark.ball(1, [0, gy - 0.03, fz], [grilleW * 0.85, gh * 0.8, 0.09], 14);
  } else if (c.family === 'trap') {                               // a big trapezoid mouth with a bright surround
    F.dark.ball(1, [0, gy + 0.02, fz], [grilleW * 0.8, gh * 1.7, 0.1], 14);
    F.chrome.ball(1, [0, gy + 0.02 + gh * 1.55, fz + 0.012], [grilleW * 0.78, 0.014, 0.08], 12);
  } else if (c.family === 'split') {                              // an upper grille between the lamps, a lower intake and fog lamps
    F.dark.ball(1, [0, lampY - 0.03, zAt(0, 1) - 0.05], [grilleW * 0.55, 0.055, 0.08], 14);
    F.dark.ball(1, [0, gy - 0.04, fz], [grilleW * 0.95, gh * 0.9, 0.09], 14);
    for (const sx of [-1, 1]) F.lamp.ball(0.035, [sx * s.W2 * 0.72, gy - 0.04, zAt(s.W2 * 0.72, 1) - 0.03], [1, 1, 0.5], 8);
  } else {                                                        // chrome: the classic saloon bars across a dark grille
    F.dark.ball(1, [0, gy + 0.03, fz], [grilleW * 0.75, gh * 1.3, 0.09], 14);
    for (const k of [-1, 0, 1]) F.chrome.ball(1, [0, gy + 0.03 + k * gh * 0.45, fz + 0.02], [grilleW * 0.74, 0.01, 0.08], 10);
  }
  const tailY = c.tail === 'notch' ? c.belt - 0.1 : c.tail === 'bed' ? c.belt - 0.16 : c.belt - 0.06;
  if (c.tails === 'bar') F.tail.ball(1, [0, tailY, zAt(0, -1) + 0.03], [s.W2 * 0.88, 0.05, 0.05], 16);
  if (c.tails === 'tall') for (const sx of [-1, 1]) { const x = sx * s.W2 * 0.86; F.tail.ball(1, [x, tailY - 0.13, zAt(x, -1) + 0.03], [0.07, 0.17, 0.05], 10); F.amber.ball(1, [x, tailY - 0.35, zAt(x, -1) + 0.03], [0.05, 0.05, 0.04], 8); }   // the box tail's tall lamps, on the body below the window line (above it the glass steps in and they hung in the air)
  else for (const sx of [-1, 1]) { const x = sx * s.W2 * 0.74; F.tail.ball(0.13, [x, tailY, zAt(x, -1) + 0.035], [1, c.tail === 'box' ? 1.3 : 0.55, 0.4], 10); }
  F.plate.box(0.46, 0.11, 0.02, [0, s.bot(s.zr) + 0.2, s.zr - 0.025]);
  F.plate.box(0.4, 0.1, 0.02, [0, s.bot(s.zf) + 0.12, s.zf + 0.025]);

  // roof rack, taxi sign
  if (c.rack) { const za = s.zRR + 0.12, zb = s.zRF - 0.12, zc = (za + zb) / 2, yf = (1 - 0.62 ** s.gP) ** (1 / s.gP), y = s.gBase + (s.roofY(zc) - s.gBase) * yf, x = 0.62 * s.gHW(zc) * (1 - s.tumble * yf);
    for (const sx of [-1, 1]) { F.dark.box(0.035, 0.035, zb - za, [sx * x, y + 0.06, zc]); for (const z of [za + 0.05, zb - 0.05]) F.dark.box(0.03, 0.06, 0.05, [sx * x, y + 0.025, z]); } }
  if (c.sign) { F.lamp.box(0.56, 0.16, 0.22, [0, c.H + 0.1, (s.zRF + s.zRR) / 2]); F.dark.box(0.5, 0.025, 0.16, [0, c.H + 0.01, (s.zRF + s.zRR) / 2]); }

  if (c.chrome) for (const sx of [-1, 1]) { const zs = s.zRR + 0.05, ze = s.zA - 0.05; F.chrome.box(0.012, 0.014, ze - zs, [sx * (s.bodyX((zs + ze) / 2, c.belt - 0.02) + 0.006), c.belt - 0.02, (zs + ze) / 2]); }
  body.add(F.paint.mesh(c.paint, { ink: 0.012, mat: c.finish }));
  if (F.roof.count) body.add(F.roof.mesh(c.roof, { mat: c.roof === c.paint ? c.finish : 'carpaint', ink: 0.006 }));
  if (F.chrome.count) body.add(F.chrome.mesh('#DCDFE6', { mat: 'metal', ink: false }));
  // the glass is see-through now (plan 24 V1: the driver shows, as in GTA): a dark tint, one shared material for every car
  { CAR_GLASS ||= new THREE.MeshBasicMaterial({ color: '#33456B', transparent: true, opacity: 0.62, depthWrite: false, side: THREE.DoubleSide });   // both faces: the panes are single skins
    const gm = new THREE.Mesh(F.glass.geometry(), CAR_GLASS); gm.layers.set(GLASS_LAYER); gm.renderOrder = 2; gm.name = 'car glass'; body.add(gm); }
  if (F.trim.count) body.add(F.trim.mesh(c.trim, { mat: 'steel', ink: 0.008 }));
  body.add(F.dark.mesh(DARK, { mat: 'plastic', ink: 0.004 }));
  { const lm = F.lamp.mesh(LAMP, { mat: 'glass', ink: 0.004, unlit: true }), tm = F.tail.mesh(TAIL, { mat: 'glass', ink: 0.004, unlit: true }); lm.name = 'car lamps'; tm.name = 'car tails'; body.add(lm, tm); }   // named: plan 25 C5 puts one out
  body.add( F.amber.mesh(AMBER, { mat: 'glass', ink: false, unlit: true }), F.plate.mesh('#FBF8E8', { mat: 'glass', ink: 0.003 }));

  // wheels: rear pair fixed, front pair on steer pivots (each wheel its own group: they spin)
  const wheels = [], steer = [], tw = c.R * 0.7;
  for (const za of [zFA, zRA]) for (const sx of [-1, 1]) {
    const w = carWheel(c.R, tw, c.rims, c.rim); w.rotation.y = sx > 0 ? 0 : Math.PI; w.userData.wheel = true;
    const x = sx * (s.bodyX(za, c.R + 0.1) - tw / 2 + 0.01);
    if (za > 0) { const p = new THREE.Group(); p.position.set(x, c.R, za); g.add(p); p.add(w); steer.push(p); }
    else { w.position.set(x, c.R, za); g.add(w); }
    wheels.push({ m: w, R: c.R });
  }
  // left-hand drive: the driver sits on the car's left (+x when it faces +z). The seat's top (the cushion he sits on) is
  // about 0.28 m over the sill line, so a seated body's head clears the roof (H-point ~0.55 m on a saloon)
  let seatZ = s.zRF - 0.3; for (let z = s.zRF - 0.15; z >= s.zRF - 0.6; z -= 0.05) if (s.gTop(z - 0.1) > s.gTop(seatZ - 0.1) + 0.01) seatZ = z;   // his head under the roof's highest part (a fastback falls away fast)
  const sy = Math.max(c.clr + 0.12, Math.min(c.clr + 0.28, s.gTop(seatZ - 0.1) - 1.12)),   // his seated height to the top of his hair is 1.08 m: low roofs drop the seat
    dx = s.W2 * 0.44, wy = Math.max(sy + 0.47, c.belt - 0.03), wz = seatZ + 0.46;   /* the body is solid to the belt: a wheel under it is buried and the cockpit view lost it */
  const cab = buildCabin(c, s, { seatZ, sy, dx, wy, wz, zFA });
  cab.mesh.userData.cabin = true; body.add(cab.mesh);
  const live = { g, body, wheels, steer, wb: c.wb, R: c.R, len: c.len, wid: c.W, seat: [dx, sy, seatZ], wheelAt: [dx, wy, wz], door: [s.W2 + 0.5, 0, seatZ + 0.1],
    pedals: [[dx + 0.15, c.clr + 0.16, seatZ + 0.7], [dx - 0.15, c.clr + 0.16, seatZ + 0.7]], grips: [[0.15, 0.07, 0], [-0.15, 0.07, 0]], seats: cab.seats, roofAt: z => s.gTop(z),
    ride: 'car', maxV: { van: 18, pickup: 22, kei: 18, suv: 24, coupe: 30 }[c.style] || 26, acc: { van: 4, kei: 4, coupe: 8 }[c.style] || 6, brake: 10, steerMax: 0.6, radius: s.W2, camDist: 4 + c.len * 0.85, mass: c.style === 'kei' ? 4 : 6, lean: 0 };
  const sw = new THREE.Group(); sw.position.set(...live.wheelAt); sw.rotation.x = -0.9; g.add(sw);
  sw.add(geoPart(new THREE.TorusGeometry(0.17, 0.02, 6, 20), '#5A5361', { mat: 'plastic', ink: 0.004 }));   /* leather grey: a DARK rim vanished on the dark dash in the cockpit view */ live.wheelMesh = sw;
  sw.add(geoPart(new THREE.BoxGeometry(0.3, 0.035, 0.03), DARK, { mat: 'plastic', ink: false }), geoPart(new THREE.CylinderGeometry(0.05, 0.05, 0.05, 10).rotateX(Math.PI / 2), '#4A4452', { mat: 'plastic', ink: 0.002 }));   // spokes, hub
  { // the windscreen is near clear (a law in most places; GTA's cockpit looks through it), the side and rear glass tinted
    const gm = body.getObjectByName('car glass'), src = gm.geometry.index ? gm.geometry.toNonIndexed() : gm.geometry, P = src.attributes.position.array, keep = [], ws = [];
    for (let t = 0; t < P.length; t += 9) { const x = (P[t] + P[t + 3] + P[t + 6]) / 3, z = (P[t + 2] + P[t + 5] + P[t + 8]) / 3, ax = P[t + 3] - P[t], ay = P[t + 4] - P[t + 1], az = P[t + 5] - P[t + 2], bx = P[t + 6] - P[t], by = P[t + 7] - P[t + 1], bz = P[t + 8] - P[t + 2], nx = ay * bz - az * by, nz = ax * by - ay * bx,
        o = z > s.zRF + 0.02 && Math.abs(nz) > Math.abs(nx) * 1.2 ? ws : keep;   /* the panes that face forward, not the side glass under the A pillar */ for (let k = 0; k < 9; k++) o.push(P[t + k]); }
    const mk = a => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); q.computeVertexNormals(); return q; };
    if (ws.length) { gm.geometry = mk(keep); CAR_SCREEN ||= new THREE.MeshBasicMaterial({ color: '#9DB6D6', transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide });
      const w = new THREE.Mesh(mk(ws), CAR_SCREEN); w.layers.set(GLASS_LAYER); w.renderOrder = 2; w.name = 'car screen'; body.add(w); } }
  if (cab.door) { live.doorG = cab.door.g; g.add(cab.door.g); live.doorSet = cab.door.set; live.handle = cab.door.handle;
    // the door's window goes with the door: the greenhouse triangles over the door's span on the driver's side move into it
    const gm = body.getObjectByName('car glass'), D = cab.door;
    if (gm) { const src = gm.geometry.index ? gm.geometry.toNonIndexed() : gm.geometry, P = src.attributes.position.array, keep = [], win = [];
      for (let t = 0; t < P.length; t += 9) { const x = (P[t] + P[t + 3] + P[t + 6]) / 3, y = (P[t + 1] + P[t + 4] + P[t + 7]) / 3, z = (P[t + 2] + P[t + 5] + P[t + 8]) / 3;
        const into = x > 0.45 * s.gHW(z) && z < D.zh - 0.02 && z > D.zt + 0.02 && y < s.gTop(z) - 0.04;
        const out = into ? win : keep; for (let k = 0; k < 9; k += 3) out.push(P[t + k] - (into ? D.hx : 0), P[t + k + 1], P[t + k + 2] - (into ? D.zh : 0)); }
      if (win.length) { const mk = a => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); q.computeVertexNormals(); return q; };
        gm.geometry = mk(keep); const dw = new THREE.Mesh(mk(win), CAR_GLASS); dw.layers.set(GLASS_LAYER); dw.renderOrder = 2; dw.name = 'door glass'; D.g.add(dw); } } }
  return live;
}

// ---------------------------------------------------------------------------------------------- cabin (plan 24 V1)
// What the glass now shows: a dark tub over the sill line (a car's floor and footwells read as shadow from outside), two
// front seats (back and headrest above the sill), a rear bench where the body has room, the dash with its binnacle under
// the windscreen, the column and the rear-view mirror. Boxes in two colours (the trim and near-black), one mesh each.
// And the driver's door: a panel lofted on the body side between the cut lines, hinged at its front edge (door.set(k):
// 0 shut .. 1 open, 62 degrees), with a dark opening shown behind it once it moves.
function buildCabin(c, s, { seatZ, sy, dx, wy, wz, zFA }) {
  const r = rng(childSeed(c.seed, 'cabin')), trim = CABIN[Math.floor(r.f() * CABIN.length) % CABIN.length];
  const T = fuse(), D = fuse(), top = c.belt + 0.006, seats = [];
  // the tub: strips across the greenhouse base, a hair over the body's top
  const z0 = s.zE + 0.04, z1 = s.zA - 0.04, n = 8;
  for (let i = 0; i < n; i++) { const a = z0 + (z1 - z0) * i / n, b = z0 + (z1 - z0) * (i + 1) / n, w = 2 * Math.min(s.gHW(a), s.gHW(b)) * 0.96; if (w > 0.2) D.box(w, 0.012, b - a + 0.002, [0, top, (a + b) / 2]); }
  // a seat: cushion (under the sill, for the cockpit view), back leaned 0.2 rad, headrest
  const seat = (x, z, w, rear = false, bh = 0.62) => {
    T.box(w, 0.12, 0.5, [x, sy - 0.06, z + 0.02]);
    T.box(w, bh, 0.11, [x, sy + bh / 2, z - 0.28], [-0.2, 0, 0]);
    if (bh > 0.55 && sy + bh + 0.19 < s.gTop(z - 0.37) - 0.06) for (const hx of rear ? [-w * 0.3, w * 0.3] : [0])   // a headrest only where it clears the glass T.box(0.26, 0.18, 0.09, [x + hx, sy + bh + 0.1, z - 0.37], [-0.2, 0, 0]);
    seats.push([x, sy, z]);
  };
  seat(dx, seatZ, 0.5); seat(-dx, seatZ, 0.5);
  // the rear bench: 0.7-0.88 m behind the front seats, its back cut down to stay under the rear glass (a saloon's low C)
  const zr = seatZ - THREE.MathUtils.clamp(seatZ - s.zE - 0.42, 0.7, 0.88), bh = Math.min(0.62, s.gTop(zr - 0.34) - 0.05 - sy);
  if (zr - 0.33 > s.zE && bh > 0.34 && (c.doors >= 4 || ['wagon', 'suv', 'van', 'hatch'].includes(c.style))) seat(0, zr, 2 * s.gHW(zr) * 0.8, true, bh);
  // dash: from the wheel forward to where the windscreen comes down to it
  let dB = Math.max(s.zA - 0.6, wz + 0.07), dF = s.zA - 0.15; if (dF < dB + 0.12) dF = dB + 0.12;
  const dw = 2 * s.gHW((dB + dF) / 2) * 0.94;
  // every part sits ON another's face, never through it (the owner, 2026-12-08: "objects just inside each other"):
  // the dash top at belt + 0.04, its rear face at dB; the binnacle on top of it, the dials on the binnacle's rear face
  // under a hood; the screen and vents on the dash's rear face; a knee panel slopes from the dash's foot toward him
  const dTop = c.belt + 0.04;
  D.box(dw, 0.12, dF - dB, [0, dTop - 0.06, (dB + dF) / 2]);
  D.box(dw * 0.96, 0.05, 0.2, [0, dTop - 0.14, dB + 0.02], [0.55, 0, 0]);                    // the knee panel under the dash's lip
  D.box(0.3, 0.08, 0.12, [dx, dTop + 0.04, dB + 0.06]);                                     // the binnacle: dials on its rear face
  D.box(0.34, 0.018, 0.16, [dx, dTop + 0.089, dB + 0.04]);                                  // its hood, over the dials
  D.rod([dx, wy - 0.02, wz + 0.04], [dx, dTop - 0.08, dB + 0.12], 0.03);                    // the column, into the dash
  // the dials and the centre screen, lit (they read at night and in the cockpit view), each 3 mm proud of its face
  const G = fuse();
  for (const ox of [0.07, -0.07]) G.add(new THREE.CylinderGeometry(0.03, 0.03, 0.004, 18), [dx + ox, dTop + 0.04, dB - 0.003], [Math.PI / 2, 0, 0]);
  G.box(0.17, 0.08, 0.004, [0, dTop - 0.05, dB - 0.003]);
  D.box(0.26, 0.3, 0.12, [0, dTop - 0.27, dB + 0.04]);                                       // the centre stack under the screen
  for (const vx of [-dw * 0.36, dw * 0.36]) if (Math.abs(vx - dx) > 0.22) D.box(0.14, 0.04, 0.006, [vx, dTop - 0.04, dB - 0.003]);
  { const zm = s.zRF + 0.12, ry = s.roofY(zm); D.rod([0, ry, zm + 0.02], [0, ry - 0.07, zm], 0.012);   // rear-view mirror on its stem
    D.box(0.22, 0.055, 0.025, [0, ry - 0.095, zm]); G.box(0.2, 0.04, 0.004, [0, ry - 0.095, zm - 0.014]); }   // and its glass, facing him
  const mesh = new THREE.Group(); mesh.name = 'cabin';
  mesh.add(G.mesh('#6F93B4', { mat: 'glass', ink: 0.002, unlit: true }));
  mesh.add(T.mesh(trim, { mat: 'fabric', ink: 0.004 }), D.mesh(DASH, { mat: 'plastic', ink: 0.003 }));
  // the driver's door: hinge just behind the front wheel well, rear edge at the next cut
  const zh = Math.max(s.zA - 0.08, zFA + c.R * 1.3), zB = s.zRF + (s.zRR - s.zRF) * 0.48;
  const zt = c.doors >= 4 || c.style === 'van' ? zB - 0.02 : Math.max(s.zRR, -c.wb / 2 + c.R * 1.3);
  let door = null;
  if (zh - zt > 0.6) {
    const NZ = 10, NY = 6, ym = (c.belt + s.bot(zh)) / 2, hx = s.bodyX(zh, ym) + 0.008;
    const grid = (out, flip) => { const pos = [], idx = [];
      for (let i = 0; i <= NZ; i++) for (let j = 0; j <= NY; j++) { const z = zh + (zt - zh) * i / NZ, y0 = s.bot(z) + 0.1, y1 = c.belt - 0.012, y = y0 + (y1 - y0) * j / NY; pos.push(s.bodyX(z, y) + out - hx, y, z - zh); }
      for (let i = 0; i < NZ; i++) for (let j = 0; j < NY; j++) { const a = i * (NY + 1) + j, b = a + 1, cc = a + NY + 1, d = cc + 1; if (flip) idx.push(a, b, cc, b, d, cc); else idx.push(a, cc, b, b, cc, d); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
      if ((g.attributes.normal.getX(Math.floor(pos.length / 6)) > 0) === flip) { g.index.array.reverse(); g.computeVertexNormals(); }   // the face looks the way asked: out (+x) or in
      return g; };
    const dg = new THREE.Group(); dg.position.set(hx, 0, zh); dg.name = 'door';
    dg.add(geoPart(grid(0.008, false), c.paint, { mat: 'paint', ink: false }), geoPart(grid(0.0, true), trim, { mat: 'fabric', ink: false }));
    const handle = [s.bodyX(zt + 0.18, c.belt - 0.12) + 0.02 - hx, c.belt - 0.12, zt + 0.18 - zh];
    dg.add(geoPart(new THREE.BoxGeometry(0.03, 0.03, 0.14).translate(...handle), DARK, { mat: 'plastic', ink: false }));
    let hole = null;
    const set = k => {
      dg.rotation.y = -1.08 * k;
      if (k > 0.01 && !hole) { hole = geoPart(grid(0.003, false), '#120F18', { mat: 'plastic', ink: false }); hole.position.copy(dg.position); hole.name = 'door hole'; dg.parent?.add(hole); }
      if (hole) hole.visible = k > 0.01;
    };
    door = { g: dg, set, handle, zh, zt, hx };
  }
  return { mesh, seats, door };
}

// a car wheel facing +x: rounded tyre, rim, a face pattern (five / multi spoke, steel with holes, full cap)
function carWheel(R, w, style, rim) {
  const g = new THREE.Group(), T = fuse(), Rm = fuse(), D = fuse(), rr = R * 0.64;
  const prof = [[rr, -w / 2], [R * 0.93, -w / 2], [R, -w * 0.32], [R, w * 0.32], [R * 0.93, w / 2], [rr, w / 2]].map(([a, b]) => new THREE.Vector2(a, b));
  T.add(new THREE.LatheGeometry(prof, 22), [0, 0, 0], [0, 0, -Math.PI / 2]);
  D.add(new THREE.CylinderGeometry(rr, rr, w * 0.9, 20), [0, 0, 0], [0, 0, Math.PI / 2]);            // dark well inside the rim
  const fx = w * 0.38;
  Rm.add(new THREE.TorusGeometry(rr * 0.96, 0.016, 5, 22), [fx, 0, 0], [0, Math.PI / 2, 0]);        // rim lip
  if (style === 'cap') Rm.add(new THREE.CylinderGeometry(rr * 0.92, rr * 0.92, 0.03, 20), [fx - 0.01, 0, 0], [0, 0, Math.PI / 2]);
  else if (style === 'steel') { Rm.add(new THREE.CylinderGeometry(rr * 0.9, rr * 0.9, 0.02, 20), [fx - 0.02, 0, 0], [0, 0, Math.PI / 2]); for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; D.add(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 8), [fx - 0.008, Math.cos(a) * rr * 0.55, Math.sin(a) * rr * 0.55], [0, 0, Math.PI / 2]); } }
  else { const n = style === 'five' ? 5 : 10, sw = style === 'five' ? 0.05 : 0.022; for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2; Rm.add(new THREE.BoxGeometry(0.03, rr * 0.88, sw), [fx - 0.012, Math.cos(a) * rr * 0.46, Math.sin(a) * rr * 0.46], [a, 0, 0]); } }
  Rm.add(new THREE.CylinderGeometry(rr * 0.22, rr * 0.22, 0.05, 12), [fx, 0, 0], [0, 0, Math.PI / 2]);  // hub
  g.add(T.mesh(TYRE, { mat: 'rubber', ink: 0.006 }), D.mesh('#14121C', { mat: 'rubber', ink: false }), Rm.mesh(rim, { mat: 'metal', ink: 0.003 }));
  return g;
}
