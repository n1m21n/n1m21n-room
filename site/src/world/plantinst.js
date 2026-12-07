// The jungle's plants, instanced (plan 21 A4). A jungle chunk was ~500 plants baked into its own meshes: 2.4M triangles
// at full detail, ~250k far, ~800 draw calls for the ring. Now a chunk only lists its plants (species, variant, where,
// how tall) and one shared set of InstancedMeshes draws every jungle plant in range, in three tiers by distance:
//   full   < PLANTS.full m    the plant as built by kits/trees.js
//   mid    < PLANTS.mid m     the same plant built lite (kits/trees.js LITE: fewer leaves, fewer sides)
//   mass   past that          a low trunk and crown in the plant's own leaf colour (what the haze leaves of it anyway)
// Each species has PLANTS.K variants, built once each at the species' median height and scaled per plant. The lists
// refill when the jungle chunks in range change or he moves PLANTS.move m. Pure numbers (tiers, matrices, counts) are
// apart from three's meshes, so tests/jungle-check.mjs checks the cost in node.
import * as THREE from 'three';
import { plant, SPECIES } from './kits/trees.js';
import { bake, tmat } from './parts.js';
import { addInk } from '../look.js';

export const PLANTS = { K: 4, full: 14, mid: 50, move: 5, massMinH: 1.2, lowFull: 9, lowMid: 32, lowMassMinH: 2.5 };
const KINDS = ['emergent', 'rainCanopy', 'understory', 'palm', 'bigleaf', 'fern', 'bush', 'broadleaf', 'conifer'];   // appended only: a kind's index seeds its variants
const KIND_SET = new Set(KINDS), TREE = new Set(['emergent', 'rainCanopy', 'palm', 'broadleaf', 'conifer']);
const LEANS = [0.22, -0.18, 0.08, 0];
export const instanced = id => KIND_SET.has(id);
export const variantOf = it => it.seed % PLANTS.K;
const vseed = (sp, v) => 7919 * (KINDS.indexOf(sp) + 1) + 104729 * (v + 1);
// a variant's shape numbers at the species' median height: height, crown radius, crown height, crown offset (lite build)
const META = new Map();
export function plantMeta(sp, v) {
  const k = sp + v; let m = META.get(k); if (m) return m;
  const o = plant(sp, vseed(sp, v), SPECIES[sp].m, { lean: LEANS[v], leanDir: v * 1.7 }, true);
  m = { h: o.h, r: o.r, crown: o.crown, top: o.top ? { x: o.top.x, z: o.top.z } : null };
  o.g.traverse(q => q.geometry?.dispose()); META.set(k, m); return m;
}
// a chunk's instanced plants: [{ sp, v, x, y, z, ry, s }] in the chunk's frame, their sun-shadow ellipses, and (full
// detail) a trunk box for each tree so he bumps into the trunk, not the crown (leaves never were solid)
export function chunkPlants(items, ry = it => it.ry ?? 0, { shadows = null, boxes = null, shadowMinH = 1.2 } = {}) {
  const out = [];
  for (const it of items) {
    const v = variantOf(it), M = plantMeta(it.id, v), s = it.h / M.h, a = ry(it);
    out.push({ sp: it.id, v, x: it.x, y: it.y ?? 0, z: it.z, ry: a, s, h: it.h });
    if (shadows && it.h > shadowMinH) {
      const tx = M.top ? (M.top.x * Math.cos(a) + M.top.z * Math.sin(a)) * s : 0, tz = M.top ? (-M.top.x * Math.sin(a) + M.top.z * Math.cos(a)) * s : 0;
      shadows.push({ x: it.x + tx, y: it.y ?? 0, z: it.z + tz, r: M.r * s * 0.95, lift: M.crown * s });
    }
    if (boxes && TREE.has(it.id)) { const r = it.id === 'emergent' ? 1.0 : it.id === 'palm' ? 0.22 : it.id === 'conifer' ? 0.3 : 0.4, hy = Math.min(it.h * 0.35, 6);
      boxes.push(it.x, (it.y ?? 0) + hy, it.z, r, 0, 0, 0, hy, 0, 0, 0, r, 1); }
  }
  return out;
}
// which tier a plant is drawn at from (hx, hz), or null (not drawn: a fern past the mid ring, a low plant in the mass)
export function tierOf(q, d, low = false) {
  const F = low ? PLANTS.lowFull : PLANTS.full, Mi = low ? PLANTS.lowMid : PLANTS.mid;
  if (d < F) return 'full';
  if (d < Mi) return q.sp === 'fern' && d > Mi * 0.6 ? null : 'mid';
  return q.h < (low ? PLANTS.lowMassMinH : PLANTS.massMinH) || q.sp === 'fern' ? null : 'mass';
}

