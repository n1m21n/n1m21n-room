// Trees and plants as a kit + seed, redrawn from real photos of beaches, rainforest and meadows:
// - sizes follow a log-normal per species (a few big old trees, many young ones), never one size
// - crowns are lumpy clusters, darker underneath and on the inside (the light comes from above), lighter on top
// - rainforest: pale tall trunks with buttress roots, crowns in layers (emergent, canopy, understory, floor)
// - palms: grey ringed trunks that lean, 14-18 drooping fronds, a few dry brown ones hanging, a coconut cluster
// - meadow and park broadleaf trees: wide crowns (0.6-1.1 x height), a short trunk forking into limbs
// Every plant returns { g, h, r, crown } so the chunk can drop a sun shadow for it (shadowGeo below).
import * as THREE from 'three';
import { rng } from '../seed.js';
import { geoPart, cyl, box, at } from '../parts.js';
import { shared } from '../../look.js';

// greens in three families (yellow, mid, blue-green), four values each: bottom/inside -> top/outside. Shared colours
// keep materials few (a material per colour), and the value ladder fakes the crown shading the photos show
const GREENS = {
  yellow: ['#3E5A1E', '#5E7F2A', '#86A93A', '#B5CC5A'],
  mid: ['#2A5A30', '#3A7A3C', '#58A04C', '#8AC264'],
  blue: ['#21514A', '#2E6A5A', '#45907A', '#6CB494'],
  dark: ['#1E4234', '#285A42', '#3A7452', '#579462'],
};
const BARK = { pale: ['#B9B2A2', '#A8A190', '#C9C3B5'], brown: ['#5A4434', '#6E5440', '#4A3A2E'], grey: ['#8E8677', '#A0978A', '#7E776C'] };

// log-normal size: median m, spread s (sigma of ln)
export const lognormal = (r, m, s) => m * Math.exp(s * gauss(r));
function gauss(r) { let u = 0; for (let k = 0; k < 6; k++) u += r.f(); return (u - 3) / Math.sqrt(0.5); }

// a lumpy blob: an icosphere pushed in and out by a smooth noise of its own position (same position = same push, so
// the seams stay closed), squashed a little flat at the bottom like real leaf clumps
const BLOB = new Map();
let LITE = false;                                        // far chunks: fewer, coarser clumps and no ink
function blobGeo(seed) {
  const k = (seed % 6) + (LITE ? 10 : 0);
  if (BLOB.has(k)) return BLOB.get(k);
  const g = new THREE.IcosahedronGeometry(1, LITE ? 0 : 1), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = Math.sin(v.x * 3.1 + k) * Math.cos(v.z * 2.7 - k) * 0.12 + Math.sin(v.y * 4.3 + v.x * 2 + k * 2) * 0.08;
    v.multiplyScalar(1 + n); if (v.y < -0.3) v.y = -0.3 + (v.y + 0.3) * 0.45;
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals(); BLOB.set(k, g); return g;
}
const blob = (r, size, sy, col, ink = 0.012) => { const m = geoPart(new THREE.BufferGeometry().copy(blobGeo(r.int(0, 1e6))).scale(size, size * sy, size), col, { ink: LITE ? false : ink }); m.rotation.y = r.range(0, 6.28); return m; };

// a tapered limb from a to b
function limb(a, b, r0, r1, col, ink = 0.008) {
  const d = new THREE.Vector3().subVectors(b, a), len = d.length();
  const m = cyl(r1, r0, len, col, { ink: LITE ? false : ink }, LITE ? 5 : 7); m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); return m;
}

