// The character creator: every person in the lane is built from HIS parts, the way a game's creator works.
// Part -> preset -> sliders. A seed picks a preset per part (weighted by sex / age) and nudges its sliders;
// any part, preset or slider can be pinned by hand. "his" is always a preset, so the defaults reproduce him.
//
//   head   shape preset (round, oval, square, heart, long, diamond, pear) -> width, length, skull, forehead, cheek, jaw, point, chin, depth
//   eyes   shape preset (his, almond, round, narrow, droopy, upturned, hooded, big, dots) -> w, h, box, bot, tilt, pupil, patch, gap, y, iris
//   brows  shape preset (his, thick, arched, angled, soft, bushy, uni) -> w, len, arch, tilt, lift
//   nose   shape preset (his, button, straight, wide, pointy, roman, snub) -> len, w, hook, tip
//   mouth  shape preset (spiral, line, lips, small, wide) -> w, y, col
//   ears   size, stick
//   hair   style preset (his, crop, buzz, sidepart, spiky, slick, curly, afro, receding, horseshoe, bob, long, wavy, bun, ponytail, braid, bald, cap, turban, topi)
//          -> front, side, back, lock, spike, vol, curl, hang, sweep, tufts ...
//   body   type preset (slim, average, broad, stocky, heavy, lanky) -> build, belly, shoulders, h
//   marks  tache, beard, dot, glasses, blush, mole, freckles, wrinkles
//
// Head shapes are real geometry: a deformation field over his head mesh (model space), applied to the head,
// the ears and the hair alike. Eyes, brows, nose and mouth are painted on the face texture in his drawing style
// (cream lid block, black lens, white catchlight, thin brow, pink nose with one ink edge, yellow spiral).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const S = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const bump = (x, c, w) => Math.max(0, 1 - ((x - c) / w) ** 2);
const lerp = (a, b, t) => a + (b - a) * t;

// ================================================================ presets (the creator's menus)
export const HEAD = {
  his:     {},
  round:   { width: 0.04, length: -0.07, cheek: 0.1, jaw: 0.02, point: 0.25, chin: -0.03 },
  oval:    { width: -0.07, length: 0.07, jaw: -0.14, point: 0.4, cheek: 0.03 },
  square:  { width: 0.02, jaw: 0.12, point: -0.4, cheek: -0.02, length: -0.03 },
  heart:   { forehead: 0.08, jaw: -0.22, point: 0.75, chin: 0.03, cheek: 0.05 },
  long:    { width: -0.1, length: 0.14, jaw: -0.06, chin: 0.04 },
  diamond: { cheek: 0.12, forehead: -0.12, jaw: -0.18, point: 0.6, skull: -0.05 },
  pear:    { forehead: -0.12, skull: -0.07, jaw: 0.16, cheek: 0.07, point: -0.15 },
};
export const EYES = {     // canvas px (1024 face): w half width, h lens half height, box 0 boxy..1 round, bot lower curve, tilt outer corner up
  his:      { w: 118, h: 36, box: 0.15, bot: 1.1, tilt: 0, pupil: 27, patch: 1 },
  almond:   { w: 108, h: 30, box: 0.55, bot: 0.8, tilt: 9, pupil: 24, patch: 0.8 },
  round:    { w: 84, h: 44, box: 1, bot: 1, tilt: 0, pupil: 28, patch: 0.55 },
  narrow:   { w: 116, h: 17, box: 0.35, bot: 0.55, tilt: 2, pupil: 17, patch: 0.9 },
  droopy:   { w: 108, h: 31, box: 0.5, bot: 0.8, tilt: -17, pupil: 24, patch: 1.1 },
  upturned: { w: 114, h: 27, box: 0.55, bot: 0.65, tilt: 20, pupil: 22, patch: 0.7 },
  hooded:   { w: 112, h: 22, box: 0.1, bot: 1, tilt: -4, pupil: 19, patch: 1.6 },
  big:      { w: 92, h: 44, box: 1, bot: 1.05, tilt: 2, pupil: 34, patch: 0.4 },
  dots:     { w: 26, h: 26, box: 1, bot: 1, tilt: 0, pupil: 9, patch: 0 },
};
export const BROWS = {    // w stroke, len x eye width, arch px, tilt inner-end drop px, lift px
  his:    { w: 9, len: 0.82, arch: 2, tilt: 12, lift: 0 },
  thick:  { w: 22, len: 0.85, arch: 6, tilt: 8, lift: 2 },
  arched: { w: 9, len: 0.8, arch: 26, tilt: -4, lift: 8 },
  angled: { w: 14, len: 0.82, arch: 8, tilt: 26, lift: 0 },
  soft:   { w: 7, len: 0.7, arch: 12, tilt: -8, lift: 10 },
  bushy:  { w: 26, len: 0.9, arch: 4, tilt: 6, lift: 0, bushy: 1 },
  uni:    { w: 18, len: 0.95, arch: 4, tilt: 4, lift: 0, uni: 1 },
};
export const NOSE = {     // len px (bridge to tip), w px at the wings, hook: how far the ink edge bows out, tip roundness
  his:      { len: 225, w: 150, hook: 1, tip: 1 },
  button:   { len: 110, w: 112, hook: 0.55, tip: 1.3 },
  straight: { len: 215, w: 104, hook: 0.6, tip: 0.8 },
  wide:     { len: 170, w: 200, hook: 0.9, tip: 1.2 },
  pointy:   { len: 200, w: 120, hook: 1.25, tip: 0.5 },
  roman:    { len: 240, w: 140, hook: 1.45, tip: 0.8 },
  snub:     { len: 140, w: 130, hook: 0.75, tip: 1.4 },
};
// w: half width, canvas px. A real mouth is about 0.37 of the cheekbone width (766 px here), so 142 px half; the presets sit
// around that (small to wide). Eyes stay above real size: his house style, and big eyes read at a distance.
export const MOUTH = {
  spiral: { w: 100 },          // his: a yellow coil
  line:   { w: 140 },
  lips:   { w: 125 },
  small:  { w: 95 },
  wide:   { w: 165 },
};
export const HAIR = {      // front / side / back: lowest height the hair reaches (-1 chin .. 1 crown); lock: pointed lock length (m)
  his:       { mesh: 'his' },
  crop:      { front: 0.5, side: 0.06, back: -0.6, lock: 0.035, spike: 0.6, vol: 0.88, curl: 0.025 },
  buzz:      { front: 0.55, side: 0.12, back: -0.56, lock: 0, vol: 0.85, curl: 0.006 },
  sidepart:  { front: 0.36, side: -0.02, back: -0.62, lock: 0.06, spike: 0.25, vol: 0.92, sweep: 0.05, curl: 0.015 },
  spiky:     { front: 0.55, side: 0.06, back: -0.6, lock: 0.02, vol: 0.88, tufts: 16, tuftLen: 0.075, curl: 0.02 },
  slick:     { front: 0.62, side: 0.0, back: -0.62, lock: 0, vol: 0.88, curl: 0, quiff: 0.05 },
  curly:     { front: 0.42, side: -0.15, back: -0.5, lock: 0.025, vol: 1.0, curl: 0.12, curlF: 3.2 },
  afro:      { front: 0.5, side: -0.3, back: -0.55, lock: 0, vol: 1.38, curl: 0.07, curlF: 4.5 },
  receding:  { front: 0.8, side: 0.02, back: -0.58, lock: 0.025, vol: 0.88, curl: 0.02, temples: 0.35 },
  horseshoe: { front: 0.85, side: 0.0, back: -0.58, lock: 0.02, vol: 0.88, curl: 0.03, crown: 0.42 },
  bob:       { front: 0.26, side: -0.82, back: -0.78, lock: 0.02, spike: 0, vol: 1.0, curl: 0.01 },
  long:      { front: 0.3, side: -0.8, back: -0.85, lock: 0.035, spike: 0.4, vol: 0.98, hang: 0.3, curl: 0.012 },
  wavy:      { front: 0.32, side: -0.8, back: -0.85, lock: 0.04, spike: 0.4, vol: 1.02, hang: 0.24, curl: 0.04, wave: 1 },
  bun:       { front: 0.38, side: -0.25, back: -0.55, lock: 0, vol: 0.9, curl: 0.008, sweep: 0.02, add: 'bun' },
  ponytail:  { front: 0.38, side: -0.25, back: -0.55, lock: 0, vol: 0.9, curl: 0.008, add: 'ponytail' },
  braid:     { front: 0.34, side: -0.3, back: -0.55, lock: 0, vol: 0.9, curl: 0.008, add: 'braid' },
  bald:      { none: 1 },
  cap:       { front: 0.5, side: 0.06, back: -0.58, lock: 0.02, vol: 0.8, curl: 0.01, cover: 'cap' },
  turban:    { none: 1, cover: 'turban' },
  topi:      { front: 0.55, side: 0.1, back: -0.52, lock: 0.02, vol: 0.72, curl: 0.01, cover: 'topi' },
};
export const BODY = {
  slim:    { build: 0.9, belly: 0, shoulders: 0.95, h: 0.01 },
  average: { build: 1.0, belly: 0.03, shoulders: 1.0, h: 0 },
  broad:   { build: 1.06, belly: 0.02, shoulders: 1.1, h: 0.02 },
  stocky:  { build: 1.14, belly: 0.1, shoulders: 1.06, h: -0.04 },
  heavy:   { build: 1.18, belly: 0.26, shoulders: 1.04, h: -0.01 },
  lanky:   { build: 0.87, belly: 0, shoulders: 0.96, h: 0.05 },
};
for (const k in EYES) EYES[k] = { gap: 0, y: 0, ...EYES[k] };          // every slider has a value, even if the preset leaves it at his
for (const k in MOUTH) MOUTH[k] = { y: 0, ...MOUTH[k] };
// how far the seed may push each slider off its preset (the "randomise within the preset" range)
const JITTER = {
  head: { width: 0.03, length: 0.03, skull: 0.03, forehead: 0.03, cheek: 0.03, jaw: 0.04, point: 0.15, chin: 0.02, depth: 0.03 },
  eyes: { w: 10, h: 5, box: 0.15, bot: 0.12, tilt: 5, pupil: 4, patch: 0.15, gap: 12, y: 6 },
  brows: { w: 3, len: 0.08, arch: 5, tilt: 5, lift: 5 },
  nose: { len: 18, w: 18, hook: 0.15, tip: 0.15 },
  mouth: { w: 10, y: 10 },
  hair: { front: 0.05, side: 0.05, back: 0.05, lock: 0.01, vol: 0.03, curl: 0.01, hang: 0.04 },
  body: { build: 0.03, belly: 0.03, shoulders: 0.03 },
};
export const IRIS = ['#0A0A0A', '#0A0A0A', '#0A0A0A', '#2B1A12', '#1A1F5A', '#16352A', '#3A1E3E'];

