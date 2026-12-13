// Plan 23 A2: pad parts at model quality, not blockout. Two shared builders that pads.js parts point at:
//   containerGeo()   a 20 ft ISO box (6.058 x 2.438 x 2.591 m): corrugated side and end walls (trapezoid ribs at
//                    0.278 m pitch, 36 mm deep), corner posts and castings, top and bottom rails, a roof, and a door end
//                    with two leaves, four locking bars each side of the split and their keepers. One geometry, cached;
//                    the colour is the part's material (painted steel, so wear shows bare metal at the edges).
//   compoundWall()   a compound wall run: a plinth band (darker, the rain-splash zone), the plastered body,
//                    pilasters every ~3 m standing proud of both faces, and a precast coping that overhangs and drips.
// Both are centred like a box part (y = their centre). Measures: ISO 668 for the box; wall from common municipal
// compound-wall drawings (230 mm brick, 2.1-2.4 m high, piers at 3 m, 50 mm coping overhang).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { hullGeometry } from '../../look.js';

// the ink hull of a built piece is its outer box, not the welded ribs: rib and leaf faces that meet back to back cancel
// their normals when welded and throw spikes across the frame (plan 23 A2), and a box outline is the silhouette anyway
const HULLS = new Map();
export function boxHull(w, h, d, x = 0, y = 0, z = 0) {
  const k = [w, h, d, x, y, z].map(v => v.toFixed(3)).join(','); let g = HULLS.get(k);
  if (!g) { g = hullGeometry(new THREE.BoxGeometry(1, 1, 1)).clone().scale(w, h, d).translate(x, y, z); g.computeVertexNormals(); HULLS.set(k, g); }
  return g;
}

export const ISO20 = { L: 6.058, W: 2.438, H: 2.591 };
const B = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

// a corrugated panel: the profile runs along `a` ('x' or 'z') from a0 to a1, out of the plane along `n` (the other of x,z,
// sign s = which face), from y0 to y1. Trapezoid ribs: out-flat, slope, in-flat, slope, pitch P, depth D.
// Returns { flat, slope }: the slope faces are split off so they can carry a darker paint (in toon light the 36 mm relief
// alone flattens to one band; the dark slopes are what draws the ribs, like the shadowed flanks in any daylight photo)
function corrugated(axis, a0, a1, face, s, y0, y1, P = 0.278, D = 0.036) {
  // the profile: [fraction of the pitch, 0 = out | 1 = in]; repeated from a0 to a1
  const prof = [[0.32, 0], [0.5, 1], [0.82, 1], [1, 0]], pts = [[a0, face]];
  for (let base = a0; base < a1 - 1e-6; base += P) for (const [f, inn] of prof) { const al = Math.min(a1, base + f * P); if (al > pts.at(-1)[0] + 1e-6) pts.push([al, face - s * D * inn]); }
  const out = { flat: { pos: [], nor: [], uv: [], idx: [] }, slope: { pos: [], nor: [], uv: [], idx: [] } };
  for (let i = 1; i < pts.length; i++) {
    const [p0, q0] = pts[i - 1], [p1, q1] = pts[i], da = p1 - p0, dq = q1 - q0, l = Math.hypot(da, dq) || 1;
    let na = -dq / l, nq = da / l; if (nq * s < 0) { na = -na; nq = -nq; }               // the segment's normal, out of the face
    const T = Math.abs(dq) > 1e-6 ? out.slope : out.flat, { pos, nor, uv, idx } = T;
    const v = pos.length / 3, P3 = (al, ac, y) => axis === 'x' ? [al, y, ac] : [ac, y, al], N3 = axis === 'x' ? [na, 0, nq] : [nq, 0, na];
    for (const [al, ac, y] of [[p0, q0, y0], [p1, q1, y0], [p1, q1, y1], [p0, q0, y1]]) { pos.push(...P3(al, ac, y)); nor.push(...N3); uv.push(al, y); }
    idx.push(v, v + 1, v + 2, v, v + 2, v + 3);
  }
  return { flat: panel(out.flat), slope: panel(out.slope) };
}
function panel({ pos, nor, uv, idx }) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  // wind each quad to face its normal (the toon material culls back faces)
  const p = g.attributes.position.array, n = g.attributes.normal.array, I = g.index.array, A = new THREE.Vector3(), Bv = new THREE.Vector3(), C = new THREE.Vector3();
  for (let t = 0; t < I.length; t += 3) { A.fromArray(p, I[t] * 3); Bv.fromArray(p, I[t + 1] * 3).sub(A); C.fromArray(p, I[t + 2] * 3).sub(A); Bv.cross(C);
    if (Bv.x * n[I[t] * 3] + Bv.y * n[I[t] * 3 + 1] + Bv.z * n[I[t] * 3 + 2] < 0) { const k = I[t + 1]; I[t + 1] = I[t + 2]; I[t + 2] = k; } }
  return g;
}