// a crown: clumps spread over an ellipsoid (rx, ry), coloured by height in it and distance from the centre
function crown(g, r, cx, cy, cz, rx, ry, fam, n, flat = 0.8) {
  const G = GREENS[fam];
  if (LITE) n = Math.max(3, Math.round(n * 0.4));
  for (let k = 0; k < n; k++) {
    const u = r.range(-1, 1), a = r.range(0, 6.28), s = Math.sqrt(1 - u * u) * r.range(0.35, 1);
    const x = Math.cos(a) * s * rx, z = Math.sin(a) * s * rx, y = u * ry * 0.8;
    const t = (u + 1) / 2, outer = s;                                     // 0 bottom .. 1 top; 0 inside .. 1 outside
    const v = Math.min(3, Math.max(0, Math.round(t * 2.2 + outer * 0.9 + r.range(-0.5, 0.5))));
    const size = (rx + ry) * 0.5 * r.range(0.38, 0.6);
    g.add(at(blob(r, size, flat, G[v]), cx + x, cy + y, cz + z));
  }
}

// ------------------------------------------------------------------------------------------------ species
// broadleaf: meadow, park, lone field tree. h ~ 6..18
function broadleaf(r, h) {
  const g = new THREE.Group(), bark = r.pick(BARK.brown), fam = r.weighted({ mid: 4, yellow: 2, dark: 2 });
  const fork = h * r.range(0.3, 0.42), w = h * r.range(0.3, 0.55), tr = 0.12 + h * 0.028;
  g.add(limb(new THREE.Vector3(0, 0, 0), new THREE.Vector3(r.range(-0.2, 0.2), fork, r.range(-0.2, 0.2)), tr, tr * 0.8, bark));
  const top = new THREE.Vector3(0, fork, 0), limbs = r.int(2, 4);
  for (let k = 0; k < limbs; k++) {
    const a = k / limbs * 6.28 + r.range(-0.4, 0.4), end = new THREE.Vector3(Math.cos(a) * w * 0.55, fork + h * r.range(0.22, 0.38), Math.sin(a) * w * 0.55);
    g.add(limb(top, end, tr * 0.7, tr * 0.3, bark));
  }
  crown(g, r, 0, fork + (h - fork) * 0.55, 0, w, (h - fork) * 0.55, fam, Math.round(9 + h * 0.6));
  return { g, h, r: w, crown: fork + (h - fork) * 0.5 };
}
// rainforest emergent: a pale straight trunk far above the rest, buttress roots, a flat broccoli crown. h ~ 26..40
function emergent(r, h) {
  const g = new THREE.Group(), bark = r.pick(BARK.pale), fam = r.weighted({ mid: 2, yellow: 1, blue: 2 }), tr = 0.35 + h * 0.012;
  g.add(limb(new THREE.Vector3(0, 0, 0), new THREE.Vector3(r.range(-0.4, 0.4), h * 0.78, r.range(-0.4, 0.4)), tr, tr * 0.55, bark));
  for (let k = 0, n = r.int(3, 5); k < n; k++) {                         // buttress roots: thin tall fins
    const a = k / n * 6.28 + r.range(-0.3, 0.3), fin = box(0.14, 2.2, 1.6, bark, { ink: 0.008 });
    fin.position.set(Math.cos(a) * (tr + 0.5), 0.9, Math.sin(a) * (tr + 0.5)); fin.rotation.y = -a + Math.PI / 2; fin.rotation.x = 0.0; g.add(fin);
  }
  const w = h * r.range(0.22, 0.32);
  for (let k = 0; k < 3; k++) { const a = k * 2.1 + r.range(0, 1); g.add(limb(new THREE.Vector3(0, h * 0.72, 0), new THREE.Vector3(Math.cos(a) * w * 0.6, h * 0.84, Math.sin(a) * w * 0.6), tr * 0.5, tr * 0.25, bark)); }
  crown(g, r, 0, h * 0.86, 0, w, h * 0.09, fam, 16, 0.6);
  return { g, h, r: w, crown: h * 0.85 };
}
// rainforest canopy tree: a slimmer trunk, a rounder dense crown. h ~ 14..24
function rainCanopy(r, h) {
  const g = new THREE.Group(), bark = r.pick([...BARK.pale, ...BARK.grey]), fam = r.weighted({ mid: 3, blue: 2, yellow: 1, dark: 1 }), tr = 0.18 + h * 0.012;
  g.add(limb(new THREE.Vector3(0, 0, 0), new THREE.Vector3(r.range(-0.5, 0.5), h * 0.7, r.range(-0.5, 0.5)), tr, tr * 0.6, bark));
  const w = h * r.range(0.2, 0.3);
  crown(g, r, 0, h * 0.78, 0, w, h * 0.16, fam, 12, 0.75);
  if (r.chance(0.5)) for (let k = 0; k < 3; k++) g.add(at(cyl(0.025, 0.025, h * 0.45, '#2F5A2F', { ink: false }, 4), r.range(-w, w) * 0.6, h * 0.5, r.range(-w, w) * 0.6));   // lianas
  return { g, h, r: w, crown: h * 0.75 };
}
// understory: a small tree under the canopy. h ~ 4..9
function understory(r, h) {
  const g = new THREE.Group(), fam = r.weighted({ dark: 3, blue: 2, mid: 1 }), tr = 0.08 + h * 0.012;
  g.add(limb(new THREE.Vector3(0, 0, 0), new THREE.Vector3(r.range(-0.3, 0.3), h * 0.6, r.range(-0.3, 0.3)), tr, tr * 0.6, r.pick(BARK.grey)));
  crown(g, r, 0, h * 0.72, 0, h * 0.3, h * 0.2, fam, 6, 0.8);
  return { g, h, r: h * 0.3, crown: h * 0.7 };
}
// conifer: a narrow, ragged spire. h ~ 8..22
function conifer(r, h) {
  const g = new THREE.Group(), G = GREENS[r.pick(['dark', 'blue'])], tr = 0.1 + h * 0.014;
  g.add(limb(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, h * 0.95, 0), tr, 0.04, r.pick(BARK.brown)));
  const tiers = Math.round(5 + h * 0.25);
  for (let k = 0; k < tiers; k++) {
    const t = k / tiers, rr = h * 0.2 * (1 - t) ** 0.9 + 0.3, y = h * (0.22 + t * 0.72);
    const c = new THREE.Mesh(new THREE.ConeGeometry(rr * r.range(0.85, 1.1), h * 0.16, 7), null);
    const m = geoPart(c.geometry, G[Math.min(3, Math.round(t * 2.6 + r.range(-0.4, 0.4)))], { ink: 0.008 }); m.position.y = y; m.rotation.y = r.range(0, 6.28); g.add(m);
  }
  return { g, h, r: h * 0.2, crown: h * 0.55 };
}
// coconut palm: ringed grey trunk curving away, drooping fronds (pinnate: a rib with leaflet planes), dry ones below
function palm(r, h, lean = r.range(-0.35, 0.35), leanDir = r.range(0, 6.28)) {
  const g = new THREE.Group(), bark = r.pick(BARK.grey), n = 8;
  let p = new THREE.Vector3(0, 0, 0); const dir = new THREE.Vector3(Math.cos(leanDir), 0, Math.sin(leanDir));
  for (let k = 0; k < n; k++) {                                          // the trunk bends more toward the top
    const seg = h / n, bend = lean * (0.3 + k / n * 1.1), q = p.clone().addScaledVector(dir, Math.sin(bend) * seg); q.y += Math.cos(bend) * seg;
    const rr = 0.2 - k * 0.012; g.add(limb(p, q, rr * 1.05, rr, bark, LITE ? false : 0.006)); if (k % 2 && !LITE) g.add(at(cyl(rr * 1.12, rr * 1.12, 0.06, '#6E675C', { ink: false }, 8), q.x, q.y, q.z));
    p = q;
  }
  const fam = r.weighted({ yellow: 3, mid: 2 }), G = GREENS[fam], fronds = LITE ? 8 : r.int(14, 18), segs = LITE ? 2 : 4, ink = LITE ? false : 0.005;
  for (let k = 0; k < fronds; k++) {
    const dry = k < r.int(1, 3), a = k / fronds * 6.28 + r.range(-0.2, 0.2), up = dry ? -1.1 : r.range(-0.15, 0.55), len = r.range(2.6, 3.6) * (h / 9) ** 0.3;
    const f = new THREE.Group(); f.position.copy(p); f.rotation.y = a; g.add(f);
    let fp = new THREE.Vector3(0, 0, 0), ang = up;
    for (let s = 0; s < segs; s++) {                                     // the rib arcs over and droops
      const sl = len / segs, np = fp.clone().add(new THREE.Vector3(0, Math.sin(ang) * sl, Math.cos(ang) * sl));
      const col = dry ? '#8A6E44' : G[Math.min(3, 1 + (s < 2 ? 1 : 0) + (k % 3 === 0 ? 1 : 0))];
      const leaf = box(0.9 - s * 0.15, 0.03, sl * 1.05, col, { ink }); leaf.position.copy(fp).add(np).multiplyScalar(0.5); leaf.rotation.x = -ang; leaf.rotation.z = (s % 2 ? 0.25 : -0.25); f.add(leaf);
      fp = np; ang -= (dry ? 0.25 : 0.38) * 4 / segs;
    }
  }
  for (let k = 0; k < r.int(3, 6); k++) g.add(at(geoPart(new THREE.SphereGeometry(0.13, 8, 6), r.pick(['#5E6A2A', '#7A5A30']), { ink: 0.004 }), p.x + Math.cos(k * 1.7) * 0.2, p.y - 0.22, p.z + Math.sin(k * 1.7) * 0.2));
  return { g, h, r: 2.6, crown: p.y, top: p };
}
// a big-leaf plant (banana / elephant ear): a few huge paddle leaves on stalks. h ~ 1.5..4
function bigleaf(r, h) {
  const g = new THREE.Group(), G = GREENS[r.pick(['yellow', 'mid'])];
  for (let k = 0, n = r.int(4, 7); k < n; k++) {
    const a = k / n * 6.28 + r.range(-0.3, 0.3), f = new THREE.Group(); f.rotation.y = a; g.add(f);
    f.add(limb(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, h * 0.7, h * 0.15), 0.05, 0.035, G[1], 0.004));
    const leaf = box(h * 0.32, 0.02, h * 0.6, G[2 + (k % 2)], { ink: 0.005 }); leaf.position.set(0, h * 0.78, h * 0.42); leaf.rotation.x = 0.5; f.add(leaf);
  }
  return { g, h, r: h * 0.4, crown: h * 0.7 };
}
function fern(r, h) {
  const g = new THREE.Group(), G = GREENS[r.pick(['mid', 'dark', 'yellow'])];
  for (let k = 0, n = r.int(7, 11); k < n; k++) {
    const f = new THREE.Group(); f.rotation.y = k / n * 6.28 + r.range(0, 0.4); g.add(f);
    const l = box(0.2 * h, 0.02, h, G[1 + (k % 3)], { ink: 0.004 }); l.position.set(0, h * 0.32, h * 0.42); l.rotation.x = -0.55; f.add(l);
  }
  return { g, h: h * 0.6, r: h * 0.6, crown: h * 0.3 };
}
function bush(r, h) {
  const g = new THREE.Group(); crown(g, r, 0, h * 0.5, 0, h * 0.75, h * 0.45, r.pick(['mid', 'dark', 'yellow']), r.int(3, 6), 0.75);
  return { g, h, r: h * 0.75, crown: h * 0.4 };
}

