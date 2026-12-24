// Trees and plants as a kit + seed, redrawn from real photos of beaches, rainforest and meadows:
// - sizes follow a log-normal per species (a few big old trees, many young ones), never one size
// - crowns are lumpy clusters, darker underneath and on the inside (the light comes from above), lighter on top
// - rainforest: pale tall trunks with buttress roots, crowns in layers (emergent, canopy, understory, floor)
// - palms: grey ringed trunks that lean, 14-18 drooping fronds, a few dry brown ones hanging, a coconut cluster
// - meadow and park broadleaf trees: wide crowns (0.6-1.1 x height), a short trunk forking into limbs
// Every plant returns { g, h, r, crown } so the chunk can drop a sun shadow for it (shadowGeo below).
import * as THREE from 'three';
import { rng } from '../seed.js';
import { geoPart, at } from '../parts.js';
import { fuse } from '../assets/kit.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { shared } from '../../look.js';

// leaf colours in families, four values each: under/inside -> top/outside. A crown is built as 3-4 merged meshes (one
// per value), so a tree costs ~5 draw calls and the value ladder fakes the light falling on one mass from above.
// Muted on purpose: sage and olive greens, with a rare blossom, wine or teal tree among them
const GREENS = {
  yellow: ['#485A2A', '#66783A', '#8A9C50', '#B3BE72'],
  mid: ['#32543A', '#46704A', '#63905C', '#8DB27C'],
  blue: ['#28504A', '#386A5E', '#51887A', '#7AAC98'],
  dark: ['#243E34', '#305242', '#416A52', '#5E8A68'],
  teal: ['#1F4A4A', '#2E6866', '#438A82', '#6BAAA0'],
  blossom: ['#8E5462', '#B06E7C', '#CF9098', '#E6BAB6'],
  wine: ['#4A2A38', '#663848', '#824C5C', '#A06878'],
};
const BARK = { pale: ['#B9B2A2', '#A8A190', '#C9C3B5'], brown: ['#5A4434', '#6E5440', '#4A3A2E'], grey: ['#8E8677', '#A0978A', '#7E776C'] };

// log-normal size: median m, spread s (sigma of ln)
export const lognormal = (r, m, s) => m * Math.exp(s * gauss(r));
function gauss(r) { let u = 0; for (let k = 0; k < 6; k++) u += r.f(); return (u - 3) / Math.sqrt(0.5); }

let LITE = false;                                        // far chunks: fewer, coarser clumps, fewer leaflets, no ink
const ink = w => (LITE ? false : w);
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

