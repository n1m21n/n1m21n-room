// Facility pads (plan 21 A5): a facility's whole plot, not one box on it. The industrial estate was a 379 x 264 m pad
// with an 18 m deep block across its middle and nothing else; schools, depots and yards the same. Now every pad gets a
// compound wall with its gate to the road, and the ground left round its main building is filled cell by cell from the
// facility's own programme: an estate grows sheds, yards of containers and trucks; a depot buses under canopies; a
// school wings, a playing field and trees; a dump heaps and skips; water works round tanks.
//
// Pure data, in the facility's own frame (u along its width w, v along its depth d, the gate side +v when front = 1):
//   padKit(f, { core, front, seed }) -> { parts, plants, cells }
//   parts   { t: 'box' | 'container' | 'cwall' | 'cyl' | 'cone' | 'block' | 'gable', u, v, y, w, h, d, r, rot, col, mat, small }
//   plants  { id, u, v, h, seed }    trees (drawn by the plant instancer, world/plantinst.js)
// small parts (vehicles, graves, gate leaves) are left out at far detail. tests/pad-check.mjs rasterises every pad and
// checks no stretch of bare ground over PAD.bare m is left.
import { rng, childSeed } from '../seed.js';

export const PAD = { wall: 2.2, inset: 3.2, gate: 7, apron: 3, bare: 20, seg: 18 };
// a front that invites: a sill wall to a seated knee and a railing to a raised hand (2026-12 owner: the solid wall hid
// every building); the pull to show off the front against the pull to guard it decides which an owner builds
export const FENCE = { sill: 0.75, rail: 1.75, open: 0.5 };
const SHED = ['#B8B2A6', '#9FA8A3', '#C9BFA8', '#A9B4BF', '#BFB3A0'], ROOF = ['#7E8A93', '#8F969A', '#A2573F', '#6F7F8C'];
// container liveries as they look after years at sea: faded, never brand-new (no logos: generic colours only)
const BOXC = ['#B0473A', '#2E5F86', '#C98F2E', '#3D6B4F', '#6E7F8C', '#C76A34', '#58616B', '#8C3B33', '#1F4466', '#D2C9B4', '#7A8A5C', '#A55C2E'];
// compound wall paint: what each kind of place can be seen in, one picked by its own seed
const WALLC = {
  education: ['#D8CFB6', '#C9D6C2', '#E2C9A0', '#C4D2DC'], health: ['#E4DED4', '#D2E0DA', '#E6D6CC'], safety: ['#C9CED6', '#C2B8A2', '#B9C4B4'],
  civic: ['#D4D0C6', '#D9C2A8', '#C6CBC0'], utility: ['#A9A090', '#B08A74', '#97A09C'], market: ['#D8C6A0', '#C99A7A', '#BFC49A'],
  culture: ['#D9CCB8', '#CBB4C4', '#B4C6C0', '#DDBB90'], transport: ['#B9B4AA', '#A8B2BC', '#C4AE8E'],
};
const TRIM = ['#8A4B3A', '#4E6A78', '#5E7A4A', '#6A5A78', '#E4DED0'];            // copings and the band along the foot
const PRINT = ['#F4F1E6', '#F2E49A', '#CFE3F7', '#F7C6C0', '#D4EFC4'], DAUB = ['#D7442E', '#E8A21E', '#2E7DB8', '#3C8C55', '#8E4A9E', '#E06A8A'];
export const COPE = { h: 0.12, over: 0.06, dado: 0.5, face: 0.03, bill: 0.32, art: 1 };
// what the outer face of a street wall carries: a coping and a foot band, and on some lengths what that place puts up
// (children's paintings at a school, bills where people pass to shop or see a show, a creeper where it is kept green)
function dress(o, r, f, seg, trim) {
  const { u, v, len, h, out } = seg, C = COPE, vf = v + out * (0.125 + C.face / 2);
  const flat = (du, y, w, hh, col, mat = 'paint', t = C.face) => o.parts.push({ t: 'box', u: u + du, v: vf, y, w, h: hh, d: t, col, mat, wall: true, small: true });
  o.parts.push({ t: 'box', u, v, y: h + C.h / 2, w: len, h: C.h, d: 0.25 + 2 * C.over, col: trim, mat: 'concrete', wall: true, small: true });
  flat(0, C.dado / 2, len - 0.04, C.dado, trim);
  if (len < 3 || h < 1.5) return;
  const pick = r.f(), mid = C.dado + (h - C.dado) / 2;
  if (f.group === 'education' && pick < 0.7) for (let x = -len / 2 + 0.8; x < len / 2 - 0.8; x += C.art * 1.3) {
    flat(x, mid, C.art, Math.min(C.art, h - C.dado - 0.2), r.pick(PRINT));
    for (let k = r.int(2, 4); k > 0; k--) o.parts.push({ t: 'box', u: u + x + r.range(-0.3, 0.3), v: vf + out * (0.01 + k * 0.004), y: mid + r.range(-0.25, 0.25), w: r.range(0.18, 0.45), h: r.range(0.15, 0.4), d: 0.01, col: r.pick(DAUB), mat: 'paint', wall: true, small: true });
  } else if ((f.group === 'market' || f.group === 'culture' || f.group === 'transport') && pick < 0.6) {
    for (let x = -len / 2 + 0.5, n = r.int(2, 7); n > 0 && x < len / 2 - 0.5; n--, x += r.range(C.bill, C.bill * 2.4))
      flat(x, mid + r.range(-0.12, 0.12), C.bill, C.bill * r.range(1.1, 1.5), r.pick(r.chance(0.7) ? PRINT : DAUB), 'paper', C.face + r.range(0, 0.012));
  } else if (pick < 0.45) {
    const leaf = r.pick(['#4E7A38', '#628E42', '#3E6E4A']), x0 = r.range(-len / 4, len / 4);
    for (let k = r.int(8, 18); k > 0; k--) flat(x0 + r.range(-len / 4, len / 4), h - r.range(0.05, h * 0.55), r.range(0.25, 0.6), r.range(0.18, 0.4), leaf, 'leaf', C.face + r.range(0, 0.04));
  } else flat(0, mid, len - 0.6, (h - C.dado) * 0.55, r.pick(TRIM), 'paint', 0.012);   // a painted panel
}