// median height and log spread per species (from field guides' typical ranges)
export const SPECIES = {
  broadleaf: { make: broadleaf, m: 10, s: 0.32, min: 4, max: 22 },
  emergent: { make: emergent, m: 32, s: 0.12, min: 26, max: 42 },
  rainCanopy: { make: rainCanopy, m: 18, s: 0.16, min: 12, max: 26 },
  understory: { make: understory, m: 6, s: 0.25, min: 3.5, max: 10 },
  conifer: { make: conifer, m: 13, s: 0.3, min: 6, max: 24 },
  palm: { make: palm, m: 9, s: 0.22, min: 5.5, max: 14 },
  bigleaf: { make: bigleaf, m: 2.6, s: 0.25, min: 1.4, max: 4.2 },
  fern: { make: fern, m: 1.1, s: 0.25, min: 0.6, max: 1.8 },
  bush: { make: bush, m: 1.3, s: 0.3, min: 0.6, max: 2.4 },
};
// plan-side: a height for a species from a seed (pure)
export function plantHeight(sp, seed) { const S = SPECIES[sp], r = rng(seed); return Math.min(S.max, Math.max(S.min, lognormal(r, S.m, S.s))); }
// build-side: the plant itself
export function plant(sp, seed, h = plantHeight(sp, seed), extra = {}, lite = false) {
  const r = rng(seed + 7); LITE = lite;
  try { return sp === 'palm' ? palm(r, h, extra.lean, extra.leanDir) : SPECIES[sp].make(r, h); } finally { LITE = false; }
}

