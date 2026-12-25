// Building blocks for every kit: toon boxes / cylinders / spheres in the riso look, with materials shared by key so a
// street of seeded rooms costs a few dozen materials, not thousands. Kits build in metres, origin at the footprint
// centre on the floor, front facing +z.
import * as THREE from 'three';
import { toon, addInk, hullGeometry, shared } from '../look.js';
import { batchAttrs, batchMat, batchKey, batchVals } from '../batch.js';

// geometry.applyMatrix4 without three's per-vertex Vector3 work: positions by m, normals by m's inverse transpose,
// renormalised (bake and fuse move every piece of a street through this; it was a large share of building one)
const NM = new THREE.Matrix3();
export function xform(g, m) {
  const e = m.elements, P = g.attributes.position, N = g.attributes.normal;
  if (P.isInterleavedBufferAttribute || (N && N.isInterleavedBufferAttribute)) return g.applyMatrix4(m);
  const p = P.array;
  for (let i = 0; i < p.length; i += 3) { const x = p[i], y = p[i + 1], z = p[i + 2]; p[i] = e[0] * x + e[4] * y + e[8] * z + e[12]; p[i + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; p[i + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]; }
  P.needsUpdate = true;
  if (N) {
    const n = N.array, f = NM.getNormalMatrix(m).elements;
    // renormalised every time: some parts come with normals that are not unit length (Math.sqrt, not Math.hypot: hypot was most of the bake)
    for (let i = 0; i < n.length; i += 3) { const x = n[i], y = n[i + 1], z = n[i + 2], a = f[0] * x + f[3] * y + f[6] * z, b = f[1] * x + f[4] * y + f[7] * z, c = f[2] * x + f[5] * y + f[8] * z, l = Math.sqrt(a * a + b * b + c * c) || 1; n[i] = a / l; n[i + 1] = b / l; n[i + 2] = c / l; }
    N.needsUpdate = true;
  }
  if (g.boundingBox) g.computeBoundingBox(); if (g.boundingSphere) g.computeBoundingSphere();
  return g;
}
const MATS = new Map(), MATS_SET = new Set();
const NOVCOL = typeof location !== 'undefined' && /[?&]nobatch/.test(location.search);   // ?nobatch: A/B the bake against one material per colour
// a shared toon material: same colour + finish = same program and uniforms (don't use for walls that cut away)
export function tmat(color, o = {}) {
  const k = `${color}|${o.mat || ''}|${o.matAxis || 'x'}|${o.matScale || 1}|${o.unlit ? 1 : 0}|${o.map ? o.map.uuid : ''}|${o.shade ?? 0.5}${o.room ? '|room' + o.room : ''}`;
  let m = MATS.get(k);
  if (!m) { m = toon(color, o); m.userData.key = k; MATS.set(k, m); MATS_SET.add(m); }
  return m;
}
export const materialCount = () => MATS.size;
// a group going away for good (a building's inside he has walked away from): its geometry, and the pictures on it with the
// shared materials that hold them, or every visit leaves its signs, papers and paintings on the graphics card until the
// card gives up and the screen goes white. A picture something else still shows is simply uploaded again
export function release(g) {
  g.traverse(o => {
    o.geometry?.dispose();
    for (const m of [].concat(o.material || [])) {
      const t = m.uniforms?.uMap?.value; if (!t) continue;
      t.dispose();
      if (o.userData?.ownTex) m.dispose();                       // a chunk's own ground
      else if (m.userData.key && MATS.get(m.userData.key) === m) { MATS.delete(m.userData.key); MATS_SET.delete(m); m.dispose(); }
    }
  });
}

function part(geo, color, o = {}, hull = null) {
  const m = new THREE.Mesh(geo, o.own ? toon(color, o) : tmat(color, o));
  if (o.mat === 'leaf') m.userData.phys = 'none';                       // foliage: walked through, no collision box
  if (o.ink !== false) addInk(m, o.ink || 0.01, { hull: hull?.() });
  if (globalThis.__matScan) m.userData.site = new Error().stack;
  return m;
}
// boxes and balls are a unit shape scaled: weld the unit shape once, scale the welded copy, redo its normals
const UNIT = { box: () => new THREE.BoxGeometry(1, 1, 1), ball: () => new THREE.SphereGeometry(1, 16, 12) }, unitHull = {}, unitGeo = {};
const unit = (k, sx, sy, sz) => new THREE.BufferGeometry().copy(unitGeo[k] ||= UNIT[k]()).scale(sx, sy, sz);   // copy, not clone: clone() first builds a default shape
const scaledHull = (k, sx, sy, sz) => () => { const g = (unitHull[k] ||= hullGeometry(UNIT[k]())).clone().scale(sx, sy, sz); g.computeVertexNormals(); return g; };
export const box = (w, h, d, c, o) => o?.seg ? part(new THREE.BoxGeometry(w, h, d, ...o.seg), c, o) : part(unit('box', w, h, d), c, o, scaledHull('box', w, h, d));   // o.seg: a segmented box that can be bent
export const cyl = (rt, rb, h, c, o, seg = 16) => part(new THREE.CylinderGeometry(rt, rb, h, seg), c, o);
export const ball = (r, c, o, sx = 1, sy = 1, sz = 1) => part(unit('ball', r * sx, r * sy, r * sz), c, o, scaledHull('ball', r * sx, r * sy, r * sz));
export const capsule = (r, l, c, o) => part(new THREE.CapsuleGeometry(r, l, 4, 10), c, o);
export const torus = (r, t, c, o, arc = Math.PI * 2) => part(new THREE.TorusGeometry(r, t, 8, 24, arc), c, o);
export const geoPart = part;

// place and return (chainable inside g.add)
export function at(o, x, y, z, ry = 0) { o.position.set(x, y, z); o.rotation.y = ry; return o; }
// box sitting on y0 (its base at y0), centred at x, z
export const onFloor = (o, x, y0, z, h) => at(o, x, y0 + h / 2, z);

// a flat unlit picture (canvas art, posters, screens)
export function flatPic(w, h, tex) {
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), tmat('#ffffff', { map: tex, unlit: true }));
}

