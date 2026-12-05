// Shapes the room-grade assets are made of, on top of parts.js: rods between two points, bent tubes along a path,
// turned (lathe) forms, rounded slabs, glass panes, and the drawn textures (cane weave, marble, chalk). Same frame as
// every kit: metres, origin at the footprint centre on the floor, front +z. Ink follows DESIGN-SYSTEM.md: by part size.
import * as THREE from 'three';
import { geoPart, canvasTex, xform } from '../parts.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GLASS_LAYER, hullGeometry } from '../../look.js';

// ink width by the smallest side of a part (design system table)
export const inkFor = s => (s >= 0.3 ? 0.01 : s >= 0.08 ? 0.006 : s >= 0.02 ? 0.0035 : false);
const V = (p) => (p.isVector3 ? p : new THREE.Vector3(...p));

// a straight rod (cylinder, optionally tapered) from a to b
export function rod(a, b, r0, r1, color, o = {}) {
  const A = V(a), B = V(b), d = B.clone().sub(A), len = d.length();
  const m = geoPart(new THREE.CylinderGeometry(r1 ?? r0, r0, len, o.seg || 10), color, { ink: inkFor(r0 * 2), ...o });
  m.position.copy(A).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return m;
}
// a bent tube through points (smooth curve), capped by small balls at open ends when caps is on
export function tube(points, r, color, o = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map(V), !!o.closed, 'centripetal');
  const n = o.steps || Math.max(12, Math.round(curve.getLength() / 0.02));
  const g = new THREE.TubeGeometry(curve, n, r, o.radial || 8, !!o.closed);
  const m = geoPart(g, color, { ink: inkFor(r * 2), ...o });
  if (o.caps && !o.closed) for (const t of [0, 1]) { const c = geoPart(new THREE.SphereGeometry(r, 8, 6), color, { ...o, ink: false }); c.position.copy(curve.getPoint(t)); m.add(c); }
  m.userData.curve = curve;
  return m;
}
// a turned form: profile [[radius, y], ...] bottom to top, spun around y
export function lathe(profile, color, o = {}) {
  const g = new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(Math.max(0.0005, x), y)), o.seg || 20);
  return geoPart(g, color, { ink: inkFor(Math.max(...profile.map(p => p[0])) * 2), ...o });
}
// a flat slab with rounded corners, t thick, top at y = t (sits on 0)
export function slab(w, d, t, rad, color, o = {}) {
  const s = new THREE.Shape(), x = w / 2, z = d / 2, r = Math.min(rad, x, z);
  s.moveTo(-x + r, -z); s.lineTo(x - r, -z); s.quadraticCurveTo(x, -z, x, -z + r); s.lineTo(x, z - r); s.quadraticCurveTo(x, z, x - r, z);
  s.lineTo(-x + r, z); s.quadraticCurveTo(-x, z, -x, z - r); s.lineTo(-x, -z + r); s.quadraticCurveTo(-x, -z, -x + r, -z);
  const bev = Math.min(t * 0.35, 0.008);
  const g = new THREE.ExtrudeGeometry(s, { depth: t - 2 * bev, bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelSegments: 2, curveSegments: 6 });
  g.rotateX(-Math.PI / 2); g.translate(0, bev, 0);
  // UVs in metres over the top, so a texture map lies flat (u = x / w, v = z / d)
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getZ(i) / d + 0.5);
  return geoPart(g, color, { ink: inkFor(Math.min(w, d)), ...o });
}
// a ring lying flat (torus in the xz plane) at height y
export function ring(R, r, color, o = {}) {
  const m = geoPart(new THREE.TorusGeometry(R, r, o.radial || 8, o.seg || 36, o.arc || Math.PI * 2), color, { ink: inkFor(r * 2), ...o });
  m.rotation.x = Math.PI / 2;
  return m;
}

// glass: a pale tinted pane with two drawn highlight streaks, see-through (GLASS_LAYER: fill pass only, no ink, no
// depth in the ink pass, so outlines behind it still show). The frame around it carries the ink.
const GLASS_TEX = new Map();
function glassTex(tint) {
  if (GLASS_TEX.has(tint)) return GLASS_TEX.get(tint);
  const t = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = tint; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,0.85)';
    for (const [x0, bw] of [[0.18, 0.12], [0.42, 0.04]]) { g.beginPath(); g.moveTo(w * x0, h); g.lineTo(w * (x0 + bw), h); g.lineTo(w * (x0 + bw + 0.35), 0); g.lineTo(w * (x0 + 0.35), 0); g.fill(); }
  }, false);
  GLASS_TEX.set(tint, t); return t;
}
export function glass(w, h, d, { tint = '#CFEFF4', opacity = 0.32 } = {}) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ map: glassTex(tint), transparent: true, opacity, depthWrite: false }));
  m.layers.set(GLASS_LAYER); m.renderOrder = 2;
  return m;
}

