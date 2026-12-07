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
export function buildLot(f, { booth = true } = {}) {
  const P = planLot(f), g = new THREE.Group(); g.name = 'parking';
  g.add(nocol(at(box(P.w - 0.4, 0.04, P.d - 0.4, '#55545A', { mat: 'asphalt', ink: false }), 0, 0.02, 0)));
  // the bay lines: one between each pair of bays, and the aisle's edges
  const rows = [...new Set(P.bays.map(b => b.z))];
  for (const z of rows) {
    const xs = P.bays.filter(b => b.z === z).map(b => b.x);
    for (const x of [...xs.map(x => x - BAY_W / 2), xs.at(-1) + BAY_W / 2]) g.add(nocol(at(box(0.1, 0.01, BAY_D - 0.3, '#ECE8DC', { mat: 'paint', ink: false }), x, 0.045, z)));
  }
  // the attendant's booth, its board and a boom across the way in (one booth a lot: a lot in pieces has it on one)
  g.userData.lot = { bays: P.bays.length };
  if (!booth) return g;
  const { x, z } = P.booth;
  g.add(at(box(1.8, 2.3, 1.8, '#E8C24A', { mat: 'paint' }), x, 1.15, z), at(box(2.2, 0.12, 2.2, '#2E3A44', { mat: 'metal' }), x, 2.36, z));
  const b = nocol(board([['en', 'PAY & PARK'], ['mr', 'पे अँड पार्क'], ['hi', 'पार्किंग']], { look: 'municipal', w: 1.7, h: 0.75, px: 256 }));
  b.position.set(x, 2.9, z + 0.95); g.add(b);
  g.add(nocol(at(box(Math.min(5, P.w / 2), 0.08, 0.08, '#D63A2E', { mat: 'paint' }), x - 1 - Math.min(5, P.w / 2) / 2, 1.0, P.d / 2 - 0.3)));
  g.userData.lot = { bays: P.bays.length };
  return g;
}
