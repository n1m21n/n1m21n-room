// The town's surreal layer, after the owner's painted loops: things that hang in the sky (an eye balloon carrying a
// house, a whale with a garden on its back, a red door, an open window with blowing curtains, a sleeping moon) and
// townsfolk whose heads are something else. All of it is drawn with the town's own toon paint and ink (look.js), so
// the one light, the night and the print style fall on it like on everything else.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { addInk } from '../look.js';
import { tmat } from '../world/parts.js';

// the paints, picked off the loops
const C = { cream: '#F6E9D2', red: '#D7263D', pink: '#FF7BAC', deep: '#8E1F4F', blue: '#2F6FE0', night: '#232A6B',
  teal: '#2AA198', green: '#3E9B4F', gold: '#F4B41A', orange: '#F2711C', violet: '#7B4BC4', ink: '#141026', white: '#FBF8F0' };

// sky: the box round him the things drift in (metres), how high they hang, and how fast the air carries them (m/s)
export const DRIFT = { span: 420, low: 30, high: 62, speed: 1.1, bob: 1.6, ink: 0.07 };
// heads: one person in this many wears one, sized to the body it sits on
export const HEADS = { oneIn: 7, ink: 0.006 };

const hash = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };

// a shape moved, turned and stretched into place
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
const put = (g, [x = 0, y = 0, z = 0] = [], [rx = 0, ry = 0, rz = 0] = [], [sx = 1, sy = 1, sz = 1] = []) =>
  g.applyMatrix4(M.compose(new THREE.Vector3(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)));
const ball = (r, w = 14, h = 10, ...cap) => new THREE.SphereGeometry(r, w, h, ...cap);
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cone = (r, h, n = 8) => new THREE.ConeGeometry(r, h, n);
const rod = (r, h, n = 6) => new THREE.CylinderGeometry(r, r, h, n);
const ring = (r, t, n = 24, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, 6, n, arc);

// a list of [colour, shape] becomes ONE mesh: each shape's uv points at its colour in a shared palette strip, so a whole
// object is one draw (and one ink hull), and the bake merges neighbours into one too
const HEX = Object.values(C);
const PAL = (() => {
  const data = new Uint8Array(HEX.length * 4);
  HEX.forEach((h, i) => data.set([1, 3, 5].map(k => parseInt(h.slice(k, k + 2), 16)).concat(255), i * 4));
  const t = new THREE.DataTexture(data, HEX.length, 1);
  t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true;
  return t;
})();
function build(parts, ink) {
  const geos = parts.map(([col, shape]) => {
    const g = shape.index ? shape.toNonIndexed() : shape, n = g.attributes.position.count, u = (HEX.indexOf(col) + 0.5) / HEX.length;
    const uv = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { uv[i * 2] = u; uv[i * 2 + 1] = 0.5; }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    return g;
  });
  const m = new THREE.Mesh(mergeGeometries(geos), tmat('#ffffff', { map: PAL }));
  m.material.side = THREE.DoubleSide;
  addInk(m, ink);
  const u = m.children[0].material.uniforms;   // the far-line haze dithers a big shape's outline into beads against the sky: keep it solid
  u.uHaze = { value: 0 }; u.uAir = { value: new THREE.Vector4() };
  const group = new THREE.Group();
  group.add(m);
  return group;
}

// ---------------------------------------------------------------- heads
// each is drawn round its own middle, about 0.3 m across, facing +z
const eyeOn = (parts, r, z, y = 0, x = 0, iris = C.teal) => parts.push(
  [C.white, put(ball(r), [x, y, z])], [iris, put(ball(r * 0.52), [x, y, z + r * 0.62])], [C.ink, put(ball(r * 0.26), [x, y, z + r * 1.02])]);