// what fills a pad: [kind, weight] by facility name, then by group
const BY_NAME = {
  'industrial estate': [['shed', 5], ['containers', 2], ['trucks', 2], ['tanks', 1]],
  'goods yard': [['containers', 4], ['shed', 2], ['trucks', 2]],
  'dump and recycling yard': [['heaps', 5], ['skips', 2], ['shed', 1]],
  'wholesale market and cold storage': [['canopy', 3], ['shed', 2], ['trucks', 2]],
  'sewage treatment plant': [['tanks', 5], ['pipes', 2], ['trees', 1]],
  'water works': [['tanks', 4], ['pipes', 2], ['trees', 1]],
  'substation': [['gantry', 3], ['transformers', 3], ['pylon', 1]],
  'bus depot': [['buses', 4], ['canopy', 1], ['block', 1]], 'tram depot': [['buses', 3], ['shed', 2]],
  'bus stand': [['buses', 3], ['canopy', 2]], 'interstate bus stand': [['buses', 3], ['canopy', 2], ['cars', 1]],
  'railway station': [['canopy', 2], ['cars', 2], ['trees', 1]], 'parking': [['cars', 5]],
  'ITI': [['shed', 2], ['block', 2], ['field', 1], ['trees', 1]],
  'cemetery': [['graves', 4], ['trees', 2]], 'cremation ground': [['canopy', 1], ['trees', 3], ['graves', 1]],
  'jetty and boatyard': [['shed', 2], ['containers', 1], ['trucks', 1]], 'petrol pump': [['canopy', 2], ['cars', 1]],
  'slaughterhouse': [['shed', 2], ['trucks', 1]], 'fish landing': [['canopy', 2], ['trucks', 1]], 'laundry yard': [['canopy', 2], ['trees', 1]],
};
const BY_GROUP = {
  education: [['block', 3], ['field', 2], ['trees', 2]], market: [['canopy', 3], ['trucks', 1], ['trees', 1]],
  utility: [['tanks', 2], ['shed', 1], ['trees', 1]], transport: [['buses', 2], ['canopy', 1], ['cars', 1]],
  health: [['trees', 2], ['cars', 2], ['block', 1]], safety: [['cars', 2], ['trees', 2], ['block', 1]],
  civic: [['trees', 2], ['cars', 2], ['block', 1]], culture: [['trees', 3], ['cars', 1], ['canopy', 1]],
};
const CELL = { shed: 30, containers: 24, heaps: 26, tanks: 24, buses: 28, canopy: 22, block: 26, field: 34, trees: 20, graves: 20, cars: 20, gantry: 22, transformers: 20, pylon: 20, pipes: 22, trucks: 20, skips: 20 };

// --------------------------------------------------------------------------------------------- the generators
// each fills a rect (cu, cv, rw x rd) and pushes parts and plants; along = the long side runs along u
// a bar from a to b (pad [u, v] at heights ya, yb): u v w d its footprint, so the pad's own checks read it like any part
const strut = (a, ya, b, yb, r, col, mat, small = false) => ({ t: 'strut', u: (a[0] + b[0]) / 2, v: (a[1] + b[1]) / 2, y: (ya + yb) / 2, du: b[0] - a[0], dy: yb - ya, dv: b[1] - a[1], r,
  w: Math.abs(b[0] - a[0]) + 2 * r, d: Math.abs(b[1] - a[1]) + 2 * r, col, mat, small });