// weights: which presets a person of this sex / age tends to get
const W = {
  head: () => ({ his: 1.6, round: 1.2, oval: 1.2, square: 1, heart: 0.9, long: 0.9, diamond: 0.7, pear: 0.7 }),
  eyes: (f, a) => a === 'kid' ? { big: 4, round: 2, his: 1, dots: 1 } : { his: 2, almond: f ? 2.4 : 1.5, round: 1, narrow: 1, droopy: 1, upturned: f ? 1.6 : 0.7, hooded: a === 'old' ? 2.5 : 0.8, big: 0.3, dots: 0.5 },
  brows: (f, a) => f ? { arched: 3, soft: 2.5, his: 1, angled: 0.8, thick: 0.4 } : { his: 2, thick: 2, angled: 1.2, soft: 0.6, bushy: a === 'old' ? 2.5 : 0.4, uni: 0.3 },
  nose: (f, a) => a === 'kid' ? { button: 4, snub: 2, his: 1 } : { his: 2, button: f ? 2 : 0.8, straight: 1.5, wide: 1.2, pointy: 1, roman: a === 'old' ? 2 : 0.8, snub: f ? 1.2 : 0.6 },
  mouth: (f) => ({ spiral: 1.5, line: 3, lips: f ? 3.5 : 0.5, small: 1.5, wide: 1 }),
  hair: (f, a) => a === 'kid' ? (f ? { ponytail: 3, bob: 2.5, braid: 1.5, his: 1 } : { his: 2, crop: 2, spiky: 1.5, curly: 1, bob: 0.4 })
    : f ? { long: 3, wavy: 2, bun: a === 'young' ? 1 : 3, ponytail: 2, braid: 2, bob: 1.5, curly: 1, his: 0.3, crop: 0.2 }
    : a === 'old' ? { horseshoe: 2.5, receding: 2, bald: 1, crop: 1.5, topi: 1, turban: 0.8, sidepart: 1, cap: 0.4 }
    : { his: 1.6, crop: 3, buzz: 1.5, sidepart: 2, spiky: 1, curly: 1.2, slick: 1, afro: 0.3, receding: a === 'mid' ? 2 : 0.2, cap: 1, turban: 0.8, long: 0.2, bald: 0.2 },
  body: (f, a) => a === 'kid' ? { slim: 2, average: 2 } : a === 'old' ? { slim: 1.5, average: 2, heavy: 1.5, stocky: 1 } : { slim: 1.5, average: 3, broad: f ? 0.4 : 1.5, stocky: 1, heavy: a === 'mid' ? 1.5 : 0.5, lanky: 1 },
};

// one part: pick (or pin) a preset, copy its sliders, jitter them, then apply hand-set sliders on top
export function pickPart(r, part, menu, f, a, pin) {
  const name = typeof pin === 'string' ? pin : pin?.shape ?? r.wpick(W[part](f, a));
  const p = { shape: name, ...menu[name] };
  const J = JITTER[part] || {};
  for (const k of Object.keys(J)) {
    const jitter = (r() * 2 - 1) * J[k];
    if (name === 'his' && part !== 'body') continue;            // his preset stays his: the A/B anchor
    if (k in p || part === 'head') p[k] = (p[k] ?? 0) + jitter;
  }
  if (typeof pin === 'object' && pin) Object.assign(p, pin, { shape: name });
  return p;
}

// ================================================================ head geometry (model space, his head)
const HC = new THREE.Vector3(0, 1.645, 0.01), HR = 0.172;
const NASION = 1.675, FACE_LEN = 1.22;   // the brow line of his head; how far the face below it is lengthened   // head centre, half height (tools/build_man.py HC, HS)

// the deformation: a field over model space; anything on or around the head (face, ears, hair) follows it
export function headMorph(F) {
  const g = k => F[k] || 0;
  return v => {
    const t = (v.y - HC.y) / HR, below = -t;
    // every head: the lower face narrows toward the chin the way a real one does (jaw angle about 76 % of cheekbone width,
    // ANSUR bigonial / bizygomatic; his sphere-like head held 85 % at the mouth), so the jaw sits in scale with the features
    const jt = Math.min(1, Math.max(0, (1.625 - v.y) / 0.145)), taper = 1 - 0.31 * Math.pow(jt, 1.3);
    const w = taper + g('width') + g('forehead') * S(t, 0.15, 0.7) + g('skull') * S(t, 0.45, 1)
      + g('cheek') * bump(t, -0.2, 0.45) + g('jaw') * S(below, 0.25, 0.75) - g('point') * 0.3 * S(below, 0.45, 1.05);   // 0.45 before the base taper
    // real proportion (Farkas anthropometry: face height nasion-chin / cheekbone width ~0.88-0.94 in adults; his round
    // head read 0.57, too wide and too short): the face narrows to 0.8, the skull above the brows less (a skull is wider
    // than the cheekbones), and the face below the eyes is let down by FACE_LEN (tests/face-ratios.mjs measures it)
    const nar = 0.8 + 0.1 * S(v.y, 1.70, 1.78);
    const dx = v.x * nar, dz = v.z - HC.z;
    v.x = dx * w;
    v.z = HC.z + dz * (1 + g('depth') + (w - taper) * 0.4);   // the taper narrows, it does not pull the chin back
    let dy = (v.y - HC.y) * (1 + g('length'));
    { const d = v.y - NASION, e = 0.02; dy += (FACE_LEN - 1) * (d < -e ? d : d < e ? -((e - d) ** 2) / (4 * e) : 0); }   // min(d, 0), rounded over the brow
    if (t < 0) { const k = S(below, 0.35, 1.05); dy -= g('chin') * 0.07 * k + g('point') * 0.018 * k * Math.max(0, 1 - Math.abs(dx) / 0.12); }
    if (t > 0) dy += g('skull') * 0.03 * S(t, 0.5, 1);
    v.y = HC.y + dy;
  };
}