const HEAD = {
  eye: () => { const p = []; eyeOn(p, 0.19, 0);
    p.push([C.pink, put(ring(0.17, 0.035, 24, Math.PI), [0, 0.02, 0.08], [-0.5, 0, 0])]);
    for (let i = 0; i < 5; i++) { const a = 0.5 + i * 0.54; p.push([C.ink, put(rod(0.006, 0.09), [Math.cos(a) * 0.2, Math.sin(a) * 0.2 + 0.02, 0.08], [0, 0, a - Math.PI / 2])]); }
    return p; },
  rose: () => { const p = [[C.deep, ball(0.09)]];
    for (let k = 0; k < 3; k++) for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 + k * 0.63, r = 0.06 + k * 0.05;
      p.push([k === 1 ? C.pink : C.red, put(ball(0.09), [Math.cos(a) * r, Math.sin(a) * r, 0.05 - k * 0.045], [0, 0, a], [1.1, 0.85, 0.45])]); }
    for (const s of [-1, 1]) p.push([C.green, put(ball(0.09), [s * 0.17, -0.14, -0.03], [0, 0, s * 0.7], [1.4, 0.55, 0.2])]);
    return p; },
  cage: () => { const p = [[C.gold, put(ring(0.17, 0.014), [0, -0.14, 0], [Math.PI / 2, 0, 0])], [C.gold, put(ring(0.17, 0.008), [0, 0.04, 0], [Math.PI / 2, 0, 0])]];
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, x = Math.cos(a) * 0.17, z = Math.sin(a) * 0.17;
      p.push([C.gold, put(rod(0.007, 0.2), [x, -0.04, z])]); }
    for (let i = 0; i < 5; i++) p.push([C.gold, put(ring(0.17, 0.007, 20, Math.PI), [0, 0.06, 0], [0, i / 5 * Math.PI, 0])]);
    p.push([C.gold, put(ball(0.028), [0, 0.25, 0])], [C.blue, put(ball(0.055), [0, -0.05, 0], [], [1, 1, 1.25])], [C.orange, put(cone(0.018, 0.05), [0, -0.045, 0.085], [Math.PI / 2, 0, 0])]);
    for (const s of [-1, 1]) p.push([C.violet, put(ball(0.07), [s * 0.07, -0.02, -0.01], [0, 0, s * 0.6], [1.1, 0.5, 0.25])]);
    return p; },
  egg: () => { const p = [[C.white, put(ball(0.17, 16, 10, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55), [0, 0, 0], [], [1, 1.25, 1])],
      [C.gold, put(ball(0.11), [0, 0.02, 0], [], [1, 0.8, 1])],
      [C.white, put(ball(0.17, 16, 6, 0, Math.PI * 2, 0, Math.PI * 0.3), [0.06, 0.1, -0.02], [0, 0, -0.45], [1, 1.25, 1])]];
    for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; p.push([C.white, put(cone(0.035, 0.07, 3), [Math.cos(a) * 0.162, 0.045, Math.sin(a) * 0.162])]); }
    return p; },
  sun: () => { const p = [[C.gold, put(ball(0.16), [0, 0, 0], [], [1, 1, 0.55])]];
    for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2, r = 0.22 + (i % 2) * 0.02;
      p.push([i % 2 ? C.orange : C.gold, put(cone(0.035, 0.11, 4), [Math.cos(a) * r, Math.sin(a) * r, 0], [0, 0, a - Math.PI / 2])]); }
    for (const s of [-1, 1]) p.push([C.ink, put(ring(0.032, 0.008, 10, Math.PI), [s * 0.055, 0.025, 0.09], [0, 0, Math.PI])], [C.red, put(ball(0.025), [s * 0.09, -0.035, 0.08], [], [1, 0.6, 0.4])]);
    p.push([C.ink, put(ring(0.04, 0.008, 12, Math.PI), [0, -0.035, 0.09], [0, 0, Math.PI])]);
    return p; },
  moon: () => { const p = [[C.cream, put(ring(0.15, 0.06, 20, Math.PI * 1.35), [0, 0, 0], [0, 0, Math.PI * 0.32])]];
    for (const a of [0.32, 1.67]) p.push([C.cream, put(ball(0.06), [Math.cos(Math.PI * a) * 0.15, Math.sin(Math.PI * a) * 0.15, 0])]);
    p.push([C.gold, put(ball(0.035, 8, 6), [0.14, 0.13, 0.02])], [C.ink, put(ring(0.025, 0.007, 10, Math.PI), [-0.14, 0.02, 0.062], [0, 0, Math.PI])]);
    return p; },
  alien: () => { const p = [[C.green, put(ball(0.18, 18, 14), [0, 0.04, 0], [], [1.05, 1.12, 0.95])], [C.green, put(ball(0.09), [0, -0.12, 0.02], [], [1, 1.15, 0.95])]];
    for (const s of [-1, 1]) p.push([C.ink, put(ball(0.062), [s * 0.078, 0.01, 0.152], [0, s * 0.35, s * 0.55], [1.25, 0.72, 0.5])], [C.white, put(ball(0.013, 6, 4), [s * 0.062, 0.03, 0.19])],
      [C.green, put(rod(0.009, 0.14), [s * 0.08, 0.27, 0], [0, 0, -s * 0.35])], [C.pink, put(ball(0.032), [s * 0.105, 0.34, 0])]);
    p.push([C.ink, put(ring(0.025, 0.006, 8, Math.PI), [0, -0.11, 0.108], [0, 0, Math.PI])]);
    return p; },
};
export const HEAD_KINDS = Object.keys(HEAD);