// ---------------------------------------------------------------------------------------------- the drawn entries
// one entry = one plant shape baked once: its meshes (solid parts and ink hulls) and their triangles
function entryOf(sp, v, tier) {
  const grp = new THREE.Group(), M = plantMeta(sp, v);
  if (tier === 'mass') grp.add(massShape(sp, v, M));
  else grp.add(plant(sp, vseed(sp, v), SPECIES[sp].m, { lean: LEANS[v], leanDir: v * 1.7 }, tier === 'mid').g);
  const b = bake(grp); b.updateMatrixWorld(true);
  const parts = []; let tris = 0, inkTris = 0;
  b.traverse(o => {
    if (!o.isMesh) return;
    let g = o.geometry; const id = o.matrixWorld.equals(IDENT); if (!id) g = g.clone().applyMatrix4(o.matrixWorld);
    const n = (g.index ? g.index.count : g.attributes.position.count) / 3;
    if (o.layers.mask === 2) inkTris += n; else tris += n;
    parts.push({ geo: g, mat: o.material, mask: o.layers.mask, order: o.renderOrder, thru: o.userData.phys === 'none' });
  });
  return { parts, tris, inkTris };
}
const IDENT = new THREE.Matrix4();
// the far shape: a tapered trunk to the crown and a squashed ball of the leaf colour (its leaves' mean colour)
const MASS_LEAF = { emergent: '#3E6E3A', rainCanopy: '#2F7A4A', understory: '#3E8E50', palm: '#4C8A3A', bigleaf: '#2E9E5B', fern: '#4FA060', bush: '#3A7D44', broadleaf: '#4E8A3E', conifer: '#2F5E3A' };
function massShape(sp, v, M) {
  const g = new THREE.Group(), r = Math.max(0.4, M.r * 0.8), cy = Math.max(r * 0.6, M.crown), tx = M.top?.x || 0, tz = M.top?.z || 0, tree = TREE.has(sp);
  const low = (geo, col, mat, ink) => addInk(new THREE.Mesh(geo, tmat(col, { mat })), ink);     // 20 faces a crown, 5 sides a trunk
  if (tree) { const k = Math.max(1, M.h / 12), trunk = low(new THREE.CylinderGeometry(0.12 * k, 0.22 * k, cy, 5, 1, true), '#5E4A3A', 'wood', 0.03);   // one ink width: crown and trunk bake into one fill and one hull
    trunk.position.set(tx / 2, cy / 2, tz / 2); trunk.rotation.set(tz / cy * 0.5, 0, -tx / cy * 0.5); g.add(trunk); }
  const crownH = tree ? Math.max(0.6, (M.h - cy) * 1.6) : M.h * 0.85;
  const c = low(new THREE.IcosahedronGeometry(1, 0).scale(r, crownH / 2, r * (0.85 + v * 0.05)), MASS_LEAF[sp], 'leaf', 0.03);
  c.userData.phys = 'none'; c.position.set(tx, tree ? cy + crownH * 0.15 : crownH / 2, tz); c.rotation.y = v * 0.9;
  g.add(c); return g;
}

