// Building blocks for every kit: toon boxes / cylinders / spheres in the riso look, with materials shared by key so a
// street of seeded rooms costs a few dozen materials, not thousands. Kits build in metres, origin at the footprint
// centre on the floor, front facing +z.
import * as THREE from 'three';
import { toon, addInk, hullGeometry } from '../look.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { batchAttrs, batchMat, batchKey } from '../batch.js';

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
    for (let i = 0; i < n.length; i += 3) { const x = n[i], y = n[i + 1], z = n[i + 2], a = f[0] * x + f[3] * y + f[6] * z, b = f[1] * x + f[4] * y + f[7] * z, c = f[2] * x + f[5] * y + f[8] * z, l = Math.hypot(a, b, c) || 1; n[i] = a / l; n[i + 1] = b / l; n[i + 2] = c / l; }
    N.needsUpdate = true;
  }
  if (g.boundingBox) g.computeBoundingBox(); if (g.boundingSphere) g.computeBoundingSphere();
  return g;
}
const MATS = new Map(), MATS_SET = new Set();
const NOVCOL = typeof location !== 'undefined' && /[?&]nobatch/.test(location.search);   // ?nobatch: A/B the bake against one material per colour
// a shared toon material: same colour + finish = same program and uniforms (don't use for walls that cut away)
export function tmat(color, o = {}) {
  const k = `${color}|${o.mat || ''}|${o.matAxis || 'x'}|${o.matScale || 1}|${o.unlit ? 1 : 0}|${o.map ? o.map.uuid : ''}|${o.shade ?? 0.5}`;
  let m = MATS.get(k);
  if (!m) { m = toon(color, o); MATS.set(k, m); MATS_SET.add(m); }
  return m;
}
export const materialCount = () => MATS.size;

function part(geo, color, o = {}, hull = null) {
  const m = new THREE.Mesh(geo, o.own ? toon(color, o) : tmat(color, o));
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
// merge many geometries as a few meshes of at most MERGE_V vertices, one merge per step (one huge merge is one long frame)
const MERGE_V = 40000;
function* mergeSteps(geos, add) {
  let i = 0;
  while (i < geos.length) {
    let n = 0, j = i; while (j < geos.length && (j === i || n + geos[j].attributes.position.count <= MERGE_V)) n += geos[j++].attributes.position.count;
    yield 'merge'; const part = geos.slice(i, j), g = mergeGeometries(part); part.forEach(x => x.dispose()); add(g); i = j;
  }
}
export function bake(group) { const it = bakeSteps(group); let r; while (!(r = it.next()).done); return r.value; }
// in steps: pauses every ~150 pieces and between materials, so a street's ground (thousands of pieces) never takes a frame
export function* bakeSteps(group) {
  group.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(group.matrixWorld).invert(), m = new THREE.Matrix4();
  const solids = new Map(), hulls = new Map(), keep = [];
  const clean = (g, attrs) => {
    let c = g.index ? g.toNonIndexed() : g.clone();
    for (const k of Object.keys(c.attributes)) if (!attrs.includes(k)) c.deleteAttribute(k);
    if (attrs.includes('uv') && !c.attributes.uv) c.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(c.attributes.position.count * 2), 2));
    c.clearGroups(); return c;
  };
  const list = []; group.traverse(o => { if (o.isMesh && !o.isSkinnedMesh) list.push(o); });
  let k = 0;
  for (const o of list) {
    if (due()) yield 'bake';
    let vis = true; for (let p = o; p && p !== group; p = p.parent) if (!p.visible || p.userData.live) vis = false;
    if (!vis) continue;
    if (o.layers.mask !== 1) {                                   // an ink hull (its own layer), child of its solid
      const w = o.material.uniforms?.uW?.value; if (w == null || !MATS_SET.has(o.parent?.material)) continue;   // kept parts keep their hulls
      const k = w.toFixed(4) + '|' + o.layers.mask; m.multiplyMatrices(inv, o.matrixWorld);
      const g = xform(clean(o.geometry, ['position', 'normal']), m);
      (hulls.get(k) || hulls.set(k, { mat: o.material, geos: [] }).get(k)).geos.push(g);
      continue;
    }
    if (!MATS_SET.has(o.material)) { keep.push(o); continue; }
    m.multiplyMatrices(inv, o.matrixWorld);
    const mt = o.material, plain = !mt.uniforms.uMap.value && !mt.transparent && !NOVCOL;
    const g = clean(o.geometry, ['position', 'normal', 'uv']);
    if (plain) xform(batchAttrs(g, mt), m); else xform(g, m);     // plain colours share one per-vertex-colour material
    const key = plain ? 'v' + batchKey(mt) : mt;
    (solids.get(key) || solids.set(key, { mat: plain ? batchMat(mt) : mt, geos: [] }).get(key)).geos.push(g);
  }
  const out = new THREE.Group(); out.name = group.name + ':baked'; out.userData = group.userData;
  for (const { mat, geos } of solids.values()) yield* mergeSteps(geos, g => out.add(new THREE.Mesh(g, mat)));
  for (const [k, { mat, geos }] of hulls) {
    const [w, mask] = k.split('|').map(Number);
    let hm = HULLS.get(k);
    if (!hm) { hm = new THREE.ShaderMaterial({ uniforms: { uW: { value: w }, uBoil: mat.uniforms.uBoil, uCut: { value: 0 } }, vertexShader: mat.vertexShader, fragmentShader: mat.fragmentShader, side: mat.side }); HULLS.set(k, hm); }
    yield* mergeSteps(geos, g => { const h = new THREE.Mesh(g, hm); h.layers.mask = mask; h.renderOrder = 1; out.add(h); });
  }
  for (const o of keep) { const c = o.clone(); m.multiplyMatrices(inv, o.matrixWorld); c.matrix.copy(m); c.matrix.decompose(c.position, c.quaternion, c.scale); out.add(c); }
  return out;
}