const BUS_LEN = 8.8;              // m: the shortest bay a town bus fits (cars.js bus: wheelbase and overhangs)
const G = {
  shed(o, r, cu, cv, rw, rd) {
    const yard = rw >= rd && rd >= 22 && r.chance(0.5);   // trucks at its door: the shed steps back to leave them the cell's front 10 m
    const w = rw * 0.92, d = yard ? rd - 12 : rd * 0.8, sv = yard ? cv - 5.5 : cv, h = r.range(6, 9), along = w >= d, col = r.pick(SHED);
    o.parts.push({ t: 'gable', u: cu, v: sv, y: 0, w, h, d, along, col, roof: r.pick(ROOF) });
    const fw = Math.min(5, (along ? d : w) * 0.4);   // a roller door on its yard side
    o.parts.push({ t: 'box', u: cu + (along ? 0 : w / 2 + 0.05), v: sv + (along ? d / 2 + 0.05 : 0), y: 2.4, w: along ? fw : 0.1, h: 4.8, d: along ? 0.1 : fw, col: '#5E6366', mat: 'metal' });
    // the long wall that faces the yard: high windows either side of the door, a small door, the unit's board, drums and pallets
    const L = along ? w : d, half = (along ? d : w) / 2 + 0.07, face = (s, y, a, h, t, c, mat, off = half) => o.parts.push({ t: 'box', u: cu + (along ? s : off), v: sv + (along ? off : s), y, w: along ? a : t, h, d: along ? t : a, col: c, mat, small: true });
    for (const sd of [-1, 1]) for (let s = fw / 2 + 2; s + 0.8 < L / 2; s += 3.4) { face(sd * s, h - 1.7, 1.5, 1.1, 0.08, '#2E3A44', 'metal'); face(sd * s, h - 2.32, 1.75, 0.12, 0.2, '#8C8F90', 'concrete'); }
    if (L / 2 > fw / 2 + 1.6) face(fw / 2 + 0.9, 1.05, 0.95, 2.1, 0.09, r.pick(BOXC), 'metal');
    face(0, 5.35, Math.min(fw, 4), 0.7, 0.1, r.pick(['#F1E6C8', '#E0A82E', '#D9D2C2']), 'paint');
    for (let k = 0, n = r.int(2, 5); k < n; k++) { const s = -(fw / 2 + 0.9 + k * 0.85); if (-s > L / 2 - 0.4) break;
      if (r.chance(0.5)) face(s, 0.45, 0.65, 0.9, 0.65, r.pick(BOXC), 'metal', half + 0.45);
      else for (let m = 0, t = r.int(2, 5); m < t; m++) face(s, 0.09 + m * 0.18, 0.75, 0.13, 0.75, '#A9784E', 'wood', half + 0.5); }
    if (yard) G.trucks(o, r, cu, cv + rd / 2 - 4.6, w * 0.6, 9.2);
  },
  containers(o, r, cu, cv, rw, rd) {
    const along = rw >= rd, L = 6.058, W = 2.438, n = Math.max(1, Math.floor((along ? rw : rd) * 0.85 / (L + 0.8))), rows = Math.max(1, Math.floor((along ? rd : rw) * 0.8 / (W + 0.6)));
    for (let a = 0; a < n; a++) for (let b = 0; b < rows; b++) {
      const s = (a - (n - 1) / 2) * (L + 0.8), t = (b - (rows - 1) / 2) * (W + 0.6), stack = r.int(1, 3);
      // plan 23 A2: a real 20 ft box (padparts.js), door end either way, painted steel in the liners' faded colours
      for (let k = 0; k < stack; k++) o.parts.push({ t: 'container', u: cu + (along ? s : t), v: cv + (along ? t : s), y: 1.2955 + k * 2.591, w: along ? L : W, h: 2.591, d: along ? W : L, along, flip: r.chance(0.5), col: r.pick(BOXC), mat: 'steel' });
    }
  },
  trucks(o, r, cu, cv, rw, rd) {   // parked side by side along the long side, each pointing across it: cargo box, cab
    const along = rw >= rd, n = Math.max(1, Math.min(4, Math.floor((along ? rw : rd) / 4)));
    if ((along ? rd : rw) < 8.6) return G.cars(o, r, cu, cv, rw, rd);   // no room for a truck's 8.3 m: cars
    for (let k = 0; k < n; k++) { const s = (k - (n - 1) / 2) * 4, u = cu + (along ? s : 0), v = cv + (along ? 0 : s), col = r.pick(BOXC);
      const P = (off, y, a, h, b, c) => o.parts.push({ t: 'box', u: u + (along ? 0 : off), v: v + (along ? off : 0), y, w: along ? a : b, h, d: along ? b : a, col: c, mat: 'metal', small: true });
      P(-1.2, 1.9, 2.5, 2.9, 6, '#D9D2C2'); P(3.0, 1.4, 2.4, 2.4, 2.1, col); }
  },
  // water and sewage works: a round settling tank (low wall, water, rim, a walkway to the drive in the middle) or a
  // bank of rectangular filter beds, each open so the water shows
  tanks(o, r, cu, cv, rw, rd) {
    const wall = r.pick(['#C9C2B4', '#B4B9BC', '#D6D0C2']), water = r.pick(['#4E7C78', '#557A68', '#46727E']), h = r.range(1.3, 2.2);
    const box = (u, v, y, w, hh, d, col, mat, small) => o.parts.push({ t: 'box', u, v, y, w, h: hh, d, col, mat, small });
    if (r.chance(0.6)) {
      const n = rw > 30 || rd > 30 ? 2 : 1, R = Math.min(rw / n, rd) * 0.4;
      for (let k = 0; k < n; k++) { const u = cu + (k - (n - 1) / 2) * (rw / n);
        o.parts.push({ t: 'cyl', u, v: cv, y: h / 2, r: R, h, w: 2 * R, d: 2 * R, col: wall, mat: 'concrete' });
        o.parts.push({ t: 'cyl', u, v: cv, y: h + 0.02, r: R - 0.25, h: 0.04, w: 2 * R - 0.5, d: 2 * R - 0.5, col: water, mat: 'glass', small: true });
        o.parts.push({ t: 'ring', u, v: cv, y: h + 0.1, r: R - 0.12, tube: 0.18, w: 2 * R, d: 2 * R, col: wall, mat: 'concrete' });
        box(u, cv, h + 0.55, 2 * R, 0.14, 1.1, '#6F7478', 'steel');
        for (const e of [-0.55, 0.55]) { box(u, cv + e, h + 1.55, 2 * R, 0.06, 0.06, '#E0A82E', 'paint', true);
          for (let x = -R + 0.4; x < R; x += 1.8) box(u + x, cv + e, h + 1.07, 0.06, 0.96, 0.06, '#E0A82E', 'paint', true); }
        o.parts.push({ t: 'cyl', u, v: cv, y: h + 1.0, r: 0.45, h: 1.2, w: 0.9, d: 0.9, col: '#4E6A78', mat: 'metal', small: true }); }
    } else {
      const along = rw >= rd, L = (along ? rw : rd) * 0.9, T = (along ? rd : rw) * 0.8, n = Math.max(2, Math.floor(L / 5));
      const at = (s, t) => [cu + (along ? s : t), cv + (along ? t : s)], put = (s, t, y, ls, hh, lt, col, mat, small) => { const [u, v] = at(s, t); box(u, v, y, along ? ls : lt, hh, along ? lt : ls, col, mat, small); };
      for (let k = 0; k <= n; k++) put(-L / 2 + k * (L / n), 0, h / 2, 0.35, h, T, wall, 'concrete');
      for (const e of [-1, 1]) put(0, e * T / 2, h / 2, L, h, 0.35, wall, 'concrete');
      for (let k = 0; k < n; k++) put(-L / 2 + (k + 0.5) * (L / n), 0, h - 0.35, L / n - 0.35, 0.1, T - 0.35, water, 'glass', true);
      put(0, T / 2 + 0.5, 0.55, L, 0.5, 0.5, '#4E6A78', 'metal');            // the header pipe that feeds the beds
    }
  },
  // the big mains between the tanks: two or three painted pipes on saddles, a valve wheel on each
  pipes(o, r, cu, cv, rw, rd) {
    const along = rw >= rd, L = (along ? rw : rd) * 0.88, n = r.int(2, 3), col = r.pick(['#4E6A78', '#5E7A4A', '#8A4B3A']);
    const at = (s, t) => [cu + (along ? s : t), cv + (along ? t : s)];
    for (let k = 0; k < n; k++) { const t = (k - (n - 1) / 2) * 1.5, y = 0.9;
      o.parts.push(strut(at(-L / 2, t), y, at(L / 2, t), y, 0.32, col, 'metal'));
      for (let s = -L / 2 + 1; s < L / 2; s += 4) { const [u, v] = at(s, t); o.parts.push({ t: 'box', u, v, y: 0.3, w: 0.8, h: 0.6, d: 0.8, col: '#A9A497', mat: 'concrete', small: true }); }
      const [u, v] = at(r.range(-0.3, 0.3) * L, t); o.parts.push({ t: 'cyl', u, v, y: y + 0.55, r: 0.07, h: 0.5, w: 0.14, d: 0.14, col: '#3E4A52', mat: 'steel', small: true });
      o.parts.push({ t: 'ring', u, v, y: y + 0.85, r: 0.34, tube: 0.05, w: 0.72, d: 0.72, col: '#C0392E', mat: 'paint', small: true }); }
  },
  heaps(o, r, cu, cv, rw, rd) {
    const n = r.int(2, 3);
    for (let k = 0; k < n; k++) { const R = Math.min(rw, rd) * r.range(0.22, 0.32), h = R * r.range(0.4, 0.6); o.parts.push({ t: 'cone', u: cu + r.range(-0.25, 0.25) * rw, v: cv + r.range(-0.25, 0.25) * rd, y: h / 2, r: R, h, col: r.pick(['#8A7F6E', '#6F6A62', '#9C8E74', '#7A6F5A']), mat: 'soil' }); }
  },
  skips(o, r, cu, cv, rw, rd) {
    for (let k = 0; k < 4; k++) o.parts.push({ t: 'box', u: cu + (k % 2 - 0.5) * rw * 0.45, v: cv + ((k >> 1) - 0.5) * rd * 0.45, y: 0.8, w: 3.4, h: 1.6, d: 2, col: r.pick(['#2F6E9E', '#E0A82E', '#3C7A55']), mat: 'metal', small: true });
    o.parts.push({ t: 'cone', u: cu, v: cv, y: 1.2, r: Math.min(rw, rd) * 0.2, h: 2.4, col: '#7A6F5A', mat: 'soil' });
  },
  buses(o, r, cu, cv, rw, rd) {
    const along = rw >= rd, n = Math.max(1, Math.floor((along ? rd : rw) * 0.8 / 4)), L = Math.min(11, (along ? rw : rd) * 0.8);
    o.parts.push({ t: 'box', u: cu, v: cv, y: 5.6, w: rw * 0.9, h: 0.3, d: rd * 0.9, col: '#8F969A', mat: 'steel' });   // the canopy
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1]]) o.parts.push({ t: 'box', u: cu + a * rw * 0.43, v: cv + b * rd * 0.43, y: 2.8, w: 0.3, h: 5.6, d: 0.3, col: '#6F7478', mat: 'steel' });
    // the bays: real buses stand in them (towngen.js parked); a bay too short for a bus takes a taxi
    for (let k = 0; k < n; k++) { if (r.chance(0.2)) continue; const t = (k - (n - 1) / 2) * 4;
      o.bays.push({ u: cu + (along ? 0 : t), v: cv + (along ? t : 0), along, kind: L >= BUS_LEN ? 'bus' : 'taxi', flip: r.chance(0.3) }); }
  },
  canopy(o, r, cu, cv, rw, rd) {
    const w = rw * 0.88, d = rd * 0.82, h = r.range(4.2, 5.5);
    o.parts.push({ t: 'box', u: cu, v: cv, y: h, w, h: 0.25, d, col: r.pick(ROOF), mat: 'tin' });
    for (const a of [-1, 0, 1]) for (const b of [-1, 1]) o.parts.push({ t: 'box', u: cu + a * w * 0.46, v: cv + b * d * 0.46, y: h / 2, w: 0.25, h, d: 0.25, col: '#5E5A52', mat: 'steel' });
    for (const a of [-0.25, 0.25]) o.parts.push({ t: 'lamp', u: cu + a * w, v: cv, y: h - 0.22, w: 1.2, h: 0.08, d: 0.1, small: true });   // tube lights under the sheet (night)
    for (let k = 0; k < 4; k++) o.parts.push({ t: 'box', u: cu + (k - 1.5) * w * 0.22, v: cv, y: 0.45, w: w * 0.16, h: 0.9, d: d * 0.4, col: r.pick(['#A9784E', '#8C6A4A', '#B99A6A']), mat: 'wood', small: true });
  },
  block(o, r, cu, cv, rw, rd) {
    const along = rw >= rd, w = along ? rw * 0.9 : Math.min(rw * 0.9, 12), d = along ? Math.min(rd * 0.9, 12) : rd * 0.9;
    o.parts.push({ t: 'block', u: cu, v: cv, y: 0, w, d, floors: r.int(2, 3), col: o.wallCol });
  },
  field(o, r, cu, cv, rw, rd) {
    const w = rw * 0.9, d = rd * 0.86, along = w >= d;
    o.parts.push({ t: 'box', u: cu, v: cv, y: 0.03, w, h: 0.06, d, col: '#B89A6E', mat: 'soil' });
    for (const s of [-1, 1]) { const gu = cu + (along ? s * w * 0.45 : 0), gv = cv + (along ? 0 : s * d * 0.45);
      o.parts.push({ t: 'box', u: gu, v: gv, y: 2.2, w: along ? 0.12 : 6, h: 0.12, d: along ? 6 : 0.12, col: '#F2EFE6', mat: 'paint', small: true });
      for (const q of [-1, 1]) o.parts.push({ t: 'box', u: gu + (along ? 0 : q * 3), v: gv + (along ? q * 3 : 0), y: 1.1, w: 0.12, h: 2.2, d: 0.12, col: '#F2EFE6', mat: 'paint', small: true }); }
  },
  trees(o, r, cu, cv, rw, rd) {
    const n = Math.max(2, Math.round(rw * rd / 70));
    for (let k = 0; k < n; k++) { const id = r.chance(0.8) ? 'broadleaf' : 'conifer'; o.plants.push({ id, u: cu + r.range(-0.42, 0.42) * rw, v: cv + r.range(-0.42, 0.42) * rd, h: r.range(5, 11), seed: r.int(1, 1e6) }); }
  },
  graves(o, r, cu, cv, rw, rd) {
    for (let a = -rw * 0.42; a <= rw * 0.42; a += 2.6) for (let b = -rd * 0.42; b <= rd * 0.42; b += 3.2) if (r.chance(0.8))
      o.parts.push({ t: 'box', u: cu + a, v: cv + b, y: 0.25, w: 0.9, h: 0.5, d: 1.9, col: r.pick(['#D8D4CC', '#BDB8AE', '#E8E4DA']), mat: 'stone', small: true });
    if (r.chance(0.5)) o.plants.push({ id: 'conifer', u: cu, v: cv, h: r.range(6, 9), seed: r.int(1, 1e6) });
  },
  cars(o, r, cu, cv, rw, rd) {
    const along = rw >= rd, rows = Math.max(1, Math.floor((along ? rd : rw) / 6)), n = Math.max(1, Math.floor((along ? rw : rd) * 0.9 / 2.7));
    if ((along ? rd : rw) < 4.4 || (along ? rw : rd) < 2) return;   // too narrow to park in
    for (let b = 0; b < rows; b++) for (let k = 0; k < n; k++) { if (r.chance(0.3)) continue; const s = (k - (n - 1) / 2) * 2.7, t = (b - (rows - 1) / 2) * 6;
      // at a stop or a station the cars waiting are taxis (towngen.js parked stands real ones in these bays)
      if (o.taxis) { o.bays.push({ u: cu + (along ? s : t), v: cv + (along ? t : s), along: !along, kind: 'taxi', flip: b % 2 === 1 }); continue; }
      o.parts.push({ t: 'box', u: cu + (along ? s : t), v: cv + (along ? t : s), y: 0.75, w: along ? 1.8 : 4.2, h: 1.4, d: along ? 4.2 : 1.8, col: r.pick(['#E8E4DA', '#B8B4AC', '#2B2D33', '#A3362E', '#2F5D8C', '#F0C23A']), mat: 'metal', small: true }); }
  },
  // the switchyard: two braced portals carrying three phases on insulator strings, the wires running between them
  gantry(o, r, cu, cv, rw, rd) {
    const w = rw * 0.8, d = rd * 0.7, H = 8, col = '#9AA0A4', S = (a, y0, b, y1, rr = 0.07, c = col, small = false) => o.parts.push(strut(a, y0, b, y1, rr, c, 'steel', small));
    for (const b of [-1, 1]) { const v = cv + b * d / 2;
      for (const a of [-1, 1]) { const u = cu + a * w / 2;
        S([u - 0.3, v], 0, [u - 0.3, v], H, 0.09); S([u + 0.3, v], 0, [u + 0.3, v], H, 0.09);
        for (let y = 0; y < H - 0.1; y += 1.6) S([u - 0.3, v], y, [u + 0.3, v], y + 1.6, 0.04, col, true); }
      S([cu - w / 2, v], H, [cu + w / 2, v], H, 0.09); S([cu - w / 2, v], H - 0.7, [cu + w / 2, v], H - 0.7, 0.09);
      for (let x = -w / 2, k = 0; x < w / 2 - 0.1; x += w / 8, k++) S([cu + x, v], k % 2 ? H : H - 0.7, [cu + x + w / 8, v], k % 2 ? H - 0.7 : H, 0.04, col, true);
      for (let k = -1; k <= 1; k++) { const u = cu + k * w * 0.3; S([u, v], H - 0.75, [u, v], H - 1.7, 0.05);
        for (let y = H - 0.95; y > H - 1.65; y -= 0.22) o.parts.push({ t: 'cyl', u, v, y, r: 0.16, h: 0.08, w: 0.32, d: 0.32, col: '#6A3A2E', mat: 'paint', small: true }); } }
    for (let k = -1; k <= 1; k++) S([cu + k * w * 0.3, cv - d / 2], H - 1.7, [cu + k * w * 0.3, cv + d / 2], H - 1.7, 0.03, '#2E3338');
  },
  // the transformers: a tank on a plinth, cooling fins down both flanks, three ribbed bushings and an oil drum on top
  transformers(o, r, cu, cv, rw, rd) {
    const along = rw >= rd, n = (along ? rw : rd) > 16 ? 2 : 1, col = r.pick(['#7E8A70', '#8A9298', '#6E8078']);
    const box = (u, v, y, w, h, d, c, mat, small) => o.parts.push({ t: 'box', u, v, y, w, h, d, col: c, mat, small });
    for (let k = 0; k < n; k++) { const s = (k - (n - 1) / 2) * 7, u = cu + (along ? s : 0), v = cv + (along ? 0 : s);
      box(u, v, 0.2, 4, 0.4, 3.4, '#A9A497', 'concrete');
      box(u, v, 1.7, 2.6, 2.6, 2, col, 'metal');
      for (let q = -1.05; q <= 1.05; q += 0.3) for (const e of [-1, 1]) box(u + q, v + e * 1.35, 1.6, 0.08, 2.1, 0.6, col, 'metal', true);
      for (const q of [-0.8, 0, 0.8]) { o.parts.push({ t: 'cyl', u: u + q, v, y: 3.55, r: 0.09, h: 1.1, w: 0.18, d: 0.18, col: '#6A3A2E', mat: 'paint' });
        for (let y = 3.2; y < 3.95; y += 0.18) o.parts.push({ t: 'cyl', u: u + q, v, y, r: 0.19, h: 0.06, w: 0.38, d: 0.38, col: '#8C4A38', mat: 'paint', small: true }); }
      o.parts.push(strut([u - 1, v - 0.7], 3.5, [u + 1, v - 0.7], 3.5, 0.32, col, 'metal')); }
  },
  // one lattice pylon: four legs drawing in as they rise, braced, two cross arms with their strings
  pylon(o, r, cu, cv, rw, rd) {
    const H = r.range(16, 20), base = Math.min(3, Math.min(rw, rd) * 0.3), top = 0.7, col = '#8F969A', at = (y, a, b) => { const q = base + (top - base) * y / H; return [cu + a * q, cv + b * q]; };
    const C = [[-1, -1], [1, -1], [1, 1], [-1, 1]], n = 5;
    for (const [a, b] of C) o.parts.push(strut(at(0, a, b), 0, at(H, a, b), H, 0.11, col, 'steel'));
    for (let i = 0; i < n; i++) { const y0 = i * H / n, y1 = (i + 1) * H / n; for (let j = 0; j < 4; j++) { const [a, b] = C[j], [c, e] = C[(j + 1) % 4];
      o.parts.push(strut(at(y0, a, b), y0, at(y1, c, e), y1, 0.05, col, 'steel', true)); o.parts.push(strut(at(y1, a, b), y1, at(y1, c, e), y1, 0.05, col, 'steel', true)); } }
    for (const [y, L] of [[H - 0.4, 3.6], [H - 3, 4.4]]) { o.parts.push(strut([cu - L, cv], y, [cu + L, cv], y, 0.09, col, 'steel'));
      for (const a of [-1, 1]) o.parts.push(strut([cu + a * L, cv], y, [cu + a * L, cv], y - 1.1, 0.07, '#6A3A2E', 'paint')); }
  },
};

