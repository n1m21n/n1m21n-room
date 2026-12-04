// Nature chunks: the beach band (coast road, promenade, sand, palms, huts, umbrellas, boats, the sea) and the jungle
// (rolling ground, dense canopy trees, palms, ferns, rocks, a dirt path carrying on each street). Same rules as the
// city: plan = pure data from the chunk seed (positions also give the solids), build = baked meshes.
import * as THREE from 'three';
import { rng } from '../world/seed.js';
import { box, cyl, ball, at, bake, canvasTex, tiledBox, tmat } from '../world/parts.js';
import { L, CW, PX, PZ, BEACH_J, JUNGLE_I, jungleHeight, beachHeight, countryHeight } from './citygen.js';
import { SPECIES, plant, plantHeight, shadowGeo, shadowMat } from '../world/kits/trees.js';

const LEAF = ['#2E9E5B', '#1F7A5C', '#3FAF6A', '#5BBF6E', '#2AA198', '#6CC17A'];
const TRUNK = ['#6B4E3A', '#8A5A3C', '#5A4030'];
const FLOWER = ['#E0368F', '#F4D35E', '#F2643A', '#FBF8E8', '#B8B5F0'];

// ------------------------------------------------------------------------------------------------ plans
export function planNature(p) {
  const r = rng(p.seed), items = [];
  const W = PX, D = PZ;                                        // the chunk spans local x in [-W/2, W/2], z in [-D/2, D/2]
  if (p.zone === 'beach') {
    const z0 = -D / 2;                                         // local z of the band's north edge (= world BEACH_J*PZ - PZ/2)
    // palms grow in loose clumps along the back of the sand and lean out toward the sea (the photos: never a neat row)
    for (let x = -W / 2 + r.range(0, 6); x < W / 2; x += r.range(6, 16)) for (let k = r.int(1, 4); k > 0; k--) {
      const seed = r.int(1, 1e6), px = x + r.range(-2.5, 2.5); if (Math.abs(px) > W / 2) continue;
      items.push({ id: 'palm', x: px, z: z0 + r.range(15.2, 19.5), h: plantHeight('palm', seed), lean: r.range(0.1, 0.5), leanDir: Math.PI / 2 + r.range(-0.6, 0.6), ry: 0, seed });
    }
    for (let x = -W / 2 + r.range(1, 4); x < W / 2; x += r.range(3, 7)) { const seed = r.int(1, 1e6); items.push({ id: r.chance(0.6) ? 'bush' : 'bigleaf', x, z: z0 + r.range(14.6, 15.4), h: plantHeight('bush', seed) * 0.8, seed }); }
    for (let x = -W / 2 + r.range(2, 8); x < W / 2; x += r.range(7, 14)) items.push({ id: r.chance(0.7) ? 'umbrella' : 'towel', x, z: z0 + r.range(19.5, 27), seed: r.int(1, 1e6) });
    if (r.chance(0.6)) items.push({ id: 'hut', x: r.range(-W / 3, W / 3), z: z0 + 19.5, seed: r.int(1, 1e6) });
    if (r.chance(0.5)) items.push({ id: 'boat', x: r.range(-W / 3, W / 3), z: z0 + r.range(31, 34), ry: r.range(-0.6, 0.6), seed: r.int(1, 1e6) });
    for (let x = -W / 2 + 2; x < W / 2; x += 12) items.push({ id: 'lamp', x, z: z0 + 12.4, seed: r.int(1, 1e6) });
  } else if (p.zone === 'jungle') {
    // layered rainforest (the photos): a few emergents far above, a closed canopy, an understory, a dense floor
    const LAYERS = [['emergent', r.int(2, 4)], ['rainCanopy', 34], ['understory', 36], ['palm', 5], ['bigleaf', 34], ['fern', 90], ['bush', 24], ['rock', 5], ['flowers', 4]];
    for (const [id, n] of LAYERS) for (let k = 0; k < n; k++) {
      const x = r.range(-W / 2, W / 2), z = r.range(-D / 2, D / 2), seed = r.int(1, 1e6);
      if (Math.abs(z) < (SPECIES[id] && SPECIES[id].m > 4 ? 3.6 : 2.4)) continue;      // keep the path clear
      const wx = p.x + x, wz = p.z + z;
      items.push({ id, x, z, y: jungleHeight(wx, wz), h: SPECIES[id] ? plantHeight(id, seed) : r.range(0.6, 1.4), lean: r.range(-0.3, 0.3), seed });
    }
  } else if (p.zone === 'country') {
    // open country past the outskirts: field strips, a hedgerow or two, groves where trees cluster (sizes log-normal,
    // a few big old ones, many young), lone trees in the fields, a dirt track carrying on the street
    const fieldDir = r.chance(0.5), crops = ['wheat', 'green', 'fallow', 'green', 'wheat'];
    const strips = []; for (let u = -W / 2; u < W / 2;) { const w = r.range(9, 18); strips.push({ u0: u, u1: Math.min(W / 2, u + w), crop: r.pick(crops) }); u += w; }
    for (const s of strips) if (s.crop !== 'fallow' || r.chance(0.5)) items.push({ id: 'field', x: (s.u0 + s.u1) / 2, z: fieldDir ? -D / 4 - 1.5 : D / 4 + 1.5, w: s.u1 - s.u0 - 1.2, d: D / 2 - 6, crop: s.crop, ry: 0, seed: r.int(1, 1e6) });
    const ln = () => Math.exp(r.range(-1, 1) * 0.45 + r.range(-1, 1) * 0.3);     // a rough log-normal size factor
    const groves = r.int(1, 3);
    for (let g = 0; g < groves; g++) {
      const gx = r.range(-W / 2 + 6, W / 2 - 6), gz = (fieldDir ? 1 : -1) * r.range(8, D / 2 - 5), n = r.int(5, 14);
      for (let k = 0; k < n; k++) {
        const x = gx + r.range(-1, 1) * 7, z = gz + r.range(-1, 1) * 6; if (Math.abs(z) < 3.4) continue;
        { const id = r.chance(0.8) ? 'broadleaf' : 'conifer', seed = r.int(1, 1e6); items.push({ id, x, z, h: plantHeight(id, seed), seed }); }
      }
      for (let k = 0; k < n; k++) { const x = gx + r.range(-9, 9), z = gz + r.range(-7, 7); if (Math.abs(z) > 3.4) { const id = r.chance(0.6) ? 'bush' : 'fern', seed = r.int(1, 1e6); items.push({ id, x, z, h: plantHeight(id, seed), seed }); } }
    }
    for (let k = r.int(0, 3); k > 0; k--) { const seed = r.int(1, 1e6); items.push({ id: 'broadleaf', x: r.range(-W / 2, W / 2), z: (fieldDir ? -1 : 1) * r.range(6, D / 2 - 3), h: plantHeight('broadleaf', seed) * 1.25, seed }); }   // lone old field trees
    if (r.chance(0.6)) for (let x = -W / 2 + 1; x < W / 2; x += r.range(1.6, 2.6)) { const seed = r.int(1, 1e6); items.push({ id: 'bush', x, z: (fieldDir ? -1 : 1) * 3.6, h: plantHeight('bush', seed), seed }); }   // a hedgerow along the track
    for (let k = r.int(2, 6); k > 0; k--) { const z = (r.chance(0.5) ? 1 : -1) * r.range(4, D / 2); items.push({ id: r.chance(0.4) ? 'rock' : 'flowers', x: r.range(-W / 2, W / 2), z, h: r.range(0.5, 1), seed: r.int(1, 1e6) }); }
    if (r.chance(0.35)) items.push({ id: 'bench', x: r.range(-W / 3, W / 3), z: 3.6 * (fieldDir ? 1 : -1), ry: fieldDir ? Math.PI : 0, seed: r.int(1, 1e6) });
  }
  return items;
}
const RAD = { palm: 0.3, canopy: 0.55, conifer: 0.45, bush: 0.5, broadleaf: 0.5, emergent: 1.3, rainCanopy: 0.5, understory: 0.25, rock: 0.7, hut: 2.2, boat: 0, umbrella: 0.1, lamp: 0.15 };
export function natureSolids(p, items) {
  const out = [];
  for (const it of items) { const r = RAD[it.id]; if (r) out.push([p.x + it.x - r, p.z + it.z - r, p.x + it.x + r, p.z + it.z + r]); }
  return out;
}