let CONT = null, CONT_LO = null;
// along x; door end at +x. lo: the far-detail version (frame, flat walls), a third of the triangles
export function containerGeo(lo = false) {
  if (lo ? CONT_LO : CONT) return lo ? CONT_LO : CONT;
  const { L, W, H } = ISO20, hl = L / 2, hw = W / 2, hh = H / 2, post = 0.16, rail = 0.13, gs = [], sl = [];
  const wall = c => { gs.push(c.flat); sl.push(c.slope); };
  // the shell behind the walls (no see-through between ribs), then the walls
  gs.push(B(L - 0.06, H - 0.1, W - 0.14, 0, 0, 0));
  if (!lo) {
    for (const s of [1, -1]) wall(corrugated('x', -hl + post, hl - post, s * (hw - 0.03), s, -hh + 0.16, hh - 0.12));   // the long sides
    wall(corrugated('z', -hw + post, hw - post, -(hl - 0.03), -1, -hh + 0.16, hh - 0.12, 0.278, 0.03));                 // the blind end
    // the door end: two leaves (a 12 mm gap at the split), three shallow horizontal ribs, four locking bars and keepers
    for (const s of [1, -1]) gs.push(B(0.03, H - 0.3, hw - post - 0.012, hl - 0.04, 0, s * (hw - post + 0.012) / 2 * 1 + s * 0.006));
    for (const y of [-0.75, 0, 0.75]) gs.push(B(0.025, 0.06, W - 2 * post - 0.04, hl - 0.02, y, 0));
    for (const z of [-0.88, -0.32, 0.32, 0.88]) {
      gs.push(B(0.034, H - 0.24, 0.034, hl + 0.025, 0, z));                                       // the bar
      for (const y of [-hh + 0.2, hh - 0.2]) gs.push(B(0.05, 0.08, 0.07, hl + 0.02, y, z));     // keepers top and bottom
      gs.push(B(0.06, 0.05, 0.18, hl + 0.04, -0.15, z + (z > 0 ? -0.08 : 0.08)));                // the handle
    }
    // corner castings: 178 x 118 x 162 mm, proud of the frame
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) gs.push(B(0.178, 0.118, 0.162, x * (hl - 0.085), y * (hh - 0.055), z * (hw - 0.077)));
    // forklift pockets on the bottom side rails
    for (const s of [1, -1]) for (const x of [-1.03, 1.03]) gs.push(B(0.36, 0.11, 0.02, x, -hh + 0.1, s * (hw + 0.005)));
  }
  for (const x of [-1, 1]) for (const z of [-1, 1]) gs.push(B(post, H, post, x * (hl - post / 2), 0, z * (hw - post / 2)));          // corner posts
  for (const s of [1, -1]) { gs.push(B(L, rail, 0.1, 0, hh - rail / 2, s * (hw - 0.05))); gs.push(B(L, 0.17, 0.12, 0, -hh + 0.085, s * (hw - 0.06))); }   // side rails
  for (const s of [1, -1]) { gs.push(B(0.1, rail, W, s * (hl - 0.05), hh - rail / 2, 0)); gs.push(B(0.12, 0.2, W, s * (hl - 0.06), -hh + 0.1, 0)); }   // end rails (the door header and sill)
  gs.push(B(L - 0.2, 0.03, W - 0.2, 0, hh - 0.03, 0));                                             // the roof sheet, a hair below the rails
  const g = mergeGeometries(gs, false); g.computeBoundingBox(); g.computeBoundingSphere();
  g.userData.slopes = sl.length ? mergeGeometries(sl, false) : null;      // the rib flanks: painted a shade darker (towngen)
  if (lo) CONT_LO = g; else CONT = g;
  return g;
}