// ------------------------------------------------------------------------------------------------ sun shadows
// one soft dark ellipse per plant, merged per chunk. Each vertex carries how high its crown is (aLift): the vertex
// shader slides it away from the sun by lift / tan(sun height), so shadows swing round with the day and stretch at dusk
export function shadowGeo(list) {                // list: [{ x, y, z, r, lift }] in the chunk's frame
  const pos = [], lift = [], edge = [], cen = [], idx = [], SEG = 14;
  for (const s of list) {
    const base = pos.length / 3;
    pos.push(s.x, s.y + 0.04, s.z); lift.push(s.lift); edge.push(0); cen.push(s.x, s.z);
    for (let k = 0; k < SEG; k++) { const a = k / SEG * 6.28; pos.push(s.x + Math.cos(a) * s.r, s.y + 0.04, s.z + Math.sin(a) * s.r); lift.push(s.lift); edge.push(1); cen.push(s.x, s.z); }
    for (let k = 0; k < SEG; k++) idx.push(base, base + 1 + (k + 1) % SEG, base + 1 + k);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aLift', new THREE.Float32BufferAttribute(lift, 1)); g.setAttribute('aEdge', new THREE.Float32BufferAttribute(edge, 1)); g.setAttribute('aC', new THREE.Float32BufferAttribute(cen, 2));
  g.setIndex(idx); return g;
}
let SHADOW_MAT = null;
export function shadowMat() {
  return SHADOW_MAT ||= new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    uniforms: { uSun: shared.uSun, uShadeCol: shared.uShadeCol, uNight: shared.uNight },
    vertexShader: `attribute float aLift; attribute float aEdge; attribute vec2 aC; uniform vec3 uSun; varying float vE;
      void main(){ vec3 p = position; float up = max(uSun.y, 0.22), k = min(1.0 / up, 3.5);
        vec2 sd = normalize(uSun.xz + vec2(1e-4)), d = position.xz - aC;
        d += sd * dot(d, sd) * (k - 1.0) * 0.5;                          // the shadow stretches away from a low sun
        p.xz = aC + d - sd * sqrt(max(1.0 - up * up, 0.0)) / up * min(aLift, aLift * k);
        vE = aEdge;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `uniform vec3 uShadeCol; uniform float uNight; varying float vE;
      void main(){ float a = (1.0 - smoothstep(0.55, 1.0, vE)) * 0.42 * (1.0 - uNight * 1.2); gl_FragColor = vec4(uShadeCol * 0.6, max(a, 0.0)); }`,
  });
}
