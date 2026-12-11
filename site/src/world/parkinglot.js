// Plan 21 C6 (research/open-world/21-pillar-lift.md, edge cases): the town's 'parking' plots (townplan.js) as
// pay-and-park lots. Before this they were plain blocks.
//   planLot(f)             bays in the lot's own frame (x across f.w, z across f.d, the way in at +z), the booth
//   fillOf(state)          how full it is (0..1) from its hours state (hours.js stateAt: open, busy); full at the
//                          evening peak, a few cars left overnight
//   takenBays(f, n)        which n bays hold a car (seeded, so the same lot fills the same way)
//   lotAt(lots, x, z)      the lot whose ground holds (x, z), or null
//   mayPark(f, state, ride) -> { ok, free, say }: a car needs a free bay; a two-wheeler always finds a corner
//   buildLot(f)            the ground, the bay lines, the attendant's booth and its board (a Group in the lot's frame)
import * as THREE from 'three';
import { box, at } from './parts.js';
import { board } from './signs.js';
import { rng, childSeed } from './seed.js';

export const BAY_W = 2.6, BAY_D = 5, AISLE = 6, FRONT = 5;
export function planLot(f) {
  const w = f.w, d = f.d, nx = Math.max(1, Math.floor((w - 4) / BAY_W)), x0 = -(nx - 1) * BAY_W / 2, bays = [];
  // rows in pairs across an aisle, back from the way in (the front strip is the entry and the booth)
  for (let z = -d / 2 + 1; z + 2 * BAY_D + AISLE <= d / 2 - FRONT; z += 2 * BAY_D + AISLE)
    for (const [zc, ry] of [[z + BAY_D / 2, Math.PI], [z + BAY_D + AISLE + BAY_D / 2, 0]])
      for (let i = 0; i < nx; i++) bays.push({ x: x0 + i * BAY_W, z: zc, ry });
  return { w, d, bays, booth: { x: w / 2 - 2, z: d / 2 - 2 } };
}
// full at the evening peak (hours.js 'open' kind peaks at busy ~0.9), a few cars left overnight
export const fillOf = s => !s?.open ? 0.1 : Math.min(1, 0.1 + 1.05 * (s.busy || 0));
const ids = new Map();
export function takenBays(f, n) {
  const P = planLot(f), id = f.id ?? `${Math.round(f.x)},${Math.round(f.z)}`;
  let ord = ids.get(id);
  if (!ord) { const r = rng(childSeed('n1m21n', 'lot' + id)); ord = P.bays.map((_, i) => [r.f(), i]).sort((a, b) => a[0] - b[0]).map(q => q[1]); ids.set(id, ord); }
  return ord.slice(0, Math.max(0, Math.min(n, ord.length))).map(i => P.bays[i]);
}
// the lot's frame is the town's (towngen groundTex poly): world = (x + c u - s v, z + s u + c v), so local is its inverse
const local = (f, x, z) => { const c = Math.cos(f.a || 0), s = Math.sin(f.a || 0), dx = x - f.x, dz = z - f.z; return [dx * c + dz * s, -dx * s + dz * c]; };
export const toWorld = (f, u, v) => { const c = Math.cos(f.a || 0), s = Math.sin(f.a || 0); return [f.x + c * u - s * v, f.z + s * u + c * v]; };
export const inLot = (f, x, z) => { const [u, v] = local(f, x, z); return Math.abs(u) < f.w / 2 && Math.abs(v) < f.d / 2; };
export const lotAt = (lots, x, z) => lots.find(f => inLot(f, x, z)) || null;
export function mayPark(f, s, ride) {
  const n = f.total ?? planLot(f).bays.length, taken = Math.round(fillOf(s) * n), free = n - taken;
  if (ride !== 'car') return { ok: true, free, say: s?.open ? 'Two-wheelers by the booth. One coin.' : '' };
  if (!s?.open) return { ok: true, free, say: 'The lot is shut for the night: no attendant, park at your own risk.' };
  if (free <= 0) return { ok: false, free: 0, say: 'The attendant waves you on: "Full! No space, try the road."' };
  return { ok: true, free, say: `${free} bay${free === 1 ? '' : 's'} free. One coin, pay at the booth.` };
}