// glass of any shape (a lantern, a jar): same look as glass(), the geometry given
export function glassOf(geo, o = {}) { const m = glass(0.01, 0.01, 0.01, o); m.geometry.dispose(); m.geometry = geo; return m; }

// Fuse: many small parts of one colour (slats, spokes, a heap of fruit) built as one mesh, so a detailed asset stays in
// its mesh budget. Each piece is welded on its own, so the ink hull still outlines every piece.
//   const f = fuse(); f.box(w, h, d, [x, y, z], [rx, ry, rz]); f.add(geo, [x, y, z], [rx, ry, rz], [sx, sy, sz]); f.mesh(color, o)
// Ink: each piece's hull is a welded copy of its own shape placed like the piece, never a weld of the merged whole
// (welding a merged pile of fruit or leaves was the slowest step of building a street). Boxes, balls and cylinders
// share one welded unit shape per kind, scaled; other shapes are welded once per distinct shape (hullGeometry's cache).
const UHULL = new Map();
export const unitHull = (k, make) => { let h = UHULL.get(k); if (!h) { const g = make(); h = hullGeometry(g); g.dispose(); UHULL.set(k, h); } return h; };
export const cylHull = (rt, rb, h, seg) => { const m = Math.max(rt, rb) || 1e-4, a = Math.round(rt / m * 20) / 20, b = Math.round(rb / m * 20) / 20; return { g: unitHull(`c${a}|${b}|${seg}`, () => new THREE.CylinderGeometry(a, b, 1, seg)), s: [m, h, m] }; };
export function fuse() {
  const geos = [], hulls = [], o3 = new THREE.Object3D(), S = new THREE.Matrix4();
  const add = (geo, p = [0, 0, 0], rot = [0, 0, 0], sc = [1, 1, 1], hh = null) => {
    o3.position.set(...p); o3.rotation.set(...rot); o3.scale.set(...sc); o3.updateMatrix();
    hulls.push({ g: hh ? hh.g : geo, s: hh ? hh.s : null, m: o3.matrix.clone(), weld: !hh });
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    g.clearGroups(); xform(g, o3.matrix); geos.push(g); return api;
  };
  // a piece already placed by a full matrix (kits that keep their own frame stack), with an optional shared unit hull
  const addM = (geo, M, hh = null) => {
    hulls.push({ g: hh ? hh.g : geo, s: hh ? hh.s : null, m: M.clone(), weld: !hh });
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    g.clearGroups(); xform(g, M); geos.push(g); return api;
  };
  // the merged hull: each piece's welded shape, placed (normals ride the same transform), non-indexed, merged
  const hullGeo = () => {
    const out = [];
    for (const h of hulls) {
      const src = h.weld ? hullGeometry(h.g) : h.g;
      const g = src.index ? src.toNonIndexed() : src.clone();
      for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
      xform(g, h.s ? S.copy(h.m).multiply(new THREE.Matrix4().makeScale(...h.s)) : h.m); out.push(g);
    }
    const m = mergeGeometries(out); out.forEach(x => x.dispose()); return m;
  };
  const api = {
    add, addM,
    box: (w, h, d, p, rot) => add(new THREE.BoxGeometry(w, h, d), p, rot, undefined, { g: unitHull('box', () => new THREE.BoxGeometry(1, 1, 1)), s: [w, h, d] }),
    cyl: (rt, rb, h, p, rot, seg = 10) => add(new THREE.CylinderGeometry(rt, rb, h, seg), p, rot, undefined, cylHull(rt, rb, h, seg)),
    ball: (r, p, sc = [1, 1, 1], seg = 10) => { const sh = Math.max(6, seg * 0.7 | 0); return add(new THREE.SphereGeometry(r, seg, sh), p, [0, 0, 0], sc, { g: unitHull(`b${seg}|${sh}`, () => new THREE.SphereGeometry(1, seg, sh)), s: [r, r, r] }); },
    rod(a, b, r0, r1 = r0, seg = 8) { const A = V(a), B = V(b), d = B.clone().sub(A), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()), e = new THREE.Euler().setFromQuaternion(q), L = d.length(); return add(new THREE.CylinderGeometry(r1, r0, L, seg), A.addScaledVector(d, 0.5).toArray(), [e.x, e.y, e.z], undefined, cylHull(r1, r0, L, seg)); },
    get count() { return geos.length; },
    geometry() { return geos.length ? mergeGeometries(geos) : null; },
    mesh(color, o = {}) { const g = api.geometry(); if (!g) return new THREE.Group(); const ink = { ink: 0.004, ...o }.ink; return geoPart(g, color, { ink: 0.004, ...o }, ink === false ? null : hullGeo); },
  };
  return api;
}

