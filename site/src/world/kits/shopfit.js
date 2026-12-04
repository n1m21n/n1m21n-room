// Shop interiors: the ground-floor unit behind a shopfront, fitted out for its kind (grocery aisles, a kiosk's wall of
// small goods, clothes rails, a cafe's counter and tables, record bins), with a counter where the keeper stands and
// a seeded price list. Frame: the unit's centre on its floor, x across the frontage, +z toward the street (the
// shopfront), so the door side matches the shopfront's doorAt. Pure plan (planFit) + build (buildFit), like the kits.
import * as THREE from 'three';
import { rng, childSeed } from '../seed.js';
import { box, at, canvasTex, tiledBox } from '../parts.js';
import { PAL } from '../../textures.js';

// what each kind sells, with a base price in the nation's currency (constant 2026 value, like social/kit.js) and what it
// does for him: food and drink move his motives at once, the rest goes in his bag. Prices vary +-15% by shop.
export const GOODS = {
  grocery: [
    { id: 'bread', label: 'a loaf of bread', price: 3, eat: { hunger: 0.15 } },
    { id: 'fruit', label: 'a bag of fruit', price: 4, eat: { hunger: 0.12, comfort: 0.03 } },
    { id: 'milk', label: 'milk', price: 2, eat: { hunger: 0.06 } },
    { id: 'rice', label: 'a sack of rice', price: 14 },
    { id: 'soap', label: 'soap', price: 3, eat: { hygiene: 0.08 } },
    { id: 'flowers', label: 'flowers', price: 6, eat: { comfort: 0.08, fun: 0.04 } },
  ],
  kiosk: [
    { id: 'paper', label: 'the paper', price: 2, eat: { curiosity: 0.1 } },
    { id: 'cola', label: 'a cold drink', price: 2, eat: { hunger: 0.04, energy: 0.05 } },
    { id: 'snack', label: 'a snack', price: 2, eat: { hunger: 0.06, fun: 0.03 } },
    { id: 'gum', label: 'gum', price: 1, eat: { fun: 0.02 } },
    { id: 'topup', label: 'phone credit', price: 10, eat: { social: 0.08 } },
  ],
  clothes: [
    { id: 'tee', label: 'a tee', price: 18, eat: { pride: 0.08 } },
    { id: 'scarf', label: 'a scarf', price: 12, eat: { comfort: 0.05 } },
    { id: 'trousers', label: 'trousers', price: 30, eat: { pride: 0.08 } },
    { id: 'shoes', label: 'shoes', price: 45, eat: { pride: 0.12, comfort: 0.05 } },
    { id: 'jacket', label: 'a jacket', price: 65, eat: { pride: 0.18, comfort: 0.08 } },
  ],
  cafe: [
    { id: 'coffee', label: 'a coffee', price: 4, eat: { energy: 0.15 } },
    { id: 'tea', label: 'a tea', price: 3, eat: { energy: 0.08, comfort: 0.06 } },
    { id: 'pastry', label: 'a pastry', price: 4, eat: { hunger: 0.1, fun: 0.04 } },
    { id: 'sandwich', label: 'a sandwich', price: 7, eat: { hunger: 0.25 } },
    { id: 'juice', label: 'a juice', price: 5, eat: { hunger: 0.05, energy: 0.05 } },
  ],
  records: [
    { id: 'single', label: 'a single', price: 6, eat: { fun: 0.08 } },
    { id: 'tape', label: 'a tape', price: 5, eat: { fun: 0.06 } },
    { id: 'usedlp', label: 'a used LP', price: 9, eat: { fun: 0.15 } },
    { id: 'lp', label: 'a new LP', price: 28, eat: { fun: 0.25, pride: 0.05 } },
    { id: 'poster', label: 'a poster', price: 4, eat: { pride: 0.03 } },
  ],
};
export function priceList(s) {
  const r = rng(childSeed(s.seed, 'prices'));
  return (GOODS[s.kind] || []).map(g => ({ ...g, price: Math.max(1, Math.round(g.price * r.range(0.85, 1.15))) }));
}

