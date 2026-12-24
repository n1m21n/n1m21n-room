// Nature chunks: the beach band (coast road, promenade, sand, palms, huts, umbrellas, boats, the sea) and the jungle
// (rolling ground, dense canopy trees, palms, ferns, rocks, a dirt path carrying on each street). Same rules as the
// city: plan = pure data from the chunk seed (positions also give the solids), build = baked meshes.
import * as THREE from 'three';
import { rng } from '../world/seed.js';
import { box, cyl, ball, at, bake, bakeSteps, due, canvasTex, tiledBox, tmat } from '../world/parts.js';
import { L, CW, PX, PZ, SEA_Y, BEACH_J, JUNGLE_I, jungleHeight, beachHeight, countryHeight } from './citygen.js';
import { streetAsset } from '../world/assets/street.js';
import { natureAsset } from '../world/assets/nature.js';
import { fuse } from '../world/assets/kit.js';
import { SPECIES, plant, plantHeight, shadowGeo, shadowMat } from '../world/kits/trees.js';
import { instanced, chunkPlants } from '../world/plantinst.js';

const LEAF = ['#4C7A50', '#3F6A56', '#668A56', '#7E9A62', '#4F8478', '#8AA26C'];
const TRUNK = ['#6B4E3A', '#8A5A3C', '#5A4030'];
const FLOWER = ['#C2557F', '#E3C26A', '#D9785A', '#F4EEDC', '#A79FD0', '#8E5A78'];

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
    const LAYERS = [['emergent', r.int(2, 4)], ['rainCanopy', 50], ['understory', 48], ['palm', 5], ['bigleaf', 34], ['fern', 90], ['bush', 24], ['rock', 5], ['flowers', 4]];
    for (const [id, n] of LAYERS) for (let k = 0; k < n; k++) {
      const x = r.range(-W / 2, W / 2), z = r.range(-D / 2, D / 2), seed = r.int(1, 1e6);
      if (Math.abs(z) < (SPECIES[id] && SPECIES[id].m > 4 ? 3.6 : 2.4)) continue;      // keep the path clear
      const wx = p.x + x, wz = p.z + z;
      items.push({ id, x, z, y: jungleHeight(wx, wz), h: SPECIES[id] ? plantHeight(id, seed) : r.range(0.6, 1.4), lean: r.range(-0.3, 0.3), seed });
    }
    // thickets (owner 2026-12-07: "why is the jungle so empty"): undergrowth grows in clumps where light gets in, so
    // the waist-to-head layer reads as walls of green with gaps between, not an open floor under the trunks
    for (let t = r.int(14, 20); t > 0; t--) {
      const cx = r.range(-W / 2, W / 2), cz = (r.chance(0.5) ? 1 : -1) * r.range(4, D / 2), rad = r.range(3, 6);
      for (let k = r.int(12, 18); k > 0; k--) {
        const a = r.range(0, 6.283), d = rad * Math.sqrt(r.range(0, 1)), x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
        if (Math.abs(z) < 3 || Math.abs(x) > W / 2) continue;
        const id = r.pick(['understory', 'understory', 'understory', 'bigleaf', 'bigleaf', 'bush', 'palm']), seed = r.int(1, 1e6);
        items.push({ id, x, z, y: jungleHeight(p.x + x, p.z + z), h: plantHeight(id, seed) * (id === 'palm' ? 0.55 : 1), lean: r.range(-0.25, 0.25), seed });
      }
    }
    // the floor: fallen trunks lying any way, stone clusters, and loose stones kicked to the path's edges
    for (const [id, n, zmin] of [['log', r.int(3, 6), 3.2], ['stones', 10, 2.6], ['stones', 8, 1.7]]) for (let k = 0; k < n; k++) {
      const x = r.range(-W / 2, W / 2), z = (r.chance(0.5) ? 1 : -1) * (zmin < 2 ? r.range(1.7, 2.4) : r.range(zmin, D / 2)), seed = r.int(1, 1e6);
      items.push({ id, x, z, y: jungleHeight(p.x + x, p.z + z), h: zmin < 2 ? 0.5 : 1, seed });
    }
  } else if (p.zone === 'country') {
    // open country past the outskirts: field strips, a hedgerow or two, groves where trees cluster (sizes log-normal,
    // a few big old ones, many young), lone trees in the fields, a dirt track carrying on the street
    const fieldDir = r.chance(0.5), crops = ['wheat', 'green', 'fallow', 'green', 'wheat'];
    const strips = []; for (let u = -W / 2; u < W / 2;) { const w = r.range(9, 18); strips.push({ u0: u, u1: Math.min(W / 2, u + w), crop: r.pick(crops) }); u += w; }
    for (const s of strips) if (s.crop !== 'fallow' || r.chance(0.5)) items.push({ id: 'field', x: (s.u0 + s.u1) / 2, z: fieldDir ? -D / 4 - 1.5 : D / 4 + 1.5, w: s.u1 - s.u0 - 1.2, d: D / 2 - 6, crop: s.crop, ry: 0, seed: r.int(1, 1e6) });
    const ln = () => Math.exp(r.range(-1, 1) * 0.45 + r.range(-1, 1) * 0.3);     // a rough log-normal size factor
    const groves = r.int(2, 4);   // owner ask 2026-12-06: denser woods
    for (let g = 0; g < groves; g++) {
      const gx = r.range(-W / 2 + 6, W / 2 - 6), gz = (fieldDir ? 1 : -1) * r.range(8, D / 2 - 5), n = r.int(14, 26);
      for (let k = 0; k < n; k++) {
        const x = gx + r.range(-1, 1) * 9, z = gz + r.range(-1, 1) * 7; if (Math.abs(z) < 3.4) continue;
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
// a meadow patch: tufts of pointed blades all over, and two or three clumps of one flower each, heads nodding at different heights
function bladeGeo(r, n, spread, h) {
  const pos = [], nor = [], uv = [];
  for (let k = 0; k < n; k++) {
    const a = r.range(0, 6.3), d = r.f() * spread, x = Math.cos(a) * d, z = Math.sin(a) * d, t = r.range(0, 6.3), H = h * r.range(0.55, 1.25), w = 0.022, lx = Math.cos(t), lz = Math.sin(t);
    const l = [x - lz * w, 0, z + lx * w], q = [x + lz * w, 0, z - lx * w], tip = [x + lx * H * 0.45, H, z + lz * H * 0.45];
    for (const v of [l, q, tip, l, tip, q]) { pos.push(...v); nor.push(lx * 0.25, 0.97, lz * 0.25); uv.push(0.5, v[1] > 0 ? 1 : 0); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}
function flowers(r) {
  const g = new THREE.Group(), grass = fuse(), pale = fuse();
  for (let k = 0; k < 7; k++) grass.add(bladeGeo(r, 9, 0.16, r.range(0.16, 0.34)), [r.range(-1.1, 1.1), 0, r.range(-1.1, 1.1)]);
  g.add(grass.mesh(r.pick(LEAF), { mat: 'leaf', ink: false }));
  for (let c = r.int(2, 3); c > 0; c--) {
    const heads = fuse(), cx = r.range(-0.8, 0.8), cz = r.range(-0.8, 0.8);
    for (let k = r.int(5, 9); k > 0; k--) {
      const x = cx + r.range(-0.3, 0.3), z = cz + r.range(-0.3, 0.3), y = r.range(0.18, 0.42), R = r.range(0.04, 0.07);
      heads.add(new THREE.ConeGeometry(R, R * 0.5, 6), [x, y, z], [Math.PI + r.range(-0.35, 0.35), r.f(), r.range(-0.35, 0.35)]);
      pale.add(new THREE.OctahedronGeometry(R * 0.32, 0), [x, y + R * 0.3, z]);
    }
    g.add(heads.mesh(r.pick(FLOWER), { mat: 'leaf', ink: false }));
  }
  g.add(pale.mesh('#E8C45A', { mat: 'leaf', ink: false }));
  return g;
}
function umbrella(r) {
  const g = new THREE.Group(), c = r.pick(['#E0368F', '#F4D35E', '#3FC1B0', '#F2643A', '#2E3BDB']);
  g.add(at(cyl(0.03, 0.03, 2.3, '#FBF8E8', { mat: 'steel', ink: 0.004 }, 6), 0, 1.15, 0));
  const top = new THREE.Mesh(new THREE.ConeGeometry(1.3, 0.5, 10, 1, true), tmat(c, { mat: 'fabric' })); top.position.y = 2.3; g.add(top);
  for (const sx of [-1, 1]) g.add(at(box(0.6, 0.06, 1.7, r.pick(['#FBF8E8', '#3FC1B0', '#E8263F', '#F4D35E']), { mat: 'plastic', ink: 0.004 }), sx * 0.7, 0.12, 0.6).rotateX(-0.1));
  return g;
}
function towel(r) { return at(box(0.8, 0.02, 1.8, r.pick(['#E0368F', '#3FC1B0', '#F4D35E', '#2E3BDB']), { mat: 'fabric', ink: 0.004 }), 0, 0.01, 0); }
function hut(r) {
  const g = new THREE.Group(), w = 3.6, d = 2.6;
  g.add(at(box(w, 1.1, d, '#C8A26A', { mat: 'wood', ink: 0.01 }), 0, 0.55, 0));                       // counter
  for (const [x, z] of [[-w / 2, -d / 2], [w / 2, -d / 2], [-w / 2, d / 2], [w / 2, d / 2]]) g.add(at(cyl(0.07, 0.07, 2.6, '#6B4E3A', { mat: 'wood', ink: 0.005 }, 6), x, 1.3, z));
  const roof = new THREE.Mesh(new THREE.ConeGeometry(3.1, 1.3, 4, 1), tmat('#E2B07A', { mat: 'leaf' })); roof.rotation.y = Math.PI / 4; roof.position.y = 3.2; roof.scale.set(1, 1, 0.8); g.add(roof);
  g.add(at(box(w * 0.9, 0.5, 0.06, r.pick(['#E0368F', '#3FC1B0', '#F4D35E']), { ink: 0.004, unlit: true }), 0, 2.4, d / 2 + 0.05));   // the sign
  for (let k = 0; k < 4; k++) g.add(at(cyl(0.12, 0.1, 0.25, r.pick(FLOWER), { mat: 'fruit', ink: 0.003 }, 8), -1.2 + k * 0.8, 1.23, 0.6));            // coconuts / glasses on the counter
  return g;
}
// a fallen trunk: bark, moss along its top, a broken end, sometimes bracket fungus; lies on the ground along local x
function log(r) {
  const g = new THREE.Group(), L = r.range(2.2, 4.8), R = r.range(0.14, 0.3), bark = r.pick(TRUNK);
  g.add(at(cyl(R, R * 0.85, L, bark, { mat: 'wood', ink: 0.008 }, 9), 0, R * 0.8, 0).rotateZ(Math.PI / 2));
  g.add(at(box(L * 0.8, R * 0.35, R * 1.2, r.pick(['#4B6A2A', '#5A7A30', '#3E5A26']), { mat: 'leaf', ink: 0.004 }), r.range(-0.2, 0.2) * L, R * 1.55, 0));   // moss
  g.add(at(cyl(R * 0.75, R * 0.75, 0.03, '#C8A26A', { mat: 'wood', ink: 0.004 }, 9), L / 2 + 0.01, R * 0.8, 0).rotateZ(Math.PI / 2));                       // the cut / broken face
  if (r.chance(0.5)) for (let k = r.int(2, 4); k > 0; k--) g.add(at(cyl(0.09, 0.11, 0.025, r.pick(['#E8D9B0', '#C88A4A', '#F2E6C8']), { mat: 'fruit', ink: 0.003 }, 8), r.range(-0.4, 0.4) * L, R * r.range(0.5, 1.2), R * 0.95));
  if (r.chance(0.4)) g.add(at(cyl(0.05, 0.03, 0.5, bark, { mat: 'wood', ink: 0.004 }, 5), r.range(-0.3, 0.3) * L, R * 1.4, 0).rotateX(r.range(-0.9, 0.9)));      // a snapped branch
  return g;
}
// faceted stones half sunk in the ground, one big and a few small beside it; now and then two balanced; h scales the cluster
function facetGeo(r, R, flat) {
  const g = new THREE.IcosahedronGeometry(R, 0), p = g.attributes.position, seen = new Map();
  for (let i = 0; i < p.count; i++) {
    const key = p.getX(i).toFixed(3) + p.getY(i).toFixed(3) + p.getZ(i).toFixed(3);
    let k = seen.get(key); if (k === undefined) seen.set(key, k = r.range(0.7, 1.25));
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * flat, p.getZ(i) * k);
  }
  g.computeVertexNormals();
  return g;
}
function stones(r, it) {
  const g = new THREE.Group(), n = r.int(1, 4), k0 = it?.h ?? 1, main = fuse(), side = fuse();
  const R = r.range(0.2, 0.34) * k0;
  main.add(facetGeo(r, R, r.range(0.55, 0.75)), [0, R * 0.2, 0], [0, r.range(0, 6), r.range(-0.15, 0.15)]);
  if (r.chance(0.18)) main.add(facetGeo(r, R * 0.55, 0.6), [R * 0.1, R * 0.85, 0], [0, r.range(0, 6), 0]);
  for (let k = 0; k < n; k++) { const s = R * r.range(0.25, 0.5), a = r.range(0, 6.3), d = R * r.range(1.1, 1.8); side.add(facetGeo(r, s, 0.65), [Math.cos(a) * d, s * 0.2, Math.sin(a) * d], [0, r.range(0, 6), 0]); }
  g.add(main.mesh(r.pick(['#9C968A', '#AAA294', '#8A877F']), { mat: 'stone', ink: 0.005 }), side.mesh('#B4AD9E', { mat: 'stone', ink: 0.003 }));
  return g;
}
const fieldCrop = (r, c) => c === 'green' ? r.pick(['green', 'green', 'cabbage']) : c === 'fallow' ? r.pick(['fallow', 'stubble']) : 'wheat';
const MAKE_OLD = { log, stones, rock: (r, it) => natureAsset('rock', r, { size: (it.h || 1) * 0.7 }), flowers, umbrella, towel, hut, boat: r => natureAsset('boat', r), lamp: r => streetAsset('lamp', r, {}, { kind: 'globe' }), field: (r, it) => natureAsset('field', r, { w: it.w, d: it.d, crop: fieldCrop(r, it.crop) }), bench: r => streetAsset('bench', r, {}, { kind: 'park' }) };
// every beach / country prop on its own, for the asset bench's catalog
export const NATURE_PROPS = { flowers, umbrella, towel, hut, log, stones };
let FAR = false;
const MAKE = new Proxy(MAKE_OLD, { get: (o, id) => SPECIES[id] ? (r, it) => plant(id, it.seed, it.h, it, FAR) : o[id] });

// ------------------------------------------------------------------------------------------------ ground
let grassTex = null, litterTex = null;
// forest floor: leaf litter and moss in the canopy's shade, dark olive with brown and a few lit flecks
const litter = () => litterTex ||= canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#3E4A26'; c.fillRect(0, 0, w, h); const R = rng(9); for (let k = 0; k < 1400; k++) { c.fillStyle = R.pick(['#5A4A2C', '#4B5A2A', '#33401F', '#6B5A34', '#2C3A1E', '#7A8A3A']); c.save(); c.translate(R.f() * w, R.f() * h); c.rotate(R.f() * 6.28); c.fillRect(-3, -1.5, 6, 3); c.restore(); } });
const grass = () => grassTex ||= canvasTex(256, 256, (c, w, h) => {
  const q = rng(106); c.fillStyle = '#7A9A60'; c.fillRect(0, 0, w, h);
  for (let k = 0; k < 60; k++) { const x = q.f() * w, y = q.f() * h, rx = q.range(12, 40); c.fillStyle = ['rgba(150,160,100,0.3)', 'rgba(86,120,82,0.3)', 'rgba(176,160,112,0.22)'][k % 3]; for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) { c.beginPath(); c.ellipse(x + dx, y + dy, rx, rx * 0.6, k, 0, 6.3); c.fill(); } }
  for (let k = 0; k < 1100; k++) { c.fillStyle = ['#66884F', '#8FAE72', '#557A4C', '#A3B47A'][k % 4]; c.fillRect(q.f() * w, q.f() * h, 2, 5); }
});

// ---- beach sand: one picture across the whole band (x repeats every SAND_X m, z runs from the promenade wall to past the
// waterline), so it can hold what real beaches show in bands: dry trodden sand with footprint trails at the back, the wrack
// line where the high tide leaves weed and shells, the wet band the swash keeps dark and smooth with ripple marks, and
// sand seen under the shallows
const SAND_X = 24, SAND_Z = 38, SAND_WET = (0.15 - SEA_Y) / 0.032;           // metres from the sand's start to the waterline
let beachTex = null;
const beachSand = () => beachTex ||= canvasTex(512, 1024, (c, w, h) => {
  const R = rng(311), px = w / SAND_X, pz = h / SAND_Z, vz = m => m * pz, wet = vz(SAND_WET);
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#F1DFB6'); g.addColorStop((SAND_WET - 6) / SAND_Z, '#EBD4A4'); g.addColorStop((SAND_WET - 3.6) / SAND_Z, '#D9BE8E');
  g.addColorStop((SAND_WET - 3) / SAND_Z, '#C4A578'); g.addColorStop(SAND_WET / SAND_Z, '#B8996C'); g.addColorStop(1, '#A68A62');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  const wrap = (x, f) => { f(x); if (x < 24) f(x + w); if (x > w - 24) f(x - w); };
  for (let k = 0; k < 14000; k++) {                                           // grains: light and dark, fewer on the wet sand
    const y = R.f() * h, x = R.f() * w, onWet = y > wet - vz(3);
    if (onWet && R.f() < 0.6) continue;
    c.fillStyle = R.f() < 0.5 ? (onWet ? 'rgba(150,120,84,0.5)' : 'rgba(205,180,135,0.55)') : (onWet ? 'rgba(210,186,146,0.5)' : 'rgba(255,248,228,0.55)'); c.fillRect(x, y, 1, 1);
  }
  for (let k = 0; k < 40; k++) {                                              // dry sand: soft hummocks where feet and wind churn it
    const x = R.f() * w, y = R.f() * (wet - vz(6)), rx = R.range(10, 40), ry = R.range(6, 18);
    wrap(x, X => { c.fillStyle = R.f() < 0.4 ? 'rgba(200,172,124,0.12)' : 'rgba(255,248,225,0.2)'; c.beginPath(); c.ellipse(X, y, rx, ry, R.f() * 3, 0, 6.3); c.fill(); });
  }
  const foot = (x, y, a, left, wetF) => {                                       // one print: a dark hollow with a lit rim on its sun side
    c.save(); c.translate(x, y); c.rotate(a); c.translate(left ? -2.2 : 2.2, 0); c.scale(0.5, 0.5);
    c.fillStyle = wetF ? 'rgba(130,104,70,0.5)' : 'rgba(196,164,116,0.5)'; c.beginPath(); c.ellipse(0, 0, 3.4, 6.5, 0, 0, 6.3); c.fill(); c.beginPath(); c.ellipse(0, 9, 2.8, 3.4, 0, 0, 6.3); c.fill();
    c.fillStyle = wetF ? 'rgba(220,200,160,0.35)' : 'rgba(255,246,222,0.5)'; c.beginPath(); c.ellipse(-1.4, -1.2, 2.2, 5, 0, 0, 6.3); c.fill(); c.restore();
  };
  for (let t = 0; t < 6; t++) {                                                // trails: people walking to the water and back, along the wet sand
    let x = R.f() * w, y = R.range(0, wet + vz(1)), a = R.chance(0.5) ? R.range(-0.5, 0.5) + (R.chance(0.5) ? 0 : Math.PI) : R.range(1.2, 1.9) * (R.chance(0.5) ? 1 : -1);
    if (t < 4) { y = R.range(wet - vz(3), wet - vz(0.6)); a = R.chance(0.5) ? Math.PI / 2 : -Math.PI / 2; }
    for (let s = 0, n = R.int(30, 90); s < n; s++) {
      a += R.range(-0.1, 0.1); x += -Math.sin(a) * 8; y += Math.cos(a) * 8; x = (x + w) % w;
      if (y < 2 || y > h - 2) break;
      wrap(x, X => foot(X, y, a, s % 2 === 0, y > wet - vz(3.4)));
    }
  }
  for (let k = 0; k < 110; k++) {                                             // the wrack line: weed and shells where the high tide stopped
    const x = R.f() * w, y = wet - vz(3.2) + Math.sin(x * 0.03) * 6 + R.range(-5, 5);
    wrap(x, X => { if (R.f() < 0.6) { c.fillStyle = R.pick(['rgba(110,90,58,0.6)', 'rgba(96,104,64,0.55)', 'rgba(128,104,70,0.6)']); c.save(); c.translate(X, y); c.rotate(R.range(-0.5, 0.5)); c.fillRect(-R.range(1, 3), -0.6, R.range(2, 6), 1.2); c.restore(); }
      else { c.fillStyle = R.pick(['#FBF8E8', '#F2D7C8', '#E8E0D0']); c.beginPath(); c.ellipse(X, y, R.range(0.8, 1.6), R.range(0.6, 1.1), R.f() * 3, 0, 6.3); c.fill(); } });
  }
  c.lineWidth = 1.5;                                                          // ripple marks on the wet sand and under the shallows
  for (let y = wet - vz(2.2); y < h; y += R.range(5, 8)) {
    c.strokeStyle = y < wet ? 'rgba(232,214,176,0.35)' : 'rgba(200,178,140,0.3)'; c.beginPath();
    for (let x = 0; x <= w; x += 8) c.lineTo(x, y + Math.sin(x * 0.05 + y * 0.3) * 2.5 + Math.sin(x * 0.0123 * Math.PI * 2 * 4 / 4) * 1.5);
    c.stroke();
  }
  for (let k = 0; k < 40; k++) { const x = R.f() * w, y = R.range(wet - vz(3), wet); c.fillStyle = 'rgba(255,250,235,0.25)'; c.fillRect(x, y, R.range(20, 70), 2); }   // the wet sand's shine
});

// ---- paths: a ribbon wider than the walked strip whose picture fades from the walked earth into the ground's own
// colours at both edges (the toon look has no see-through), and whose middle line wanders with the world x
const PATH_U = 8;                                                             // metres one picture covers along the path
const pathMid = x => 0.45 * Math.sin(x * 0.085) + 0.25 * Math.sin(x * 0.21 + 1.3);
let jPathTex = null, cTrackTex = null;
function groundSpecks(c, w, h, R, cols, n, sw, sh) { for (let k = 0; k < n; k++) { c.fillStyle = R.pick(cols); c.save(); c.translate(R.f() * w, R.f() * h); c.rotate(R.f() * 6.28); c.fillRect(-sw / 2, -sh / 2, sw, sh); c.restore(); } }
// worn(v): 0 at the ribbon's edge (pure ground) .. 1 where feet go; drawn column by column with a ragged edge that tiles in u
function wornBand(c, w, h, R, half, base, specks) {
  const rag = u => 0.08 * Math.sin(u * 6.283 * 3) + 0.05 * Math.sin(u * 6.283 * 7 + 1) + 0.03 * Math.sin(u * 6.283 * 13 + 2);
  for (let x = 0; x < w; x++) {
    const hw = half * (1 + rag(x / w) * 2.2) * h, fe = Math.min(0.07, half * 0.6) * h;   // fe: the soft edge, in px
    const gr = c.createLinearGradient(0, h / 2 - hw - fe, 0, h / 2 + hw + fe);
    const e = Math.min(0.3, fe / (2 * hw + 2 * fe));
    gr.addColorStop(0, base + '00'); gr.addColorStop(e * 1.6, base + 'FF'); gr.addColorStop(1 - e * 1.6, base + 'FF'); gr.addColorStop(1, base + '00');
    c.fillStyle = gr; c.fillRect(x, h / 2 - hw - fe, 1, 2 * hw + 2 * fe);
  }
  for (let k = 0; k < specks.n; k++) {
    const x = R.f() * w, v = R.range(-1, 1) * (half - 0.02) * h; c.fillStyle = R.pick(specks.cols); c.fillRect(x, h / 2 + v, specks.s, specks.s * 0.7);
  }
}
const jPath = () => jPathTex ||= canvasTex(512, 448, (c, w, h) => {           // 8 m along x 7 m across: the jungle path
  const R = rng(407), LIT = ['#5A4A2C', '#4B5A2A', '#33401F', '#6B5A34', '#2C3A1E', '#7A8A3A'];
  c.fillStyle = '#3E4A26'; c.fillRect(0, 0, w, h); groundSpecks(c, w, h, R, LIT, 5200, 10, 5);
  wornBand(c, w, h, R, 0.2, '#8A6A46', { n: 2600, cols: ['#7A5C3C', '#9A7850', '#6E5236', '#A4845C'], s: 3 });
  for (const dv of [-0.06, 0.06]) { c.strokeStyle = 'rgba(70,48,28,0.35)'; c.lineWidth = 7; c.beginPath(); for (let x = 0; x <= w; x += 8) c.lineTo(x, h / 2 + dv * h + Math.sin(x / w * 6.283 * 2 + dv * 20) * 4); c.stroke(); }   // two worn grooves
  for (let k = 0; k < 7; k++) {                                               // roots crossing the path
    const x0 = R.f() * w, y0 = R.chance(0.5) ? h * 0.22 : h * 0.78, x1 = x0 + R.range(-60, 60), y1 = h - y0 + R.range(-30, 30);
    c.strokeStyle = R.pick(['#4A3220', '#5A3E28', '#3E2A1A']); c.lineWidth = R.range(4, 9); c.lineCap = 'round';
    c.beginPath(); c.moveTo(x0, y0); c.bezierCurveTo(x0 + R.range(-40, 40), h * 0.4, x1 + R.range(-40, 40), h * 0.6, x1, y0 > h / 2 ? y0 - h * R.range(0.25, 0.4) : y0 + h * R.range(0.25, 0.4)); c.stroke();
    c.strokeStyle = 'rgba(160,120,80,0.4)'; c.lineWidth = 1.5; c.stroke();
  }
  for (let k = 0; k < 90; k++) {                                              // stones pressed into the earth: lit top, shadow under
    const x = R.f() * w, y = h / 2 + R.range(-0.18, 0.18) * h, r = R.range(2, 6);
    c.fillStyle = 'rgba(40,28,18,0.5)'; c.beginPath(); c.ellipse(x + 1, y + 1.5, r, r * 0.7, 0, 0, 6.3); c.fill();
    c.fillStyle = R.pick(['#9A948A', '#8C8577', '#A89F90']); c.beginPath(); c.ellipse(x, y, r, r * 0.7, 0, 0, 6.3); c.fill();
  }
  for (let k = 0; k < 320; k++) {                                             // leaves fallen onto the path, thicker toward its edges
    const v = R.range(-0.24, 0.24), x = R.f() * w; if (Math.abs(v) < 0.1 && R.f() < 0.7) continue;
    c.fillStyle = R.pick(['#9A7040', '#86603A', '#A88A48', '#6B5A34', '#74503A', '#5A6A2A']); c.save(); c.translate(x, h / 2 + v * h); c.rotate(R.f() * 6.28); c.beginPath(); c.ellipse(0, 0, 3.2, 1.6, 0, 0, 6.3); c.fill(); c.restore();
  }
});
const cTrack = () => cTrackTex ||= canvasTex(512, 320, (c, w, h) => {          // 8 m along x 5 m across: a farm track, two ruts and grass between
  const R = rng(409), GR = ['#66884F', '#8FAE72', '#557A4C'];
  c.fillStyle = '#7A9A60'; c.fillRect(0, 0, w, h); c.globalAlpha = 0.45; groundSpecks(c, w, h, R, GR, 4200, 6, 15); c.globalAlpha = 1;
  for (const dv of [-0.15, 0.15]) {
    c.save(); c.translate(0, dv * h); wornBand(c, w, h, R, 0.07, '#9C8462', { n: 900, cols: ['#8C7656', '#AA9270', '#7E6A4C', '#B8A07A'], s: 3 }); c.restore();
  }
  for (let k = 0; k < 500; k++) { c.fillStyle = R.pick(['#8FAE72', '#96A468', '#66884F', '#B0A470']); c.save(); c.translate(R.f() * w, h / 2 + R.range(-0.07, 0.07) * h); c.rotate(R.range(-0.4, 0.4)); c.globalAlpha = 0.6; c.fillRect(-2, -6, 4, 12); c.globalAlpha = 1; c.restore(); }   // the crown strip's taller grass
  for (let k = 0; k < 60; k++) { const x = R.f() * w, y = h / 2 + R.pick([-1, 1]) * 0.15 * h + R.range(-10, 10), r = R.range(1.5, 4); c.fillStyle = R.pick(['#9A948A', '#C9B79A', '#8C8577']); c.beginPath(); c.ellipse(x, y, r, r * 0.7, 0, 0, 6.3); c.fill(); }   // gravel in the ruts
});
function pathRibbon(p, hfn, tex, width) {
  const geo = new THREE.PlaneGeometry(PX, width, 48, 8).rotateX(-Math.PI / 2), pos = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), wx = p.x + x, z = pos.getZ(i) + pathMid(wx);
    pos.setZ(i, z); pos.setY(i, hfn(wx, p.z + z) + 0.025);
    uv.setXY(i, wx / PATH_U, 0.5 - (pos.getZ(i) - pathMid(wx)) / width);
  }
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, tmat('#ffffff', { map: tex, mat: 'soil' }));
}