// which head a person with this seed wears: most wear their own
export function headKind(seed) {
  const r = hash(seed % 9973, 3);
  return r * HEADS.oneIn < 1 ? HEAD_KINDS[Math.floor(hash(seed % 9973, 5) * HEAD_KINDS.length)] : null;
}
// indoors: something hung under the ceiling of a big enough room, a different thing in each, so no two plain rooms read alike
export const INDOOR = { oneIn: 2, minArea: 12, scale: 2.2, drop: 0.55 };
export function makeRoomPiece(seed, area) {
  const n = seed % 9973; if (area < INDOOR.minArea || hash(n, 11) * INDOOR.oneIn >= 1) return null;
  const g = build(HEAD[HEAD_KINDS[Math.floor(hash(n, 13) * HEAD_KINDS.length)]](), HEADS.ink); g.name = 'roompiece'; g.scale.setScalar(INDOOR.scale); g.rotation.y = hash(n, 17) * Math.PI * 2; return g;
}
export const makeHead = kind => { const g = build(HEAD[kind](), HEADS.ink); g.name = 'oddhead-' + kind; return g; };

// ---------------------------------------------------------------- the sky
function balloon() {
  // the stripes are painted on: one skin, one outline (raised ribs each drew their own and roughed up the edge)
  const p = [], step = Math.PI / 4, stripe = 0.09;
  const skin = (col, segs, from, span) => p.push([col, put(ball(6, segs, 20, from, span), [0, 4, 0], [], [1, 1.12, 1])]);
  for (let i = 0; i < 8; i++) { skin(C.cream, 4, i * step + stripe, step - stripe); skin(i % 2 ? C.red : C.violet, 1, i * step, stripe); }
  eyeOn(p, 2.6, 4.4, 4.2);
  for (const x of [-1, 1]) for (const z of [-1, 1]) p.push([C.ink, put(rod(0.05, 5), [x * 1.3, -3.9, z * 1.1])]);
  p.push([C.pink, put(box(3.2, 2.2, 2.6), [0, -7.4, 0])], [C.red, put(cone(2.7, 1.8, 4), [0, -5.4, 0], [0, Math.PI / 4, 0])],
    [C.night, put(box(0.7, 1.2, 0.1), [0, -7.9, 1.31])], [C.gold, put(box(0.6, 0.6, 0.1), [-1, -7.1, 1.31])], [C.gold, put(box(0.6, 0.6, 0.1), [1, -7.1, 1.31])],
    [C.green, put(box(4, 0.35, 3.4), [0, -8.65, 0])]);
  return p;
}
function whale() {
  const p = [[C.blue, put(ball(4, 20, 14), [0, 0, 0], [], [2.3, 0.95, 1.1])], [C.cream, put(ball(3.8, 20, 12), [0.6, -0.8, 0], [], [2.2, 0.75, 1.05])],
    [C.blue, put(cone(2.2, 7, 10), [-10.5, 0.6, 0], [0, 0, Math.PI / 2])]];
  for (const s of [-1, 1]) {
    p.push([C.blue, put(ball(1.8), [-14.4, 1.1, s * 1.7], [0, -s * 0.6, 0.2], [1, 0.22, 1.5])], [C.blue, put(ball(2), [1.5, -2, s * 4.4], [s * 0.45, s * 0.5, -0.2], [1, 0.2, 2])]);
    p.push([C.white, put(ball(0.55), [6.6, 0, s * 3.4])], [C.ink, put(ball(0.28), [6.9, 0, s * 3.82])]);
  }
  for (let i = 0; i < 26; i++) {
    const x = -5 + hash(i, 1) * 10, z = (hash(i, 2) - 0.5) * 4.5, h = 0.8 + hash(i, 3) * 2.2;
    const y = 3.8 * Math.sqrt(Math.max(0.1, 1 - (x / 9.2) ** 2 - (z / 4.4) ** 2));
    p.push([C.green, put(rod(0.09, h), [x, y + h / 2 - 0.3, z])], [[C.pink, C.red, C.gold, C.violet][i % 4], put(ball(0.55 + hash(i, 4) * 0.45, 9, 7), [x, y + h - 0.2, z], [], [1, 0.7, 1])]);
  }
  return p;
}
function door() {
  return [[C.red, put(box(3.4, 6.4, 0.35), [-1.2, 0, 1.5], [0, -0.95, 0])], [C.gold, put(ball(0.22), [-0.3, -0.2, 2.9])],
    [C.night, put(box(3.5, 6.5, 0.12), [0, 0, 0])],
    [C.cream, put(box(0.4, 7.1, 0.5), [-1.95, 0.1, 0])], [C.cream, put(box(0.4, 7.1, 0.5), [1.95, 0.1, 0])], [C.cream, put(box(4.3, 0.4, 0.5), [0, 3.45, 0])],
    [C.cream, put(box(4.8, 0.35, 1.2), [0, -3.4, 0.3])],
    ...Array.from({ length: 16 }, (_, i) => [C.white, put(ball(0.07 + hash(i, 7) * 0.09, 6, 4), [(hash(i, 8) - 0.5) * 3.2, (hash(i, 9) - 0.5) * 6, 0.1])]),
    [C.gold, put(ring(0.7, 0.24, 14, Math.PI * 1.3), [0.5, 1.4, 0.12], [0, 0, 1])]];
}
function casement() {
  const p = [[C.cream, put(box(6, 0.4, 0.6), [0, 3, 0])], [C.cream, put(box(6, 0.4, 0.6), [0, -3, 0])], [C.cream, put(box(0.4, 6, 0.6), [-2.8, 0, 0])],
    [C.cream, put(box(0.4, 6, 0.6), [2.8, 0, 0])], [C.cream, put(box(0.18, 6, 0.2), [0, 0, 0])], [C.cream, put(box(5.6, 0.18, 0.2), [0, 0.4, 0])],
    [C.teal, put(box(6.8, 0.3, 1.1), [0, -3.35, 0.3])]];
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) {                     // the curtains, blown out in folds
    const t = i / 8;
    p.push([i % 2 ? C.pink : C.violet, put(box(0.75, 5.6 - t * 1.4, 0.14), [s * (2.4 + t * 2.6), 0.1 + t * t * 1.8, 0.5 + Math.sin(i * 1.5) * 0.35 + t * 2], [0, s * 0.3, s * -t * 0.5])]);
  }
  return p;
}
function crescent() {
  const p = [[C.gold, put(ring(5, 1.5, 34, Math.PI * 1.25), [0, 0, 0], [0, 0, Math.PI * 0.75])]];
  for (const a of [0.75, 2]) p.push([C.gold, put(ball(1.5), [Math.cos(Math.PI * a) * 5, Math.sin(Math.PI * a) * 5, 0])]);
  p.push([C.ink, put(ring(0.6, 0.12, 12, Math.PI), [-4.9, -0.2, 1.55], [0, 0, Math.PI])], [C.red, put(ball(0.5), [-4.3, -1.7, 1.3], [], [1, 0.6, 0.35])],
    [C.night, put(cone(1.6, 3.4, 12), [-3.4, 5, 0], [0, 0, 0.75])], [C.white, put(ball(0.5), [-4.6, 6.2, 0])]);
  for (const x of [-2.5, 4.4]) p.push([C.ink, put(rod(0.06, 14), [x, 10, 0])]);
  return p;
}
const SKY_THINGS = [balloon, whale, door, casement, crescent, balloon, door];