// --------------------------------------------------------------------------------------------- the pad
const overlap = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
// f: { name, group, w, d }; core: [u0, v0, u1, v1] the main building (left as it is); front: +1 / -1 (gate side), 0 both
const CROWN = 3;   // half a yard tree's crown, metres
// the gate stands in front of the main building's street door (gate: [u, v], when the caller knows it and it is on this
// run's side), else in line with the main building: the middle of the core's span along the run; kept a half gate from
// the run's ends. No core, or a core across this run, the run's middle
// joined: { l, r, f, b }: that edge runs on into another strip of the same plot (no wall there)
export function padKit(f, { core = null, gate = null, front = 1, seed = 1, walls = true, guard = 1, joined = {} } = {}) {
  const r = rng(seed), wr = rng(childSeed(seed, 'wall')), trim = wr.pick(TRIM);
  const o = { taxis: f.group === 'transport', parts: [], plants: [], cells: [], bays: [], wallCol: wr.pick(WALLC[f.group] || WALLC.civic) };
  // show against guard: what it holds (guard 0..1, the caller's: a night watch, a works yard) against its means to show off
  const show = r.range(0.3, 1) * (1 - guard), railed = show > FENCE.open * (1 - show);
  const hw = f.w / 2, hd = f.d / 2, m = PAD.inset;
  // the compound wall, in pieces (each built by the chunk it stands in), a gate gap on the road side
  if (walls) {
    const gates = front ? [front] : [1, -1];
    const run = (u0, v0, u1, v1, gap) => { const L = Math.hypot(u1 - u0, v1 - v0), n = Math.max(1, Math.ceil(L / PAD.seg)), alongU = Math.abs(u1 - u0) > Math.abs(v1 - v0);
      const atDoor = gate && alongU && gap;   // the gap is where the door is, on this strip or not: a door by a strip's edge opens both
      const cu = atDoor ? (gate[0] - u0) * Math.sign(u1 - u0) : core && alongU && core[0] < Math.max(u0, u1) && core[2] > Math.min(u0, u1) && !(core[1] < v0 + 0.5 && core[3] > v0 - 0.5) ? ((core[0] + core[2]) / 2 - u0) * Math.sign(u1 - u0) : L / 2;
      const gc = atDoor ? cu - PAD.gate / 4 : L <= PAD.gate + 0.6 ? L / 2 : Math.min(L - PAD.gate / 2 - 0.3, Math.max(PAD.gate / 2 + 0.3, cu)), mid0 = gc - PAD.gate / 2, mid1 = gc + PAD.gate / 2;
      for (let k = 0; k < n; k++) { let a = k / n * L, b = (k + 1) / n * L;
        const segs = gap ? [[a, Math.min(b, mid0)], [Math.max(a, mid1), b]] : [[a, b]];
        for (const [s0, s1] of segs) { if (s1 - s0 < 0.3) continue; const c = (s0 + s1) / 2, t = c / L, u = u0 + (u1 - u0) * t, v = v0 + (v1 - v0) * t;
          const lowW = gap && railed, h = lowW ? FENCE.sill : PAD.wall;
          o.parts.push({ t: 'cwall', u, v, y: h / 2, w: alongU ? s1 - s0 : 0.25, h, d: alongU ? 0.25 : s1 - s0, along: alongU, col: o.wallCol, mat: 'plaster', wall: true });
          if (gap && alongU) dress(o, wr, f, { u, v, len: s1 - s0, h, out: Math.sign(v0) }, trim);
          if (lowW) o.parts.push({ t: 'rail', u, v, y: FENCE.sill + (FENCE.rail - FENCE.sill) / 2, w: alongU ? s1 - s0 : 0.06, h: FENCE.rail - FENCE.sill, d: alongU ? 0.06 : s1 - s0, along: alongU, col: '#2F3A40', mat: 'steel', wall: true }); } }
      // each strip puts up the gate parts that stand on its own run
      const on = (x, half = 0.3) => x >= half - 0.3 && x <= L - half + 0.3;
      if (gap) { const c = gc, t = c / L, u = u0 + (u1 - u0) * t, v = v0 + (v1 - v0) * t;
        if (alongU && c >= 0 && c <= L) o.arch ||= { u, v, out: Math.sign(v0) };       // where a name goes up over the gate, facing the road
        for (const s of [-1, 1]) if (on(c + s * (PAD.gate / 2 + 0.3), 0.38)) o.parts.push({ t: 'box', u: u + (alongU ? s * (PAD.gate / 2 + 0.3) : 0), v: v + (alongU ? 0 : s * (PAD.gate / 2 + 0.3)), y: 1.4, w: 0.6, h: 2.8, d: 0.6, col: o.wallCol, mat: 'plaster', wall: true });
        for (const s of [-1, 1]) if (on(c + s * (PAD.gate / 2 + 0.3), 0.38)) o.parts.push({ t: 'box', u: u + (alongU ? s * (PAD.gate / 2 + 0.3) : 0), v: v + (alongU ? 0 : s * (PAD.gate / 2 + 0.3)), y: 2.92, w: 0.76, h: 0.24, d: 0.76, col: trim, mat: 'concrete', wall: true, small: true });   // the pier caps
        // the gate: two grille leaves, one swung back against the wall inside (open by day: the place is in use), one shut
        if (on(c - PAD.gate / 4, PAD.gate / 4)) o.parts.push({ t: 'rail', gate: true, u: u - (alongU ? PAD.gate / 4 : 0), v: v - (alongU ? 0 : PAD.gate / 4), y: 0.95, w: alongU ? PAD.gate / 2 - 0.2 : 0.06, h: 1.8, d: alongU ? 0.06 : PAD.gate / 2 - 0.2, along: alongU, col: '#3E4A52', mat: 'steel', small: true });
        // the open leaf folds back on whichever side has room inside the plot and clear of the building
        const leaf = PAD.gate / 2 - 0.2, in_ = -Math.sign(alongU ? v0 : u0);
        for (const side of [1, -1]) {
          const along = gc + side * (PAD.gate / 2 + 0.7), lu = alongU ? u + side * (PAD.gate / 2 + 0.7) : u + in_ * PAD.gate / 4, lv = alongU ? v + in_ * PAD.gate / 4 : v + side * (PAD.gate / 2 + 0.7);
          const w = alongU ? 0.06 : leaf, d = alongU ? leaf : 0.06;
          if (along < 0 || along > L || (core && overlap([lu - w / 2, lv - d / 2, lu + w / 2, lv + d / 2], core))) continue;
          o.parts.push({ t: 'rail', gate: true, u: lu, v: lv, y: 0.95, w, h: 1.8, d, along: !alongU, col: '#3E4A52', mat: 'steel', small: true });
          break;
        } } };
    if (!joined.f) run(-hw + 0.3, hd - 0.3, hw - 0.3, hd - 0.3, gates.includes(1));
    if (!joined.b) run(-hw + 0.3, -hd + 0.3, hw - 0.3, -hd + 0.3, gates.includes(-1));
    if (!joined.l) run(-hw + 0.3, -hd + 0.3, -hw + 0.3, hd - 0.3, false);
    if (!joined.r) run(hw - 0.3, -hd + 0.3, hw - 0.3, hd - 0.3, false);
  }
  // the cells: the ground inside the wall, in cells sized for the programme, skipping the core
  const prog = BY_NAME[f.name] || BY_GROUP[f.group] || [['trees', 1]], tot = prog.reduce((a, p) => a + p[1], 0);
  const S = prog.reduce((a, [k, w]) => a + CELL[k] * w, 0) / tot, W = f.w - 2 * m, D = f.d - 2 * m;
  if (W < 4 || D < 4) return o;
  const nu = Math.max(1, Math.round(W / S)), nv = Math.max(1, Math.round(D / S)), su = W / nu, sv = D / nv;
  const C = core && [core[0] - 1.5, core[1] - 1.5, core[2] + 1.5, core[3] + 1.5];
  for (let a = 0; a < nu; a++) for (let b = 0; b < nv; b++) {
    let R = [-hw + m + a * su + 1, -hd + m + b * sv + 1, -hw + m + (a + 1) * su - 1, -hd + m + (b + 1) * sv - 1];
    if (C && overlap(R, C)) {   // trim the cell to the biggest side of it clear of the core
      const cand = [[R[0], R[1], Math.min(R[2], C[0]), R[3]], [Math.max(R[0], C[2]), R[1], R[2], R[3]], [R[0], R[1], R[2], Math.min(R[3], C[1])], [R[0], Math.max(R[1], C[3]), R[2], R[3]]]
        .filter(q => q[2] - q[0] > 0 && q[3] - q[1] > 0).sort((p, q) => (q[2] - q[0]) * (q[3] - q[1]) - (p[2] - p[0]) * (p[3] - p[1]));
      R = cand[0]; if (!R || Math.min(R[2] - R[0], R[3] - R[1]) < 3) continue;
    }
    let x = r.f() * tot, kind = prog[0][0]; for (const [k, w] of prog) { x -= w; if (x <= 0) { kind = k; break; } }
    const rw = R[2] - R[0], rd = R[3] - R[1];
    if (Math.min(rw, rd) < 7 && ['shed', 'buses', 'field', 'containers', 'tanks', 'block', 'pylon', 'transformers'].includes(kind)) kind = rw * rd > 40 ? 'trees' : 'cars';
    o.cells.push({ R, kind }); G[kind](o, r, (R[0] + R[2]) / 2, (R[1] + R[3]) / 2, rw, rd);
  }
  // the way from the street to the front is kept open: no tree whose crown would stand between the road and the name board
  if (core && front) o.plants = o.plants.filter(p => !(p.u > core[0] - CROWN && p.u < core[2] + CROWN && (front > 0 ? p.v > core[3] : p.v < core[1])));
  return o;
}
// a part's footprint [u0, v0, u1, v1] in the pad's frame (the checks, and what counts as covered ground)
export function footprint(p) {
  if (p.t === 'cyl' || p.t === 'cone') return [p.u - p.r, p.v - p.r, p.u + p.r, p.v + p.r];
  return [p.u - p.w / 2, p.v - p.d / 2, p.u + p.w / 2, p.v + p.d / 2];
}