// apply a field to a geometry: positions move, normals follow the field's local stretch (inverse transpose of its Jacobian)
const _p = new THREE.Vector3(), _a = new THREE.Vector3(), _n = new THREE.Vector3(), _J = new THREE.Matrix3();
export function morphGeometry(geo, fn) { const it = morphGeometrySteps(geo, fn, Infinity); for (;;) { const r = it.next(); if (r.done) return r.value; } }
// the same, a yield every `per` points (the open world reshapes a walker's head over a few frames)
export function* morphGeometrySteps(geo, fn, per = Infinity) {
  const P = geo.attributes.position, N = geo.attributes.normal, e = 1e-3, cols = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i < P.count; i++) {
    if (i && i % per === 0) yield 'person';
    _p.fromBufferAttribute(P, i); _a.copy(_p); if (fn(_a, i) === false) continue;           // false: the field leaves this vertex alone
    if (N) {
      for (let k = 0; k < 3; k++) { const q = _p.clone(); q.setComponent(k, q.getComponent(k) + e); fn(q, i); cols[k].subVectors(q, _a).divideScalar(e); }
      _J.set(cols[0].x, cols[1].x, cols[2].x, cols[0].y, cols[1].y, cols[2].y, cols[0].z, cols[1].z, cols[2].z).invert().transpose();
      _n.fromBufferAttribute(N, i).applyMatrix3(_J).normalize(); N.setXYZ(i, _n.x, _n.y, _n.z);
    }
    P.setXYZ(i, _a.x, _a.y, _a.z);
  }
  P.needsUpdate = true; if (N) N.needsUpdate = true;
  geo.computeBoundingBox(); geo.computeBoundingSphere();
  return geo;
}

// the front of his head is a coarse sphere (about 2.6 cm between vertices): too coarse to carry a nose or lips. Split the
// face's triangles twice (red-green, so no cracks), new points on the curved surface (Phong: the edge midpoint pulled onto
// both ends' tangent planes). Done once per shared geometry, cloned per person.
const _refined = new WeakMap();
// first split: the face; second: only the nose, lips and chin, where the relief bends fastest
const LEVELS = [(x, y, z) => z > 0.06 && y > 1.48 && y < 1.72 && Math.abs(x) < 0.12, (x, y, z) => z > 0.1 && y > 1.49 && y < 1.69 && Math.abs(x) < 0.07];
export function refineFront(geo) {
  let g = _refined.get(geo);
  if (!g) { g = geo; for (const sel of LEVELS) g = splitOnce(g, sel); _refined.set(geo, g); }
  return g.clone();
}
function splitOnce(geo, sel) {
  const P = geo.attributes.position, N = geo.attributes.normal, n0 = P.count;
  const idx = geo.index ? Array.from(geo.index.array) : Array.from({ length: n0 }, (_, i) => i), nT = idx.length / 3;
  // one key per point in space: seams duplicate vertices, but a split must agree on both sides
  const pk = new Array(n0), sn = new Map();
  for (let i = 0; i < n0; i++) {
    pk[i] = `${P.getX(i).toFixed(5)},${P.getY(i).toFixed(5)},${P.getZ(i).toFixed(5)}`;
    const a = sn.get(pk[i]) || [0, 0, 0]; if (N) { a[0] += N.getX(i); a[1] += N.getY(i); a[2] += N.getZ(i); } sn.set(pk[i], a);
  }
  const ek = (a, b) => pk[a] < pk[b] ? pk[a] + '|' + pk[b] : pk[b] + '|' + pk[a];
  const split = new Set();
  for (let t = 0; t < nT; t++) {
    const [a, b, c] = idx.slice(t * 3, t * 3 + 3);
    const cx = (P.getX(a) + P.getX(b) + P.getX(c)) / 3, cy = (P.getY(a) + P.getY(b) + P.getY(c)) / 3, cz = (P.getZ(a) + P.getZ(b) + P.getZ(c)) / 3;
    if (sel(cx, cy, cz)) { split.add(ek(a, b)); split.add(ek(b, c)); split.add(ek(c, a)); }
  }
  for (let changed = true; changed;) {                         // a triangle with two split edges splits all three
    changed = false;
    for (let t = 0; t < nT; t++) {
      const [a, b, c] = idx.slice(t * 3, t * 3 + 3), e = [ek(a, b), ek(b, c), ek(c, a)], s = e.filter(k => split.has(k)).length;
      if (s === 2) { e.forEach(k => split.add(k)); changed = true; }
    }
  }
  const names = Object.keys(geo.attributes), data = names.map(n => Array.from(geo.attributes[n].array));
  const size = names.map(n => geo.attributes[n].itemSize), copyA = names.map(n => /skin/.test(n));
  const mids = new Map(), q = new THREE.Vector3(), pa = new THREE.Vector3(), pb = new THREE.Vector3(), na = new THREE.Vector3(), nb = new THREE.Vector3();
  const smooth = (i, v) => { const s = sn.get(pk[i]); return v.set(s[0], s[1], s[2]).normalize(); };
  const mid = (a, b) => {
    const k = a < b ? a + '_' + b : b + '_' + a; if (mids.has(k)) return mids.get(k);
    const jp = names.indexOf('position'), id = data[jp].length / 3;
    names.forEach((n, j) => { const s = size[j], D = data[j]; for (let c = 0; c < s; c++) D.push(copyA[j] ? D[a * s + c] : (D[a * s + c] + D[b * s + c]) / 2); });
    pa.fromBufferAttribute(P, a); pb.fromBufferAttribute(P, b); q.addVectors(pa, pb).multiplyScalar(0.5);
    if (N) {                                                    // Phong: project onto each end's tangent plane, average
      smooth(a, na); smooth(b, nb);
      const da = q.clone().sub(pa).dot(na), db = q.clone().sub(pb).dot(nb);
      q.sub(na.clone().multiplyScalar(da * 0.5)).sub(nb.clone().multiplyScalar(db * 0.5));
      const jn = names.indexOf('normal'); na.add(nb).normalize(); data[jn].splice(id * 3, 3, na.x, na.y, na.z);
    }
    data[jp].splice(id * 3, 3, q.x, q.y, q.z);
    mids.set(k, id); return id;
  };
  const out = [];
  for (let t = 0; t < nT; t++) {
    const [a, b, c] = idx.slice(t * 3, t * 3 + 3), sab = split.has(ek(a, b)), sbc = split.has(ek(b, c)), sca = split.has(ek(c, a));
    if (sab && sbc && sca) { const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a); out.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca); }
    else if (sab) { const m = mid(a, b); out.push(a, m, c, m, b, c); }
    else if (sbc) { const m = mid(b, c); out.push(a, b, m, a, m, c); }
    else if (sca) { const m = mid(c, a); out.push(a, b, m, m, b, c); }
    else out.push(a, b, c);
  }
  const g = new THREE.BufferGeometry();
  names.forEach((n, j) => { const A = geo.attributes[n]; g.setAttribute(n, new THREE.BufferAttribute(new A.array.constructor(data[j]), A.itemSize, A.normalized)); });
  g.setIndex(out); g.userData = { ...geo.userData }; g.computeBoundingBox(); g.computeBoundingSphere();
  return g;
}

// ears: ride the field at their centre, then size / stick out about it
export function morphEar(geo, fn, E) {
  // one geometry holds both ears: each side scales about its own centre, and that centre rides the head's field
  const P = geo.attributes.position, cs = {}, s = E.size, st = E.stick;
  for (const sd of [-1, 1]) {
    const b = new THREE.Box3(), q = new THREE.Vector3();
    for (let i = 0; i < P.count; i++) if (Math.sign(P.getX(i)) === sd) b.expandByPoint(q.fromBufferAttribute(P, i));
    const c = b.getCenter(new THREE.Vector3()), c2 = c.clone(); fn(c2); c2.x += sd * 0.012; cs[sd] = [c, c2];   // a real ear stands a little off the skull
  }
  return morphGeometry(geo, v => {
    const sd = v.x < 0 ? -1 : 1, [c, c2] = cs[sd];
    let x = (v.x - c.x) * s, y = (v.y - c.y) * s, z = (v.z - c.z) * s;
    const ox = x + sd * Math.max(0, -z) * st * 2.2;               // the back edge swings out: ears that stick out
    v.set(c2.x + ox, c2.y + y, c2.z + z);
  });
}