// ---------------------------------------------------------------------------------------------- the instancer
// buckets: one per (species, variant, tier) in use, its meshes sharing one instanceMatrix attribute
export function makePlantInstancer({ low = false } = {}) {
  const group = new THREE.Group(); group.name = 'plants';
  const entries = new Map(), buckets = new Map();
  let sig = '', hx0 = 1e9, hz0 = 1e9, pending = false, list = [];
  const stats = { instances: 0, tris: 0, inkTris: 0, calls: 0, byTier: { full: 0, mid: 0, mass: 0 }, ms: 0, built: 0 };
  // a tier's entry if built; a missing full / mid entry is built one a fill (a jungle first seen costs a frame or two,
  // not one long stall) and its plants drawn a tier coarser meanwhile
  function entry(sp, v, tier, budget) {
    if (tier === 'mass') v %= 2;                     // two far shapes a species: the haze has the rest
    const k = sp + v + tier; let e = entries.get(k);
    if (e) return e;
    if (tier !== 'mass' && budget.n <= 0) { pending = true; return null; }
    if (tier !== 'mass') budget.n--;
    e = entryOf(sp, v, tier); e.key = k; entries.set(k, e); stats.built++; return e;
  }
  function bucket(e) {
    let B = buckets.get(e.key);
    if (!B) { B = { e, cap: 0, n: 0, arr: null, attr: null, meshes: [] }; buckets.set(e.key, B); }
    return B;
  }
  function grow(B, n) {
    let cap = 16; while (cap < n) cap *= 2;
    for (const m of B.meshes) { group.remove(m); m.dispose?.(); }
    B.cap = cap; B.arr = new Float32Array(cap * 16); B.attr = new THREE.InstancedBufferAttribute(B.arr, 16); B.attr.setUsage(THREE.DynamicDrawUsage);
    B.meshes = B.e.parts.map(p => { const m = new THREE.InstancedMesh(p.geo, p.mat, cap); m.instanceMatrix = B.attr; m.layers.mask = p.mask; m.renderOrder = p.order; m.frustumCulled = false; if (p.thru) m.userData.phys = 'none'; m.count = 0; group.add(m); return m; });
  }
  // fill from a world list [{ sp, v, x, y, z, ry, s, h }] seen from (hx, hz)
  function fill(items, hx, hz) {
    const t0 = performance.now(), budget = { n: 1 }; pending = false;
    for (const B of buckets.values()) B.n = 0;
    const st = stats; st.instances = 0; st.tris = 0; st.inkTris = 0; st.calls = 0; st.byTier = { full: 0, mid: 0, mass: 0 };
    const put = [];
    for (const q of items) {
      const d = Math.hypot(q.x - hx, q.z - hz); let tier = tierOf(q, d, low); if (!tier) continue;
      let e = entry(q.sp, q.v, tier, budget);
      if (!e && tier === 'full') { tier = 'mid'; e = entry(q.sp, q.v, tier, budget); }
      if (!e) { if (q.h < PLANTS.massMinH || q.sp === 'fern') continue; tier = 'mass'; e = entry(q.sp, q.v, tier, budget); }
      const B = bucket(e); put.push(B, q); B.n++; st.byTier[tier]++;
    }
    for (const B of buckets.values()) { if (B.n > B.cap) grow(B, B.n); B.k = 0; }
    for (let i = 0; i < put.length; i += 2) {
      const B = put[i], q = put[i + 1], o = B.k++ * 16, a = B.arr, c = Math.cos(q.ry) * q.s, sn = Math.sin(q.ry) * q.s;
      a[o] = c; a[o + 1] = 0; a[o + 2] = -sn; a[o + 3] = 0; a[o + 4] = 0; a[o + 5] = q.s; a[o + 6] = 0; a[o + 7] = 0;
      a[o + 8] = sn; a[o + 9] = 0; a[o + 10] = c; a[o + 11] = 0; a[o + 12] = q.x; a[o + 13] = q.y; a[o + 14] = q.z; a[o + 15] = 1;
    }
    for (const B of buckets.values()) {
      for (const m of B.meshes) { m.count = B.n; m.visible = B.n > 0; }
      if (B.attr && B.n) { B.attr.needsUpdate = true; st.calls += B.meshes.length; }
      st.instances += B.n; st.tris += B.n * B.e.tris; st.inkTris += B.n * B.e.inkTris;
    }
    st.ms = performance.now() - t0; return st;
  }
  // per frame: refill when the jungle chunks in range change, he moved PLANTS.move m, or an entry is still to build
  function update(chunks, hx, hz) {
    let s = ''; for (const c of chunks.values()) if (c.g?.userData.plants) s += c.g.id + ',';
    if (s === sig && !pending && Math.hypot(hx - hx0, hz - hz0) < PLANTS.move) return false;
    sig = s; hx0 = hx; hz0 = hz; list.length = 0;
    for (const c of chunks.values()) { const P = c.g?.userData.plants; if (!P) continue; const ox = c.g.position.x, oz = c.g.position.z;
      for (const q of P) list.push({ sp: q.sp, v: q.v, x: q.x + ox, y: q.y, z: q.z + oz, ry: q.ry, s: q.s, h: q.h }); }
    fill(list, hx, hz); return true;
  }
  return { group, fill, update, stats, entries, buckets };
}