// ------------------------------------------------------------------------------------------------ parts
function rock(r, s) { return at(ball(0.8 * s, r.pick(['#8C8577', '#A39E93', '#6E6A78']), { ink: 0.012 }, 1.2, 0.6, 1), 0, 0.15 * s, 0); }
function flowers(r) {
  const g = new THREE.Group();
  for (let k = 0; k < 9; k++) { const x = r.range(-0.8, 0.8), z = r.range(-0.8, 0.8); g.add(at(cyl(0.01, 0.01, 0.35, '#2E9E5B', { ink: false }, 4), x, 0.17, z), at(ball(0.06, r.pick(FLOWER), { ink: 0.003, unlit: true }), x, 0.36, z)); }
  return g;
}
function umbrella(r) {
  const g = new THREE.Group(), c = r.pick(['#E0368F', '#F4D35E', '#3FC1B0', '#F2643A', '#2E3BDB']);
  g.add(at(cyl(0.03, 0.03, 2.3, '#FBF8E8', { ink: 0.004 }, 6), 0, 1.15, 0));
  const top = new THREE.Mesh(new THREE.ConeGeometry(1.3, 0.5, 10, 1, true), tmat(c)); top.position.y = 2.3; g.add(top);
  for (const sx of [-1, 1]) g.add(at(box(0.6, 0.06, 1.7, r.pick(['#FBF8E8', '#3FC1B0', '#E8263F', '#F4D35E']), { ink: 0.004 }), sx * 0.7, 0.12, 0.6).rotateX(-0.1));
  return g;
}
function towel(r) { return at(box(0.8, 0.02, 1.8, r.pick(['#E0368F', '#3FC1B0', '#F4D35E', '#2E3BDB']), { ink: 0.004 }), 0, 0.01, 0); }
function hut(r) {
  const g = new THREE.Group(), w = 3.6, d = 2.6;
  g.add(at(box(w, 1.1, d, '#C8A26A', { ink: 0.01 }), 0, 0.55, 0));                       // counter
  for (const [x, z] of [[-w / 2, -d / 2], [w / 2, -d / 2], [-w / 2, d / 2], [w / 2, d / 2]]) g.add(at(cyl(0.07, 0.07, 2.6, '#6B4E3A', { ink: 0.005 }, 6), x, 1.3, z));
  const roof = new THREE.Mesh(new THREE.ConeGeometry(3.1, 1.3, 4, 1), tmat('#E2B07A')); roof.rotation.y = Math.PI / 4; roof.position.y = 3.2; roof.scale.set(1, 1, 0.8); g.add(roof);
  g.add(at(box(w * 0.9, 0.5, 0.06, r.pick(['#E0368F', '#3FC1B0', '#F4D35E']), { ink: 0.004, unlit: true }), 0, 2.4, d / 2 + 0.05));   // the sign
  for (let k = 0; k < 4; k++) g.add(at(cyl(0.12, 0.1, 0.25, r.pick(FLOWER), { ink: 0.003 }, 8), -1.2 + k * 0.8, 1.23, 0.6));            // coconuts / glasses on the counter
  return g;
}
function boat(r) {
  const g = new THREE.Group(), c = r.pick(['#2E3BDB', '#E8263F', '#3FC1B0', '#F4D35E']);
  g.add(at(box(1.4, 0.6, 5.5, c, { ink: 0.01 }), 0, 0.3, 0));
  g.add(at(box(1.42, 0.12, 5.52, '#FBF8E8', { ink: false }), 0, 0.55, 0));
  g.add(at(cyl(0.05, 0.05, 3.2, '#6B4E3A', { ink: 0.004 }, 6), 0, 2.0, 0.6));
  return g;
}
function lamp(r) { const g = new THREE.Group(); g.add(at(cyl(0.05, 0.07, 3.6, '#2A2A35', { ink: 0.005 }, 8), 0, 1.8, 0), at(ball(0.18, '#FBF8E8', { ink: 0.004, unlit: true }), 0, 3.7, 0)); return g; }
const CROP = { wheat: ['#D9B45A', '#C9A24A'], green: ['#6FAF4E', '#5E9E44'], fallow: ['#9A7A52', '#8A6A46'] };
function field(r, it) {
  const g = new THREE.Group(), [a, b] = CROP[it.crop], rows = Math.max(2, Math.floor(it.w / 0.9));
  g.add(at(box(it.w, 0.04, it.d, '#7A5E3E', { ink: false }), 0, 0.14, 0));
  if (it.crop !== 'fallow') for (let k = 0; k < rows; k++) g.add(at(box(0.5, it.crop === 'wheat' ? 0.55 : 0.3, it.d - 0.6, k % 2 ? a : b, { ink: 0.004 }), -it.w / 2 + 0.45 + k * (it.w - 0.9) / (rows - 1), it.crop === 'wheat' ? 0.42 : 0.3, 0));
  return g;
}
function bench(r) { const g = new THREE.Group(), c = r.pick(['#8A5A3C', '#6B4E3A']); g.add(at(box(1.6, 0.08, 0.45, c, { ink: 0.005 }), 0, 0.48, 0), at(box(1.6, 0.4, 0.06, c, { ink: 0.005 }), 0, 0.75, -0.2)); for (const x of [-0.7, 0.7]) g.add(at(box(0.08, 0.45, 0.4, '#3A3A40', { ink: 0.004 }), x, 0.24, 0)); return g; }
const MAKE_OLD = { rock: (r, it) => rock(r, it.h), flowers, umbrella, towel, hut, boat, lamp, field, bench };
// every beach / country prop on its own, for the asset bench's catalog
export const NATURE_PROPS = { rock: r => rock(r, 1.2), flowers, umbrella, towel, hut, boat, lamp, field: r => field(r, { crop: 'wheat', w: 4, d: 3 }), 'field-green': r => field(r, { crop: 'green', w: 4, d: 3 }), bench };
let FAR = false;
const MAKE = new Proxy(MAKE_OLD, { get: (o, id) => SPECIES[id] ? (r, it) => plant(id, it.seed, it.h, it, FAR) : o[id] });