// ================================================================ hair geometry: a shell over the skull, cut by a hairline
const HCEN = new THREE.Vector3(0, 1.683, -0.012), HRAD = new THREE.Vector3(0.205, 0.219, 0.189);    // his hair shell (build_man.py)

export function hairGeometry(H, seed, morph) {
  if (H.none || H.mesh === 'his') return null;
  const r = mulberry(seed * 13 + 5), NA = 44, NR = 13, NH = H.hang ? 6 : 0;
  const ph = [r() * 6, r() * 6, r() * 6], cf = H.curlF || 2.2;
  const edge = az => {                                  // lowest height (-1..1) at azimuth az (0 front, pi back)
    const f = Math.abs(Math.cos(az / 2));
    let e = f < 0.8 ? lerp(H.back, H.side, S(f, 0.2, 0.75)) : lerp(H.side, H.front, S(f, 0.8, 0.97));
    if (H.temples) e += H.temples * bump(f, 0.86, 0.08);   // receding: the temples go back further than the middle
    return Math.max(-0.97, Math.min(0.95, e));
  };
  const pos = [], rows = NR + 1 + 1 + NH;               // shell rows + lock row + hang rows
  const vol = H.vol || 1;
  const at = (az, el, rr = 1) => {
    const ce = Math.cos(el), d = new THREE.Vector3(Math.sin(az) * ce, Math.sin(el), Math.cos(az) * ce);
    let k = vol * rr;
    if (H.curl) k *= 1 + H.curl * Math.sin(d.x * cf * 3.1 + ph[0]) * Math.cos(d.y * cf * 2.7 + ph[1]) * Math.sin(d.z * cf * 2.3 + ph[2] + d.x * 2);
    if (H.quiff) k *= 1 + H.quiff * S(d.z, 0.2, 0.7) * S(d.y, 0.4, 0.8) * 3;
    return new THREE.Vector3(HCEN.x + d.x * HRAD.x * k, HCEN.y + d.y * HRAD.y * k, HCEN.z + d.z * HRAD.z * k);
  };
  for (let j = 0; j <= NA; j++) {
    const az = (j / NA) * Math.PI * 2 - Math.PI, f = Math.abs(Math.cos(az / 2)), el0 = Math.asin(edge(az));
    // horseshoe: the shell starts at the crown line, not the pole, and the ring thins to nothing toward the brow
    const bare = H.crown ? S(f, 0.62, 0.85) : 0;
    const elTop = H.crown ? lerp(Math.asin(H.crown), el0, bare) : Math.PI / 2 - 1e-3;
    const col = [];
    for (let i = 0; i <= NR; i++) col.push(at(az, lerp(elTop, el0, i / NR)));
    // the cut edge: pointed locks (alternate columns long), a swept fringe
    const last = col[NR], o = last.clone().sub(HCEN).setY(0).normalize();
    const fringe = S(f, 0.8, 0.97), odd = j % 2, Lr = 0.6 + r() * 0.8;
    const L = (H.lock || 0) * (odd ? (1 - (H.spike ?? 0.6)) : 1) * Lr * (fringe ? 0.8 : 1) * (1 - bare);
    const tip = last.clone().addScaledVector(o, 0.008 + L * 0.15); tip.y -= L;
    if (H.sweep) tip.x += H.sweep * fringe * (0.5 + 0.5 * Math.sin(az * 3));
    col.push(tip);
    // long hair: the cut edge keeps falling, behind the shoulders, and fans out a little
    const hk = (H.hang || 0) * (1 - S(f, 0.45, 0.78));
    for (let k = 1; k <= NH; k++) {
      const s = k / NH, q = tip.clone();
      q.y -= hk * s; q.z -= hk * s * 0.35 * (1 - f); q.addScaledVector(o, hk * s * 0.12);
      if (H.wave) q.addScaledVector(o, Math.sin(s * Math.PI * 3 + az * 2) * 0.012 * hk / 0.25);
      col.push(q);
    }
    pos.push(col);
  }
  const verts = [], idx = [];
  for (let j = 0; j <= NA; j++) for (let i = 0; i < rows; i++) { const p = pos[j][i]; morph && morph(p); verts.push(p.x, p.y, p.z); }
  for (let j = 0; j < NA; j++) for (let i = 0; i < rows - 1; i++) {
    const a = j * rows + i, b = (j + 1) * rows + i;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  let g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3)); g.setIndex(idx); g.computeVertexNormals();
  const parts = [g];
  const put = (geo, x, y, z, rot, scl) => {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(rot || [0, 0, 0]))), new THREE.Vector3(...(scl || [1, 1, 1])));
    geo.applyMatrix4(m); geo.deleteAttribute('uv'); if (morph) morphGeometry(geo, morph); parts.push(geo.index ? geo : geo);
  };
  // crown tufts (spiky): cones pointing out of the top
  for (let k = 0; k < (H.tufts || 0); k++) {
    const az = r() * Math.PI * 2, el = lerp(0.55, 1.35, r()), d = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    const ln = H.tuftLen * (0.7 + r() * 0.6), base = at(az, el, 0.97);
    const cone = new THREE.ConeGeometry(0.026, ln, 5); cone.translate(0, ln / 2, 0);
    cone.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize().add(new THREE.Vector3(0, 0.5, 0.25)).normalize()));
    put(cone, base.x, base.y, base.z);
  }
  if (H.add === 'bun') put(new THREE.SphereGeometry(0.075, 14, 10), 0, HCEN.y + 0.15, -0.11);
  if (H.add === 'ponytail') { put(new THREE.SphereGeometry(0.045, 10, 8), 0, HCEN.y + 0.03, -0.19); put(new THREE.CapsuleGeometry(0.042, 0.2, 4, 8), 0, HCEN.y - 0.1, -0.24, [0.35, 0, 0], [1, 1, 0.8]); }
  if (H.add === 'braid') for (let k = 0; k < 6; k++) put(new THREE.SphereGeometry(0.036 - k * 0.003, 8, 6), (k % 2 ? 0.008 : -0.008), HCEN.y - 0.1 - k * 0.055, -0.17 - k * 0.012, null, [1, 1.25, 0.9]);
  g = mergeGeometries(parts.map(p => { for (const k of Object.keys(p.attributes)) if (k !== 'position' && k !== 'normal') p.deleteAttribute(k); return p.index ? p : p; }));
  // highlight streaks in his manner (his hair_hi): thin ribbons from the crown down toward the cut, just over the shell
  const sv = [], si = [], NS = 3 + Math.floor(r() * 3), NP = 12;
  for (let k = 0; k < NS; k++) {
    const az0 = (r() < 0.5 ? -1 : 1) * lerp(0.25, 1.7, r()), bend = (r() - 0.5) * 0.5, w = 0.009 + r() * 0.006, base = sv.length / 3;
    const elEnd = Math.asin(edge(az0)) + 0.12, elTop = H.crown ? Math.asin(H.crown) - 0.05 : lerp(1.05, 1.35, r());
    for (let i = 0; i < NP; i++) {
      const t = i / (NP - 1), el = lerp(elTop, elEnd, t), az = az0 + bend * t * t, ww = w * Math.sin(Math.PI * Math.min(1, t * 1.15 + 0.05));
      const p = at(az, el, 1.018), da = ww / Math.max(0.05, HRAD.x * Math.cos(el)), a = at(az - da, el, 1.018), b = at(az + da, el, 1.018);
      for (const q of [a, b]) { morph && morph(q); sv.push(q.x, q.y, q.z); }
      if (i) { const o = base + i * 2; si.push(o - 2, o - 1, o, o - 1, o + 1, o); }
    }
  }
  if (sv.length) { const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sv, 3)); sg.setIndex(si); sg.computeVertexNormals(); g.userData.streaks = sg; }
  return g;
}