// ------------------------------------------------------------------------------------------------ crown pads
// a leaf pad: a small lumpy heart with separate pointed leaves lying round it, domed on top and flat below. The leaves
// carry outward normals, so a pad still takes the light as one rounded thing. No ink: the leaf points are the edge
const PAD = new Map();
function lumpGeo(k, detail) {
  let g = new THREE.IcosahedronGeometry(1, detail); g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = mergeVertices(g);
  const p = g.attributes.position, v = new THREE.Vector3(), s = k * 1.7 + 0.3;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    v.multiplyScalar(1 + 0.16 * Math.sin(v.x * 3.1 + s) * Math.cos(v.z * 2.9 - s) + 0.1 * Math.sin(v.y * 4.7 + v.x * 2.3 + s * 2));
    if (v.y < -0.4) v.y = -0.4 + (v.y + 0.4) * 0.4;
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals(); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.count * 2), 2));
  return g;
}
function padGeo(k) {
  const key = (k % 8) + (LITE ? 100 : 0);
  if (PAD.has(key)) return PAD.get(key);
  const r = rng(4111 + key), n = LITE ? 16 : 56, len = LITE ? 0.62 : 0.4;
  const core = lumpGeo(key, LITE ? 0 : 1).scale(0.74, 0.7, 0.74).toNonIndexed();
  const pos = [...core.attributes.position.array], nor = [...core.attributes.normal.array], d = V3(0, 0, 0), t = V3(0, 0, 0), q = V3(0, 0, 0);
  for (let i = 0; i < n; i++) {
    const y = 1 - (i + 0.5) / n * 1.5, a = i * 2.39996 + r.range(-0.3, 0.3), s = Math.sqrt(Math.max(0, 1 - y * y));   // golden angle: even, not gridded
    d.set(Math.cos(a) * s, y, Math.sin(a) * s);
    const B = d.clone().multiplyScalar(r.range(0.72, 0.98)); B.y *= 0.82;
    t.set(r.range(-1, 1), r.range(-0.7, 0.4), r.range(-1, 1)).addScaledVector(d, -t.dot(d)).normalize();             // along the pad's surface
    q.crossVectors(d, t).normalize();
    const L = len * r.range(0.75, 1.25), W = L * 0.34;
    const tip = B.clone().addScaledVector(t, L).addScaledVector(d, L * 0.35), l = B.clone().addScaledVector(q, W), rr = B.clone().addScaledVector(q, -W);
    const m = d.clone().setY(d.y + 0.35).normalize();
    for (const v of [l, rr, tip, l, tip, rr]) { pos.push(v.x, v.y, v.z); nor.push(m.x, m.y, m.z); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
  PAD.set(key, g); return g;
}
// a crown as separate pads with sky between them: one on every branch tip, more spread over an ellipsoid shell, each
// sorted into a value by where it sits (low / inside = dark, high / outside = light). Merged per value. core: a dark
// heart for low plants that must not be seen through (bushes)
function crownMass(g, r, fam, { c, rx, ry, tips = [], tipSize, fill, fillSize, flat = 0.8, core = 0 }) {
  const G = GREENS[fam], tones = [fuse(), fuse(), fuse(), fuse()];
  const put = (p, s, bias = 0) => {
    const t = (p.y - c.y) / ry, out = Math.hypot(p.x - c.x, p.z - c.z) / rx;
    const v = t * 0.9 + out * 0.55 + r.range(-0.25, 0.25) + bias;
    const tone = v < -0.35 ? 0 : v < 0.25 ? 1 : v < 0.8 ? 2 : 3;
    tones[tone].add(padGeo(r.int(0, 1e6)), p.toArray(), [r.range(-0.14, 0.14), r.range(0, 6.3), r.range(-0.14, 0.14)], [s, s * flat * 0.72, s]);
  };
  if (core) tones[0].add(lumpGeo(r.int(0, 8), 1), c.toArray(), [0, r.range(0, 6.3), 0], [rx * core, ry * core * 1.15, rx * core]);
  for (const tp of tips) put(tp.p, tipSize * r.range(0.8, 1.15));
  fill = Math.max(3, Math.round(fill * (LITE ? 0.45 : 0.8)));
  for (let k = 0; k < fill; k++) {
    const u = r.range(-0.75, 1), a = r.range(0, 6.28), s = Math.sqrt(1 - u * u), q = r.range(0.55, 0.85);
    put(V3(c.x + Math.cos(a) * s * rx * q, c.y + u * ry * q, c.z + Math.sin(a) * s * rx * q), fillSize * r.range(0.75, 1.15));
  }
  tones.forEach((t, k) => { if (t.count) g.add(t.mesh(G[k], { mat: 'leaf', ink: false })); });
}

// ------------------------------------------------------------------------------------------------ branches
// a limb in two bent segments with a knuckle at the bend; recursion spreads children around the parent's direction
function perp(d, az) {
  const a = Math.abs(d.y) < 0.9 ? V3(0, 1, 0) : V3(1, 0, 0), u = new THREE.Vector3().crossVectors(d, a).normalize(), w = new THREE.Vector3().crossVectors(d, u);
  return u.multiplyScalar(Math.cos(az)).add(w.multiplyScalar(Math.sin(az)));
}
function branch(bark, r, a, dir, len, rad, depth, sp, tips) {
  const seg = LITE ? 5 : 7;
  const mid = a.clone().addScaledVector(dir, len * 0.5).addScaledVector(perp(dir, r.range(0, 6.28)), len * 0.08);
  const d2 = dir.clone(); d2.y += sp.up * 0.5; d2.normalize();
  const end = mid.clone().addScaledVector(d2, len * 0.5);
  bark.rod(a.toArray(), mid.toArray(), rad, rad * 0.84, seg); bark.rod(mid.toArray(), end.toArray(), rad * 0.84, rad * 0.68, seg);
  if (!LITE) bark.ball(rad * 0.86, mid.toArray(), [1, 1, 1], 6);
  if (depth === 0) { tips.push({ p: end, d: d2 }); return; }
  const n = depth === sp.depth ? sp.limbs : r.int(2, 3), az0 = r.range(0, 6.28);
  for (let k = 0; k < n; k++) {
    const sprd = sp.spread * r.range(0.75, 1.2), cd = d2.clone().multiplyScalar(Math.cos(sprd)).addScaledVector(perp(d2, az0 + k / n * 6.28 + r.range(-0.4, 0.4)), Math.sin(sprd));
    cd.y += sp.up; cd.normalize();
    const from = k === 0 || depth === sp.depth ? end : mid.clone().lerp(end, r.range(0.5, 1));
    branch(bark, r, from, cd, len * r.range(0.55, 0.72), rad * 0.62, depth - 1, sp, tips);
  }
}
// a trunk from the ground to `top`, with a flared foot; returns its top radius
function trunk(bark, r, top, tr) {
  const mid = V3(top.x * 0.4 + r.range(-0.1, 0.1), top.y * 0.5, top.z * 0.4 + r.range(-0.1, 0.1));
  bark.rod([0, 0, 0], mid.toArray(), tr, tr * 0.88, LITE ? 6 : 9); bark.rod(mid.toArray(), top.toArray(), tr * 0.88, tr * 0.75, LITE ? 6 : 9);
  bark.cyl(tr * 0.95, tr * 1.55, Math.min(0.6, top.y * 0.12), [0, Math.min(0.3, top.y * 0.06), 0], [0, 0, 0], LITE ? 6 : 9);   // root flare
  if (!LITE) bark.ball(tr * 0.88, mid.toArray(), [1, 1, 1], 7);
  return tr * 0.75;
}
// every plant is scaled to its exact height at the end and reports its real crown radius (for the sun shadow)
function done(g, h, crownFrac, extra = {}) {
  const b = new THREE.Box3().setFromObject(g), s = b.max.y > 0 ? h / b.max.y : 1;
  g.scale.setScalar(s);
  const r = Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z) * s;
  return { g, h, r, crown: h * crownFrac, ...extra };
}

// ------------------------------------------------------------------------------------------------ leaves on a rib
// a pinnate frond (palm, fern): a rib arcing up then drooping, leaflets both sides folded down into a V and swept
// forward. Built as raw triangles, both windings, so it shows from above and below with no ink.
function pinnateGeo(r, len, width, { up = 0.4, droop = 1.6, leaflets = 24, fold = 0.5, sweep = 0.35, taper = 0.3, gap = 0 }) {
  const n = LITE ? Math.max(6, Math.round(leaflets * 0.4)) : leaflets, steps = 10, pts = [], tan = [];
  let p = V3(0, 0, 0), ang = up;
  for (let i = 0; i <= steps; i++) {
    pts.push(p.clone()); tan.push(V3(0, Math.sin(ang), Math.cos(ang)));
    const sl = len / steps; p = p.clone().add(V3(0, Math.sin(ang) * sl, Math.cos(ang) * sl)); ang -= droop / steps * (0.4 + i / steps * 1.2);
  }
  const at = t => { const f = t * steps, i = Math.min(steps - 1, Math.floor(f)), k = f - i; return [pts[i].clone().lerp(pts[i + 1], k), tan[i].clone().lerp(tan[i + 1], k).normalize()]; };
  const pos = [];
  const tri = (a, b, c) => { pos.push(...a.toArray(), ...b.toArray(), ...c.toArray(), ...a.toArray(), ...c.toArray(), ...b.toArray()); };
  for (let i = 0; i < n; i++) {
    const t = 0.1 + 0.88 * i / n; if (gap && r.chance(gap)) continue;
    const [B, T] = at(t), Lf = width * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.1)), 0.55) * (1 - taper * t) * r.range(0.85, 1.1), wb = Math.max(0.02, Lf * 0.13);
    for (const sd of [-1, 1]) {
      const side = V3(sd, 0, 0), dn = new THREE.Vector3().crossVectors(T, side).multiplyScalar(-sd);   // the rib's "down"
      const dir = side.clone().multiplyScalar(Math.cos(fold)).addScaledVector(dn, Math.sin(fold)).addScaledVector(T, sweep).normalize();
      const tip = B.clone().addScaledVector(dir, Lf).addScaledVector(V3(0, -1, 0), Lf * 0.15 * t);
      tri(B, B.clone().addScaledVector(T, wb), tip);
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
  return { geo: g, rib: pts };
}
// a broad paddle leaf (banana): a V-folded blade along an arching midrib, torn into strips on the older leaves
function paddleGeo(r, len, width, { up = 0.9, droop = 1.8, tears = 0.3 }) {
  const steps = LITE ? 6 : 14, pos = [], rib = [];
  let p = V3(0, 0, 0), ang = up;
  for (let i = 0; i <= steps; i++) { rib.push(p.clone()); const sl = len / steps; p = p.clone().add(V3(0, Math.sin(ang) * sl, Math.cos(ang) * sl)); ang -= droop / steps * (0.3 + i / steps * 1.4); }
  const quad = (a, b, c, d) => { for (const [x, y, z] of [[a, b, c], [a, c, d], [a, c, b], [a, d, c]]) pos.push(...x.toArray(), ...y.toArray(), ...z.toArray()); };
  for (const sd of [-1, 1]) for (let i = 0; i < steps; i++) {
    const t0 = i / steps, t1 = (i + 1) / steps, hw = t => width * 0.5 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.08 + t * 0.95)), 0.7);
    const torn = !LITE && i > 1 && r.chance(tears), s0 = torn ? 0.18 : 0, s1 = torn ? 0.82 : 1;
    const e = (k, t) => rib[k].clone().add(V3(sd * hw(t) * 0.92, -hw(t) * 0.35, 0));
    const a0 = rib[i].clone().lerp(rib[i + 1], s0), a1 = rib[i].clone().lerp(rib[i + 1], s1);
    const b0 = e(i, t0).lerp(e(i + 1, t1), s0), b1 = e(i, t0).lerp(e(i + 1, t1), s1);
    quad(a0, a1, b1, b0);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
  return { geo: g, rib };
}
const ribRods = (fz, rib, r0, r1) => { for (let i = 0; i < rib.length - 1; i++) fz.rod(rib[i].toArray(), rib[i + 1].toArray(), r0 + (r1 - r0) * i / rib.length, r0 + (r1 - r0) * (i + 1) / rib.length, 4); };