export function makeSurrealSky() {
  const group = new THREE.Group();
  group.userData.holds = true;
  const things = SKY_THINGS.map((draw, i) => {
    const g = build(draw(), DRIFT.ink);
    g.traverse(o => { o.frustumCulled = true; });
    group.add(g);
    // spread round the box on a ring of its own each, so two never start together
    const a = i / SKY_THINGS.length * Math.PI * 2 + hash(i, 11), r = DRIFT.span * (0.14 + 0.3 * hash(i, 12));
    return { g, x: Math.cos(a) * r, z: Math.sin(a) * r, y: DRIFT.low + (DRIFT.high - DRIFT.low) * hash(i, 13), turn: hash(i, 14) * 6.28, phase: hash(i, 15) * 6.28 };
  });
  let t = 0;
  const wrap = v => ((v % DRIFT.span) + DRIFT.span * 1.5) % DRIFT.span - DRIFT.span / 2;
  return {
    group, things,
    tick(dt, at, wind) {
      t += dt;
      const wx = (wind?.x ?? 1) * DRIFT.speed, wz = (wind?.z ?? 0) * DRIFT.speed;
      for (const o of things) {
        o.x += wx * dt; o.z += wz * dt;
        o.g.position.set(at.x + wrap(o.x - at.x), o.y + Math.sin(t * 0.35 + o.phase) * DRIFT.bob, at.z + wrap(o.z - at.z));
        o.g.rotation.set(0, o.turn + t * 0.03, Math.sin(t * 0.22 + o.phase) * 0.06);
      }
    },
  };
}