const LOOK = {
  grocery: { wall: '#F4EFD8', floor: ['#EDEBE2', '#C9D6CF'], shelf: '#E6E1D3' },
  kiosk: { wall: '#F6E27A', floor: ['#B9B4A8', '#A9A496'], shelf: '#8C5A3C' },
  clothes: { wall: '#F1E9D2', floor: ['#C9A27A', '#BC9468'], shelf: '#141026' },
  cafe: { wall: '#E8C6A0', floor: ['#8C5A3C', '#7A4C32'], shelf: '#5A4A6E' },
  records: { wall: '#B8B5F0', floor: ['#3A3550', '#2E2A42'], shelf: '#8C5A3C' },
};
const GOODS_COL = ['#E8263F', '#2E3BDB', '#F2643A', '#2E9E5B', '#FBF8E8', '#E0368F', '#F4D35E', '#3FC1B0'];
const floorTex = {};
const floorOf = k => floorTex[k] ||= canvasTex(64, 64, (g, w, h) => { const [a, b] = LOOK[k].floor; g.fillStyle = a; g.fillRect(0, 0, w, h); g.fillStyle = b; if (k === 'grocery' || k === 'kiosk') { g.fillRect(0, 0, w / 2, h / 2); g.fillRect(w / 2, h / 2, w / 2, h / 2); } else for (let y = 0; y < h; y += 16) g.fillRect(0, y, w, 2); });

// the plan: counter, keeper and customer spots (unit frame), so the world can stand the keeper and know where to talk
export function planFit(s, W, D) {
  const door = s.doorAt || 1, side = -door;                                 // the counter sits across from the door
  const kiosk = s.kind === 'kiosk';
  const counter = kiosk ? { x: 0, z: -D / 2 + 1.6, w: Math.min(W - 0.5, 4), d: 0.55 } : { x: side * (W / 2 - 0.75), z: D / 2 - 2.0 - Math.min(1.2, D * 0.1), w: 0.55, d: Math.min(2.6, 1.3 + D * 0.1) };
  const keeper = kiosk ? { x: 0, z: counter.z - 0.65, ry: 0 } : { x: side * (W / 2 - 0.3), z: counter.z, ry: side > 0 ? -Math.PI / 2 : Math.PI / 2 };
  const talk = kiosk ? { x: 0, z: counter.z + 0.7 } : { x: counter.x - side * 0.75, z: counter.z };
  return { door, side, counter, keeper, talk, W, D };
}

// shelving: a unit of boards with goods on it, along x (w) and depth d, at (x, z)
function shelf(g, r, x, z, w, d, h, col, rows, ry = 0, goods = true, small = false) {
  const u = new THREE.Group();
  u.add(at(box(w, h, 0.04, col, { ink: 0.004 }), 0, h / 2, -d / 2 + 0.02));
  for (const sx of [-1, 1]) u.add(at(box(0.04, h, d, col, { ink: 0.004 }), sx * (w / 2 - 0.02), h / 2, 0));
  for (let k = 0; k < rows; k++) {
    const y = 0.12 + k * (h - 0.2) / rows;
    u.add(at(box(w - 0.06, 0.03, d, col, { ink: 0.003 }), 0, y, 0));
    if (!goods) continue;
    for (let x0 = -w / 2 + 0.06; x0 < w / 2 - 0.12;) {
      const bw = r.range(small ? 0.06 : 0.1, small ? 0.12 : 0.22), bh = r.range(0.12, Math.min(0.3, (h - 0.2) / rows - 0.04));
      u.add(at(box(bw, bh, d * 0.7, r.pick(GOODS_COL), { ink: 0.002 }), x0 + bw / 2, y + 0.015 + bh / 2, 0.02)); x0 += bw + 0.02;
    }
  }
  u.position.set(x, 0, z); u.rotation.y = ry; g.add(u);
}
function rail(g, r, x, z, len, ry) {                                           // a clothes rail with hangers
  const u = new THREE.Group();
  u.add(at(box(len, 0.03, 0.03, PAL.ink, { ink: false }), 0, 1.55, 0));
  for (const sx of [-1, 1]) u.add(at(box(0.03, 1.55, 0.03, PAL.ink, { ink: false }), sx * len / 2, 0.775, 0));
  for (let t = -len / 2 + 0.12; t < len / 2 - 0.1; t += r.range(0.09, 0.14)) {
    const h = r.range(0.55, 0.95);
    u.add(at(box(0.05, h, 0.42, r.pick(['#E0368F', '#2E3BDB', '#141026', '#F2643A', '#9AD0C2', '#F4D35E', '#5A22B8', '#FBF8E8']), { ink: 0.003 }), t, 1.52 - h / 2, 0));
  }
  u.position.set(x, 0, z); u.rotation.y = ry; g.add(u);
}
function bin(g, r, x, z, w, d) {                                              // a record crate: sleeves standing on edge
  g.add(at(box(w, 0.75, d, '#8C5A3C', { ink: 0.004 }), x, 0.375, z));
  for (let t = -d / 2 + 0.06; t < d / 2 - 0.04; t += 0.035) g.add(at(box(w - 0.08, 0.32, 0.012, r.pick(GOODS_COL.concat(['#141026', '#141026'])), { ink: false }), x, 0.85, z + t));
}
function tableSet(g, r, x, z, top) {
  g.add(at(box(0.62, 0.04, 0.62, PAL.white, { ink: 0.004 }), x, 0.74, z)); g.add(at(box(0.06, 0.72, 0.06, PAL.ink, { ink: false }), x, 0.36, z));
  for (const sx of [-1, 1]) { g.add(at(box(0.4, 0.05, 0.4, top, { ink: 0.004 }), x + sx * 0.55, 0.45, z)); g.add(at(box(0.04, 0.45, 0.04, PAL.ink, { ink: false }), x + sx * 0.55, 0.225, z)); g.add(at(box(0.4, 0.4, 0.04, top, { ink: 0.003 }), x + sx * 0.75, 0.68, z)); }
  if (r.chance(0.6)) g.add(at(box(0.08, 0.1, 0.08, '#FBF8E8', { ink: 0.002 }), x + 0.1, 0.81, z - 0.05));
}