// a height-field ground patch for the chunk (jungle hills, the beach slope), textured, unbaked (one mesh)
function heightPatch(p, fn, tex, tile, seg = 36, uvAt = null) {
  const geo = new THREE.PlaneGeometry(PX, PZ, seg, Math.round(seg * PZ / PX)).rotateX(-Math.PI / 2);
  const pos = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    pos.setY(i, fn(p.x + x, p.z + z) - 0.02);
    if (uvAt) uv.setXY(i, ...uvAt(p.x + x, p.z + z)); else uv.setXY(i, (p.x + x) / tile, (p.z + z) / tile);
  }
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, tmat('#ffffff', { map: tex, mat: 'soil' }));
  return m;
}

export function buildNature(p, items, lod = 'full') { const it = buildNatureSteps(p, items, lod); let r; while (!(r = it.next()).done); return r.value; }
// in steps (yields between pieces), so a full chunk spreads over frames; FAR is set again after every pause because other
// chunks build in between
export function* buildNatureSteps(p, items, lod = 'full') {
  const g = new THREE.Group(), parts = new THREE.Group(); FAR = lod === 'far';
  // plan 21 A4: the jungle's plants are drawn by the shared instancer (world/plantinst.js, every tier by distance from
  // him), so the chunk only lists them, with their sun shadows and trunk boxes; the rest (rocks, logs, stones) bake here
  const jungle = p.zone === 'jungle', inst = jungle ? items.filter(it => instanced(it.id)) : [];
  if (jungle) items = items.filter(it => !instanced(it.id));
  if (FAR) items = items.filter(it => !['fern', 'flowers', 'rock', 'towel', 'lamp', 'bench', 'log', 'stones'].includes(it.id) && !(SPECIES[it.id] && it.h < 2.5 && !(p.zone === 'jungle' && it.h > 1.2 && it.seed % 3 === 0 && ['understory', 'bigleaf', 'palm'].includes(it.id))));   // far jungle keeps a third of its head-high layer (all of it cost 10 ms a frame on low): a wall of green, not bare floor under trunks
  if (p.zone === 'jungle') {
    g.add(heightPatch(p, jungleHeight, litter(), 7)); yield 'ground'; FAR = lod === 'far';
    g.add(pathRibbon(p, jungleHeight, jPath(), 7));                    // the path, worn into the litter
  } else if (p.zone === 'country') {
    g.add(heightPatch(p, countryHeight, grass(), 6, 24)); yield 'ground'; FAR = lod === 'far';
    g.add(pathRibbon(p, countryHeight, cTrack(), 5));                  // the farm track: two ruts, grass between
  } else if (p.zone === 'beach') {
    const z0 = -PZ / 2;
    yield 'ground'; FAR = lod === 'far';
    parts.add(at(box(PX, 0.15, 4.5, '#C9C2B0', { mat: 'paving', ink: 0.008 }), 0, 0.075, z0 + 2.25));             // the city-side walk
    parts.add(at(box(PX, 0.1, 7, '#4A4458', { mat: 'asphalt', ink: 0.01 }), 0, -0.05, z0 + 8));                      // the coast road
    for (let x = -PX / 2 + 1.5; x < PX / 2; x += 3) parts.add(at(box(1.6, 0.012, 0.12, '#FBF8E8', { mat: 'paint', ink: false }), x, 0.006, z0 + 8));
    parts.add(at(box(PX, 0.15, 2.5, '#E8C6A0', { mat: 'paving', ink: 0.008 }), 0, 0.075, z0 + 12.75));             // the promenade
    parts.add(at(box(PX, 0.5, 0.2, '#FBF8E8', { mat: 'plaster', ink: 0.008 }), 0, 0.25, z0 + 13.95));               // its rail wall
    const s0 = BEACH_J * PZ - PZ / 2 + 14, sandM = heightPatch(p, (x, z) => (z < s0 ? -0.2 : beachHeight(z)), beachSand(), 5, 24, (x, z) => [x / SAND_X, 1 - (z - s0) / SAND_Z]); g.add(sandM);
  }
  const shadows = [];
  if (jungle) {
    const tb = [], P = chunkPlants(inst, it => it.ry ?? rng(it.seed + 1).range(0, 6.28), { shadows, boxes: FAR ? null : tb, shadowMinH: FAR ? 2.5 : 1.2 });
    g.userData.plants = P;
    if (tb.length) { const trunks = new THREE.Group(); trunks.name = 'trunks'; trunks.boxes = tb; g.add(trunks); }
  }
  yield 'plants'; FAR = lod === 'far';
  for (const it of items) {
    if (due()) { yield 'plants'; FAR = lod === 'far'; }
    const y = it.y ?? (p.zone === 'beach' ? beachHeight(p.z + it.z) : p.zone === 'country' ? countryHeight(p.x + it.x, p.z + it.z) : 0);
    const made = MAKE[it.id](rng(it.seed), it), o = made.g || made; o.position.set(it.x, y, it.z); o.rotation.y = it.ry ?? rng(it.seed + 1).range(0, 6.28); parts.add(o);
    if (made.g && made.h > 1.2) { const t = made.top; shadows.push({ x: it.x + (t ? t.x : 0), y, z: it.z + (t ? t.z : 0), r: made.r * 0.95, lift: made.crown }); }
  }
  yield 'naturebake'; FAR = lod === 'far';
  if (shadows.length) { const sm = new THREE.Mesh(shadowGeo(shadows), shadowMat()); sm.renderOrder = 1; sm.layers.set(4); sm.frustumCulled = false; g.add(sm); }   // layer 4 = NOCAST_LAYER: a drawn shadow, never a caster
  g.add(yield* bakeSteps(parts)); parts.traverse(o => o.geometry?.dispose());
  return g;
}