// Red doors standing on open ground, a night sky in each: walk into one and step out of its partner across town.
export const DOORS = { pairs: 3, reach: 600, apart: 220, w: 1.15, h: 2.3, step: 0.45, out: 1.6 };
function doorMesh() {
  const { w, h } = DOORS, box = (x, y, z) => new THREE.BoxGeometry(x, y, z), p = [];
  const at = (g, x, y, z = 0) => g.translate(x, y, z);
  for (const s of [-1, 1]) p.push([C.red, at(box(0.14, h + 0.14, 0.18), s * (w / 2 + 0.07), (h + 0.14) / 2, 0)]);
  p.push([C.red, at(box(w + 0.42, 0.18, 0.22), 0, h + 0.09, 0)], [C.white, at(box(w + 0.5, 0.1, 0.5), 0, 0.05, 0)], [C.blue, at(box(w, h, 0.04), 0, h / 2, 0)]);
  for (let i = 0; i < 26; i++) { const x = ((i * 0.618) % 1 - 0.5) * (w - 0.14), y = 0.18 + ((i * 0.357) % 1) * (h - 0.34), r = i % 7 ? 0.018 : 0.045;
    for (const s of [-1, 1]) p.push([i % 7 ? C.white : C.gold, at(new THREE.OctahedronGeometry(r), x, y, s * 0.03)]); }
  return build(p, HEADS.ink);
}
// grounds: the town's open lots; floor(x, z): the ground's height there
export function makeSurrealDoors({ grounds, floor, from }) {
  const group = new THREE.Group(), doors = [], lots = grounds(from[0], from[1], DOORS.reach).filter(L => !L.play)   // not on a playground: the door stood in the slide
    .map(L => ({ L, d: Math.hypot(L.x - from[0], L.z - from[1]) })).sort((a, b) => a.d - b.d).map(o => o.L);
  const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z) >= DOORS.apart;
  const used = [];
  for (const A of lots) { if (used.length >= DOORS.pairs * 2) break; if (used.some(u => Math.hypot(u.x - A.x, u.z - A.z) < 60)) continue;
    const B = lots.find(b => far(A, b) && !used.includes(b) && used.every(u => Math.hypot(u.x - b.x, u.z - b.z) >= 60)); if (!B) continue;
    used.push(A, B);
    const pair = [A, B].map(L => { const g = doorMesh(), y = floor(L.x, L.z); g.position.set(L.x, y, L.z); g.rotation.y = L.a || 0; group.add(g);
      return { g, x: L.x, y, z: L.z, a: L.a || 0 }; });
    pair[0].to = pair[1]; pair[1].to = pair[0]; doors.push(...pair);
  }
  let held = null;                                              // the door he just stepped out of: it waits till he is clear
  // at: his position; returns where to put him, or null
  function tick(at) {
    if (held && Math.hypot(at.x - held.x, at.z - held.z) > DOORS.out + 0.3) held = null;
    for (const d of doors) {
      if (d === held || Math.abs(at.y - d.y) > 1.5) continue;
      const dx = at.x - d.x, dz = at.z - d.z, c = Math.cos(d.a), s = Math.sin(d.a), across = dx * c - dz * s, depth = dx * s + dz * c;
      if (Math.abs(across) < DOORS.w / 2 && Math.abs(depth) < DOORS.step) {
        const t = d.to, side = depth >= 0 ? -1 : 1, yaw = t.a + (side > 0 ? 0 : Math.PI);
        held = t; return { x: t.x + Math.sin(t.a) * side * DOORS.out, z: t.z + Math.cos(t.a) * side * DOORS.out, yaw };
      }
    }
    return null;
  }
  return { group, doors, tick };
}