function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ================================================================ expressions: what each of his face names does to the parts
const EXPR = {
  neutral: {},
  calm: { open: 0.82, smile: 0.25 },
  content: { open: 0.72, cut: 0.4, smile: 0.8 },
  relieved: { open: 0.7, cut: 0.3, smile: 0.6, brow: 4 },
  bored: { open: 0.5, smile: -0.15, browIn: -4 },
  drowsy: { open: 0.35, smile: 0 },
  curious: { open: 1.12, brow: 10, raise: 10, mouthO: 0.25 },
  absorbed: { open: 0.68, lookY: 14, brow: -3 },
  amusement: { open: 0.68, cut: 0.55, smile: 1 },
  joyful: { open: 0.75, cut: 0.62, smile: 1, mouthOpen: 1, brow: 4 },
  delighted: { open: 0.75, cut: 0.6, smile: 1, mouthOpen: 1, brow: 6 },
  proud: { open: 0.7, smile: 0.7, brow: -2 },
  triumph: { open: 0.85, cut: 0.4, smile: 1, mouthOpen: 1 },
  nostalgia: { open: 0.65, smile: 0.4, browIn: 6 },
  aesthetic_appreciation: { open: 0.75, smile: 0.5, brow: 4 },
  sad: { open: 0.7, browIn: 14, smile: -0.8, lookY: 10 },
  lonely: { open: 0.65, browIn: 10, smile: -0.5, lookY: 12 },
  given_up: { open: 0.45, browIn: 8, smile: -0.6, lookY: 14 },
  frustrated: { open: 0.75, browIn: -12, smile: -0.6 },
  anxious: { open: 1.05, browIn: 12, smile: -0.4 },
  uneasy: { open: 0.95, browIn: 8, smile: -0.3, lookX: 14 },
  embarrassed: { open: 0.7, browIn: 8, smile: 0.2, lookY: 12, blush: 0.5 },
  restless: { open: 0.95, browIn: -4, smile: -0.2, lookX: -12 },
  alarm: { open: 1.3, brow: 16, mouthOpen: 1 },
  awe: { open: 1.25, brow: 14, mouthOpen: 0.7 },
  dazed: { open: 0.8, brow: 4, mouthOpen: 0.5, lookX: 10 },
  sleep: { open: 0 },
};