const nocol = o => { o.userData.phys = 'none'; o.userData.noCollide = true; return o; };
// how a lot is finished (m): the planted strip each side lies outside the bays (planLot leaves 2 m there)
export const EDGE_OF_LOT = { kerb: 0.14, strip: 0.9, shrub: 1.6, lamp: 5, post: 2.4 };
function finish(g, P, f) {
  const E = EDGE_OF_LOT, r = rng(childSeed('n1m21n', 'lotface' + (f.id ?? `${Math.round(f.x)},${Math.round(f.z)}`)));
  const kerb = r.pick(['#E4DED0', '#E8C24A', '#C9C4B6']), soil = r.pick(['#6E5A3E', '#7A6448']), leaf = r.pick([['#4E7A38', '#628E42'], ['#3E6E4A', '#567F3A'], ['#6A8038', '#4A6E30']]);
  const bloom = r.pick(['#E0447A', '#F2A33A', '#E8E04A', '#C93A3A', '#9A62C8']), run = P.d - FRONT - 1, z0 = -FRONT / 2;
  g.add(nocol(at(box(P.w - 0.4, E.kerb, 0.25, kerb, { mat: 'concrete' }), 0, E.kerb / 2, -P.d / 2 + 0.3)));
  for (const s of [-1, 1]) {
    const x = s * (P.w / 2 - E.strip / 2 - 0.2);
    g.add(nocol(at(box(E.strip, E.kerb, run, soil, { mat: 'concrete', ink: false }), x, E.kerb / 2, z0)));
    g.add(nocol(at(box(0.12, E.kerb + 0.04, run, kerb, { mat: 'concrete' }), x - s * E.strip / 2, E.kerb / 2 + 0.02, z0)));
    for (let z = z0 - run / 2 + 0.6; z < z0 + run / 2 - 0.4; z += E.shrub) {
      const h = r.range(0.3, 0.65);
      g.add(nocol(at(box(r.range(0.45, 0.7), h, r.range(0.5, 1), r.pick(leaf), { mat: 'leaf' }), x, E.kerb + h / 2, z, r.range(-0.3, 0.3))));
      if (r.chance(0.3)) g.add(nocol(at(box(0.16, 0.12, 0.16, bloom, { mat: 'leaf', ink: false }), x + r.range(-0.2, 0.2), E.kerb + h + 0.04, z + r.range(-0.3, 0.3))));
    }
    for (let z = -P.d / 2 + 1.2; z < P.d / 2 - FRONT; z += Math.max(8, run / 2)) {
      g.add(at(box(0.12, E.lamp, 0.12, '#3E4448', { mat: 'metal' }), x, E.lamp / 2, z));
      g.add(nocol(at(box(0.7, 0.14, 0.3, '#F4E3A1', { mat: 'glass', unlit: true }), x - s * 0.3, E.lamp, z)));
    }
  }
  // a stop for the wheels at the head of each bay; a roof over the back row where there is one
  for (const b of P.bays) g.add(nocol(at(box(1.5, 0.1, 0.16, '#E8C24A', { mat: 'concrete' }), b.x, 0.09, b.z + (b.ry ? -1 : 1) * (BAY_D / 2 - 0.45))));
  const back = P.bays.filter(b => b.z === P.bays[0]?.z);
  if (back.length && r.chance(0.6)) {
    const xa = back[0].x - BAY_W / 2, xb = back.at(-1).x + BAY_W / 2, z = back[0].z - BAY_D / 2 + 0.25, sheet = r.pick(['#4E7E8C', '#8C5A48', '#6F7F8C', '#5E8A5A']);
    for (let x = xa; x <= xb + 0.01; x += BAY_W * 2) g.add(at(box(0.1, E.post, 0.1, '#3E4448', { mat: 'metal' }), Math.min(x, xb), E.post / 2, z));
    const roof = box(xb - xa + 0.3, 0.08, BAY_D * 0.75, sheet, { mat: 'metal' }); roof.position.set((xa + xb) / 2, E.post + 0.12, z + BAY_D * 0.32); roof.rotation.x = 0.08; g.add(nocol(roof));
  }
}
export function buildLot(f, { booth = true } = {}) {
  const P = planLot(f), g = new THREE.Group(); g.name = 'parking';
  g.add(nocol(at(box(P.w - 0.4, 0.04, P.d - 0.4, '#55545A', { mat: 'asphalt', ink: false }), 0, 0.02, 0)));
  // the bay lines: one between each pair of bays, and the aisle's edges
  const rows = [...new Set(P.bays.map(b => b.z))];
  for (const z of rows) {
    const xs = P.bays.filter(b => b.z === z).map(b => b.x);
    for (const x of [...xs.map(x => x - BAY_W / 2), xs.at(-1) + BAY_W / 2]) g.add(nocol(at(box(0.1, 0.01, BAY_D - 0.3, '#ECE8DC', { mat: 'paint', ink: false }), x, 0.045, z)));
  }
  finish(g, P, f);
  // the attendant's booth, its board and a boom across the way in (one booth a lot: a lot in pieces has it on one)
  g.userData.lot = { bays: P.bays.length };
  if (!booth) return g;
  const { x, z } = P.booth;
  g.add(at(box(1.8, 2.3, 1.8, '#E8C24A', { mat: 'paint' }), x, 1.15, z), at(box(2.2, 0.12, 2.2, '#2E3A44', { mat: 'metal' }), x, 2.36, z));
  const b = nocol(board([['en', 'PAY & PARK'], ['en', 'PARKING']], { look: 'municipal', w: 1.7, h: 0.75, px: 256 }));
  b.position.set(x, 2.9, z + 0.95); g.add(b);
  g.add(nocol(at(box(Math.min(5, P.w / 2), 0.08, 0.08, '#D63A2E', { mat: 'paint' }), x - 1 - Math.min(5, P.w / 2) / 2, 1.0, P.d / 2 - 0.3)));
  g.userData.lot = { bays: P.bays.length };
  return g;
}