// ------------------------------------------------------------------------------------------------ outskirts land
// the land of an outskirts lane: grass between the verges, open plots staked out (some with a sale board), built
// plots behind a low hedge or fence with a garden tree. Plot outlines come from the lane plan, so it matches the town.
export function buildLaneLand(p) { const it = buildLaneLandSteps(p); let r; while (!(r = it.next()).done); return r.value; }
export function* buildLaneLandSteps(p) {
  const st = p.st, g = new THREE.Group(), parts = new THREE.Group(), r = rng(p.seed + 11);
  const z0 = st.road / 2 + st.walk;
  for (const sz of [-1, 1]) g.add(at(tiledBox(PX, 0.12, PZ / 2 - z0, grass(), 6, { mat: 'leaf', ink: false }), -CW / 2 + 0.0, 0.06, sz * (z0 + (PZ / 2 - z0) / 2)));
  for (const pl of st.plots) {
    if (due()) yield 'lane';
    const sz = pl.side === 'N' ? -1 : 1, zc = pl.zc, rr = rng(pl.seed);
    const built = pl.lot != null;
    if (!built) {                                                     // open land: corner stakes, a string line, wild grass
      for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) parts.add(at(box(0.08, 0.7, 0.08, '#C8A26A', { mat: 'wood', ink: 0.004 }), pl.x + dx * (pl.w / 2 - 0.3), 0.47, zc + dz * (pl.d / 2 - 0.3)));
      parts.add(at(box(pl.w - 0.6, 0.015, 0.015, '#FBF8E8', { mat: 'fabric', ink: false }), pl.x, 0.62, zc - sz * (pl.d / 2 - 0.3)));
      for (let k = 0, n = rr.int(3, 6); k < n; k++) {                // wild grass: patches of tufts
        const cx = pl.x + rr.range(-0.42, 0.42) * pl.w, cz = zc + rr.range(-0.38, 0.38) * pl.d;
        for (let j = 0, m = rr.int(2, 5); j < m; j++) { const t = plant('grass', rr.int(1, 1e9), rr.range(0.35, 0.8)).g; t.position.set(cx + rr.range(-0.5, 0.5), 0.12, cz + rr.range(-0.5, 0.5)); parts.add(t); }
      }
      if (rr.chance(0.25)) { const b = plant('bush', rr.int(1, 1e9), rr.range(1.0, 1.6)).g; b.position.set(pl.x + rr.range(-0.3, 0.3) * pl.w, 0.12, zc + rr.range(-0.3, 0.3) * pl.d); parts.add(b); }   // a bush left standing
      if (rr.chance(0.45)) {                                         // a sale board facing the lane
        const bx = pl.x + rr.range(-0.3, 0.3) * pl.w, bz = zc - sz * (pl.d / 2 - 0.8);
        parts.add(at(box(0.07, 1.3, 0.07, '#6B4E3A', { mat: 'wood', ink: 0.004 }), bx - 0.5, 0.8, bz), at(box(0.07, 1.3, 0.07, '#6B4E3A', { mat: 'wood', ink: 0.004 }), bx + 0.5, 0.8, bz));
        parts.add(at(box(1.3, 0.7, 0.05, rr.pick(['#F4D35E', '#FBF8E8', '#3FC1B0']), { mat: 'paint', ink: 0.006 }), bx, 1.25, bz));
        parts.add(at(box(0.9, 0.08, 0.06, '#2A1A9E', { mat: 'paint', ink: false }), bx, 1.38, bz), at(box(0.6, 0.06, 0.06, '#2A1A9E', { mat: 'paint', ink: false }), bx, 1.18, bz));
      }
    } else {                                                          // a garden: low hedge or picket fence round three sides, a tree
      const hedge = rr.chance(0.5), col = hedge ? rr.pick(['#2E9E5B', '#3A8A50']) : rr.pick(['#FBF8E8', '#C8A26A', '#8C8577']);
      const hh = hedge ? 0.8 : 0.6, th = hedge ? 0.6 : 0.06;
      const front = zc - sz * pl.d / 2, back = zc + sz * pl.d / 2;
      parts.add(at(box(pl.w, hh, th, col, { mat: 'plaster', ink: 0.006 }), pl.x, 0.12 + hh / 2, back));
      for (const dx of [-1, 1]) parts.add(at(box(th, hh, pl.d, col, { mat: 'plaster', ink: 0.006 }), pl.x + dx * pl.w / 2, 0.12 + hh / 2, zc));
      for (const dx of [-1, 1]) parts.add(at(box(pl.w / 2 - 1.2, hh, th, col, { mat: 'plaster', ink: 0.006 }), pl.x + dx * (pl.w / 4 + 0.6), 0.12 + hh / 2, front));   // a gate gap in the middle
      if (rr.chance(0.75)) { const tx = pl.x + rr.pick([-1, 1]) * (pl.w / 2 - 1.6), tz = zc + sz * rr.range(0, pl.d / 3); const t = plant('broadleaf', rr.int(1, 1e9), rr.range(3.5, 6.5)).g; t.position.set(tx, 0.12, tz); parts.add(t); }
      for (let k = 0, n = rr.int(2, 5); k < n; k++) parts.add(at(ball(0.35, rr.pick(FLOWER), { mat: 'leaf', ink: 0.003 }, 1, 0.6, 1), pl.x + rr.range(-0.4, 0.4) * pl.w, 0.2, front + sz * rr.range(0.6, 1.4)));
    }
  }
  g.add(yield* bakeSteps(parts)); parts.traverse(o => o.geometry?.dispose());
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
// One sheet that follows him along x (main.js snaps it), dense near the shore where the detail is, coarse far out.
// Swell rolls in toward the beach in long crests and steepens and breaks a few metres out; the near water surges up the
// gentle sand and draws back (the slope is 1 in 31, so 4 cm of surge moves the waterline more than a metre), leaving a lace
// of foam at its edge; the shallows show the sand under them; far out the sea takes the sky's horizon colour; the sun
// glints on the wave faces. sky: the sky shader's uniforms (uHor, uSun, uSunCol) shared by reference.
export function makeSea(sky = null) {
  const U = {
    uTime: { value: 0 }, uShore: { value: 0 }, uNight: { value: 0 },
    uShallow: { value: new THREE.Color('#5ED1C4') }, uCol: { value: new THREE.Color('#2C9CC0') }, uDeep: { value: new THREE.Color('#1E4E9E') },
    uFoam: { value: new THREE.Color('#FBF8E8') }, uSand: { value: new THREE.Color('#C2A374') },
    uHor: sky?.uHor || { value: new THREE.Color('#BFD9F0') }, uSun: sky?.uSun || { value: new THREE.Vector3(0.3, 0.6, 0.5) }, uSunCol: sky?.uSunCol || { value: new THREE.Color('#FFE9A8') },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: `uniform float uTime, uShore; varying vec3 vW, vN; varying float vPh;
      void main(){ vec4 w = modelMatrix * vec4(position, 1.0); float d = w.z - uShore, off = smoothstep(-2.0, 30.0, d);
        float ph = w.z * 0.33 + uTime * 1.05 + sin(w.x * 0.04) * 1.5;                              // the swell: crests along the shore, rolling in
        float a = w.x * 0.23 + w.z * 0.17 - uTime * 1.7, b = -w.x * 0.31 + w.z * 0.41 + uTime * 1.3;   // chop
        float A = 0.11 * off, h = A * sin(ph) + 0.035 * sin(a) + 0.025 * sin(b);
        float dz = A * 0.33 * cos(ph) + 0.035 * 0.17 * cos(a) + 0.025 * 0.41 * cos(b);
        float dx = A * 0.06 * cos(w.x * 0.04) * cos(ph) + 0.035 * 0.23 * cos(a) - 0.025 * 0.31 * cos(b);
        h += (1.0 - smoothstep(0.0, 14.0, d)) * 0.042 * sin(uTime * 0.55 + sin(w.x * 0.07) * 1.2 + w.x * 0.013);   // the swash
        w.y += h; vW = w.xyz; vN = normalize(vec3(-dx, 1.0, -dz)); vPh = ph;
        gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform float uTime, uShore, uNight; uniform vec3 uShallow, uCol, uDeep, uFoam, uSand, uHor, uSun, uSunCol; varying vec3 vW, vN; varying float vPh;
      float hs(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hs(i), hs(i + vec2(1, 0)), f.x), mix(hs(i + vec2(0, 1)), hs(i + vec2(1, 1)), f.x), f.y); }
      void main(){ float d = vW.z - uShore;
        vec3 c = mix(uShallow, uCol, smoothstep(1.0, 16.0, d)); c = mix(c, uDeep, smoothstep(25.0, 160.0, d));
        float wl = -1.3 * sin(uTime * 0.55 + sin(vW.x * 0.07) * 1.2 + vW.x * 0.013);               // where the swash has the waterline now
        c = mix(mix(uSand, uShallow, 0.35), c, smoothstep(wl - 0.2, wl + 3.5, d));                // thin water: the sand shows through
        vec3 V = normalize(cameraPosition - vW), N = normalize(vN);
        float far = length(cameraPosition.xz - vW.xz), fres = pow(1.0 - max(dot(N, V), 0.0), 5.0);
        c = mix(c, uHor, clamp(fres * 0.8 + smoothstep(60.0, 380.0, far) * 0.85, 0.0, 0.95));      // sky in the water, and the haze far out
        float n = vn(vW.xz * vec2(0.35, 0.9) + vec2(uTime * 0.1, 0.0)), n2 = vn(vW.xz * 1.7 - uTime * 0.3);
        float brk = smoothstep(0.82, 0.98, sin(vPh)) * smoothstep(20.0, 7.0, d) * smoothstep(wl + 1.0, wl + 4.0, d);   // breaking crests
        float foam = brk * smoothstep(0.35, 0.65, n * 0.7 + n2 * 0.5);
        foam = max(foam, smoothstep(0.84, 0.96, sin(vPh)) * smoothstep(0.72, 0.85, n2) * smoothstep(8.0, 30.0, d) * smoothstep(200.0, 40.0, far) * 0.8);   // whitecaps out on the swell
        float lace = smoothstep(0.45, 0.0, abs(d - wl - 0.25)) * smoothstep(0.42, 0.68, n2);    // the lace where the swash ends
        float trail = smoothstep(2.0, 0.3, d - wl - 0.4) * step(0.0, d - wl) * smoothstep(0.7, 0.82, vn(vW.xz * vec2(1.6, 4.0) + 7.0)) * 0.55;   // its trailing foam
        c = mix(c, uFoam, clamp(max(max(foam, lace), trail), 0.0, 1.0) * 0.92);
        vec3 R = reflect(-V, N); float s = dot(R, normalize(uSun));
        c += uSunCol * smoothstep(0.988, 0.996, s) * step(0.55, n2) * (1.0 - uNight) * 0.9 * step(0.0, uSun.y);   // sun glints on the wave faces
        c = mix(c, c * vec3(0.35, 0.33, 0.6), uNight);
        gl_FragColor = vec4(c, 1.0); }`,
  });
  // the grid: 1.5 m columns over the middle 180 m, 10 m beyond; rows 0.5 m from the shore out 40 m, growing after
  const xs = [], zs = [];
  for (let x = -450; x < -90; x += 10) xs.push(x); for (let x = -90; x < 90; x += 1.5) xs.push(x); for (let x = 90; x <= 450; x += 10) xs.push(x);
  for (let z = -250, st = 0.5; z <= 250; z += st) { zs.push(z); if (z > -210) st = Math.min(12, st * 1.08); }
  const pos = [], idx = [];
  for (const z of zs) for (const x of xs) pos.push(x, 0, z);
  const nx = xs.length;
  for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i; idx.push(a, a + nx, a + 1, a + 1, a + nx, a + nx + 1); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx);
  const m = new THREE.Mesh(geo, mat); m.frustumCulled = false;
  m.userData.sea = true;
  return m;
}