// ------------------------------------------------------------------------------------------------ species
// broadleaf: meadow, park, street and lone field tree. A short trunk forks into 3-4 scaffold limbs, each splits twice;
// a clump sits on every twig end, so the crown hangs on its branches instead of floating. h ~ 4..22
function broadleaf(r, h) {
  const g = new THREE.Group(), bark = fuse(), fam = r.weighted({ mid: 4, yellow: 2, dark: 2, teal: 1.2, blossom: 1.2, wine: 0.8 }), tips = [];
  const fork = h * r.range(0.28, 0.4), w = h * r.range(0.3, 0.45), tr = 0.1 + h * 0.022;
  const top = V3(r.range(-0.15, 0.15) * fork * 0.2, fork, r.range(-0.15, 0.15) * fork * 0.2), tt = trunk(bark, r, top, tr);
  const sp = { depth: LITE ? 1 : 2, limbs: r.int(3, 4), spread: 0.62, up: 0.18 };
  branch(bark, r, top, V3(0, 1, 0), (h - fork) * 0.5, tt, sp.depth, sp, tips);
  g.add(bark.mesh(r.pick(BARK.brown), { mat: 'wood', ink: ink(0.008) }));
  const c = V3(top.x, fork + (h - fork) * 0.58, top.z);
  crownMass(g, r, fam, { c, rx: w, ry: (h - fork) * 0.42, tips, tipSize: w * 0.3, fill: Math.round(10 + h * 0.5), fillSize: w * 0.36, flat: 0.92 });
  return done(g, h, 0.62);
}
// rainforest emergent: a pale straight trunk far above the rest, plank buttresses, limbs fanning out flat near the top
// and a wide umbrella crown. h ~ 26..40
function emergent(r, h) {
  const g = new THREE.Group(), bark = fuse(), fam = r.weighted({ mid: 2, yellow: 1, blue: 2 }), tips = [], tr = 0.32 + h * 0.01;
  const top = V3(r.range(-0.4, 0.4), h * 0.76, r.range(-0.4, 0.4)), tt = trunk(bark, r, top, tr);
  if (!LITE) for (let k = 0, n = r.int(4, 6); k < n; k++) {               // buttress roots: thin triangular planks
    const a = k / n * 6.28 + r.range(-0.3, 0.3), L = r.range(1.2, 2.2), Hf = r.range(1.8, 3.2), s = new THREE.Shape();
    s.moveTo(0, 0); s.lineTo(L, 0); s.quadraticCurveTo(L * 0.25, Hf * 0.2, 0, Hf); s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.14, bevelEnabled: false, curveSegments: 4 }).translate(tr * 0.7, 0, -0.07);
    bark.add(geo, [0, 0, 0], [0, -a, 0]);
  }
  const sp = { depth: 1, limbs: r.int(4, 5), spread: 1.05, up: 0.08 };
  branch(bark, r, top, V3(0, 1, 0), h * 0.16, tt, 1, sp, tips);
  g.add(bark.mesh(r.pick(BARK.pale), { mat: 'wood', ink: ink(0.01) }));
  const w = h * r.range(0.24, 0.3);
  crownMass(g, r, fam, { c: V3(top.x, h * 0.88, top.z), rx: w, ry: h * 0.07, tips, tipSize: w * 0.34, fill: 12, fillSize: w * 0.36, flat: 0.55 });
  return done(g, h, 0.86);
}
// rainforest canopy tree: a slimmer trunk, a rounder dense crown, lianas hanging out of it. h ~ 12..26
function rainCanopy(r, h) {
  const g = new THREE.Group(), bark = fuse(), fam = r.weighted({ mid: 3, blue: 2, yellow: 1, dark: 1 }), tips = [], tr = 0.16 + h * 0.011;
  const top = V3(r.range(-0.5, 0.5), h * 0.62, r.range(-0.5, 0.5)), tt = trunk(bark, r, top, tr);
  const sp = { depth: LITE ? 1 : 2, limbs: 3, spread: 0.7, up: 0.15 };
  branch(bark, r, top, V3(0, 1, 0), h * 0.15, tt, sp.depth, sp, tips);
  g.add(bark.mesh(r.pick([...BARK.pale, ...BARK.grey]), { mat: 'wood', ink: ink(0.009) }));
  const w = h * r.range(0.22, 0.28);
  crownMass(g, r, fam, { c: V3(top.x, h * 0.8, top.z), rx: w, ry: h * 0.15, tips, tipSize: w * 0.34, fill: 13, fillSize: w * 0.38, flat: 0.85 });
  if (!LITE && r.chance(0.6)) {                                          // lianas: loose curves from the crown's edge
    const li = fuse();
    for (let k = 0, n = r.int(2, 4); k < n; k++) { const a = r.range(0, 6.28), x = top.x + Math.cos(a) * w * 0.7, z = top.z + Math.sin(a) * w * 0.7, y0 = h * 0.72, y1 = r.range(h * 0.15, h * 0.4);
      for (let i = 0; i < 4; i++) li.rod([x + Math.sin(i) * 0.3, y0 - (y0 - y1) * i / 4, z], [x + Math.sin(i + 1) * 0.3, y0 - (y0 - y1) * (i + 1) / 4, z], 0.03, 0.03, 4); }
    g.add(li.mesh('#3F5A2F', { mat: 'leaf', ink: false }));
  }
  return done(g, h, 0.78);
}
// understory: a small tree under the canopy; the crown starts where the trunk forks. h ~ 3.5..10
function understory(r, h) {
  const g = new THREE.Group(), bark = fuse(), fam = r.weighted({ dark: 3, blue: 2, mid: 1, blossom: 1, wine: 0.6 }), tips = [], tr = 0.07 + h * 0.012;
  const top = V3(r.range(-0.3, 0.3), h * 0.42, r.range(-0.3, 0.3)), tt = trunk(bark, r, top, tr);
  const sp = { depth: 1, limbs: 3, spread: 0.6, up: 0.3 };
  branch(bark, r, top, V3(0, 1, 0), h * 0.22, tt, 1, sp, tips);
  g.add(bark.mesh(r.pick(BARK.grey), { mat: 'wood', ink: ink(0.006) }));
  const w = h * r.range(0.26, 0.34);
  crownMass(g, r, fam, { c: V3(top.x, h * 0.72, top.z), rx: w, ry: h * 0.2, tips, tipSize: w * 0.38, fill: 9, fillSize: w * 0.42, flat: 0.9 });
  return done(g, h, 0.68);
}
// conifer: drooping jagged skirts stacked up a straight trunk, wide at the foot, a thin leader at the top. h ~ 6..24
function skirtGeo(r, R, Hc, segs) {
  const pos = [], ring = [];
  for (let i = 0; i < segs; i++) { const a = i / segs * 6.28 + r.range(-0.08, 0.08), rr = R * (i % 2 ? 0.7 : 1) * r.range(0.88, 1.08); ring.push(V3(Math.cos(a) * rr, (i % 2 ? 0.1 : -0.06) * Hc, Math.sin(a) * rr)); }
  const apex = V3(0, Hc, 0), mid = ring.map(p => V3(p.x * 0.55, Hc * 0.5, p.z * 0.55)), under = V3(0, Hc * 0.2, 0);
  const tri = (a, b, c) => pos.push(...a.toArray(), ...b.toArray(), ...c.toArray());
  for (let i = 0; i < segs; i++) { const j = (i + 1) % segs; tri(apex, mid[j], mid[i]); tri(mid[i], mid[j], ring[j]); tri(mid[i], ring[j], ring[i]); tri(under, ring[i], ring[j]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
  return g;
}
function conifer(r, h) {
  const g = new THREE.Group(), G = GREENS[r.pick(['dark', 'blue'])], bark = fuse(), tones = [fuse(), fuse(), fuse()], tr = 0.1 + h * 0.013;
  bark.rod([0, 0, 0], [0, h * 0.98, 0], tr, 0.03, LITE ? 5 : 8); bark.cyl(tr, tr * 1.5, 0.4, [0, 0.2, 0], [0, 0, 0], 8);
  const tiers = Math.round((LITE ? 4 : 7) + h * (LITE ? 0.15 : 0.3)), y0 = h * r.range(0.12, 0.2);
  for (let k = 0; k < tiers; k++) {
    const t = k / tiers, R = h * 0.21 * Math.pow(1 - t, 0.85) + 0.25, Hc = (h - y0) / tiers * 2.1, y = y0 + t * (h - y0 - Hc * 0.75);
    tones[Math.max(0, Math.min(2, Math.floor(t * 2.6 + r.range(-0.3, 0.3))))].add(skirtGeo(r, R, Hc, LITE ? 8 : 14), [0, y, 0], [0, r.range(0, 6.3), 0]);
  }
  g.add(bark.mesh(r.pick(BARK.brown), { mat: 'wood', ink: ink(0.006) }));
  tones.forEach((t, k) => { if (t.count) g.add(t.mesh(G[k + 1], { mat: 'leaf', ink: ink(0.009) })); });
  return done(g, h, 0.5);
}
// coconut palm: a ringed grey trunk curving away, a crownshaft, 14-18 pinnate fronds arching and drooping, a few dry
// ones hanging down, a coconut cluster under the fronds
function palm(r, h, lean = r.range(-0.35, 0.35), leanDir = r.range(0, 6.28)) {
  const g = new THREE.Group(), bark = fuse(), rings = fuse(), n = LITE ? 5 : 9, dir = V3(Math.cos(leanDir), 0, Math.sin(leanDir));
  let p = V3(0, 0, 0);
  for (let k = 0; k < n; k++) {                                          // the trunk bends more toward the top
    const seg = h / n, bend = lean * (0.3 + k / n * 1.1), q = p.clone().addScaledVector(dir, Math.sin(bend) * seg); q.y += Math.cos(bend) * seg;
    const rr = 0.21 - k * 0.075 / n; bark.rod(p.toArray(), q.toArray(), rr * 1.04, rr, LITE ? 6 : 9);
    if (!LITE) { const d = q.clone().sub(p).normalize(), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d)); for (const f of [0.33, 0.66]) rings.add(new THREE.TorusGeometry(rr * 1.02, 0.018, 4, 10).rotateX(Math.PI / 2), p.clone().lerp(q, f).toArray(), [e.x, e.y, e.z]); }
    p = q;
  }
  bark.cyl(0.2, 0.3, 0.35, [0, 0.17, 0], [0, 0, 0], 9);
  g.add(bark.mesh(r.pick(BARK.grey), { mat: 'wood', ink: ink(0.006) }));
  if (rings.count) g.add(rings.mesh('#6E675C', { mat: 'bark', ink: false }));
  g.add(at(geoPart(new THREE.SphereGeometry(0.24, 10, 8).scale(1, 1.5, 1), '#6E7A4A', { mat: 'leaf', ink: ink(0.005) }), p.x, p.y + 0.1, p.z));   // crownshaft
  const fam = r.weighted({ yellow: 3, mid: 2 }), G = GREENS[fam], fronds = LITE ? 9 : r.int(14, 18), leaf = [fuse(), fuse()], dry = fuse(), ribs = fuse();
  const dryN = r.int(1, 3);
  for (let k = 0; k < fronds; k++) {
    const isDry = k < dryN, a = k / fronds * 6.28 + r.range(-0.2, 0.2), len = r.range(2.8, 3.8) * (h / 9) ** 0.3;
    const { geo, rib } = pinnateGeo(r, len, len * 0.32, isDry ? { up: -0.9, droop: 0.6, leaflets: 22, fold: 1.1, sweep: 0.2, gap: 0.2 } : { up: r.range(-0.1, 0.7), droop: r.range(1.3, 2.0), leaflets: 26, fold: 0.45, sweep: 0.4 });
    const m = new THREE.Matrix4().makeRotationY(a).setPosition(p.x, p.y + 0.2, p.z);
    (isDry ? dry : leaf[k % 2]).add(geo.applyMatrix4(m));
    if (!LITE) { const rb = fuse(); ribRods(rb, rib, 0.035, 0.012); ribs.add(rb.geometry().applyMatrix4(m)); }
  }
  leaf.forEach((f, k) => g.add(f.mesh(G[2 + k], { mat: 'leaf', ink: false })));
  if (dry.count) g.add(dry.mesh('#8A6E44', { mat: 'leaf', ink: false }));
  if (ribs.count) g.add(ribs.mesh(G[1], { mat: 'leaf', ink: false }));
  const nuts = fuse(); for (let k = 0, nn = r.int(3, 7); k < nn; k++) nuts.ball(0.13, [p.x + Math.cos(k * 1.7) * 0.2, p.y - 0.12 - (k % 2) * 0.1, p.z + Math.sin(k * 1.7) * 0.2], [1, 1.1, 1], 8);
  g.add(nuts.mesh(r.pick(['#5E6A2A', '#7A5A30']), { mat: 'fruit', ink: ink(0.004) }));
  const out = done(g, h, 0.92); out.top = p.clone().multiplyScalar(out.g.scale.x); return out;
}
// a big-leaf plant (banana): a green pseudostem, 5-8 long paddle leaves arching out, the older ones torn into strips
// and a dry one hanging down the stem. h ~ 1.4..4.2
function bigleaf(r, h) {
  const g = new THREE.Group(), G = GREENS[r.pick(['yellow', 'mid'])], stem = fuse(), leaf = [fuse(), fuse()], ribs = fuse();
  const sh = h * 0.5; stem.cyl(h * 0.035, h * 0.05, sh, [0, sh / 2, 0], [0, 0, 0], 9);
  for (let k = 0, n = r.int(5, 8); k < n; k++) {
    const a = k / n * 6.28 + r.range(-0.3, 0.3), len = h * r.range(0.5, 0.7), old = k < 2;
    const { geo, rib } = paddleGeo(r, len, len * 0.32, { up: old ? 0.4 : r.range(0.9, 1.3), droop: old ? 2.4 : r.range(1.4, 2.0), tears: old ? 0.45 : 0.15 });
    const m = new THREE.Matrix4().makeRotationY(a).setPosition(0, sh * r.range(0.9, 1.05), 0);
    leaf[k % 2].add(geo.applyMatrix4(m));
    if (!LITE) { const rb = fuse(); ribRods(rb, rib, 0.02, 0.008); ribs.add(rb.geometry().applyMatrix4(m)); }
  }
  g.add(stem.mesh(G[1], { mat: 'leaf', ink: ink(0.005) }));
  leaf.forEach((f, k) => g.add(f.mesh(G[2 + k], { mat: 'leaf', ink: false })));
  if (ribs.count) g.add(ribs.mesh(G[3], { mat: 'leaf', ink: false }));
  return done(g, h, 0.7);
}
// fern: 8-12 pinnate fronds arching out of a dark crown, curling at the tips. h ~ 0.6..1.8 (then flattened to 0.6 h)
function fern(r, h) {
  const g = new THREE.Group(), G = GREENS[r.pick(['mid', 'dark', 'yellow'])], leaf = [fuse(), fuse()];
  for (let k = 0, n = r.int(8, 12); k < n; k++) {
    const a = k / n * 6.28 + r.range(0, 0.4), len = h * r.range(0.8, 1.05);
    const { geo } = pinnateGeo(r, len, len * 0.2, { up: r.range(0.8, 1.2), droop: r.range(2.0, 2.6), leaflets: 20, fold: 0.3, sweep: 0.5, taper: 0.6 });
    leaf[k % 2].add(geo.applyMatrix4(new THREE.Matrix4().makeRotationY(a)));
  }
  leaf.forEach((f, k) => g.add(f.mesh(G[1 + k * 2], { mat: 'leaf', ink: false })));
  g.add(at(geoPart(new THREE.SphereGeometry(h * 0.08, 8, 6).scale(1, 0.6, 1), G[0], { mat: 'leaf', ink: false }), 0, h * 0.03, 0));
  return done(g, h * 0.6, 0.5);
}
// bush: one dense rounded mass of clumps sitting on the ground, a few twigs at the foot, sometimes in flower
function bush(r, h) {
  const g = new THREE.Group(), fam = r.pick(['mid', 'dark', 'yellow']), w = h * r.range(0.65, 0.9);
  crownMass(g, r, fam, { c: V3(0, h * 0.5, 0), rx: w, ry: h * 0.42, fill: 13, fillSize: w * 0.42, flat: 0.85, core: 0.5 });
  if (!LITE && r.chance(0.35)) {                                         // in flower: dots on the sunny side
    const fl = fuse();
    for (let k = 0; k < 28; k++) { const u = r.range(0.1, 1), a = r.range(0, 6.28), s = Math.sqrt(1 - u * u); fl.ball(0.035 * h + 0.02, [Math.cos(a) * s * w * 0.95, h * 0.48 + u * h * 0.47, Math.sin(a) * s * w * 0.95], [1, 1, 1], 5); }
    g.add(fl.mesh(r.pick(['#E0368F', '#FBF8E8', '#F4D35E', '#B8B5F0']), { ink: false, unlit: true }));
  }
  return done(g, h, 0.45);
}
// grass tuft: 14-26 curved tapered blades fanning out of one spot, two greens, a few seed heads. h ~ 0.25..0.9
function grass(r, h) {
  const g = new THREE.Group(), fam = r.pick(['mid', 'yellow', 'yellow', 'dark']), G = GREENS[fam], bl = [fuse(), fuse()], seg = LITE ? 2 : 4;
  for (let k = 0, n = LITE ? 8 : r.int(14, 26); k < n; k++) {
    const a = r.range(0, 6.28), lean = r.range(0.15, 0.9), L = h * r.range(0.55, 1.0), w = h * 0.045 + 0.01, pos = [];
    let p = V3(Math.cos(a) * 0.04, 0, Math.sin(a) * 0.04), ang = Math.PI / 2 - lean * 0.3;
    const side = V3(-Math.sin(a), 0, Math.cos(a));
    for (let i = 0; i < seg; i++) {
      const sl = L / seg, q = p.clone().add(V3(Math.cos(a) * Math.cos(ang) * sl, Math.sin(ang) * sl, Math.sin(a) * Math.cos(ang) * sl)); ang -= lean / seg;
      const w0 = w * (1 - i / seg), w1 = w * (1 - (i + 1) / seg);
      const A = p.clone().addScaledVector(side, -w0), B = p.clone().addScaledVector(side, w0), C = q.clone().addScaledVector(side, w1), D = q.clone().addScaledVector(side, -w1);
      for (const [x, y, z] of [[A, B, C], [A, C, D], [A, C, B], [A, D, C]]) pos.push(...x.toArray(), ...y.toArray(), ...z.toArray());
      p = q;
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.computeVertexNormals();
    bl[k % 2].add(geo);
  }
  bl.forEach((f, k) => g.add(f.mesh(G[1 + k * 2], { mat: 'leaf', ink: false })));
  if (!LITE && r.chance(0.5)) { const sd = fuse(); for (let k = 0, n = r.int(2, 5); k < n; k++) { const a = r.range(0, 6.28), x = Math.cos(a) * h * 0.15, z = Math.sin(a) * h * 0.15; sd.rod([0, 0, 0], [x, h * 1.15, z], 0.006, 0.006, 3); sd.ball(0.025, [x, h * 1.15, z], [0.6, 1.8, 0.6], 5); } g.add(sd.mesh('#C9B07A', { mat: 'leaf', ink: false })); }
  return done(g, h, 0.5);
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
  grass: { make: grass, m: 0.45, s: 0.3, min: 0.25, max: 0.9 },
};
// plan-side: a height for a species from a seed (pure)
export function plantHeight(sp, seed) { const S = SPECIES[sp], r = rng(seed); return Math.min(S.max, Math.max(S.min, lognormal(r, S.m, S.s))); }
// build-side: the plant itself
export function plant(sp, seed, h = plantHeight(sp, seed), extra = {}, lite = false) {
  const r = rng(seed + 7); LITE = lite;
  try { const o = sp === 'palm' ? palm(r, h, extra.lean, extra.leanDir) : SPECIES[sp].make(r, h); o.g.userData.sway = h; o.g.userData.swayK = sp === 'grass' || sp === 'fern' ? 1.6 : 1; return o; } finally { LITE = false; }   // sway: plan 13 wind (parts.js swayAttr)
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
    uniforms: { uSun: shared.uSun, uShadeCol: shared.uShadeCol, uNight: shared.uNight, uShadowOn: shared.uShadowOn, uCam: shared.uCam },
    vertexShader: `attribute float aLift; attribute float aEdge; attribute vec2 aC; uniform vec3 uSun; uniform vec3 uCam; varying float vE; varying float vD;
      void main(){ vec3 p = position; float up = max(uSun.y, 0.22), k = min(1.0 / up, 3.5);
        vec2 sd = normalize(uSun.xz + vec2(1e-4)), d = position.xz - aC;
        d += sd * dot(d, sd) * (k - 1.0) * 0.5;                          // the shadow stretches away from a low sun
        p.xz = aC + d - sd * sqrt(max(1.0 - up * up, 0.0)) / up * min(aLift, aLift * k);
        vE = aEdge; vD = distance((modelMatrix * vec4(p, 1.0)).xz, uCam.xz);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `uniform vec3 uShadeCol; uniform float uNight; uniform float uShadowOn; varying float vE; varying float vD;
      void main(){ float a = (1.0 - smoothstep(0.55, 1.0, vE)) * 0.42 * (1.0 - uNight * 1.2);
        a *= 1.0 - uShadowOn * (1.0 - smoothstep(26.0, 36.0, vD));        // Block D: inside the sun-shadow ring the real shadow takes over
        gl_FragColor = vec4(uShadeCol * 0.6, max(a, 0.0)); }`,
  });
}