// ------------------------------------------------------------------------------------------------ ground
let sandTex = null, grassTex = null, litterTex = null;
const sand = () => sandTex ||= canvasTex(128, 128, (c, w, h) => { c.fillStyle = '#F6E8C8'; c.fillRect(0, 0, w, h); for (let k = 0; k < 260; k++) { c.fillStyle = Math.random() < 0.5 ? '#EBD7AC' : '#FBF2DC'; c.fillRect(Math.random() * w, Math.random() * h, 2, 2); } });
// forest floor: leaf litter and moss in the canopy's shade, dark olive with brown and a few lit flecks
const litter = () => litterTex ||= canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#3E4A26'; c.fillRect(0, 0, w, h); const R = rng(9); for (let k = 0; k < 1400; k++) { c.fillStyle = R.pick(['#5A4A2C', '#4B5A2A', '#33401F', '#6B5A34', '#2C3A1E', '#7A8A3A']); c.save(); c.translate(R.f() * w, R.f() * h); c.rotate(R.f() * 6.28); c.fillRect(-3, -1.5, 6, 3); c.restore(); } });
const grass = () => grassTex ||= canvasTex(128, 128, (c, w, h) => { c.fillStyle = '#5BAF5E'; c.fillRect(0, 0, w, h); for (let k = 0; k < 300; k++) { c.fillStyle = ['#4C9E52', '#6CC17A', '#3E8E4A'][k % 3]; c.fillRect(Math.random() * w, Math.random() * h, 2, 5); } });

