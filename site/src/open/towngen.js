// The spiral town in the open world, stage 1 (research/open-world/16-town-in-world.md). The town plan (world/townplan.js)
// is the town; the chunk grid only streams it. Each chunk takes the roads, lots, facility pieces and water that touch it
// and builds them in its own frame: a ground painted from the plan (roads, walks, river, facility yards), a block per
// lot at the plan's floors, a block per facility piece. On only with ?town=spiral; the old street chunks stay the default
// until an off/on comparison says the town is better.
//
// Stage 1 leaves out: kit buildings with doors and interiors, kerbs (the ground is flat, roads are painted), traffic,
// people, parked vehicles, the home (old gali). Those are stages 2-4 in the plan.
//
//   world x = plan x;  world z = plan z + dz, so the plan's beach line sits on the old world's beach (BEACH_Z0)
import * as THREE from 'three';
import { makeTownPlan, LAND, R_OUT } from '../world/townplan.js';
import { rng, childSeed } from '../world/seed.js';
import { box, at, tiledBox, bake, canvasTex } from '../world/parts.js';

const FH = 3.1;                                                          // floor to floor (m)
const GROUP_PAD = { education: '#C9D7A8', health: '#E6D2CC', safety: '#C9D2DE', civic: '#D3D0C8', utility: '#CBBFAE', market: '#E2D2A8', play: '#8FBF6A', culture: '#DCCDE0', transport: '#BDB8B0' };
const GROUP_WALL = { education: '#E8E0C8', health: '#F1ECE4', safety: '#D9DEE6', civic: '#E2DED4', utility: '#B9AE9C', market: '#E8D6B0', culture: '#E9DCC8', transport: '#C9C4BA' };
const ERA_WALL = ['#D9B79A', '#E2C9A8', '#E8DCC4', '#D6D2C6', '#E4E1D8', '#EDEBE4'];