// a compound wall run of length len along x, thickness t, height h (to the top of the coping), centred on its middle.
// Three geometries for three finishes: body (plastered piers and panels), plinth (the splash band), coping (precast caps)
export function compoundWallGeo(len, h, t = 0.23) {
  const body = [], plinth = [], coping = [], cop = 0.1, pl = 0.45, pier = 0.34, proud = 0.05, n = Math.max(1, Math.round(len / 3.05));
  body.push(B(len, h - cop - pl, t, 0, (pl - cop) / 2, 0));
  plinth.push(B(len, pl, t + 0.04, 0, -h / 2 + pl / 2, 0));
  coping.push(B(len + 0.02, cop, t + 0.1, 0, h / 2 - cop / 2, 0));                                 // 50 mm over each face
  for (let k = 0; k <= n; k++) { const x = -len / 2 + k * len / n, w = k === 0 || k === n ? pier * 0.5 : pier, xc = k === 0 ? x + w / 2 : k === n ? x - w / 2 : x;
    body.push(B(w, h - pl + 0.08, t + 2 * proud, xc, pl / 2 + 0.04, 0));                            // the pier, proud of both faces
    plinth.push(B(w + 0.02, pl, t + 2 * proud + 0.03, xc, -h / 2 + pl / 2, 0));
    coping.push(B(w + 0.06, 0.07, t + 2 * proud + 0.06, xc, h / 2 + 0.115, 0)); }                   // its cap
  const m = gs => { const g = mergeGeometries(gs, false); g.computeBoundingBox(); g.computeBoundingSphere(); return g; };
  return { body: m(body), plinth: m(plinth), coping: m(coping) };
}
// the plinth band's colour: the wall colour darkened and greyed (rain splash and dirt)
export function plinthCol(hex) {
  const c = new THREE.Color(hex), hsl = {}; c.getHSL(hsl); c.setHSL(hsl.h, hsl.s * 0.6, hsl.l * 0.72); return '#' + c.getHexString();
}
// the rib flanks' colour: the paint in its own shadow, a step darker than the toon's shade band so the ribs draw in sun and shade
export function ribCol(hex) {
  const c = new THREE.Color(hex), hsl = {}; c.getHSL(hsl); c.setHSL(hsl.h, Math.min(1, hsl.s * 1.05), hsl.l * 0.62); return '#' + c.getHexString();
}

// a steel railing run of length len along x, height h, centred: square posts at ~2.4 m, a top and a bottom rail, flat bars
// at 0.12 m (a child's head does not pass: the common municipal grille). A gate leaf (gate: true) adds a mid rail and a
// diagonal brace, as a hung leaf has
const RAILS = new Map();
export function railGeo(len, h, gate = false) {
  const k = `${len.toFixed(2)},${h.toFixed(2)},${gate}`; if (RAILS.has(k)) return RAILS.get(k);
  const gs = [], n = Math.max(1, Math.round(len / 2.4)), bars = Math.max(2, Math.floor(len / 0.12));
  for (let i = 0; i <= n; i++) gs.push(B(0.05, h, 0.05, -len / 2 + i * len / n, 0, 0));
  gs.push(B(len, 0.04, 0.04, 0, h / 2 - 0.02, 0), B(len, 0.04, 0.04, 0, -h / 2 + 0.06, 0));
  for (let i = 1; i < bars; i++) gs.push(B(0.016, h - 0.1, 0.016, -len / 2 + i * len / bars, 0.02, 0));
  if (gate) { gs.push(B(len, 0.04, 0.04, 0, 0, 0)); const d = Math.hypot(len, h * 0.9), br = B(d, 0.035, 0.035, 0, 0, 0); br.rotateZ(Math.atan2(h * 0.9, len)); gs.push(br); }
  const g = mergeGeometries(gs, false); g.computeBoundingBox(); g.computeBoundingSphere(); g._stable = true; RAILS.set(k, g); return g;   // shared and never edited: its ink hull is welded once
}