// a height-field ground patch for the chunk (jungle hills, the beach slope), textured, unbaked (one mesh)
function heightPatch(p, fn, tex, tile, seg = 36) {
  const geo = new THREE.PlaneGeometry(PX, PZ, seg, Math.round(seg * PZ / PX)).rotateX(-Math.PI / 2);
  const pos = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    pos.setY(i, fn(p.x + x, p.z + z) - 0.02);
    uv.setXY(i, (p.x + x) / tile, (p.z + z) / tile);
  }
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, tmat('#ffffff', { map: tex }));
  return m;
}

export function buildNature(p, items, lod = 'full') {
  const g = new THREE.Group(), parts = new THREE.Group(); FAR = lod === 'far';
  if (FAR) items = items.filter(it => !['fern', 'flowers', 'rock', 'towel', 'lamp', 'bench'].includes(it.id) && !(SPECIES[it.id] && it.h < 2.5));
  if (p.zone === 'jungle') {
    g.add(heightPatch(p, jungleHeight, litter(), 7));
    // the path: a dirt strip along local z = 0 following the ground
    const pg = new THREE.PlaneGeometry(PX, 4.2, 30, 1).rotateX(-Math.PI / 2), pp = pg.attributes.position;
    for (let i = 0; i < pp.count; i++) pp.setY(i, jungleHeight(p.x + pp.getX(i), p.z + pp.getZ(i)) + 0.02);
    pg.computeVertexNormals(); g.add(new THREE.Mesh(pg, tmat('#B8875A')));
  } else if (p.zone === 'country') {
    g.add(heightPatch(p, countryHeight, grass(), 6, 24));
    const pg = new THREE.PlaneGeometry(PX, 3.4, 24, 1).rotateX(-Math.PI / 2), pp = pg.attributes.position;          // the dirt track
    for (let i = 0; i < pp.count; i++) pp.setY(i, countryHeight(p.x + pp.getX(i), p.z + pp.getZ(i)) + 0.02);
    pg.computeVertexNormals(); g.add(new THREE.Mesh(pg, tmat('#B8875A')));
  } else if (p.zone === 'beach') {
    const z0 = -PZ / 2;
    parts.add(at(box(PX, 0.15, 4.5, '#C9C2B0', { ink: 0.008 }), 0, 0.075, z0 + 2.25));             // the city-side walk
    parts.add(at(box(PX, 0.1, 7, '#4A4458', { ink: 0.01 }), 0, -0.05, z0 + 8));                      // the coast road
    for (let x = -PX / 2 + 1.5; x < PX / 2; x += 3) parts.add(at(box(1.6, 0.012, 0.12, '#FBF8E8', { ink: false }), x, 0.006, z0 + 8));
    parts.add(at(box(PX, 0.15, 2.5, '#E8C6A0', { ink: 0.008 }), 0, 0.075, z0 + 12.75));             // the promenade
    parts.add(at(box(PX, 0.5, 0.2, '#FBF8E8', { ink: 0.008 }), 0, 0.25, z0 + 13.95));               // its rail wall
    const sandM = heightPatch(p, (x, z) => (z < BEACH_J * PZ - PZ / 2 + 14 ? -0.2 : beachHeight(z)), sand(), 5, 24); g.add(sandM);
  }
  const shadows = [];
  for (const it of items) {
    const y = it.y ?? (p.zone === 'beach' ? beachHeight(p.z + it.z) : p.zone === 'country' ? countryHeight(p.x + it.x, p.z + it.z) : 0);
    const made = MAKE[it.id](rng(it.seed), it), o = made.g || made; o.position.set(it.x, y, it.z); o.rotation.y = it.ry ?? rng(it.seed + 1).range(0, 6.28); parts.add(o);
    if (made.g && made.h > 1.2) { const t = made.top; shadows.push({ x: it.x + (t ? t.x : 0), y, z: it.z + (t ? t.z : 0), r: made.r * 0.95, lift: made.crown }); }
  }
  if (shadows.length) { const sm = new THREE.Mesh(shadowGeo(shadows), shadowMat()); sm.renderOrder = 1; sm.frustumCulled = false; g.add(sm); }
  g.add(bake(parts)); parts.traverse(o => o.geometry?.dispose());
  return g;
}