// the fitted unit. cut: the cutaway walls (1 m, so the camera sees in), as the building's interiors
export function buildFit(s, W, D, FH, { cut = true } = {}) {
  const g = new THREE.Group(), r = rng(childSeed(s.seed, 'fit')), L = LOOK[s.kind] || LOOK.grocery, P = planFit(s, W, D), wallH = cut ? 1.0 : FH - 0.05;
  g.name = `shopfit:${s.kind}:${s.seed}`;
  g.add(at(tiledBox(W, 0.04, D, floorOf(s.kind), 0.6, { ink: false }), 0, 0.02, 0));
  g.add(at(box(W, wallH, 0.08, L.wall, { ink: 0.006 }), 0, wallH / 2, -D / 2 + 0.04));
  for (const sx of [-1, 1]) g.add(at(box(0.08, wallH, D, L.wall, { ink: 0.006 }), sx * (W / 2 - 0.04), wallH / 2, 0));
  const back = -D / 2 + 0.3, frontLim = D / 2 - 2.4, run = Math.max(1, frontLim - back);
  const C = P.counter;
  // the counter: body, top, till; a record shop puts a turntable on it, a cafe its machine and a pastry case
  g.add(at(box(C.w, 0.95, C.d, L.shelf, { ink: 0.006 }), C.x, 0.475, C.z));
  g.add(at(box(C.w + 0.06, 0.05, C.d + 0.06, '#FBF8E8', { ink: 0.004 }), C.x, 0.975, C.z));
  g.add(at(box(0.3, 0.16, 0.24, '#141026', { ink: 0.003 }), C.x + (s.kind === 'kiosk' ? C.w / 2 - 0.4 : 0), 1.08, C.z + (s.kind === 'kiosk' ? 0 : 0.3)));
  if (s.kind === 'records') { g.add(at(box(0.42, 0.08, 0.36, '#2A2340', { ink: 0.003 }), C.x, 1.04, C.z - 0.3)); g.add(at(box(0.3, 0.012, 0.3, '#0B0B0B', { ink: false }), C.x, 1.085, C.z - 0.3)); }
  if (s.kind === 'cafe') {
    g.add(at(box(0.36, 0.42, 0.4, '#C9C2B0', { ink: 0.004 }), C.x, 1.2, C.z - 0.35));
    g.add(at(box(C.w, 0.3, 0.5, '#BFE6F0', { ink: 0.003 }), C.x, 1.15, C.z + 0.35));
    for (let k = 0; k < 4; k++) g.add(at(box(0.1, 0.05, 0.1, r.pick(['#E2B07A', '#C8553D', '#F6E27A']), { ink: false }), C.x - 0.15 + (k % 2) * 0.3, 1.04, C.z + 0.25 + (k >> 1) * 0.18));
  }
  const wallSide = P.side, doorSide = P.door, rot = sx => (sx > 0 ? -Math.PI / 2 : Math.PI / 2);
  // the free floor: wall to wall less the counter's strip, back shelf to the entry zone; fittings fill it on a grid
  const xa = wallSide > 0 ? -W / 2 + 0.6 : -W / 2 + 1.9, xb = wallSide > 0 ? W / 2 - 1.9 : W / 2 - 0.6;
  const za = back + 0.7, zb = D / 2 - 1.7, grid = (a, e, step, pad) => { const n = Math.max(1, Math.floor((e - a - 2 * pad) / step) + 1), w = (n - 1) * step, o = (a + e) / 2 - w / 2; return [...Array(n).keys()].map(k => o + k * step); };
  const easel = (x, z) => { g.add(at(box(0.6, 0.9, 0.05, '#141026', { ink: 0.004 }), x, 0.75, z)); for (let k = 0; k < 4; k++) g.add(at(box(r.range(0.25, 0.45), 0.03, 0.01, '#FBF8E8', { ink: false }), x, 1.0 - k * 0.14, z + 0.03)); g.add(at(box(0.05, 0.5, 0.3, '#8C5A3C', { ink: false }), x, 0.25, z - 0.1)); };
  if (s.kind === 'grocery') {
    shelf(g, r, 0, back, W - 0.3, 0.4, 1.8, L.shelf, 5);                                                  // back wall
    shelf(g, r, doorSide * (W / 2 - 0.28), (back + zb) / 2 + 0.2, zb - back - 0.4, 0.4, 1.6, L.shelf, 4, rot(doorSide));
    const cz0 = C.z - C.d / 2 - 0.4; if (cz0 - back > 1.4) shelf(g, r, wallSide * (W / 2 - 0.28), (back + 0.9 + cz0) / 2, cz0 - back - 0.9, 0.4, 1.6, L.shelf, 4, rot(wallSide));
    g.add(at(box(0.7, 1.9, 0.6, '#EDEBE2', { ink: 0.006 }), wallSide * (W / 2 - 0.45), 0.95, back + 0.2));   // a drinks fridge
    g.add(at(box(0.58, 1.6, 0.02, '#BFE6F0', { ink: 0.003 }), wallSide * (W / 2 - 0.45), 1.0, back + 0.51));
    const len = zb - za - 0.6;
    if (len > 1.2) for (const x of grid(xa + 0.4, xb - 0.4, 1.8, 0.3)) for (const sx of [-1, 1]) shelf(g, r, x + sx * 0.19, za + 0.3 + len / 2, len, 0.36, 1.35, L.shelf, 3, rot(-sx));   // aisles: gondolas back to back
    for (let k = 0; k < 3; k++) g.add(at(box(0.4, 0.22, 0.3, '#E8263F', { ink: 0.003 }), doorSide * (W / 2 - 0.6), 0.11 + k * 0.08, D / 2 - 0.7));   // baskets
  }
  if (s.kind === 'kiosk') {
    shelf(g, r, 0, back, W - 0.2, 0.3, 2.0, L.shelf, 7, 0, true, true);                                     // the wall of small goods behind him
    g.add(at(box(0.6, 1.1, 0.3, '#2E3BDB', { ink: 0.004 }), doorSide * (W / 2 - 0.45), 0.55, D / 2 - 0.6));   // the paper rack
    for (let k = 0; k < 4; k++) g.add(at(box(0.5, 0.02, 0.22, r.pick(['#FBF8E8', '#F1E9D2', '#F4D35E']), { ink: false }), doorSide * (W / 2 - 0.45), 0.3 + k * 0.24, D / 2 - 0.42));
    g.add(at(box(0.7, 1.9, 0.6, '#EDEBE2', { ink: 0.006 }), wallSide * (W / 2 - 0.45), 0.95, C.z + 1.2)); g.add(at(box(0.58, 1.6, 0.02, '#BFE6F0', { ink: 0.003 }), wallSide * (W / 2 - 0.45), 1.0, C.z + 1.51));
    for (const sx of [-1, 1]) { const z0 = C.z + 2.0, len = D / 2 - 1.4 - z0; if (len > 0.8) shelf(g, r, sx * (W / 2 - 0.22), z0 + len / 2, len, 0.3, 1.5, L.shelf, 5, rot(sx), true, true); }
    const z0 = C.z + 1.5, len = D / 2 - 2.3 - z0;                             // a wide kiosk is a corner store: low stands in the middle
    if (W > 5.5 && len > 1.2) for (const x of grid(-W / 2 + 1.6, W / 2 - 1.6, 2.2, 0.2)) for (const sx of [-1, 1]) shelf(g, r, x + sx * 0.17, z0 + len / 2, len, 0.32, 1.1, L.shelf, 3, rot(-sx), true, true);
  }
  if (s.kind === 'clothes') {
    rail(g, r, wallSide * (W / 2 - 0.35), (back + 0.4 + C.z - C.d / 2 - 0.3) / 2, Math.max(0.8, C.z - C.d / 2 - 0.7 - back), Math.PI / 2);
    rail(g, r, doorSide * (W / 2 - 0.35), (za + zb) / 2, zb - za, Math.PI / 2);
    rail(g, r, 0, back + 0.25, W - 1.0, 0);
    const xs = grid(xa + 0.6, xb - 0.6, 2.1, 0.2), zs = grid(za + 0.8, zb - 0.3, 2.6, 0.2);
    xs.forEach((x, k) => zs.forEach((tz, m) => {
      if ((k + m) % 2 === 0) {                                                 // a table of folded stacks
        g.add(at(box(1.1, 0.8, 0.7, '#8C5A3C', { ink: 0.005 }), x, 0.4, tz));
        for (let n = 0; n < 6; n++) for (let j = 0; j < r.int(2, 4); j++) g.add(at(box(0.3, 0.05, 0.25, r.pick(GOODS_COL), { ink: 0.002 }), x - 0.36 + (n % 3) * 0.36, 0.83 + j * 0.055, tz - 0.15 + (n > 2) * 0.3));
      } else rail(g, r, x, tz, 1.6, Math.PI / 2);                              // an island rail
    }));
    g.add(at(box(0.5, 1.7, 0.04, '#BFE6F0', { ink: 0.004 }), doorSide * (W / 2 - 0.1), 1.05, back + 0.9, rot(doorSide)));   // the mirror
    g.add(at(box(0.9, 2.0, 0.04, '#E0368F', { ink: 0.004 }), wallSide * (W / 2 - 0.55), 1.0, back + 0.9, 0));                // fitting-room curtain
  }
  if (s.kind === 'cafe') {
    easel(wallSide * (W / 2 - 1.2), C.z + C.d / 2 + 0.6);                     // the chalk menu by the counter
    shelf(g, r, wallSide * (W / 2 - 0.25), back + 0.7, 1.2, 0.3, 1.5, '#5A4A6E', 3, rot(wallSide), true, true);   // cups and tins behind
    shelf(g, r, 0, back, Math.min(2.4, W - 1.2), 0.3, 1.0, '#5A4A6E', 2, 0, true, true);
    for (const x of grid(xa, xb, 1.9, 0.6)) for (const z of grid(za, zb, 1.8, 0.5)) {
      tableSet(g, r, x, z, s.bg);
      g.add(at(box(0.3, 0.16, 0.3, '#F6E27A', { ink: 0.003 }), x, 2.35, z));   // the pendant shade over it
    }
  }
  if (s.kind === 'records') {
    for (const sx of [-1, 1]) {                                                 // sleeves faced out on the side walls
      const len = sx === wallSide ? C.z - C.d / 2 - back - 0.6 : run;
      for (let t = 0; t < len - 0.3; t += 0.34) for (let k = 0; k < 2; k++) g.add(at(box(0.02, 0.3, 0.3, r.pick(GOODS_COL.concat(['#141026'])), { ink: 0.002 }), sx * (W / 2 - 0.1), 1.25 + k * 0.36, back + 0.3 + t, 0));
    }
    const bl = Math.min(2.2, zb - za - 0.4);
    for (const x of grid(xa + 0.3, xb - 0.3, 1.4, 0.2)) for (const z of grid(za, zb, bl + 1.1, 0.2)) bin(g, r, x, z, 0.5, bl);
    shelf(g, r, 0, back, W - 0.4, 0.3, 1.0, '#8C5A3C', 2);
    g.add(at(box(0.5, 0.9, 0.4, '#2A2340', { ink: 0.004 }), doorSide * (W / 2 - 0.5), 0.45, back + 0.6));   // the listening post
    g.add(at(box(0.3, 0.2, 0.06, '#141026', { ink: 0.003 }), doorSide * (W / 2 - 0.5), 1.4, back + 0.5));
  }
  g.userData.fit = P;
  return g;
}