// a plane / box whose UVs run in metres / tile, so a seamless finish texture tiles at its real size. o.u0 / o.v0 (metres)
// shift the pattern, so wall pieces cut around a window keep one continuous pattern
export function tiledBox(w, h, d, tex, tile, o = {}) {
  if (!o.mat && tex?.userData?.mat) o = { ...o, mat: tex.userData.mat };   // a finish says what it is made of
  const g = new THREE.BoxGeometry(w, h, d, ...(o.seg || [1, 1, 1])), uv = g.attributes.uv, n = g.attributes.normal;   // o.seg: segments, for ground that bends
  for (let i = 0; i < uv.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i));
    const [su, sv] = ax > 0.5 ? [d, h] : ay > 0.5 ? [w, d] : [w, h];
    uv.setXY(i, (uv.getX(i) * su + (o.u0 || 0)) / tile, (uv.getY(i) * sv + (o.v0 || 0)) / tile);
  }
  const m = new THREE.Mesh(g, o.own ? toon('#ffffff', { ...o, map: tex }) : tmat('#ffffff', { ...o, map: tex }));
  if (o.ink !== false) addInk(m, o.ink || 0.01);
  if (globalThis.__matScan) m.userData.site = new Error().stack;
  return m;
}

// canvas texture helper (repeat wrapping, sRGB)
export function canvasTex(w, h, draw, repeat = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// footprint of a group in its own frame (x, z extents), for layout and colliders
export function footprint(g) {
  const b = new THREE.Box3().setFromObject(g);
  return { w: b.max.x - b.min.x, d: b.max.z - b.min.z, h: b.max.y };
}

// Bake a static group (a facade, a street) into a few meshes: solids merged per shared material, ink hulls merged per
// line width. Same picture, a few dozen draw calls instead of thousands. Parts with their own material (o.own, walls
// that fade) or flagged userData.live stay as they are.
const HULLS = new Map();
// the build clock: a stepped build yields once its current step has run STEP.ms; the open world sets STEP.t before
// each step, so a slow CPU gets more, smaller steps instead of longer frames (a full build at once just never pauses)
export const STEP = { t: 0, ms: 2 };
export const due = () => performance.now() - STEP.t > STEP.ms;
// merge many parts as a few meshes of at most MERGE_V vertices, one merge per step (one huge merge is one long frame)
const MERGE_V = 40000;
const PART_RUN = 8191;   // one less than the vertices written between looks at the clock inside one part
// The bake's own merge (was: copy each part's geometry de-indexed, move it, add its per-vertex values, then
// mergeGeometries copied all of it once more): each part is read once from its own geometry, moved and written straight
// into the merged arrays. A part is { g, e (its matrix into the baked frame), n (vertices), vals (plain colour's values),
// sway ({ foot, H, amp } or null) }, or { done: geometry } for one the fast path can't read (written by the old way)
const SIZES = { position: 3, normal: 3, uv: 2, aRest: 3, aON: 3, aCol: 3, aShadeCol: 3, aMatP: 4, aShadeAmt: 1, aSway: 1 };
const _M = new THREE.Matrix4(), _N = new THREE.Matrix3();
const f32 = (a, size) => a && a.array instanceof Float32Array && !a.normalized && !a.isInterleavedBufferAttribute && a.itemSize === size;
const rawOK = (g, uv) => f32(g.attributes.position, 3) && f32(g.attributes.normal, 3) && (!uv || !g.attributes.uv || f32(g.attributes.uv, 2)) && (!g.index || !g.index.isInterleavedBufferAttribute) && !g.morphAttributes?.position;
function writeMerged(parts, names) { const it = writeMergedSteps(parts, names); let r; while (!(r = it.next()).done); return r.value; }
// (a plain function: the engine does not speed up a long loop inside a generator, and this is the walk's hottest one)
function writeVerts(from, to, v, idx, P, Nn, U, e, f, OP, ON, OU, OR, OO) {
  for (let i = from; i < to; i++) {
    const j = idx ? idx[i] : i, j3 = j * 3, o3 = (v + i) * 3;
    const x = P[j3], y = P[j3 + 1], z = P[j3 + 2];
    OP[o3] = e[0] * x + e[4] * y + e[8] * z + e[12]; OP[o3 + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; OP[o3 + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
    const nx = Nn[j3], ny = Nn[j3 + 1], nz = Nn[j3 + 2];
    let a = f[0] * nx + f[3] * ny + f[6] * nz, b = f[1] * nx + f[4] * ny + f[7] * nz, c = f[2] * nx + f[5] * ny + f[8] * nz;
    const l = Math.sqrt(a * a + b * b + c * c) || 1; a /= l; b /= l; c /= l;
    ON[o3] = a; ON[o3 + 1] = b; ON[o3 + 2] = c;
    if (OR) { OR[o3] = x; OR[o3 + 1] = y; OR[o3 + 2] = z; OO[o3] = nx; OO[o3 + 1] = ny; OO[o3 + 2] = nz; }
    if (U) { const o2 = (v + i) * 2, j2 = j * 2; OU[o2] = U[j2]; OU[o2 + 1] = U[j2 + 1]; }
  }
}
// the same, stepped: it may yield between parts (a 40 000 vertex merge ran up to 38 ms in one step)
function* writeMergedSteps(parts, names) {
  const total = parts.reduce((a, p) => a + p.n, 0), A = {};
  for (const k of names) A[k] = new Float32Array(total * SIZES[k]);
  let v = 0;
  for (const p of parts) {
    if (v && due()) yield 'merge';
    if (p.done) { for (const k of names) { const s = p.done.attributes[k]; if (s) A[k].set(s.array.subarray ? s.array.subarray(0, p.n * SIZES[k]) : s.array, v * SIZES[k]); } p.done.dispose(); v += p.n; continue; }
    const g = p.g, idx = g.index?.array, P = g.attributes.position.array, Nn = g.attributes.normal.array, U = A.uv && g.attributes.uv?.array, e = p.e;
    const f = _N.getNormalMatrix(_M.fromArray(e)).elements.slice();   // its own copy: another bake may run between steps
    const OP = A.position, ON = A.normal, OU = A.uv, OR = A.aRest, OO = A.aON;
    for (let i = 0; i < p.n; i += PART_RUN + 1) {
      if (i && due()) yield 'merge';   // one big part (a whole street's road) is not one step either
      writeVerts(i, Math.min(i + PART_RUN + 1, p.n), v, idx, P, Nn, U, e, f, OP, ON, OU, OR, OO);
    }
    if (p.vals) for (const k of ['aCol', 'aShadeCol', 'aMatP', 'aShadeAmt']) {
      const s = SIZES[k], a = A[k].subarray(v * s, (v + p.n) * s), all = a.length, vals = p.vals[k];
      if (all) { a.set(vals); for (let m = s; m < all; m *= 2) a.copyWithin(m, 0, Math.min(m, all - m)); }   // doubling copies, as batch.js fill
    }
    if (A.aSway && p.sway) { const { foot, H, amp } = p.sway, S = A.aSway; for (let i = 0; i < p.n; i++) { const t = Math.min(Math.max((OP[(v + i) * 3 + 1] - foot) / H, 0), 1); S[v + i] = t * t * amp; } }
    v += p.n;
  }
  const out = new THREE.BufferGeometry();
  for (const k of names) out.setAttribute(k, new THREE.BufferAttribute(A[k], SIZES[k]));
  if (due()) yield 'merge';
  out.computeBoundingSphere();   // here, inside the build's time slice: left to the first draw, a whole new block's spheres landed in one frame
  return out;
}
// a geometry's copy with only `attrs`, de-indexed (the bake's and fuse's slow path, for a shape the fast one can't read)
function clean(g, attrs) {
  let c;
  if (Object.values(g.attributes).some(a => a.isInterleavedBufferAttribute)) c = g.index ? g.toNonIndexed() : g.clone();
  else {                                                     // only the kept attributes are copied (toNonIndexed or clone copied all, then dropped most)
    c = new THREE.BufferGeometry(); const idx = g.index?.array, n = idx ? g.index.count : g.attributes.position.count;
    for (const k of attrs) { const a = g.attributes[k]; if (!a) continue;
      const s = a.itemSize, src = a.array, out = new src.constructor(n * s);
      if (idx && s === 3) for (let i = 0, o = 0; i < n; i++, o += 3) { const j = idx[i] * 3; out[o] = src[j]; out[o + 1] = src[j + 1]; out[o + 2] = src[j + 2]; }
      else if (idx && s === 2) for (let i = 0, o = 0; i < n; i++, o += 2) { const j = idx[i] * 2; out[o] = src[j]; out[o + 1] = src[j + 1]; }
      else if (idx) for (let i = 0, o = 0; i < n; i++) { const j = idx[i] * s; for (let q = 0; q < s; q++) out[o++] = src[j + q]; }
      else out.set(src.subarray(0, n * s));
      c.setAttribute(k, new THREE.BufferAttribute(out, s, a.normalized)); }
  }
  for (const k of Object.keys(c.attributes)) if (!attrs.includes(k)) c.deleteAttribute(k);
  if (attrs.includes('uv') && !c.attributes.uv) c.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(c.attributes.position.count * 2), 2));
  c.clearGroups(); return c;
}
// merge shapes each moved by its own matrix ({ g, m }) into one geometry of `names` (kit.js fuse: a fruit heap, a crate)
export function mergeMoved(list, names) {
  const uv = names.includes('uv');
  const parts = list.map(({ g, m }) => { if (rawOK(g, uv)) return { g, e: m.elements, n: g.index ? g.index.count : g.attributes.position.count };
    const c = xform(clean(g, names), m); return { done: c, n: c.attributes.position.count }; });
  return writeMerged(parts, names);
}
function* writeSteps(parts, names, add) {
  let i = 0;
  while (i < parts.length) {
    let n = 0, j = i; while (j < parts.length && (j === i || n + parts[j].n <= MERGE_V)) n += parts[j++].n;
    yield 'merge'; add(yield* writeMergedSteps(parts.slice(i, j), names)); i = j;
  }
}
function swayOf(o, group, inv) {
  const root = swayRoot(o, group); if (!root) return null;
  const H = Math.max(root.userData.sway, 0.3);
  return { H, amp: (0.06 + 0.025 * H) * (root.userData.swayK ?? 1), foot: new THREE.Matrix4().multiplyMatrices(inv, root.matrixWorld).elements[13] };
}
export function bake(group, o) { const it = bakeSteps(group, o); let r; while (!(r = it.next()).done); return r.value; }
// Collision boxes (plan 11 P1.1): every solid part leaves its bounding box, turned and scaled with it, in the baked
// group's frame: out.boxes = [cx, cy, cz, ax, ay, az, bx, by, bz, cx2, cy2, cz2, flags, ...] (a centre and the three
// half-axis vectors, BOX_N floats a box). The drawn mesh merges into a few big ones; the boxes keep the parts apart, so
// what he stands on and bumps into is the part he sees. A baked group baked again hands its boxes on (a merged mesh's
// own box would be the whole street). Ground layers ({ ground: true }) leave none: groundAt is the ground there.
// flags: 1 = not a step (furniture, street furniture: he bumps into a bench, he doesn't walk up it)
export const BOX_N = 13;
// a geometry's boxes in its own frame, worked out once per geometry: a primitive or a small piece is its bounding box; a
// built or merged one (a row of shutters, a banner run, a fruit pile) is split into its connected pieces, each a box
// turned along its own long axes (PCA), so a sloped awning is a thin tilted slab, not a block of air under it
const GEO_BOXES = new WeakMap(), PRIM = /^(Box|Cylinder|Sphere|Cone|Capsule|Circle|Plane|Ring|Octahedron|Icosahedron|Dodecahedron|Tetrahedron)Geometry$/;
function geoBoxes(geo) {
  let r = GEO_BOXES.get(geo); if (r) return r;
  if (!geo.boundingBox) geo.computeBoundingBox();
  const b = geo.boundingBox; r = [];
  if (b.isEmpty()) { GEO_BOXES.set(geo, r); return r; }
  const aabb = (x0, y0, z0, x1, y1, z1) => r.push((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, 0, 0, 0, (y1 - y0) / 2, 0, 0, 0, (z1 - z0) / 2);
  const P = geo.attributes.position, big = Math.max(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z);
  // a heap of grains (a shop's goods, a fruit pile) or one wide piece (a shelf frame welded through a whole shop): boxed
  // per 0.75 m cell, the triangles' bounds in each, so the aisles between stay open (one box over all of it filled the shop)
  const I = geo.index, tri = I ? I.count : (P ? P.count : 0);
  const cells = (keep) => {
    const G = 0.75, cell = new Map(), v = [0, 0, 0];
    for (let t = 0; t + 2 < tri; t += 3) {
      if (keep && !keep.has(keep.f(keep.id[I ? I.getX(t) : t]))) continue;
      let lx = Infinity, ly = Infinity, lz = Infinity, hx = -Infinity, hy = -Infinity, hz = -Infinity;
      for (let c = 0; c < 3; c++) { const i = I ? I.getX(t + c) : t + c; v[0] = P.getX(i); v[1] = P.getY(i); v[2] = P.getZ(i);
        lx = Math.min(lx, v[0]); ly = Math.min(ly, v[1]); lz = Math.min(lz, v[2]); hx = Math.max(hx, v[0]); hy = Math.max(hy, v[1]); hz = Math.max(hz, v[2]); }
      const k = Math.floor((lx + hx) / 2 / G) + ',' + Math.floor((lz + hz) / 2 / G) + ',' + Math.floor((ly + hy) / 2 / G);
      const q = cell.get(k); if (!q) cell.set(k, [lx, ly, lz, hx, hy, hz]);
      else { q[0] = Math.min(q[0], lx); q[1] = Math.min(q[1], ly); q[2] = Math.min(q[2], lz); q[3] = Math.max(q[3], hx); q[4] = Math.max(q[4], hy); q[5] = Math.max(q[5], hz); }
    }
    for (const q of cell.values()) aabb(...q);
  };
  if (P && P.count > 60000 && !PRIM.test(geo.type) && big >= 0.8 && !globalThis.__oldBoxes) { cells(null); GEO_BOXES.set(geo, r); return r; }
  if (PRIM.test(geo.type) || big < 0.8 || !P || P.count > 60000) { aabb(b.min.x, b.min.y, b.min.z, b.max.x, b.max.y, b.max.z); GEO_BOXES.set(geo, r); return r; }
  // weld by position, union the corners of every triangle
  const n = P.count, id = new Int32Array(n), weld = new Map(), up = [];
  const find = a => { while (up[a] !== a) a = up[a] = up[up[a]]; return a; };
  for (let i = 0; i < n; i++) { const k = Math.round(P.getX(i) * 500) + ',' + Math.round(P.getY(i) * 500) + ',' + Math.round(P.getZ(i) * 500); let w = weld.get(k); if (w === undefined) { w = up.length; up.push(w); weld.set(k, w); } id[i] = w; }
  for (let t = 0; t + 2 < tri; t += 3) { const a = find(id[I ? I.getX(t) : t]); for (let c = 1; c < 3; c++) { const e = find(id[I ? I.getX(t + c) : t + c]); if (e !== a) up[e] = a; } }
  // per piece: mean and covariance over its welded corners
  const comp = new Map(), seen = new Uint8Array(up.length), V = [];
  for (let i = 0; i < n; i++) {
    const w = id[i]; if (seen[w]) continue; seen[w] = 1;
    const root = find(w); let c = comp.get(root); if (!c) comp.set(root, c = { s: new Float64Array(9), k: 0, v: [] });
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i), S = c.s; c.k++; c.v.push(x, y, z);
    S[0] += x; S[1] += y; S[2] += z; S[3] += x * x; S[4] += y * y; S[5] += z * z; S[6] += x * y; S[7] += x * z; S[8] += y * z;
  }
  if (comp.size > 400) { if (globalThis.__oldBoxes) aabb(b.min.x, b.min.y, b.min.z, b.max.x, b.max.y, b.max.z); else cells(null); GEO_BOXES.set(geo, r); return r; }
  const wide = new Set();
  for (const [root, c] of comp) {
    const S = c.s, k = c.k, mx = S[0] / k, my = S[1] / k, mz = S[2] / k;
    const C = [S[3] / k - mx * mx, S[6] / k - mx * my, S[7] / k - mx * mz, S[6] / k - mx * my, S[4] / k - my * my, S[8] / k - my * mz, S[7] / k - mx * mz, S[8] / k - my * mz, S[5] / k - mz * mz];
    const E = eigen3(C), lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < c.v.length; i += 3) for (let a = 0; a < 3; a++) { const d = (c.v[i] - mx) * E[a * 3] + (c.v[i + 1] - my) * E[a * 3 + 1] + (c.v[i + 2] - mz) * E[a * 3 + 2]; if (d < lo[a]) lo[a] = d; if (d > hi[a]) hi[a] = d; }
    if (!globalThis.__oldBoxes && [0, 1, 2].filter(a => hi[a] - lo[a] > 1.5).length >= 2 && c.k > 24) { wide.add(root); continue; }   // wide and built (not a slab): cells
    let cx = mx, cy = my, cz = mz; const ax = [];
    for (let a = 0; a < 3; a++) { const mid = (lo[a] + hi[a]) / 2, h = (hi[a] - lo[a]) / 2; cx += E[a * 3] * mid; cy += E[a * 3 + 1] * mid; cz += E[a * 3 + 2] * mid; ax.push(E[a * 3] * h, E[a * 3 + 1] * h, E[a * 3 + 2] * h); }
    r.push(cx, cy, cz, ...ax);
  }
  if (wide.size) { wide.f = find; wide.id = id; cells(wide); }
  GEO_BOXES.set(geo, r); return r;
}
// unit eigenvectors of a symmetric 3x3 (Jacobi), as rows; axis-snapped when the piece is already square to its frame
function eigen3(A) {
  const a = A.slice(), v = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  for (let it = 0; it < 24; it++) {
    let p = 0, q = 1, mx = Math.abs(a[1]);
    if (Math.abs(a[2]) > mx) { p = 0; q = 2; mx = Math.abs(a[2]); }
    if (Math.abs(a[5]) > mx) { p = 1; q = 2; mx = Math.abs(a[5]); }
    if (mx < 1e-10) break;
    const app = a[p * 4], aqq = a[q * 4], apq = a[p * 3 + q], th = 0.5 * Math.atan2(2 * apq, aqq - app), c = Math.cos(th), s = Math.sin(th);
    for (let k = 0; k < 3; k++) { const akp = a[k * 3 + p], akq = a[k * 3 + q]; a[k * 3 + p] = c * akp - s * akq; a[k * 3 + q] = s * akp + c * akq; }
    for (let k = 0; k < 3; k++) { const apk = a[p * 3 + k], aqk = a[q * 3 + k]; a[p * 3 + k] = c * apk - s * aqk; a[q * 3 + k] = s * apk + c * aqk; }
    for (let k = 0; k < 3; k++) { const vkp = v[k * 3 + p], vkq = v[k * 3 + q]; v[k * 3 + p] = c * vkp - s * vkq; v[k * 3 + q] = s * vkp + c * vkq; }
  }
  return [v[0], v[3], v[6], v[1], v[4], v[7], v[2], v[5], v[8]];   // columns of v are the eigenvectors
}
function pushBox(out, geo, m, flags) {
  const L = geoBoxes(geo), e = m.elements;
  for (let i = 0; i < L.length; i += 12) {
    const x = L[i], y = L[i + 1], z = L[i + 2], at = out.length;
    out.push(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]);
    let big = 0;
    for (let k = 3; k < 12; k += 3) { const a = L[i + k], b = L[i + k + 1], c = L[i + k + 2], X = e[0] * a + e[4] * b + e[8] * c, Y = e[1] * a + e[5] * b + e[9] * c, Z = e[2] * a + e[6] * b + e[10] * c; big = Math.max(big, Math.hypot(X, Y, Z)); out.push(X, Y, Z); }
    if (big < 0.02) { out.length = at; continue; }           // a speck: nothing to bump into
    out.push(flags);
  }
}
export function moveBoxes(out, src, m) {                      // append src boxes turned by m
  const e = m.elements;
  for (let i = 0; i < src.length; i += BOX_N) {
    const x = src[i], y = src[i + 1], z = src[i + 2];
    out.push(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]);
    for (let k = 3; k < 12; k += 3) { const a = src[i + k], b = src[i + k + 1], c = src[i + k + 2]; out.push(e[0] * a + e[4] * b + e[8] * c, e[1] * a + e[5] * b + e[9] * c, e[2] * a + e[6] * b + e[10] * c); }
    out.push(src[i + 12]);
  }
}
// plan 13 step 1: the part's own colour rides in the flags above bit 8 (rgb565, exact in a float32 up to 2^24), so the
// light probes bounce coloured light off what they hit. Bit 0 stays 'not a step'; read it as (flags & 1)
function boxCol(mt) {
  const c = mt?.uniforms?.uColor?.value || mt?.color; if (!c) return 0x8410;
  return (Math.round(Math.min(1, c.r) * 31) << 11) | (Math.round(Math.min(1, c.g) * 63) << 5) | Math.round(Math.min(1, c.b) * 31);
}
export const boxRGB = (f, out) => { const c = f >>> 8; out[0] = (c >> 11 & 31) / 31; out[1] = (c >> 5 & 63) / 63; out[2] = (c & 31) / 31; return out; };
function boxFlags(o, group) {
  for (let p = o; p && p !== group; p = p.parent) { const u = p.userData; if (u.phys === 'none') return -1; if (u.kit && !u.flatKit || u.noStep) return 1; }
  return 0;
}
// plan 13 step 7: how far each vertex of a walk-through part moves per unit of wind (look.js windOffset), from the
// nearest ancestor that says it sways (userData.sway = its height in metres, swayK a stiffness multiplier: plants, crop
// fields). Squared height above that ancestor's foot, so trunks and stems stay planted and the tops move most
const swayRoot = (o, group) => { for (let p = o; p && p !== group; p = p.parent) if (p.userData.sway) return p; return null; };
function swayAttr(g, o, group, inv) {
  const n = g.attributes.position.count, a = new Float32Array(n), root = swayRoot(o, group);
  if (root) {
    const H = Math.max(root.userData.sway, 0.3), amp = (0.06 + 0.025 * H) * (root.userData.swayK ?? 1), P = g.attributes.position.array;
    const foot = new THREE.Matrix4().multiplyMatrices(inv, root.matrixWorld).elements[13];
    for (let i = 0; i < n; i++) { const t = Math.min(Math.max((P[i * 3 + 1] - foot) / H, 0), 1); a[i] = t * t * amp; }
  }
  g.setAttribute('aSway', new THREE.BufferAttribute(a, 1));
  return g;
}
// tests/solid-drawn.mjs only: what carries the walk-through mark yet is big enough to stop a body, by name
function noteThru(o, m) {
  o.geometry.computeBoundingBox(); const v = o.geometry.boundingBox.clone().applyMatrix4(m).getSize(new THREE.Vector3()); if (v.y < 0.6 || Math.max(v.x, v.z) < 0.3) return;
  let n = ''; for (let p = o; p; p = p.parent) if (p.name || p.userData?.id || p.userData?.kit) { n += (n ? ' < ' : '') + (p.name || p.userData.id || p.userData.kit); if (n.length > 40) break; }
  if (!n) { let sway = false, sheet = Math.min(v.x, v.y, v.z) < 0.15; for (let q = o.parent; q; q = q.parent) if (q.userData?.sway != null) sway = true;   // plan 37 A6: a name by what it is made of
    const ac = o.geometry.attributes.aCol; if (ac && !sway) { const i = (ac.count >> 1); if (ac.getY(i) > ac.getX(i) && ac.getY(i) > ac.getZ(i)) sway = true; }   // green: a bush
    n = sway || (!ac && v.y < 1.2) ? 'foliage (a crown, hedge or low plant: leaves let a body through)' : sheet ? 'thin sheet (poster, banner, cloth: no body in it)' : `(unnamed: ${o.geometry.attributes.position.count} verts)`; }
  const e = globalThis.__thruNames.get(n) || { n: 0, size: [0, 0, 0] }; e.n++; if (v.x * v.y * v.z >= e.size[0] * e.size[1] * e.size[2]) e.size = v.toArray(); globalThis.__thruNames.set(n, e);
}
// in steps: pauses every ~150 pieces and between materials, so a street's ground (thousands of pieces) never takes a frame
export function* bakeSteps(group, { ground = false } = {}) {
  group.updateMatrixWorld(true);
  if (due()) yield 'bake';                                    // a building's inside is thousands of parts: each walk over them is a step
  const inv = new THREE.Matrix4().copy(group.matrixWorld).invert(), m = new THREE.Matrix4();
  const solids = new Map(), hulls = new Map(), panes = new Map(), keep = [], boxes = [], inner = new Set(), mi = new THREE.Matrix4(), names = globalThis.__boxNames ? [] : null;
  const addBoxes = o => {                                     // o's box, or its baked group's boxes once
    if (ground) return;
    for (let p = o.parent; p && p !== group; p = p.parent) if (p.boxes) { if (!inner.has(p)) { inner.add(p); moveBoxes(boxes, p.boxes, mi.multiplyMatrices(inv, p.matrixWorld)); if (names) for (const n of p.boxNames || p.boxes.filter((_, i) => i % BOX_N === 0).map(() => '?')) names.push(n); } return; }
    const f = boxFlags(o, group); if (f < 0) { if (globalThis.__thruNames) noteThru(o, m); return; }
    const at = boxes.length; pushBox(boxes, o.geometry, m, f + boxCol(o.material) * 256);
    if (names && boxes.length > at) { const n = [], add = (boxes.length - at) / BOX_N; for (let p = o; p && p !== group; p = p.parent) if (p.name || p.userData.id) n.push(p.name || p.userData.id); const nm = (n.join('<') || '') + '|' + o.geometry.type.replace('Geometry', '') + '|' + (o.material?.userData?.key || o.material?.name || ''); for (let q = 0; q < add; q++) names.push(nm); }   // ?boxes debug
  };
  // sit spots (plan 11 P1.5): a kit's userData.use 'sit' entries, as [x, y, z, dx, dz] in this group's frame (dx, dz: the
  // way he faces when seated); a baked group inside hands its own on
  const seats = [], sv = new THREE.Vector3(), sd = new THREE.Vector3();
  if (due()) yield 'bake';
  group.traverse(o => {
    if (o === group) return;
    for (let p = o.parent; p && p !== group; p = p.parent) if (p.seats) return;
    const src = o.seats ? null : o.userData?.use; mi.multiplyMatrices(inv, o.matrixWorld);
    if (o.seats) for (let i = 0; i < o.seats.length; i += 5) {
      sv.set(o.seats[i], o.seats[i + 1], o.seats[i + 2]).applyMatrix4(mi); sd.set(o.seats[i + 3], 0, o.seats[i + 4]).transformDirection(mi);
      seats.push(sv.x, sv.y, sv.z, sd.x, sd.z);
    }
    if (Array.isArray(src) && o.userData.kit !== 'toilet') for (const u of src) if (u.kind === 'sit') {   // the loo is the room sim's, not a seat to rest on
      sv.set(u.x || 0, 0, u.z || 0).applyMatrix4(mi); sd.set(Math.sin(u.face || 0), 0, Math.cos(u.face || 0)).transformDirection(mi);
      seats.push(sv.x, sv.y, sv.z, sd.x, sd.z);
    }
  });
  if (due()) yield 'bake';
  const list = []; group.traverse(o => { if (o.isMesh && !o.isSkinnedMesh) list.push(o); });
  let k = 0;
  for (const o of list) {
    if (due()) yield 'bake';
    let vis = true; for (let p = o; p && p !== group; p = p.parent) if (!p.visible || p.userData.live) vis = false;
    if (!vis) continue;
    if (o.name === 'car glass' || o.name === 'car screen') {       // a parked car's windows: merged by their shared tint (they were dropped with the hulls)
      const g = clean(o.geometry, ['position', 'normal']); xform(g, m.multiplyMatrices(inv, o.matrixWorld));
      (panes.get(o.material) || panes.set(o.material, { mask: o.layers.mask, geos: [] }).get(o.material)).geos.push({ done: g, n: g.attributes.position.count }); continue; }
    if (o.layers.mask !== 1) {                                   // an ink hull (its own layer), child of its solid
      const w = o.material.uniforms?.uW?.value; if (w == null || !MATS_SET.has(o.parent?.material)) continue;   // kept parts keep their hulls
      const thru = o.parent && boxFlags(o.parent, group) < 0, k = w.toFixed(4) + '|' + o.layers.mask + (thru ? '|thru' : ''); m.multiplyMatrices(inv, o.matrixWorld);
      let part;
      if (rawOK(o.geometry, false)) part = { g: o.geometry, e: m.elements.slice(), n: o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count, sway: thru ? swayOf(o.parent, group, inv) : null };
      else { const g = xform(clean(o.geometry, ['position', 'normal']), m); if (thru) swayAttr(g, o.parent, group, inv); part = { done: g, n: g.attributes.position.count }; }   // the hull sways with its part
      (hulls.get(k) || hulls.set(k, { mat: o.material, geos: [] }).get(k)).geos.push(part);
      continue;
    }
    m.multiplyMatrices(inv, o.matrixWorld); addBoxes(o);
    if (!MATS_SET.has(o.material)) { keep.push(o); continue; }
    const mt = o.material, plain = !mt.uniforms.uMap.value && !mt.transparent && !NOVCOL;
    // parts he walks through (foliage, cloth: phys 'none') merge apart and keep the mark, so the body probes can tell a
    // bush he walks into by design from a wall he must not (plan 12: the batch material had lost it)
    const thru = boxFlags(o, group) < 0, key = (plain ? 'v' + batchKey(mt) : mt.uuid) + (thru ? '|thru' : '');
    let part;
    if (rawOK(o.geometry, true)) part = { g: o.geometry, e: m.elements.slice(), n: o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count, vals: plain ? batchVals(mt) : null, sway: thru ? swayOf(o, group, inv) : null };
    else {
      const g = clean(o.geometry, ['position', 'normal', 'uv']);
      if (plain) xform(batchAttrs(g, mt), m); else xform(g, m);     // plain colours share one per-vertex-colour material
      if (thru) swayAttr(g, o, group, inv);
      part = { done: g, n: g.attributes.position.count };
    }
    (solids.get(key) || solids.set(key, { mat: plain ? batchMat(mt) : mt, geos: [], thru, plain }).get(key)).geos.push(part);
  }
  const out = new THREE.Group(); out.name = group.name + ':baked'; out.userData = group.userData; out.boxes = boxes; if (names) out.boxNames = names; if (seats.length) out.seats = seats;
  for (const { mat, geos, thru, plain } of solids.values()) {
    const names = ['position', 'normal', 'uv', ...(plain ? ['aRest', 'aON', 'aCol', 'aShadeCol', 'aMatP', 'aShadeAmt'] : []), ...(thru ? ['aSway'] : [])];
    yield* writeSteps(geos, names, g => { const me = new THREE.Mesh(g, mat); if (thru) me.userData.phys = 'none'; out.add(me); });
  }
  for (const [k, { mat, geos }] of hulls) {
    const [w, mask] = k.split('|').map(Number), thru = k.endsWith('|thru');
    let hm = HULLS.get(k);
    if (!hm) { hm = new THREE.ShaderMaterial({ uniforms: { uW: { value: w }, uBoil: mat.uniforms.uBoil, uCut: { value: 0 }, ...(thru ? { uWind: shared.uWind } : {}) }, vertexShader: mat.vertexShader, fragmentShader: mat.fragmentShader, side: mat.side }); HULLS.set(k, hm); }
    yield* writeSteps(geos, ['position', 'normal', ...(thru ? ['aSway'] : [])], g => { const h = new THREE.Mesh(g, hm); h.layers.mask = mask; h.renderOrder = 1; out.add(h); });
  }
  for (const [mat, { mask, geos }] of panes) yield* writeSteps(geos, ['position', 'normal'], g => { const me = new THREE.Mesh(g, mat); me.layers.mask = mask; me.renderOrder = 2; me.name = 'car panes'; out.add(me); });
  for (const o of keep) { if (due()) yield 'bake'; const c = o.clone(); m.multiplyMatrices(inv, o.matrixWorld); c.matrix.copy(m); c.matrix.decompose(c.position, c.quaternion, c.scale); out.add(c); }
  if (due()) yield 'baked';                                   // what the caller does next is its own step, not the last merge's
  return out;
}