// A painting stood on a roof, facing the street, with what is in it leaning out of the frame.
export const PAINT = { oneIn: 9, w: 3, h: 2.2, lift: 0.5, pop: 5 };
export const PAINTINGS = new Map();   // where each one stands: [x, y, z, facing x, facing z]
export function makePainting(seed, room) {
  const h = (Math.imul(seed >>> 0 || 1, 2654435761) >>> 8);
  if (h % PAINT.oneIn) return null;
  const w = Math.min(PAINT.w, room), tall = w * PAINT.h / PAINT.w, g = new THREE.Group(), p = [];
  const box = (col, bw, bh, x, y, z) => p.push([col, new THREE.BoxGeometry(bw, bh, 0.08).translate(x, y, z)]);
  const sky = [C.blue, C.pink, C.teal, C.violet][(h >>> 4) % 4];
  box(sky, w, tall, 0, PAINT.lift + tall / 2, 0);
  box(C.green, w, tall * 0.2, 0, PAINT.lift + tall * 0.1, 0.02);
  for (const s of [-1, 1]) { box(C.gold, 0.12, tall + 0.24, s * (w / 2 + 0.06), PAINT.lift + tall / 2, 0.04); box(C.gold, w + 0.24, 0.12, 0, PAINT.lift + tall / 2 + s * (tall / 2 + 0.06), 0.04);
    box(C.ink, 0.08, PAINT.lift + 0.2, s * w * 0.35, PAINT.lift / 2, -0.08); }
  for (let i = 0; i < 4; i++) box(C.white, 0.3, 0.1, (((h >>> (i + 3)) % 17) / 16 - 0.5) * (w - 0.5), PAINT.lift + tall * (0.6 + 0.09 * i), 0.05);
  g.add(build(p, HEADS.ink));
  const thing = makeHead(HEAD_KINDS[(h >>> 9) % HEAD_KINDS.length]);
  thing.scale.setScalar(w / PAINT.w * PAINT.pop); thing.position.set(0, PAINT.lift + tall * 0.45, 0.35); g.add(thing);
  return g;
}