export function makeTownWorld(world, { PX, PZ, beachZ0, farMat }) {
  const P = makeTownPlan(world), dz = beachZ0 - LAND.beach, OUT = R_OUT + 360;
  const key = (i, j) => i + ',' + j, ci = x => Math.round(x / PX), cj = z => Math.round(z / PZ);
  const idx = new Map(), slot = (i, j) => { const k = key(i, j); let e = idx.get(k); if (!e) idx.set(k, e = { roads: new Set(), lots: [], fac: [], water: new Set() }); return e; };
  // everything in world coords
  const W = pts => pts.map(([x, z]) => [x, z + dz]);
  const roads = P.roads.map(R => ({ ...R, pts: W(R.pts) }));
  const water = [{ pts: W(LAND.river), w: LAND.riverW, kind: 'river' }, { pts: W(LAND.canal), w: 8, kind: 'canal' }, { pts: W(LAND.nalla), w: 10, kind: 'nalla' }];
  const rail = { pts: [[LAND.xspan[0], LAND.rail + dz], [LAND.xspan[1], LAND.rail + dz]], w: 6 };
  // a polyline goes into every chunk its pieces (padded by half its width) touch
  const index = (L, pad, set) => { for (let k = 1; k < L.length; k++) { const [ax, az] = L[k - 1], [bx, bz] = L[k], n = Math.ceil(Math.hypot(bx - ax, bz - az) / 8);
    for (let s = 0; s <= n; s++) { const x = ax + (bx - ax) * s / n, z = az + (bz - az) * s / n;
      for (let i = ci(x - pad); i <= ci(x + pad); i++) for (let j = cj(z - pad); j <= cj(z + pad); j++) set(slot(i, j)); } } };
  roads.forEach((R, k) => index(R.pts, R.w / 2 + 3, e => e.roads.add(k)));
  water.forEach((Wt, k) => index(Wt.pts, Wt.w / 2 + 2, e => e.water.add(k)));
  for (const L of P.lots) { const o = { ...L, z: L.z + dz }; const r = Math.hypot(L.w, L.d) / 2;
    for (let i = ci(o.x - r); i <= ci(o.x + r); i++) for (let j = cj(o.z - r); j <= cj(o.z + r); j++) slot(i, j).lots.push(o); }
  for (const f of P.facilities) for (const q of f.pieces || [f]) { const o = { ...q, z: q.z + dz, group: f.group, name: f.name }; const r = Math.hypot(q.w, q.d) / 2;
    for (let i = ci(o.x - r); i <= ci(o.x + r); i++) for (let j = cj(o.z - r); j <= cj(o.z + r); j++) slot(i, j).fac.push(o); }
  // a lot belongs to the chunk holding its centre (built once); the others only paint its plinth
  const own = (o, i, j) => ci(o.x) === i && cj(o.z) === j;
  const fromCentre = (x, z) => Math.hypot(x, z - dz);

  function zone(i, j) {
    if (idx.has(key(i, j))) return 'town';
    const x = i * PX, z = j * PZ;
    if (fromCentre(x, z) < OUT) return 'town';
    const pz = z - dz; let inside = false; const J = LAND.jungle;            // the jungle hills (north-west)
    for (let a = 0, b = J.length - 1; a < J.length; b = a++) if ((J[a][1] > pz) !== (J[b][1] > pz) && x < (J[b][0] - J[a][0]) * (pz - J[a][1]) / (J[b][1] - J[a][1]) + J[a][0]) inside = !inside;
    return inside ? 'jungle' : 'country';
  }
  // stage 1: the town ground is flat and the river, canal and nalla are only painted (walked over). Cut channels with
  // banks and bridges are stage 2
  const ground = () => 0;
  // country and jungle swell only away from the town's villages
  const fade = (x, z) => THREE.MathUtils.smoothstep(fromCentre(x, z) - OUT, 0, 50);

  // the chunk's ground, painted from the plan: yards, plinths, facility pads, water, walks and roads
  function groundTex(i, j, ppm) {
    const e = idx.get(key(i, j)), x0 = i * PX - PX / 2, z0 = j * PZ - PZ / 2, w = Math.round(PX * ppm), h = Math.round(PZ * ppm);
    const t = canvasTex(w, h, c => {
      const X = x => (x - x0) * ppm, Z = z => (z - z0) * ppm, R = rng(childSeed(world, 'tg' + key(i, j)));
      c.fillStyle = '#C8BFA4'; c.fillRect(0, 0, w, h);
      for (let k = 0; k < 140; k++) { c.fillStyle = R.pick(['rgba(120,104,80,0.10)', 'rgba(90,120,70,0.12)', 'rgba(255,250,235,0.10)']); c.fillRect(R.f() * w, R.f() * h, 2 + R.f() * 6 * ppm, 2 + R.f() * 4 * ppm); }
      const poly = (o, col, grow = 0) => { const cs = Math.cos(o.a), sn = Math.sin(o.a), a = o.w / 2 + grow, b = o.d / 2 + grow; c.fillStyle = col; c.beginPath();
        for (const [u, v] of [[-a, -b], [a, -b], [a, b], [-a, b]]) c.lineTo(X(o.x + cs * u - sn * v), Z(o.z + sn * u + cs * v)); c.closePath(); c.fill(); };
      const line = (pts, lw, col, dash) => { c.strokeStyle = col; c.lineWidth = lw * ppm; c.lineCap = 'round'; c.lineJoin = 'round'; c.setLineDash(dash ? dash.map(d => d * ppm) : []); c.beginPath(); for (const [x, z] of pts) c.lineTo(X(x), Z(z)); c.stroke(); c.setLineDash([]); };
      if (!e) return;
      for (const f of e.fac) poly(f, GROUP_PAD[f.group] || '#D0C8B4', 0.5);
      for (const L of e.lots) poly(L, L.use === 'site' ? '#B8A483' : L.use === 'village' ? '#B9B08E' : '#A9A294', 0.4);
      for (const k of e.water) { const Wt = water[k]; line(Wt.pts, Wt.w + 3, '#8F8A6E'); line(Wt.pts, Wt.w, '#3F6F86'); }
      if (cj(rail.pts[0][1]) === j || Math.abs(rail.pts[0][1] - (j * PZ)) < PZ) { line(rail.pts, rail.w, '#7A7064'); line(rail.pts, 1.8, '#3A3530', [0.3, 0.6]); }
      const rs = [...e.roads].map(k => roads[k]);
      for (const R of rs) if (R.kind !== 'gali') line(R.pts, R.w + 4.5, '#BDB6A6');              // walks
      for (const R of rs) line(R.pts, R.w, R.kind === 'gali' ? '#9C9282' : R.kind === 'lane' ? '#6E6A70' : '#4A4652');
      for (const R of rs) if (['spiral', 'radial', 'highway'].includes(R.kind)) line(R.pts, 0.3, '#F1EEE2', [3, 4]);
    }, false);
    return t;
  }

  // one chunk, in its own frame (the caller puts the group at the chunk centre)
  function* build(p, lod) {
    const e = idx.get(key(p.i, p.j)), g = new THREE.Group(), solid = new THREE.Group(), ox = p.x, oz = p.z;
    // the top face's uv runs 0..PX along x and PZ..0 along z (tiledBox, in metres). The toon shader reads raw uv (no
    // texture repeat), so the uvs are scaled to 0..1: one copy of the picture over the chunk
    const tex = groundTex(p.i, p.j, lod === 'full' ? 4 : 1.5);
    const gm = tiledBox(PX, 0.1, PZ, tex, 1, { own: true, mat: 'concrete', ink: false }); at(gm, 0, -0.05, 0);
    { const uv = gm.geometry.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) / PX, uv.getY(k) / PZ); uv.needsUpdate = true; } gm.userData.ownTex = true; gm.userData.phys = 'none'; g.add(gm);   // the floor is groundAt, not a box
    yield 'townground';
    if (!e) return g;
    for (const L of e.lots) {
      if (!own(L, p.i, p.j)) continue;
      const lx = L.x - ox, lz = L.z - oz, ry = -L.a;
      if (L.use === 'site' || !L.floors) {                                              // an open plot: a low wall round it
        for (const [u, v, ww, dd] of [[0, -L.d / 2, L.w, 0.2], [0, L.d / 2, L.w, 0.2], [-L.w / 2, 0, 0.2, L.d], [L.w / 2, 0, 0.2, L.d]]) {
          const cs = Math.cos(L.a), sn = Math.sin(L.a); solid.add(at(box(ww, 0.9, dd, '#B8AE98', { mat: 'concrete', ink: 0.006 }), lx + cs * u - sn * v, 0.45, lz + sn * u + cs * v, ry)); }
        continue;
      }
      const hgt = L.floors * FH, bw = Math.max(2, L.w - 0.4), bd = Math.max(2, L.d - 1.2), col = L.group ? '#E9D9B4' : ERA_WALL[L.band] || '#E4E1D8';
      solid.add(at(tiledBox(bw, hgt, bd, farMat(col), 3, { mat: 'plaster', ink: 0.02 }), lx, hgt / 2, lz, ry));
      solid.add(at(box(bw + 0.2, 0.35, bd + 0.2, '#9E978A', { mat: 'concrete', ink: 0.01 }), lx, hgt + 0.17, lz, ry));   // the parapet
    }
    for (const f of e.fac) {
      if (!own(f, p.i, p.j) || f.group === 'play') continue;                            // parks and fields stay open ground
      const lx = f.x - ox, lz = f.z - oz, ry = -f.a, fl = f.name === 'hospital' ? 4 : f.name.includes('school') || f.name === 'college' ? 3 : 2;
      const bw = Math.max(3, f.w - 3), bd = Math.max(3, Math.min(f.d - 4, 18)), hgt = fl * FH + 0.6;
      solid.add(at(tiledBox(bw, hgt, bd, farMat(GROUP_WALL[f.group] || '#E2DED4'), 3, { mat: 'plaster', ink: 0.02 }), lx, hgt / 2, lz, ry));
    }
    yield 'townblocks';
    if (solid.children.length) { g.add(bake(solid)); solid.traverse(o => o.geometry?.dispose()); }
    return g;
  }
  // where to wake up: beside the core square, looking down the first bazaar (radial 0)
  const spawn = () => ({ x: 26, z: dz + 6, yaw: -Math.PI / 2 });
  return { plan: P, dz, zone, ground, fade, build, spawn, index: idx };
}