// ================================================================ the face painter
export let FACE_PX = 512;
// the open world paints faces at 256 px: people are small there, and painting (the warps above all) costs by the pixel
export const setFacePx = n => { FACE_PX = n; };
const C = { cream: '#FBF6F1', lid: '#E4DCE8', ink: '#0A0A0A', white: '#FFFFFF', navy: '#1E1A6E' };
const rgb = hex => { const n = parseInt(hex.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
const css = (a, al) => al == null ? `rgb(${a.map(v => Math.round(Math.max(0, Math.min(255, v))))})` : `rgba(${a.map(v => Math.round(Math.max(0, Math.min(255, v))))},${al})`;

// the two mouth shapes of speech: open, and rounded
const SAY = { a: { mouthOpen: 0.45 }, o: { mouthOpen: 0, mouthO: 1 } };
// painted in steps (the open world builds a walker a step a frame): a yield between layers, the texture returned
export function paintFace(P, expr) { const it = paintFaceSteps(P, expr); for (;;) { const r = it.next(); if (r.done) return r.value; } }
export function* paintFaceSteps(P, expr) {
  const [mood, m] = String(expr).split('+');     // 'content+a': that face, its mouth saying something
  const X = { ...(EXPR[mood] || EXPR.neutral), ...SAY[m] }, cv = document.createElement('canvas'); cv.width = cv.height = FACE_PX;
  const g = cv.getContext('2d', { willReadFrequently: true }); g.scale(FACE_PX / 1024, FACE_PX / 1024);   // D0: a CPU canvas: its layers are CPU too, and the texture upload reads it without a GPU stall
  const sk = rgb(P.skin), hc = P.hair.col, M = P.marks;
  g.fillStyle = css(sk); g.fillRect(0, 0, 1024, 1024);
  g.lineCap = 'round'; g.lineJoin = 'round';
  // under the features: blush, freckles, beard
  const blush = Math.min(0.6, (M.blush || 0) + (X.blush || 0));
  if (blush) { g.fillStyle = '#FF6F8E'; g.globalAlpha = blush; for (const x of [292, 732]) { g.beginPath(); g.ellipse(x, 610, 72, 34, 0, 0, Math.PI * 2); g.fill(); } g.globalAlpha = 1; }
  if (M.freckles) { const r = mulberry(P.seed + 31); g.fillStyle = css(sk.map((v, k) => v * [0.78, 0.6, 0.6][k])); for (let i = 0; i < 46; i++) { const s = r() < 0.5 ? -1 : 1, x = 512 + s * (130 + r() * 180), y = 560 + r() * 90; g.beginPath(); g.arc(x, y, 4 + r() * 4, 0, 7); g.fill(); } }
  if (M.beard) {
    g.fillStyle = hc;
    if (M.beard === 'full') { g.globalAlpha = 0.95; g.beginPath(); g.moveTo(120, 600); g.quadraticCurveTo(160, 1010, 512, 1024); g.quadraticCurveTo(864, 1010, 904, 600); g.quadraticCurveTo(870, 860, 700, 860); g.quadraticCurveTo(512, 905, 324, 860); g.quadraticCurveTo(154, 860, 120, 600); g.fill(); }
    else { const rr = mulberry(P.seed + 7); g.globalAlpha = 0.55; for (let i = 0; i < 900; i++) { const a = rr() * Math.PI, rad = rr(); const x = 512 + Math.cos(a) * (250 + rad * 160) * (rr() < 0.5 ? 1 : -1) * 0.9, y = 700 + Math.sin(a) * (150 + rad * 180); if (y < 690) continue; g.fillRect(x, y, 5, 5); } }
    g.globalAlpha = 1;
  }
  if (M.wrinkles) {                                 // smile lines, crow's feet
    g.strokeStyle = css(sk.map(v => v * 0.72)); g.lineWidth = 7;
    for (const s of [-1, 1]) { g.beginPath(); const mw = P.mouth.w; g.moveTo(512 + s * (mw - 15), 640); g.quadraticCurveTo(512 + s * (mw + 45), 720, 512 + s * (mw + 25), 805); g.stroke();
      const ex = 512 + s * (172 + P.eyes.gap + P.eyes.w + 18); for (const dy of [-14, 6, 26]) { g.beginPath(); g.moveTo(ex, 446 + dy); g.lineTo(ex + s * 30, 446 + dy * 1.6); g.stroke(); } }
  }
  const Q = P.quirk;                                // the one strange part (see strange() below)
  yield 'face';
  strange(g, P, Q?.part === 'nose' && Q, 512, 676, 95, h => nose(h, P, sk));
  for (const sd of [-1, 1]) { yield 'face'; const E = P.eyes; strange(g, P, Q?.part === 'eye' && Q.side === sd && Q, 512 + sd * (172 + E.gap), 446 + E.y, E.w * 1.9 + 40, h => eye(h, P, sd, X)); }
  yield 'face';
  { const E = P.eyes, B = P.brows, sd = Q?.side || 1; strange(g, P, Q?.part === 'brow' && Q, 512 + sd * (172 + E.gap), (E._top ?? 400) - B.lift - 6, E.w * B.len * 1.1 + 60, h => brows(h, P, X, Q?.part === 'brow' && Q.fx === 'bolt' ? sd : 0)); }
  yield 'face';
  strange(g, P, Q?.part === 'mouth' && Q, 505, 764 + (P.mouth.y || 0), P.mouth.w * 1.35 + 60, h => mouth(h, P, X));
  yield 'face';
  if (M.tache) {
    g.fillStyle = g.strokeStyle = hc; const my = 735 + (P.mouth.y || 0), tk = (P.mouth.w + 30) / 112; g.save(); g.translate(505, 0); g.scale(tk, 1); g.translate(-505, 0);
    if (M.tache === 'thin') { g.lineWidth = 12; g.beginPath(); g.moveTo(420, my); g.quadraticCurveTo(505, my - 23, 590, my); g.stroke(); }
    else { g.beginPath(); g.moveTo(400, my + 17); g.quadraticCurveTo(450, my - 35, 505, my - 13); g.quadraticCurveTo(560, my - 35, 610, my + 17); g.quadraticCurveTo(505, my + 7, 400, my + 17); g.fill();
      if (M.tache === 'curl') { g.lineWidth = 12; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(505 + s * 100, my + 15); g.quadraticCurveTo(505 + s * 140, my + 25, 505 + s * 132, my - 13); g.stroke(); } } }
    g.restore();
  }
  if (M.dot) { g.fillStyle = M.dot; g.beginPath(); g.arc(512, 350 + (P.eyes.y || 0), 15, 0, Math.PI * 2); g.fill(); }
  if (M.mole) { g.fillStyle = '#3A1E2A'; g.beginPath(); g.arc(M.mole[0], M.mole[1], 9, 0, Math.PI * 2); g.fill(); }
  if (M.glasses) {
    const E = P.eyes; g.strokeStyle = M.glasses; g.lineWidth = 14;
    for (const sd of [-1, 1]) { g.beginPath(); g.ellipse(512 + sd * (172 + E.gap), 440 + E.y, Math.max(70, E.w + 26), Math.max(70, E.h * 1.3 + 38), 0, 0, Math.PI * 2); g.stroke(); }
    const ix = 172 + E.gap - Math.max(70, E.w + 26); g.beginPath(); g.moveTo(512 - ix, 430 + E.y); g.quadraticCurveTo(512, 405 + E.y, 512 + ix, 430 + E.y); g.stroke();
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 4;
  return t;
}

// one eye in his style: cream lid block (lavender toward the nose), black lens, white catchlight, ink ticks at the corners
function eye(g, P, sd, X) {
  const E = P.eyes, cx = 512 + sd * (172 + E.gap), cy = 446 + E.y, w = E.w, h = E.h;
  const open = X.open ?? 1, cut = X.cut || 0;
  const A = [cx - sd * w, cy + 4], B = [cx + sd * w, cy - E.tilt];           // inner corner, outer corner
  const kx = lerp(0.06, 0.3, E.box);                                       // control points: near the corners = boxy
  const up = h * open, dn = h * E.bot;
  const lens = () => { g.beginPath(); g.moveTo(...A);
    g.bezierCurveTo(lerp(A[0], B[0], kx), A[1] - up / 0.75, lerp(A[0], B[0], 1 - kx), B[1] - up / 0.75, ...B);
    g.bezierCurveTo(lerp(B[0], A[0], kx), B[1] + dn / 0.75, lerp(B[0], A[0], 1 - kx), A[1] + dn / 0.75, ...A); g.closePath(); };
  // the lid block
  if (E.patch > 0) {
    const top = cy - h - 30 * E.patch - 6, bot = open > 0.05 ? cy + 2 : cy + dn * 0.55, x0 = Math.min(A[0], B[0]) - 8, x1 = Math.max(A[0], B[0]) + 8;
    const ro = 28, ri = 10, l = x0, rr = x1;
    g.fillStyle = C.cream; g.beginPath();
    const rL = sd < 0 ? ro : ri, rR = sd < 0 ? ri : ro;
    g.moveTo(l + rL, top); g.lineTo(rr - rR, top); g.quadraticCurveTo(rr, top, rr, top + rR); g.lineTo(rr, bot); g.lineTo(l, bot); g.lineTo(l, top + rL); g.quadraticCurveTo(l, top, l + rL, top); g.fill();
    g.save(); g.clip(); g.fillStyle = C.lid; const mid = cx; g.fillRect(sd < 0 ? mid : x0 - 2, top - 2, (x1 - x0) / 2 + 4, bot - top + 4); g.restore();
    E._top = top;
  } else E._top = cy - h - 12;
  if (open <= 0.05) {                                // closed: the lash line, ticks
    g.strokeStyle = C.ink; g.lineWidth = 11; g.beginPath(); g.moveTo(A[0], A[1] + 4); g.quadraticCurveTo(cx, cy + dn * 0.6 + 8, B[0], B[1] + 4); g.stroke();
    return;
  }
  g.save();
  if (cut) { g.beginPath(); g.rect(0, 0, 1024, cy + dn * (1 - cut)); g.clip(); }
  lens(); g.fillStyle = P.eyes.iris || C.ink; g.fill();
  g.save(); lens(); g.clip();
  g.fillStyle = C.white; g.beginPath(); g.arc(cx + sd * 4 + (X.lookX || 0), cy + h * 0.32 + (X.lookY || 0), E.pupil * (open < 0.6 ? 0.85 : 1), 0, Math.PI * 2); g.fill();
  g.restore(); g.restore();
  g.strokeStyle = C.ink; g.lineWidth = 9;
  for (const [p, s] of [[A, -sd], [B, sd]]) { g.beginPath(); g.moveTo(p[0], p[1] - 4); g.lineTo(p[0] + s * 4, p[1] + 14); g.stroke(); }   // his corner ticks
  if (cut > 0.2) { const y = cy + dn * (1 - cut) + 14; g.lineWidth = 8; g.beginPath(); g.moveTo(cx - w * 0.78, y + 4); g.quadraticCurveTo(cx, y - 8, cx + w * 0.78, y + 4); g.stroke(); }
  if (P.fem && E.shape !== 'dots') { g.lineWidth = 7; for (const k of [0, 1]) { g.beginPath(); g.moveTo(B[0] - sd * k * 22, B[1] - up * 0.6 * k - 2); g.lineTo(B[0] + sd * (18 - k * 6), B[1] - 22 - up * 0.5 * k); g.stroke(); } }
  if (P.age === 'old') { g.strokeStyle = css(rgb(P.skin).map(v => v * 0.75)); g.lineWidth = 6; g.beginPath(); g.moveTo(cx - w * 0.6, cy + dn + 24); g.quadraticCurveTo(cx, cy + dn + 40, cx + w * 0.6, cy + dn + 24); g.stroke(); }
}

function brows(g, P, X, skip = 0) {
  const B = P.brows, E = P.eyes; B._at = {};
  g.strokeStyle = P.age === 'old' && P.hair.col !== '#1A1438' ? P.hair.col : C.ink; g.lineWidth = B.w;
  const ends = [];
  for (const sd of [-1, 1]) {
    const cx = 512 + sd * (172 + E.gap), half = E.w * B.len * 1.1, y0 = (E._top ?? 400) + 2 - B.lift - (X.brow || 0) - (sd > 0 ? X.raise || 0 : 0);
    const inner = [cx - sd * half, y0 + B.tilt - (X.browIn || 0)], outer = [cx + sd * half, y0 - B.tilt * 0.2];
    ends.push(inner); B._at[sd] = [inner, outer];
    if (sd === skip) continue;
    if (B.bushy) {
      g.lineWidth = 8; const r = mulberry(P.seed + sd + 50);
      for (let i = 0; i < 26; i++) { const t = i / 25, x = lerp(inner[0], outer[0], t), y = lerp(inner[1], outer[1], t) - Math.sin(t * Math.PI) * B.arch; g.beginPath(); g.moveTo(x, y + B.w * 0.4); g.lineTo(x + sd * 14 * r(), y - B.w * 0.5 - r() * 6); g.stroke(); }
      g.lineWidth = B.w;
    } else { g.beginPath(); g.moveTo(...inner); g.quadraticCurveTo(cx, Math.min(inner[1], outer[1]) - B.arch * 2, ...outer); g.stroke(); }
  }
  if (B.uni && !skip) { g.beginPath(); g.moveTo(...ends[0]); g.quadraticCurveTo(512, ends[0][1] + 6, ...ends[1]); g.stroke(); }
}

// his nose: a pink wedge from the brow to the tip, inked down one side and hooked round the wing, a nostril blob
function nose(g, P, sk) {
  if (P.body?.B) return noseSoft(g, P, sk);
  const N = P.nose, W = N.w, L = N.len, By = 700, Tx = 545, Ty = By - L, hk = N.hook;
  g.fillStyle = css(sk.map((v, k) => v * [0.97, 0.8, 0.84][k]));
  g.beginPath(); g.moveTo(Tx - 12, Ty);
  g.quadraticCurveTo(Tx - W * 0.1, Ty + L * 0.55, Tx - W * 0.42, By - 40 * N.tip);
  g.quadraticCurveTo(Tx - W * 0.5, By + 6, Tx + W * 0.05, By + 4);
  g.quadraticCurveTo(Tx + W * 0.62 * hk, By + 2, Tx + W * 0.55 * hk, By - 45 * N.tip);
  g.quadraticCurveTo(Tx + W * 0.38 * hk, Ty + L * 0.4, Tx + 14, Ty); g.closePath(); g.fill();
  g.strokeStyle = C.ink; g.lineWidth = 11;
  g.beginPath(); g.moveTo(Tx + 16, Ty - 2);
  g.quadraticCurveTo(Tx + W * 0.4 * hk, Ty + L * 0.42, Tx + W * 0.56 * hk, By - 45 * N.tip);
  g.quadraticCurveTo(Tx + W * 0.62 * hk, By + 4, Tx + W * 0.05, By + 6); g.stroke();
  g.lineWidth = 8; g.beginPath(); g.moveTo(Tx - W * 0.55, By - 48); g.quadraticCurveTo(Tx - W * 0.3, By - 18, Tx - W * 0.1, By - 22); g.stroke();
  g.fillStyle = C.ink; g.beginPath(); g.ellipse(Tx - W * 0.08, By - 24, 15, 10, 0, 0, Math.PI * 2); g.fill();
}

// a nose in relief (body.js faceField) only needs a warm tip and two nostrils under it; the light draws the rest
function noseSoft(g, P, sk) {
  const Q = P.quirk?.part === 'nose' ? P.quirk : null, ox = Q?.fx === 'bent' ? Q.side * Q.amt * 90 : 0, oy = Q?.fx === 'long' ? Q.amt * 22 : 0;
  g.save(); g.translate(ox, oy);
  const W = P.nose.w || 60, gr = g.createRadialGradient(512, 664, 4, 512, 664, 58);
  gr.addColorStop(0, css(sk.map((v, k) => v * [1, 0.86, 0.88][k]), 0.55)); gr.addColorStop(1, css(sk, 0));
  g.fillStyle = gr; g.beginPath(); g.arc(512, 664, 58, 0, Math.PI * 2); g.fill();
  if (Q?.fx === 'bent') {                            // the bridge drawn along its bend, so a front view reads it
    g.restore(); g.save(); g.strokeStyle = css(sk.map(v => v * 0.55)); g.lineWidth = 10;
    g.beginPath(); g.moveTo(512 - Q.side * 6, 470); g.bezierCurveTo(512, 560, 512 + ox * 0.4, 620, 512 + ox * 0.9, 650); g.stroke(); g.translate(ox, oy);
  }
  if (Q?.fx === 'long') { g.fillStyle = Q.col; g.globalAlpha = 0.85; g.beginPath(); g.ellipse(512, 668, 40, 34, 0, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1; }
  g.fillStyle = css(sk.map(v => v * 0.42));
  for (const sd of [-1, 1]) { g.beginPath(); g.ellipse(512 + sd * (20 + W * 0.12), 699, 10, 5.5, sd * 0.35, 0, Math.PI * 2); g.fill(); }
  g.restore();
}

// ================================================================ the strange part
// The world's rule: everyone has exactly one face part that is wrong, the way his mouth is a coil (the coil stays his).
// One eye, one brow, the nose or the mouth; twisted (a warp of the painted part), swapped for a mark, or bent in relief.
export const QUIRK_PARTS = { eye: 4, mouth: 3, nose: 2, brow: 1.5 };
export const QUIRKS = {
  eye:   { twirl: 3, bulge: 2, coil: 2, rings: 2, melt: 2, flip: 1, echo: 2 },
  mouth: { zip: 2, vertical: 2, wave: 2, melt: 1, echo: 2, slide: 2, twirl: 1 },
  nose:  { bent: 3, long: 2, coil: 1, rings: 1 },        // bent and long are relief (body.js faceField)
  brow:  { bolt: 2, coil: 1.5, twirl: 2 },
};
const PSY = ['#E0368F', '#7FA6FF', '#F6E27A', '#9AD0C2', '#F29A2E', '#B8B5F0'];
export function pickQuirk(r, pin) {
  if (pin === false) return null;
  const part = pin?.part ?? r.wpick(QUIRK_PARTS), fx = pin?.fx ?? r.wpick(QUIRKS[part]);
  return { part, fx, side: r() < 0.5 ? -1 : 1, amt: 0.75 + r() * 0.5, col: r.pick(PSY), col2: r.pick(PSY), ph: r() * 6.28, ...(pin || {}) };
}
const MARKS = new Set(['coil', 'rings', 'zip']);
// plan 26 D0: every face layer is a CPU canvas. A GPU one drawn into a CPU one (or read back) waits on the GPU, which in a
// busy frame turned a 3 ms face into a 50 ms hitch
const layer = W => { const c = document.createElement('canvas'); c.width = c.height = W; c.getContext('2d', { willReadFrequently: true }); return c; };
// draw one part; if it is the strange one, draw it on its own layer and bend that, or put the mark in its place
function strange(g, P, Q, cx, cy, R, draw) {
  if (!Q || Q.fx === 'bent' || Q.fx === 'long') return draw(g);
  if (MARKS.has(Q.fx) && Q.part !== 'nose' && Q.part !== 'brow') return mark(g, Q, cx, cy, Q.part === 'eye' ? P.eyes.w * 1.1 : R, P);
  const L = layer(g.canvas.width);
  const h = L.getContext('2d'); h.setTransform(g.getTransform());   // plan 26 D0: warp() reads it back; a CPU canvas makes that read cheap (a GPU one stalled the frame) h.lineCap = 'round'; h.lineJoin = 'round';
  draw(h);
  if (Q.part === 'mouth') grow(L, cx, cy, 1.3);                                   // a strange mouth is a loud one, like his coil
  if (Q.part === 'brow' && (Q.fx === 'bolt' || Q.fx === 'coil')) { const at = P.brows._at[Q.side]; mark(h, Q, (at[0][0] + at[1][0]) / 2, (at[0][1] + at[1][1]) / 2 - 18, Math.abs(at[1][0] - at[0][0]) / 2 + 10, P); }
  else if (MARKS.has(Q.fx)) mark(h, Q, cx, cy - 18, 62, P);                           // a mark on the nose tip
  else if (Q.fx === 'echo') echo(L, Q, cx, cy);
  else if (Q.fx === 'slide') { const T = layer(L.width); const t = T.getContext('2d'), f = L.width / 1024;
    t.translate((cx + Q.side * 150 * Q.amt) * f, (cy - 40) * f); t.rotate(Q.side * 0.5); t.translate(-cx * f, -cy * f); t.drawImage(L, 0, 0); return blit(g, T); }
  else warp(L, cx, cy, Q.fx === 'bulge' ? R * 1.3 : Q.fx === 'melt' ? R * 2 : R, Q);
  blit(g, L);
}
function grow(L, cx, cy, k) {
  const T = layer(L.width); T.getContext('2d').drawImage(L, 0, 0);
  const h = L.getContext('2d'), f = L.width / 1024; h.save(); h.setTransform(1, 0, 0, 1, 0, 0); h.clearRect(0, 0, L.width, L.height);
  h.translate(cx * f, cy * f); h.scale(k, k); h.translate(-cx * f, -cy * f); h.drawImage(T, 0, 0); h.restore();
}
function blit(g, L) { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(L, 0, 0); g.restore(); }
// marks: his coil, target rings, a stitched zip, a lightning brow
function mark(g, Q, cx, cy, R, P) {
  g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
  if (Q.fx === 'coil') {
    const turns = 2.4, path = () => { g.beginPath(); for (let a = 0; a <= Math.PI * 2 * turns; a += 0.08) { const r = R * a / (Math.PI * 2 * turns), x = cx + Math.cos(a + Q.ph) * r, y = cy + Math.sin(a + Q.ph) * r * 0.9; a ? g.lineTo(x, y) : g.moveTo(x, y); } };
    g.strokeStyle = C.ink; g.lineWidth = R * 0.32; path(); g.stroke(); g.strokeStyle = Q.col; g.lineWidth = R * 0.2; path(); g.stroke();
  } else if (Q.fx === 'rings') {
    const cols = [C.ink, Q.col, C.cream, Q.col2, C.ink];
    cols.forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.ellipse(cx, cy, R * (1 - i * 0.19), R * 0.82 * (1 - i * 0.19), 0, 0, Math.PI * 2); g.fill(); });
  } else if (Q.fx === 'zip') {
    const w = R + 10, n = 9; g.strokeStyle = C.ink; g.lineWidth = 16; g.beginPath();
    for (let i = 0; i <= n; i++) { const x = cx - w + 2 * w * i / n, y = cy + (i % 2 ? 22 : -22); i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
    g.strokeStyle = Q.col; g.lineWidth = 11; for (let i = 1; i < n; i += 2) { const x = cx - w + 2 * w * i / n; g.beginPath(); g.moveTo(x - 14, cy - 40); g.lineTo(x + 14, cy + 40); g.stroke(); }
  } else if (Q.fx === 'bolt') {                                  // one brow is a lightning bolt
    const s = Q.side, w = R * 1.5; g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; g.beginPath(); g.ellipse(cx, cy + 18, w * 0.8, 30, 0, 0, 7); g.fill(); g.globalCompositeOperation = 'source-over';
    const pts = [[-1, 0.2], [-0.2, -0.5], [-0.1, 0.05], [0.5, -0.65], [0.35, -0.05], [1, -0.55]];
    g.fillStyle = Q.col; g.strokeStyle = C.ink; g.lineWidth = 8; g.beginPath();
    pts.forEach(([u, v], i) => { const x = cx + s * u * w, y = cy + v * 70; i ? g.lineTo(x, y) : g.moveTo(x, y); });
    [...pts].reverse().forEach(([u, v]) => g.lineTo(cx + s * u * w, cy + v * 70 + 34)); g.closePath(); g.fill(); g.stroke();
  }
  g.restore();
}
// the colour echo: the part twice more behind itself, larger each time and nudged sideways, in two loud colours: an aura
function echo(L, Q, cx, cy) {
  const f = L.width / 1024, base = layer(L.width); base.getContext('2d').drawImage(L, 0, 0);
  const h = L.getContext('2d'); h.save(); h.setTransform(1, 0, 0, 1, 0, 0); h.clearRect(0, 0, L.width, L.height);
  for (const [k, col] of [[2, Q.col2], [1, Q.col]]) {
    const T = layer(L.width); const t = T.getContext('2d');
    t.drawImage(base, 0, 0); t.globalCompositeOperation = 'source-in'; t.fillStyle = col; t.fillRect(0, 0, T.width, T.height);
    if (Q.part === 'mouth') { for (const sd of [-1, 1]) h.drawImage(T, Q.side * 10 * k * f, sd * 30 * k * f * Q.amt); continue; }   // a thin mouth echoes as a stack
    const sc = 1 + 0.28 * k * Q.amt; h.save(); h.translate((cx + Q.side * 18 * k) * f, (cy - 6 * k) * f); h.scale(sc, sc * (1 + 0.15 * k)); h.translate(-cx * f, -cy * f); h.drawImage(T, 0, 0); h.restore();
  }
  h.globalAlpha = 1; h.drawImage(base, 0, 0); h.restore();
}
// bend the pixels of a layer inside a circle: each pixel reads from where the warp says (1024 face units), bilinear
function warp(L, cx, cy, R, Q) {
  const f = L.width / 1024, ctx = L.getContext('2d'), W = L.width;
  const x0 = Math.max(0, Math.floor((cx - R) * f)), y0 = Math.max(0, Math.floor((cy - R) * f)), x1 = Math.min(W, Math.ceil((cx + R) * f)), y1 = Math.min(W, Math.ceil((cy + R) * f));
  const w = x1 - x0, hh = y1 - y0, src = ctx.getImageData(x0, y0, w, hh), dst = ctx.createImageData(w, hh), S = src.data, D = dst.data, a = Q.amt;
  const ss = (x, e0, e1) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  for (let j = 0; j < hh; j++) for (let i = 0; i < w; i++) {
    const dx = (x0 + i + 0.5) / f - cx, dy = (y0 + j + 0.5) / f - cy, r = Math.hypot(dx, dy), o = (j * w + i) * 4;
    if (r >= R) { for (let c = 0; c < 4; c++) D[o + c] = S[o + c]; continue; }
    const fall = 1 - ss(r, R * 0.6, R); let sx = dx, sy = dy;
    if (Q.fx === 'twirl') { const t = a * 3.4 * (1 - r / R) ** 2, c = Math.cos(-t), s = Math.sin(-t); sx = dx * c - dy * s; sy = dx * s + dy * c; }
    else if (Q.fx === 'bulge') { const k = (r / R) ** (0.55 * a); sx = dx * k; sy = dy * k; }
    else if (Q.fx === 'wave') sy = dy + 44 * a * Math.sin(dx / 20 + Q.ph) * fall;
    else if (Q.fx === 'melt') sy = dy - a * 150 * (0.3 + 0.7 * Math.abs(Math.sin(dx * 0.06 + Q.ph))) * ss(dy, -R * 0.15, R * 0.7) * (1 - ss(Math.abs(dx), R * 0.45, R * 0.8));
    else if (Q.fx === 'flip') sy = dy * (1 - 2 * fall);                    // upside down inside, eased at the rim
    else if (Q.fx === 'vertical') { const t = (Math.PI / 2) * fall * Q.side, c = Math.cos(t), s = Math.sin(t); sx = dx * c - dy * s; sy = dx * s + dy * c; }
    const px = (cx + sx) * f - x0 - 0.5, py = (cy + sy) * f - y0 - 0.5, ix = Math.floor(px), iy = Math.floor(py), fx = px - ix, fy = py - iy;
    // bilinear: the four taps' offsets once per pixel (-1 = outside the box, reads 0), then four channels (D0: no closure per channel)
    const iIn = ix >= 0 && ix < w, i1In = ix + 1 >= 0 && ix + 1 < w, jIn = iy >= 0 && iy < hh, j1In = iy + 1 >= 0 && iy + 1 < hh;
    const a00 = iIn && jIn ? (iy * w + ix) * 4 : -1, a10 = i1In && jIn ? (iy * w + ix + 1) * 4 : -1, a01 = iIn && j1In ? ((iy + 1) * w + ix) * 4 : -1, a11 = i1In && j1In ? ((iy + 1) * w + ix + 1) * 4 : -1;
    const w00 = (1 - fx) * (1 - fy), w10 = fx * (1 - fy), w01 = (1 - fx) * fy, w11 = fx * fy;
    for (let c = 0; c < 4; c++) D[o + c] = (a00 < 0 ? 0 : S[a00 + c] * w00) + (a10 < 0 ? 0 : S[a10 + c] * w10) + (a01 < 0 ? 0 : S[a01 + c] * w01) + (a11 < 0 ? 0 : S[a11 + c] * w11);
  }
  ctx.putImageData(dst, x0, y0);
}

function mouth(g, P, X) {
  const Mo = P.mouth, sm = X.smile || 0, my = 768 + (Mo.y || 0), mx = 505, w = Mo.w;
  if (Mo.shape === 'spiral') {                      // his coil; open = a navy hole ringed in ink with the coil over it
    const cx = 507, cy = 752 + (Mo.y || 0), R = w * 1.15;
    if (X.mouthOpen) { g.fillStyle = C.navy; g.strokeStyle = C.ink; g.lineWidth = 12; g.beginPath(); g.ellipse(cx, cy + 10, R * 0.95, R * 0.72, 0, 0, Math.PI * 2); g.fill(); g.stroke(); }
    g.strokeStyle = Mo.col || '#F6E27A'; g.lineWidth = 22; g.beginPath();
    for (let a = 0; a <= Math.PI * 2 * 2.6; a += 0.08) { const r = R * a / (Math.PI * 2 * 2.6), x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r * 0.9; a ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.stroke(); return;
  }
  const curve = sm * 34 + 6;
  if (X.mouthOpen) { g.fillStyle = C.navy; g.beginPath(); g.ellipse(mx, my, w * 0.45, 42 * X.mouthOpen, 0, 0, Math.PI * 2); g.fill(); g.strokeStyle = C.ink; g.lineWidth = 9; g.stroke(); return; }
  if (X.mouthO) { g.strokeStyle = C.ink; g.lineWidth = 10; g.beginPath(); g.ellipse(mx, my, 22, 26, 0, 0, Math.PI * 2); g.stroke(); return; }
  if (Mo.shape === 'lips') {
    g.fillStyle = Mo.col || '#B03A5B'; g.beginPath(); g.moveTo(mx - w, my); g.quadraticCurveTo(mx - 20, my - 26 + curve * 0.2, mx, my - 12); g.quadraticCurveTo(mx + 20, my - 26 + curve * 0.2, mx + w, my);
    g.quadraticCurveTo(mx, my + 40 + curve * 0.6, mx - w, my); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 7; g.beginPath(); g.moveTo(mx - w, my); g.quadraticCurveTo(mx, my + curve, mx + w, my); g.stroke();
  } else { g.strokeStyle = C.ink; g.lineWidth = Mo.shape === 'small' ? 10 : 11; g.beginPath(); g.moveTo(mx - w, my - curve * 0.3); g.quadraticCurveTo(mx, my + curve, mx + w, my - curve * 0.3); g.stroke(); }
}