// ------------------------------------------------------------------------------------------------ outskirts land
// the land of an outskirts lane: grass between the verges, open plots staked out (some with a sale board), built
// plots behind a low hedge or fence with a garden tree. Plot outlines come from the lane plan, so it matches the town.
export function buildLaneLand(p) {
  const st = p.st, g = new THREE.Group(), parts = new THREE.Group(), r = rng(p.seed + 11);
  const z0 = st.road / 2 + st.walk;
  for (const sz of [-1, 1]) g.add(at(tiledBox(PX, 0.12, PZ / 2 - z0, grass(), 6, { ink: false }), -CW / 2 + 0.0, 0.06, sz * (z0 + (PZ / 2 - z0) / 2)));
  for (const pl of st.plots) {
    const sz = pl.side === 'N' ? -1 : 1, zc = pl.zc, rr = rng(pl.seed);
    const built = pl.lot != null;
    if (!built) {                                                     // open land: corner stakes, a string line, wild grass
      for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) parts.add(at(box(0.08, 0.7, 0.08, '#C8A26A', { ink: 0.004 }), pl.x + dx * (pl.w / 2 - 0.3), 0.47, zc + dz * (pl.d / 2 - 0.3)));
      parts.add(at(box(pl.w - 0.6, 0.015, 0.015, '#FBF8E8', { ink: false }), pl.x, 0.62, zc - sz * (pl.d / 2 - 0.3)));
      for (let k = 0, n = rr.int(4, 9); k < n; k++) parts.add(at(ball(rr.range(0.25, 0.55), rr.pick(['#6E9E4A', '#8DB25A', '#A7B86A', '#5E8E46']), { ink: 0.004 }, 1, 0.55, 1), pl.x + rr.range(-0.45, 0.45) * pl.w, 0.15, zc + rr.range(-0.4, 0.4) * pl.d));
      if (rr.chance(0.25)) parts.add(at(ball(rr.range(0.7, 1.1), rr.pick(LEAF), { ink: 0.008 }, 1, 0.8, 1), pl.x + rr.range(-0.3, 0.3) * pl.w, 0.7, zc + rr.range(-0.3, 0.3) * pl.d));   // a bush left standing
      if (rr.chance(0.45)) {                                         // a sale board facing the lane
        const bx = pl.x + rr.range(-0.3, 0.3) * pl.w, bz = zc - sz * (pl.d / 2 - 0.8);
        parts.add(at(box(0.07, 1.3, 0.07, '#6B4E3A', { ink: 0.004 }), bx - 0.5, 0.8, bz), at(box(0.07, 1.3, 0.07, '#6B4E3A', { ink: 0.004 }), bx + 0.5, 0.8, bz));
        parts.add(at(box(1.3, 0.7, 0.05, rr.pick(['#F4D35E', '#FBF8E8', '#3FC1B0']), { ink: 0.006 }), bx, 1.25, bz));
        parts.add(at(box(0.9, 0.08, 0.06, '#2A1A9E', { ink: false }), bx, 1.38, bz), at(box(0.6, 0.06, 0.06, '#2A1A9E', { ink: false }), bx, 1.18, bz));
      }
    } else {                                                          // a garden: low hedge or picket fence round three sides, a tree
      const hedge = rr.chance(0.5), col = hedge ? rr.pick(['#2E9E5B', '#3A8A50']) : rr.pick(['#FBF8E8', '#C8A26A', '#8C8577']);
      const hh = hedge ? 0.8 : 0.6, th = hedge ? 0.6 : 0.06;
      const front = zc - sz * pl.d / 2, back = zc + sz * pl.d / 2;
      parts.add(at(box(pl.w, hh, th, col, { ink: 0.006 }), pl.x, 0.12 + hh / 2, back));
      for (const dx of [-1, 1]) parts.add(at(box(th, hh, pl.d, col, { ink: 0.006 }), pl.x + dx * pl.w / 2, 0.12 + hh / 2, zc));
      for (const dx of [-1, 1]) parts.add(at(box(pl.w / 2 - 1.2, hh, th, col, { ink: 0.006 }), pl.x + dx * (pl.w / 4 + 0.6), 0.12 + hh / 2, front));   // a gate gap in the middle
      if (rr.chance(0.75)) { const tx = pl.x + rr.pick([-1, 1]) * (pl.w / 2 - 1.6), tz = zc + sz * rr.range(0, pl.d / 3); const t = plant('broadleaf', rr.int(1, 1e9), rr.range(3.5, 6.5)).g; t.position.set(tx, 0.12, tz); parts.add(t); }
      for (let k = 0, n = rr.int(2, 5); k < n; k++) parts.add(at(ball(0.35, rr.pick(FLOWER), { ink: 0.003 }, 1, 0.6, 1), pl.x + rr.range(-0.4, 0.4) * pl.w, 0.2, front + sz * rr.range(0.6, 1.4)));
    }
  }
  g.add(bake(parts)); parts.traverse(o => o.geometry?.dispose());
  return g;
}
export function laneSolids(p) {
  const out = [];
  for (const pl of p.st.plots) {
    if (pl.lot == null) continue;                                     // open land: walk anywhere
    const sz = pl.side === 'N' ? -1 : 1, back = pl.zc + sz * pl.d / 2, th = 0.3;
    out.push([p.x + pl.x - pl.w / 2, p.z + back - th, p.x + pl.x + pl.w / 2, p.z + back + th]);
    for (const dx of [-1, 1]) out.push([p.x + pl.x + dx * pl.w / 2 - th, p.z + pl.zc - pl.d / 2, p.x + pl.x + dx * pl.w / 2 + th, p.z + pl.zc + pl.d / 2]);
  }
  return out;
}