// ---- drawn textures (cached by key)
const TEX = new Map();
const cached = (k, f) => TEX.get(k) || (TEX.set(k, f()), TEX.get(k));
// cane seat: the hexagonal weave seen from above, on a round seat
export const caneTex = (col = '#E9C98A', dark = '#8A5A2E') => cached('cane' + col, () => canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = dark; g.fillRect(0, 0, w, h);
  g.strokeStyle = col; g.lineWidth = 5; g.lineCap = 'round';
  const s = 18;
  for (let k = -h; k < w + h; k += s) {
    g.beginPath(); g.moveTo(k, 0); g.lineTo(k, h); g.stroke();
    g.beginPath(); g.moveTo(k, 0); g.lineTo(k + h * 0.58, h); g.stroke();
    g.beginPath(); g.moveTo(k, 0); g.lineTo(k - h * 0.58, h); g.stroke();
  }
  g.fillStyle = dark; for (let y = s / 2; y < h; y += s) for (let x = (y / s % 2) * s / 2; x < w; x += s) { g.beginPath(); g.arc(x, y, 2.6, 0, 7); g.fill(); }
}, false));
// marble: cream ground, soft grey veins
export const marbleTex = (col = '#F4F0E6') => cached('marble' + col, () => canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = col; g.fillRect(0, 0, w, h);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let v = 0; v < 6; v++) {
    g.strokeStyle = `rgba(90,80,120,${0.12 + rnd() * 0.2})`; g.lineWidth = 0.8 + rnd() * 2.2;
    g.beginPath(); let x = rnd() * w, y = 0; g.moveTo(x, y);
    while (y < h) { x += (rnd() - 0.5) * 40; y += 10 + rnd() * 22; g.lineTo(x, y); }
    g.stroke();
  }
}, false));
// chalkboard: a café menu written in chalk. items [{label, price}], title
export const chalkTex = (title, items, w = 360, h = 480, key = '') => cached('chalk' + title + key + items.map(i => i.label + i.price).join(), () => canvasTex(w, h, (g) => {
  g.fillStyle = '#1E2622'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.05})`; g.fillRect(Math.random() * w, Math.random() * h, 30, 2); }   // old smears
  const hand = '"Marker Felt", "Chalkboard SE", "Comic Sans MS", cursive';
  g.fillStyle = '#F4F0DC'; g.textAlign = 'center'; g.font = `bold ${w * 0.13}px ${hand}`; g.fillText(title, w / 2, h * 0.15);
  g.strokeStyle = '#F4F0DC'; g.lineWidth = 2; g.beginPath(); g.moveTo(w * 0.25, h * 0.19); g.quadraticCurveTo(w * 0.5, h * 0.21, w * 0.75, h * 0.185); g.stroke();
  g.font = `${w * 0.075}px ${hand}`;
  items.forEach((it, i) => {
    const y = h * 0.3 + i * h * 0.1;
    g.textAlign = 'left'; g.fillStyle = '#F4F0DC'; g.fillText(it.label.replace(/^an? /, ''), w * 0.1, y);
    g.textAlign = 'right'; g.fillStyle = '#F6E27A'; g.fillText(String(it.price), w * 0.9, y);
    g.fillStyle = 'rgba(244,240,220,0.35)'; for (let x = w * 0.1 + g.measureText('x').width * 7; x < w * 0.8; x += 9) g.fillRect(x, y - 3, 2, 2);
  });
  // a drawn cup with steam at the bottom
  const cx = w * 0.5, cy = h * 0.88; g.strokeStyle = '#F4F0DC'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(cx - 26, cy - 14); g.lineTo(cx - 20, cy + 14); g.lineTo(cx + 20, cy + 14); g.lineTo(cx + 26, cy - 14); g.closePath(); g.stroke();
  g.beginPath(); g.arc(cx + 30, cy - 2, 8, -1.4, 1.4); g.stroke();
  for (const dx of [-8, 6]) { g.beginPath(); g.moveTo(cx + dx, cy - 20); g.bezierCurveTo(cx + dx - 8, cy - 32, cx + dx + 8, cy - 40, cx + dx, cy - 52); g.stroke(); }
}, false));
// painted lettering on a ground (signs, valances): text centred, in a sign-painter's serif
export const letterTex = (text, ground, ink, w = 512, h = 128, key = '') => cached(`let|${text}|${ground}|${ink}|${w}|${h}|${key}`, () => canvasTex(w, h, (g) => {
  g.fillStyle = ground; g.fillRect(0, 0, w, h);
  g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
  let fs = h * 0.62; g.font = `italic 700 ${fs}px Georgia, "Times New Roman", serif`;
  while (g.measureText(text).width > w * 0.86 && fs > 8) { fs *= 0.92; g.font = `italic 700 ${fs}px Georgia, "Times New Roman", serif`; }
  g.fillText(text, w / 2, h * 0.54);
}, false));
// stripes for fabric (awnings, umbrellas): n stripes across u
export const stripeTex = (a, b, n = 8) => cached(`str|${a}|${b}|${n}`, () => canvasTex(256, 64, (g, w, h) => {
  g.fillStyle = a; g.fillRect(0, 0, w, h); g.fillStyle = b;
  for (let i = 0; i < n; i += 2) g.fillRect(i * w / n, 0, w / n, h);
}));