// ------------------------------------------------------------------------------------------------ the sea
// one big plane that follows him along x, with a toon look and a moving foam line at the shore
export function makeSea() {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uShore: { value: 0 }, uCol: { value: new THREE.Color('#3FA9C9') }, uDeep: { value: new THREE.Color('#2E3BDB') }, uFoam: { value: new THREE.Color('#FBF8E8') }, uNight: { value: 0 } },
    vertexShader: 'varying vec3 vW; uniform float uTime; void main(){ vec4 w = modelMatrix * vec4(position,1.0); w.y += sin(w.x*0.3+uTime*1.3)*0.05 + sin(w.z*0.4-uTime)*0.05; vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform float uTime, uShore, uNight; uniform vec3 uCol, uDeep, uFoam; varying vec3 vW;
      void main(){ float d = vW.z - uShore; vec3 c = mix(uCol, uDeep, smoothstep(4.0, 60.0, d));
        float band = step(0.82, fract(vW.x*0.05 + vW.z*0.18 - uTime*0.15 + sin(vW.x*0.13)*0.4)) * smoothstep(80.0, 10.0, d);
        c = mix(c, uFoam, band * 0.25);
        float foam = smoothstep(1.6, 0.0, abs(d - 0.6 - sin(uTime*0.9 + vW.x*0.15)*0.6));
        c = mix(c, uFoam, foam * 0.9);
        c = mix(c, c * vec3(0.35, 0.33, 0.6), uNight);
        gl_FragColor = vec4(c, 1.0); }`,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(900, 500, 90, 40).rotateX(-Math.PI / 2), mat);
  m.userData.sea = true;
  return m;
}
