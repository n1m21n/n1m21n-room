// Furniture kits. Each kit = fixed parts + rules; the seed picks size (inside the ranges), style variant and colours
// (from the room's scheme). Contract for every kit:
//   size: { w, d, h } ranges in metres (footprint width along the wall, depth out from it, height)
//   place: 'wall' (back to a wall) | 'free' (stands in the room, anchored to another item or the centre)
//        | 'corner' | 'hang' (on a wall, off the floor: y = at) | 'run' (kitchen counter run, length from the layout)
//   clear: free floor kept in front (metres) so it can be used / walked to
//   tall: true if it would block a window
//   use: points people use, in item space: { kind: 'sit'|'lie'|'stand'|'open'|'wash'|'cook'|'watch', x, z, face }
//   make(r, s, c) -> THREE.Group, origin = footprint centre on the floor, back at z = -s.d/2, front facing +z
import * as THREE from 'three'; import { MAT_IDS } from '../materials.js';
import { box, cyl, ball, capsule, torus, at, flatPic, canvasTex, tmat } from '../parts.js';
import { PAL } from '../../textures.js';
import { rng } from '../seed.js';
import { toon, addInk } from '../../look.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const W = { ink: 0.008 }, F = { ink: 0.006 };
const wood = (c, axis = 'x') => ({ ...W, mat: 'wood', matAxis: axis });
const paint = (axis = 'y') => ({ ...W, mat: 'paint', matAxis: axis });
const fab = { ...W, mat: 'fabric' }, met = (axis = 'y') => ({ ...F, mat: 'metal', matAxis: axis }), plas = { ...F, mat: 'plastic' }, glaze = { ...F, mat: 'glaze' };

// legs under a rectangle top: 4 posts inset
export function legs(g, w, d, h, col, r, style = r.pick(['post', 'taper', 'metal'])) {
  const ins = 0.05;
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const lx = x * (w / 2 - ins), lz = z * (d / 2 - ins);
    if (style === 'taper') g.add(at(cyl(0.018, 0.026, h, col, wood(col, 'y'), 8), lx, h / 2, lz));
    else if (style === 'metal') g.add(at(cyl(0.012, 0.012, h, PAL.ink, { ink: false, mat: 'metal', matAxis: 'y' }, 6), lx, h / 2, lz));
    else g.add(at(box(0.045, h, 0.045, col, wood(col, 'y')), lx, h / 2, lz));
  }
}
export const handle = (col = PAL.ink) => box(0.1, 0.018, 0.02, col, { ink: 0.003, mat: 'metal', matAxis: 'x' });
const knob = (col = PAL.ink) => ball(0.016, col, { mat: 'metal', ink: 0.003 });
const rot = (o, ax, a) => { o.rotation[ax] = a; return o; };

// a stack of book spines along x, seeded colours and heights
function books(g, len, y, z, r, c, depth = 0.18) {
  let x = -len / 2;
  while (x < len / 2 - 0.03) {
    const t = r.range(0.02, 0.05), h = r.range(0.17, 0.27);
    if (r.chance(0.08)) { x += r.range(0.04, 0.1); continue; }                    // a gap
    const col = r.pick([c.accent, c.accent2, c.fabric, c.fabric2, PAL.white, PAL.ink, PAL.spiral, PAL.teal]);
    const b = box(t, h, depth * r.range(0.8, 1), col, { mat: 'paper', ink: 0.003 });
    b.position.set(x + t / 2, y + h / 2, z); if (r.chance(0.07)) b.rotation.z = 0.25;
    g.add(b); x += t + 0.002;
  }
}

// riso abstract art for frames: shapes in the scheme's inks (Infinite Field renders can replace these, same slot)
export function artTex(r, c, w = 256, h = 320) {
  return canvasTex(w, h, (g) => {
    g.fillStyle = r.pick([PAL.paper, PAL.white, c.wall2, PAL.deep]); g.fillRect(0, 0, w, h);
    const kind = r.pick(['circles', 'bands', 'spiral', 'blobs', 'grid']);
    const cols = [c.accent, c.accent2, c.fabric, PAL.spiral, PAL.blue, PAL.mag];
    if (kind === 'circles') for (let i = 0; i < 5; i++) { g.fillStyle = r.pick(cols); g.globalAlpha = 0.85; g.beginPath(); g.arc(r.f() * w, r.f() * h, r.range(20, 90), 0, 7); g.fill(); }
    if (kind === 'bands') for (let i = 0; i < 6; i++) { g.fillStyle = r.pick(cols); g.fillRect(0, i * h / 6 + r.range(0, 10), w, r.range(10, h / 6)); }
    if (kind === 'spiral') { g.strokeStyle = r.pick(cols); g.lineWidth = 9; g.beginPath(); for (let t = 0; t < 1; t += 0.005) { const a = t * 25, rr = t * w * 0.45; g.lineTo(w / 2 + Math.cos(a) * rr, h / 2 + Math.sin(a) * rr); } g.stroke(); }
    if (kind === 'blobs') for (let i = 0; i < 4; i++) { g.fillStyle = r.pick(cols); g.beginPath(); g.ellipse(r.f() * w, r.f() * h, r.range(30, 80), r.range(20, 60), r.f() * 3, 0, 7); g.fill(); }
    if (kind === 'grid') for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) if (r.chance(0.5)) { g.fillStyle = r.pick(cols); g.fillRect(i * w / 4 + 6, j * h / 5 + 6, w / 4 - 12, h / 5 - 12); }
    g.globalAlpha = 1;
  }, false);
}

// a quilt / bedsheet print: waves (his bed), checks, stripes, block-print buttis, plain border. One texture per look
const QUILTS = new Map();
export function quiltTex(r, c) {
  const kind = r.pick(['waves', 'checks', 'stripes', 'butti', 'border']), a = r.pick([c.fabric, c.fabric2, c.accent, c.wall2, PAL.mag, PAL.blue]), b = r.pick([PAL.spiral, PAL.white, c.accent2, PAL.cream, PAL.orange]);
  const key = `${kind}|${a}|${b}`; if (QUILTS.has(key)) return QUILTS.get(key);
  const t = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = a; g.fillRect(0, 0, w, h); g.fillStyle = b; g.strokeStyle = b;
    if (kind === 'waves') { g.lineWidth = 10; for (let i = -h; i < w + h; i += 36) { g.beginPath(); g.moveTo(i, 0); g.quadraticCurveTo(i + 30, h / 2, i - 10, h); g.stroke(); } }
    if (kind === 'checks') { g.globalAlpha = 0.55; for (let i = 0; i < w; i += 64) { g.fillRect(i, 0, 22, h); g.fillRect(0, i, w, 22); } g.globalAlpha = 1; }
    if (kind === 'stripes') for (let i = 0; i < w; i += 32) g.fillRect(i, 0, 10, h);
    if (kind === 'butti') for (let y = 16; y < h; y += 42) for (let x = (y / 42 % 2) * 21 + 10; x < w; x += 42) { g.beginPath(); g.ellipse(x, y, 7, 11, 0.5, 0, 7); g.fill(); }
    if (kind === 'border') { g.lineWidth = 14; g.strokeRect(14, 14, w - 28, h - 28); g.lineWidth = 4; g.strokeRect(34, 34, w - 68, h - 68); }
  });
  QUILTS.set(key, t); return t;
}
// one clock dial for every clock: a white disc with twelve ticks (transparent outside)
let DIAL = null;
const clockFace = () => DIAL ||= canvasTex(128, 128, (g, w) => {
  g.fillStyle = PAL.white; g.beginPath(); g.arc(64, 64, 63, 0, 7); g.fill(); g.fillStyle = PAL.ink;
  for (let i = 0; i < 12; i++) { g.save(); g.translate(64, 64); g.rotate(i / 12 * 6.283); g.fillRect(-2.5, -56, 5, i % 3 ? 8 : 15); g.restore(); }
}, false);
// a pair of slippers (sandals) on the floor, toes along +z
function slippers(g, x, z, ry, col) {
  const p = new THREE.Group();
  for (const sx of [-1, 1]) { p.add(at(box(0.09, 0.02, 0.25, col, { ...F, mat: 'rubber' }), sx * 0.06, 0.01, sx * 0.02)); p.add(at(box(0.08, 0.025, 0.03, PAL.ink, { ink: 0.002, mat: 'rubber' }), sx * 0.06, 0.03, sx * 0.02 + 0.04)); }
  g.add(at(p, x, 0, z, ry));
}

// steel almirah: grey steel, two doors, a long handle and a lock, a ridge on top
export const STEEL = '#A9AEBE';
export function almirah(r, s, c) {
  const g = new THREE.Group(), col = r.pick([STEEL, STEEL, '#8FA39A', '#B9A98E']), m = met('y'), w = Math.min(s.w, 1.0), h = Math.min(s.h, 1.95);
  g.add(at(box(w, h - 0.08, s.d, col, m), 0, (h - 0.08) / 2 + 0.08, 0));
  for (const x of [-1, 1]) g.add(at(box(0.04, 0.08, 0.04, PAL.ink, met()), x * (w / 2 - 0.05), 0.04, 0));
  g.add(at(box(w + 0.02, 0.03, s.d + 0.02, col, m), 0, h + 0.015, 0));
  g.add(at(box(0.01, h - 0.2, 0.01, PAL.ink, { mat: 'metal', ink: false }), 0, h / 2 + 0.05, s.d / 2 + 0.002));
  for (const x of [-1, 1]) for (let i = 0; i < 3; i++) g.add(at(box(w * 0.3, 0.008, 0.008, '#8A8FA0', { mat: 'metal', ink: false }), x * w * 0.25, h * (0.3 + i * 0.03), s.d / 2 + 0.003));   // vents
  g.add(at(box(0.025, 0.3, 0.03, '#D8DCE6', { mat: 'metal', ink: 0.003 }), 0.06, h * 0.55, s.d / 2 + 0.02));
  g.add(at(box(0.04, 0.05, 0.02, '#E8C66A', { mat: 'metal', ink: 0.003 }), 0.06, h * 0.45, s.d / 2 + 0.015));   // the lock
  if (r.chance(0.5)) g.add(at(box(0.45, 0.25, 0.4, r.pick([c.accent, PAL.blue, '#8C5A3C']), { ...F, mat: 'plastic' }), r.jitter(0.15), h + 0.155, 0));   // a suitcase on top
  return g;
}
// his desk lamp: weighted base, two-part arm, cone shade tipped down toward +x
function armLamp(col) {
  const dl = new THREE.Group();
  dl.add(at(cyl(0.065, 0.075, 0.025, col, met(), 20), 0, 0.0125, 0));
  const a1 = box(0.018, 0.24, 0.018, PAL.ink, { ink: false, mat: 'metal', matAxis: 'y' }); a1.position.set(0.03, 0.135, 0); a1.rotation.z = -0.25; dl.add(a1);
  const a2 = box(0.018, 0.2, 0.018, PAL.ink, { ink: false, mat: 'metal', matAxis: 'y' }); a2.position.set(-0.03, 0.31, 0); a2.rotation.z = 0.9; dl.add(a2);
  const sh = cyl(0.025, 0.075, 0.1, col, { ...F, mat: 'metal' }, 18); sh.position.set(-0.13, 0.33, 0); sh.rotation.z = 0.7; dl.add(sh);
  return dl;
}
// his succulent: a clay pot and a rosette of fat leaves
function succulent(r) {
  const g = new THREE.Group();
  g.add(at(cyl(0.05, 0.04, 0.07, r.pick([PAL.orange, PAL.white, '#C8553D']), { ...F, mat: 'clay' }, 14), 0, 0.035, 0));
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, lf = ball(0.03, i % 2 ? PAL.green : '#5FBF7A', { ink: 0.004, mat: 'leaf' }, 1, 0.4, 0.55); lf.position.set(Math.cos(a) * 0.028, 0.08 + (i % 2) * 0.008, Math.sin(a) * 0.028); lf.rotation.set(0, -a, 0.45); g.add(lf); }
  return g;
}
// ceiling fan: origin at the ceiling, it hangs down. Built by the room shell (not planned: nothing stands up there)
const FAN_MAT = {}, FAN_SPIN = 6;   // rad/s: a fan on its lower settings, slow enough that the blades still read at 30 frames a second
export function ceilingFan(r, c, drop = 0.4) {
  const g = new THREE.Group(), col = r.pick([PAL.white, PAL.white, '#8C5A3C', STEEL, c.accent2]), m = { ...F, mat: 'metal' };
  g.add(at(cyl(0.06, 0.06, 0.05, col, m, 14), 0, -0.025, 0));
  g.add(at(cyl(0.012, 0.012, drop, col, met(), 8), 0, -drop / 2, 0));
  g.add(at(cyl(0.11, 0.09, 0.09, col, m, 18), 0, -drop - 0.03, 0));
  // the three blades: one mesh in a material of its own, so a bake keeps it apart and the inside can turn it
  // (interiors.js spins userData.spin rad/s; userData.detail: drawn while the camera is in or near the room)
  const parts = [];
  for (let i = 0; i < 3; i++) { const b = new THREE.BoxGeometry(0.55, 0.012, 0.11); b.rotateX(0.08); b.rotateY(i * 2.094); b.translate(Math.cos(i * 2.094) * 0.38, -drop - 0.05, -Math.sin(i * 2.094) * 0.38); parts.push(b.toNonIndexed()); b.dispose(); }
  const blades = new THREE.Mesh(mergeGeometries(parts), FAN_MAT[col] ||= toon(col, { mat: 'metal' })); parts.forEach(q => q.dispose());
  addInk(blades, 0.004); blades.rotation.y = r.f() * 2; blades.userData.phys = 'none';
  blades.userData.spin = FAN_SPIN * (0.85 + 0.3 * r.f());
  g.add(blades); g.userData.blades = blades;
  return g;
}

export const FURN = {
  // ------------------------------------------------------------------ every room: light, time
  tube_light: {
    size: { w: [0.65, 1.25], d: 0.07, h: 0.06 }, place: 'hang', at: [2.2, 2.3], clear: 0,
    make(r, s, c) {
      const g = new THREE.Group();
      g.add(at(box(s.w, 0.035, 0.05, PAL.white, plas), 0, 0.03, -0.005));
      g.add(rot(at(cyl(0.016, 0.016, s.w - 0.08, '#F2F7FA', { ink: 0.003, mat: 'glaze' }, 10), 0, 0.02, 0.025), 'z', Math.PI / 2));
      g.userData.lamp = 'tube';                                             // a night interior can light it
      return g;
    },
  },
  wall_clock: {
    size: { w: [0.26, 0.36], d: 0.04, h: [0.26, 0.36] }, place: 'hang', at: [1.9, 2.15], clear: 0,
    make(r, s, c) {
      const g = new THREE.Group(), R = s.w / 2, rim = r.pick([PAL.ink, c.accent, PAL.white, c.wood]);
      g.add(rot(at(cyl(R, R, 0.035, rim, { ...F, mat: 'plastic' }, 28), 0, R, 0), 'x', Math.PI / 2));
      const face = new THREE.Mesh(new THREE.CircleGeometry(R * 0.86, 28), tmat('#ffffff', { map: clockFace(), unlit: true })); face.position.set(0, R, 0.019); g.add(face);
      const hh = r.f() * 6.283, mm = r.f() * 6.283;
      for (const [a, l, t] of [[hh, 0.5, 0.012], [mm, 0.72, 0.008]]) { const hand = box(t, R * l, 0.003, PAL.ink, { ink: false, mat: 'metal' }); hand.geometry.translate(0, R * l / 2, 0); hand.position.set(0, R, 0.026); hand.rotation.z = -a; g.add(hand); }
      return g;
    },
  },
  calendar: {
    size: { w: [0.3, 0.38], d: 0.01, h: [0.45, 0.55] }, place: 'hang', at: [1.4, 1.65], clear: 0,
    make(r, s, c) {
      const pic = r.pick([PAL.blue, PAL.orange, c.accent, PAL.mag, PAL.teal]);
      const tex = canvasTex(128, 192, (g, w, h) => {
        g.fillStyle = PAL.white; g.fillRect(0, 0, w, h);
        g.fillStyle = pic; g.fillRect(6, 6, w - 12, h * 0.48);                                 // the picture (a god, a mountain, a brand)
        g.fillStyle = r.pick([PAL.spiral, PAL.white, PAL.cream]); g.beginPath(); g.arc(w / 2, h * 0.27, 22, 0, 7); g.fill();
        g.fillStyle = PAL.red; g.fillRect(6, h * 0.52, w - 12, 12);
        g.fillStyle = PAL.ink; for (let i = 0; i < 35; i++) g.fillRect(10 + (i % 7) * 16, h * 0.62 + Math.floor(i / 7) * 13, 9, 6);
      }, false);
      const g = new THREE.Group(), p = flatPic(s.w, s.h, tex); p.position.set(0, s.h / 2, 0.004); g.add(p);
      g.add(at(box(0.012, 0.012, 0.012, PAL.ink, { ink: false, mat: 'metal' }), 0, s.h + 0.01, 0));
      return g;
    },
  },
  // ------------------------------------------------------------------ kitchen extras
  steel_rack: {
    size: { w: [0.6, 1.0], d: 0.26, h: 0.55 }, place: 'hang', at: [1.55, 1.6], clear: 0,
    make(r, s, c) {
      const g = new THREE.Group(), m = { ink: 0.003, mat: 'metal' }, st = '#C9CCD6';
      for (const y of [0, 0.3]) { g.add(at(box(s.w, 0.015, s.d, st, met('x')), 0, y, 0)); g.add(at(box(s.w, 0.06, 0.008, st, met('x')), 0, y + 0.04, s.d / 2)); }
      for (const x of [-1, 1]) g.add(at(box(0.015, 0.45, s.d, st, met()), x * s.w / 2, 0.2, 0));
      let x = -s.w / 2 + 0.06;                                                     // plates standing on the bottom shelf
      while (x < -s.w / 2 + s.w * 0.45) { g.add(rot(at(cyl(0.11, 0.11, 0.012, st, m, 20), x, 0.12, 0.02), 'z', Math.PI / 2)); x += 0.025; }
      for (let i = 0; i < r.int(2, 4); i++) g.add(at(cyl(0.035, 0.03, 0.11, st, m, 12), s.w * 0.1 + i * 0.09, 0.07, 0));   // tumblers
      for (let i = 0; i < r.int(3, 6); i++) g.add(at(cyl(0.04, 0.04, r.range(0.1, 0.16), r.pick([st, PAL.white, '#E8C66A', PAL.red]), r.chance(0.5) ? m : glaze, 12), -s.w / 2 + 0.08 + i * 0.11, 0.37, r.jitter(0.03)));   // dabbas
      return g;
    },
  },
  water_filter: {
    size: { w: 0.3, d: 0.22, h: 0.48 }, place: 'hang', at: [1.25, 1.35], clear: 0,
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick([PAL.white, PAL.white, '#7FA6FF', PAL.ink]);
      g.add(at(box(s.w, s.h, s.d, col, plas), 0, s.h / 2, 0));
      g.add(at(box(s.w * 0.7, s.h * 0.35, 0.01, r.pick([PAL.blue, '#9AD6FA', PAL.teal]), { mat: 'glass', ink: 0.003 }), 0, s.h * 0.62, s.d / 2 + 0.004));
      g.add(at(ball(0.012, PAL.teal, { ink: false, unlit: true }), s.w * 0.3, s.h * 0.2, s.d / 2 + 0.005));
      g.add(at(box(0.03, 0.03, 0.07, PAL.ink, plas), 0, 0.04, s.d / 2 + 0.03));
      return g;
    },
  },
  // ------------------------------------------------------------------ bathroom extras
  bucket: {
    size: { w: 0.5, d: 0.4, h: 0.4 }, place: 'wall', clear: 0.3,
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick([PAL.red, PAL.blue, '#7FA6FF', PAL.teal, PAL.orange, PAL.mag]), po = { ...F, mat: 'plastic' };
      g.add(at(cyl(0.16, 0.13, 0.34, col, po, 20), -0.06, 0.17, 0.02));
      g.add(at(cyl(0.15, 0.15, 0.01, '#9AD6FA', { mat: 'water', ink: false }, 20), -0.06, 0.3, 0.02));
      g.add(rot(at(torus(0.16, 0.006, PAL.ink, { ink: false, mat: 'metal' }, Math.PI), -0.06, 0.34, 0.02), 'x', r.range(-0.4, 0.4)));
      const mc = r.pick([PAL.red, PAL.blue, PAL.white, PAL.spiral, PAL.teal]);                  // the mug
      g.add(at(cyl(0.05, 0.045, 0.11, mc, po, 14), 0.17, 0.055, 0.08));
      g.add(rot(at(torus(0.03, 0.007, mc, { ink: 0.002, mat: 'plastic' }, Math.PI), 0.225, 0.06, 0.08), 'z', -Math.PI / 2));
      if (r.chance(0.6)) g.add(at(box(0.18, 0.03, 0.1, PAL.white, glaze), 0.15, 0.015, -0.1));   // a low stool / patla
      const tap = new THREE.Group(); tap.userData.onWall = true; g.add(tap);                    // the low wall tap it fills from
      tap.add(at(box(0.03, 0.03, 0.1, c.metal, met('z')), -0.06, 0.6, -s.d / 2 + 0.05)); tap.add(at(cyl(0.012, 0.012, 0.05, c.metal, met(), 8), -0.06, 0.57, -s.d / 2 + 0.1));
      return g;
    },
  },
  geyser: {
    size: { w: [0.35, 0.45], d: 0.3, h: [0.45, 0.6] }, place: 'hang', at: [1.75, 1.95], clear: 0,
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick([PAL.white, PAL.white, PAL.cream]);
      g.add(at(cyl(s.w / 2, s.w / 2, s.h, col, plas, 20), 0, s.h / 2, 0));
      g.add(at(ball(s.w / 2, col, plas, 1, 0.25, 1), 0, s.h, 0));
      g.add(at(box(0.1, 0.04, 0.01, PAL.ink, { ink: false, mat: 'plastic' }), 0, s.h * 0.6, s.w / 2 + 0.003));
      g.add(at(ball(0.01, PAL.red, { ink: false, unlit: true }), 0.03, s.h * 0.6, s.w / 2 + 0.01));
      for (const x of [-0.06, 0.06]) g.add(at(cyl(0.01, 0.01, 0.3, c.metal, met(), 6), x, -0.13, 0));
      return g;
    },
  },
  // ------------------------------------------------------------------ bedroom
  bed: {
    size: { w: [0.95, 1.85], d: [1.95, 2.1], h: [0.42, 0.55] }, place: 'wall', clear: 0.6, sideClear: 0.45,
    use: s => [{ kind: 'lie', x: 0, z: 0.1, face: 0 }],
    make(r, s, c) {
      const g = new THREE.Group(), fh = s.h - 0.2, col = r.chance(0.6) ? c.wood : c.accent2, o = r.chance(0.6) ? wood(col, 'z') : paint('z');
      g.add(at(box(s.w, fh, s.d, col, o), 0, fh / 2 + 0.06, 0));
      legs(g, s.w, s.d, 0.08, col, r, 'post');
      g.add(at(box(s.w - 0.06, 0.18, s.d - 0.06, PAL.white, fab), 0, fh + 0.06 + 0.09, 0));               // mattress
      const dz = s.d * r.range(0.6, 0.72), duv = r.pick([c.fabric, c.fabric2, c.accent, PAL.white, c.wall2]);
      const qo = r.chance(0.75) ? { ...fab, map: quiltTex(r.child('quilt'), c) } : fab, qc = qo.map ? '#ffffff' : duv;
      g.add(at(box(s.w + 0.04, 0.07, dz, qc, qo), 0, s.h + 0.02, s.d / 2 - dz / 2 + 0.02));                // duvet
      g.add(at(box(s.w + 0.05, 0.25, 0.03, qc, qo), 0, s.h - 0.1, s.d / 2 + 0.03));                         // its fall at the foot
      if (r.chance(0.4)) g.add(at(box(s.w * 0.6, 0.09, 0.32, r.pick([c.accent2, PAL.cream, c.fabric2]), fab), r.jitter(0.1), s.h + 0.1, s.d / 2 - 0.28, r.jitter(0.08)));   // folded blanket
      if (r.chance(0.6)) slippers(g, r.pick([-1, 1]) * (s.w / 2 + 0.2), s.d * 0.15, r.jitter(0.6), r.pick([PAL.blue, PAL.ink, PAL.red, '#8C5A3C']));
      const np = s.w > 1.3 ? 2 : 1;
      for (let i = 0; i < np; i++) g.add(at(ball(0.3, r.pick([PAL.white, c.fabric2, c.wall2]), fab, s.w / np / 0.75, 0.32, 0.55), (i - (np - 1) / 2) * s.w / np, s.h + 0.06, -s.d / 2 + 0.28));
      const hb = r.pick(['panel', 'slats', 'soft', 'none']), hh = r.range(0.9, 1.25);
      if (hb === 'panel') g.add(at(box(s.w + 0.04, hh, 0.06, col, o), 0, hh / 2, -s.d / 2 - 0.02));
      if (hb === 'soft') g.add(at(box(s.w + 0.1, hh, 0.12, c.fabric2, fab), 0, hh / 2, -s.d / 2 + 0.01));
      if (hb === 'slats') for (let x = -s.w / 2; x <= s.w / 2 + 0.01; x += s.w / 6) g.add(at(box(0.05, hh, 0.04, col, o), x, hh / 2, -s.d / 2));
      return g;
    },
  },
  nightstand: {
    size: { w: [0.4, 0.55], d: [0.35, 0.45], h: [0.45, 0.6] }, place: 'wall', clear: 0.2,
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick([c.wood, c.accent2, PAL.white]);
      g.add(at(box(s.w, s.h - 0.08, s.d, col, wood(col)), 0, (s.h - 0.08) / 2 + 0.08, 0)); legs(g, s.w, s.d, 0.08, col, r);
      g.add(at(handle(), 0, s.h - 0.13, s.d / 2 + 0.01));
      if (r.chance(0.75)) {                                                     // bedside lamp
        g.add(at(cyl(0.05, 0.07, 0.04, c.accent, glaze, 14), -s.w * 0.15, s.h + 0.02, -0.04));
        g.add(at(cyl(0.01, 0.01, 0.22, PAL.ink, { mat: 'metal', ink: false }, 6), -s.w * 0.15, s.h + 0.15, -0.04));
        g.add(at(cyl(0.07, 0.12, 0.15, r.pick([PAL.cream, PAL.white, c.accent2]), fab, 16), -s.w * 0.15, s.h + 0.3, -0.04));
      }
      if (r.chance(0.5)) g.add(at(box(0.14, 0.03, 0.2, r.pick([c.accent, PAL.blue, PAL.red]), { mat: 'paper', ink: 0.003 }), s.w * 0.18, s.h + 0.015, 0.03, 0.3));
      return g;
    },
  },
  wardrobe: {
    size: { w: [0.9, 2.0], d: [0.55, 0.62], h: [1.9, 2.2] }, place: 'wall', clear: 0.75, tall: true,
    use: s => [{ kind: 'open', x: 0, z: s.d / 2 + 0.45, face: Math.PI }],
    make(r, s, c) {
      if (r.chance(0.35)) return almirah(r, s, c);
      const g = new THREE.Group(), col = r.pick([c.wood, PAL.white, c.wall2, c.accent2]), o = col === c.wood ? wood(col, 'y') : paint('y');
      g.add(at(box(s.w, s.h - 0.06, s.d, col, o), 0, (s.h - 0.06) / 2 + 0.06, 0));
      g.add(at(box(s.w - 0.04, 0.06, s.d - 0.04, PAL.ink, { mat: 'wood', ink: false }), 0, 0.03, 0));
      const n = s.w > 1.4 ? 3 : 2, dw = s.w / n, mirror = r.chance(0.4) ? r.int(0, n - 1) : -1;
      for (let i = 0; i < n; i++) {
        const x = -s.w / 2 + dw * (i + 0.5);
        g.add(at(box(0.012, s.h - 0.16, 0.01, PAL.ink, { mat: 'metal', ink: false }), x + dw / 2, s.h / 2 + 0.03, s.d / 2 + 0.002));
        if (i === mirror) g.add(at(box(dw * 0.7, s.h * 0.62, 0.01, '#CFE3F7', { mat: 'glass', ink: 0.004 }), x, s.h * 0.55, s.d / 2 + 0.006));
        const hx = x + (i % 2 ? -1 : 1) * dw * 0.38; g.add(at(box(0.02, 0.22, 0.03, PAL.ink, { ink: 0.003, mat: 'metal' }), hx, s.h * 0.52, s.d / 2 + 0.02));
      }
      return g;
    },
  },
  dresser: {
    size: { w: [0.8, 1.3], d: [0.42, 0.5], h: [0.75, 1.0] }, place: 'wall', clear: 0.6,
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick([c.wood, c.accent2, PAL.white, c.wall2]);
      g.add(at(box(s.w, s.h - 0.1, s.d, col, wood(col)), 0, (s.h - 0.1) / 2 + 0.1, 0)); legs(g, s.w, s.d, 0.1, col, r, 'taper');
      const n = r.int(3, 4), dh = (s.h - 0.14) / n;
      for (let i = 0; i < n; i++) { const y = 0.12 + dh * (i + 0.5); g.add(at(box(s.w - 0.04, 0.008, 0.01, PAL.ink, { mat: 'wood', ink: false }), 0, 0.12 + dh * i, s.d / 2 + 0.003)); g.add(at(handle(), 0, y, s.d / 2 + 0.01)); }
      if (r.chance(0.6)) g.add(at(cyl(0.05, 0.04, 0.16, c.pot, glaze, 12), s.w * 0.3, s.h + 0.08, 0));
      if (r.chance(0.5)) { const t = artTex(r, c, 128, 160), p = flatPic(0.24, 0.3, t); g.add(at(box(0.28, 0.34, 0.02, c.trim, { mat: 'wood', ink: 0.004 }), -s.w * 0.2, s.h + 0.17, -s.d * 0.2, 0)); g.add(at(p, -s.w * 0.2, s.h + 0.17, -s.d * 0.2 + 0.012)); g.children.at(-2).rotation.x = -0.12; p.rotation.x = -0.12; }
      return g;
    },
  },
  // ------------------------------------------------------------------ living
  sofa: {
    size: { w: [1.6, 2.4], d: [0.82, 0.95], h: [0.78, 0.9] }, place: 'wall', clear: 0.4,
    use: s => { const n = s.w > 2 ? 3 : 2; return Array.from({ length: n }, (_, i) => ({ kind: 'sit', x: (i - (n - 1) / 2) * (s.w - 0.4) / n, z: 0.1, face: 0 })); },
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick([c.fabric, c.fabric2, c.accent2]), arm = r.range(0.1, 0.2), seatH = 0.42;
      const round = r.chance(0.4);
      g.add(at(box(s.w, 0.22, s.d, col, fab), 0, 0.11 + 0.08, 0));                                         // base
      const n = s.w > 2 ? 3 : 2, cw = (s.w - 2 * arm) / n;
      for (let i = 0; i < n; i++) g.add(at(box(cw - 0.02, 0.14, s.d - 0.24, col, fab), -s.w / 2 + arm + cw * (i + 0.5), seatH - 0.02, 0.08));   // seat cushions
      g.add(at(box(s.w - 2 * arm, s.h - seatH + 0.08, 0.2, col, fab), 0, (s.h + seatH) / 2 - 0.02, -s.d / 2 + 0.1));           // back
      for (const x of [-1, 1]) {
        if (round) g.add(rot((at(capsule(arm / 2, s.d - arm, col, fab), x * (s.w / 2 - arm / 2), seatH + 0.08, 0)), 'x', Math.PI / 2));
        else g.add(at(box(arm, 0.62 - 0.08, s.d, col, fab), x * (s.w / 2 - arm / 2), (0.62 + 0.08) / 2, 0));
      }
      for (let i = 0; i < r.int(0, 2); i++) g.add(at(box(0.36, 0.34, 0.12, r.pick([c.accent, c.accent2, PAL.spiral, PAL.white]), fab), (i ? 1 : -1) * (s.w / 2 - arm - 0.25), seatH + 0.2, -s.d / 2 + 0.28, (i ? -1 : 1) * 0.2));
      legs(g, s.w - 0.1, s.d - 0.1, 0.08, PAL.ink, r, 'metal');
      return g;
    },
  },
  armchair: {
    size: { w: [0.75, 0.9], d: [0.78, 0.9], h: [0.8, 1.0] }, place: 'free', clear: 0.3,
    use: () => [{ kind: 'sit', x: 0, z: 0.08, face: 0 }],
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick([c.fabric2, c.accent, c.fabric]);
      g.add(at(box(s.w, 0.2, s.d, col, fab), 0, 0.22, 0));
      g.add(at(box(s.w - 0.3, 0.12, s.d - 0.2, col, fab), 0, 0.38, 0.06));
      g.add(at(box(s.w, s.h - 0.32, 0.18, col, fab), 0, (s.h + 0.32) / 2, -s.d / 2 + 0.09));
      for (const x of [-1, 1]) g.add(at(box(0.15, 0.42, s.d, col, fab), x * (s.w / 2 - 0.075), 0.33, 0));
      legs(g, s.w - 0.08, s.d - 0.08, 0.12, c.wood, r, 'taper');
      return g;
    },
  },
  coffee_table: {
    size: { w: [0.8, 1.2], d: [0.45, 0.65], h: [0.36, 0.45] }, place: 'free', clear: 0.3,
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick([c.wood, c.accent2, PAL.white, PAL.ink]);
      if (r.chance(0.3)) { g.add(at(cyl(s.d / 2 + 0.1, s.d / 2 + 0.1, 0.04, col, wood(col), 28), 0, s.h - 0.02, 0)); g.add(at(cyl(0.05, 0.12, s.h - 0.04, PAL.ink, met(), 12), 0, (s.h - 0.04) / 2, 0)); }
      else { g.add(at(box(s.w, 0.04, s.d, col, wood(col)), 0, s.h - 0.02, 0)); legs(g, s.w, s.d, s.h - 0.04, col, r); if (r.chance(0.5)) g.add(at(box(s.w - 0.1, 0.02, s.d - 0.1, col, wood(col)), 0, 0.12, 0)); }
      if (r.chance(0.6)) g.add(at(box(0.22, 0.04, 0.16, r.pick([c.accent, PAL.blue, PAL.spiral]), { mat: 'paper', ink: 0.003 }), -0.12, s.h + 0.02, 0, 0.3));
      if (r.chance(0.6)) g.add(at(cyl(0.04, 0.035, 0.09, r.pick([PAL.white, c.accent2]), glaze, 12), 0.18, s.h + 0.045, 0.05));
      return g;
    },
  },
  tv_unit: {
    size: { w: [1.2, 1.8], d: [0.38, 0.45], h: [0.42, 0.55] }, place: 'wall', clear: 0.5, spanH: 1.45,
    use: s => [{ kind: 'watch', x: 0, z: 2.2, face: Math.PI }],
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick([c.wood, PAL.white, PAL.ink, c.accent2]);
      g.add(at(box(s.w, s.h - 0.08, s.d, col, wood(col)), 0, (s.h - 0.08) / 2 + 0.08, 0)); legs(g, s.w, s.d, 0.08, PAL.ink, r, 'metal');
      for (let i = 1; i < 3; i++) g.add(at(box(0.008, s.h - 0.14, 0.01, PAL.ink, { mat: 'metal', ink: false }), -s.w / 2 + s.w * i / 3, s.h / 2 + 0.04, s.d / 2 + 0.003));
      const tw = Math.min(s.w * 0.8, r.range(0.9, 1.3)), th = tw * 0.58;
      g.add(at(box(tw, th, 0.04, PAL.ink, plas), 0, s.h + 0.08 + th / 2, -0.05));
      g.add(at(box(tw - 0.04, th - 0.04, 0.005, r.pick(['#211560', '#2A1A9E', '#140B52']), { ink: false, unlit: true }), 0, s.h + 0.08 + th / 2, -0.028));
      g.add(at(box(0.3, 0.02, 0.18, PAL.ink, plas), 0, s.h + 0.01, -0.05)); g.add(at(box(0.05, 0.08, 0.03, PAL.ink, plas), 0, s.h + 0.05, -0.06));
      if (r.chance(0.5)) g.add(at(box(0.12, 0.2, 0.12, PAL.ink, plas), s.w / 2 - 0.12, s.h + 0.1, 0));     // speaker
      return g;
    },
  },
  bookshelf: {
    size: { w: [0.6, 1.4], d: [0.28, 0.35], h: [1.2, 2.0] }, place: 'wall', clear: 0.6, tall: true,
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick([c.wood, PAL.white, c.accent2, c.wood2]), o = wood(col, 'y'), t = 0.025;
      for (const x of [-1, 1]) g.add(at(box(t, s.h, s.d, col, o), x * (s.w / 2 - t / 2), s.h / 2, 0));
      g.add(at(box(s.w, s.h, 0.01, col, o), 0, s.h / 2, -s.d / 2 + 0.005));
      const n = Math.max(3, Math.round(s.h / 0.34)), sh = (s.h - t) / n;
      for (let i = 0; i <= n; i++) {
        g.add(at(box(s.w, t, s.d, col, o), 0, i * sh + t / 2, 0));
        if (i < n && r.chance(0.85)) books(g, s.w - 2 * t - 0.04, i * sh + t, 0.01, r.child('b' + i), c, s.d * 0.8);
      }
      return g;
    },
  },
  side_table: {
    size: { w: [0.4, 0.5], d: [0.4, 0.5], h: [0.5, 0.6] }, place: 'free', clear: 0.1,
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick([c.wood, c.accent, PAL.white]);
      g.add(at(cyl(s.w / 2, s.w / 2, 0.03, col, wood(col), 20), 0, s.h, 0)); g.add(at(cyl(0.02, 0.02, s.h, PAL.ink, met(), 8), 0, s.h / 2, 0)); g.add(at(cyl(s.w * 0.3, s.w * 0.3, 0.02, PAL.ink, met(), 16), 0, 0.01, 0));
      if (r.chance(0.6)) g.add(at(cyl(0.035, 0.03, 0.1, c.accent2, glaze, 12), 0, s.h + 0.065, 0));
      return g;
    },
  },
  rug: {
    size: { w: [1.4, 2.6], d: [1.0, 1.8], h: 0.01 }, place: 'free', clear: 0, flat: true,
    make(r, s, c) {
      const a = r.pick([c.fabric, c.accent2, c.wall2, PAL.cream]), b = r.pick([c.accent, PAL.white, c.fabric2, PAL.ink]);
      const tex = canvasTex(256, Math.round(256 * s.d / s.w), (g, w, h) => {
        g.fillStyle = a; g.fillRect(0, 0, w, h); g.fillStyle = b;
        const k = r.pick(['border', 'stripes', 'diamond', 'circle']);
        if (k === 'border') { g.fillRect(10, 10, w - 20, 12); g.fillRect(10, h - 22, w - 20, 12); g.fillRect(10, 10, 12, h - 20); g.fillRect(w - 22, 10, 12, h - 20); }
        if (k === 'stripes') for (let x = 20; x < w; x += 40) g.fillRect(x, 0, 14, h);
        if (k === 'diamond') { g.beginPath(); g.moveTo(w / 2, 14); g.lineTo(w - 20, h / 2); g.lineTo(w / 2, h - 14); g.lineTo(20, h / 2); g.fill(); }
        if (k === 'circle') { g.beginPath(); g.ellipse(w / 2, h / 2, w * 0.35, h * 0.35, 0, 0, 7); g.fill(); }
      }, false);
      const g = new THREE.Group(), m = flatPic(s.w, s.d, tex); m.rotation.x = -Math.PI / 2; m.position.y = 0.006;
      m.material = m.material.clone(); m.material.uniforms.uUnlit.value = 0; m.material.uniforms.uMat.value = MAT_IDS.fabric;   // a rug takes the room light
      g.add(m); return g;
    },
  },
  plant: {
    size: { w: [0.35, 0.6], d: [0.35, 0.6], h: [0.6, 1.6] }, place: 'corner', clear: 0, tall: false,
    make(r, s, c) {
      const g = new THREE.Group(), ph = r.range(0.22, 0.38), pr = s.w * 0.32;
      g.add(at(cyl(pr, pr * 0.78, ph, c.pot, { ...F, mat: 'clay' }, 16), 0, ph / 2, 0));
      const kind = r.pick(['bush', 'snake', 'palm']);
      if (kind === 'bush') for (let i = 0; i < 9; i++) { const a = r.f() * 6.3, rr = r.range(0, s.w * 0.35), y = ph + r.range(0.1, s.h - ph - 0.05); g.add(at(ball(r.range(0.1, 0.17), r.pick([c.plant, PAL.greenD, '#5FBF7A']), { ink: 0.005, mat: 'leaf' }), Math.cos(a) * rr, y, Math.sin(a) * rr)); }
      if (kind === 'snake') for (let i = 0; i < 7; i++) { const a = i / 7 * 6.3, h = r.range(0.4, s.h - ph); const b = box(0.06, h, 0.015, r.pick([PAL.greenD, c.plant]), { ink: 0.004, mat: 'blade' }); b.position.set(Math.cos(a) * 0.05, ph + h / 2, Math.sin(a) * 0.05); b.rotation.set(Math.sin(a) * 0.2, a, Math.cos(a) * 0.2); g.add(b); }
      if (kind === 'palm') { const th = s.h - ph - 0.2; g.add(at(cyl(0.02, 0.025, th, '#8A4A2E', wood('#8A4A2E', 'y'), 8), 0, ph + th / 2, 0)); for (let i = 0; i < 7; i++) { const a = i / 7 * 6.3, l = box(0.42, 0.012, 0.1, c.plant, { ink: 0.004, mat: 'leaf' }); l.position.set(Math.cos(a) * 0.18, ph + th + 0.02, Math.sin(a) * 0.18); l.rotation.set(0, -a, -0.45); g.add(l); } }
      return g;
    },
  },
  floor_lamp: {
    size: { w: 0.4, d: 0.4, h: [1.45, 1.75] }, place: 'corner', clear: 0,
    make(r, s, c) {
      const g = new THREE.Group();
      g.add(at(cyl(0.15, 0.17, 0.03, PAL.ink, met(), 18), 0, 0.015, 0)); g.add(at(cyl(0.012, 0.012, s.h - 0.25, PAL.ink, met(), 6), 0, (s.h - 0.25) / 2, 0));
      g.add(at(cyl(0.12, 0.2, 0.26, r.pick([PAL.cream, c.accent, PAL.white, c.accent2]), fab, 18), 0, s.h - 0.13, 0));
      return g;
    },
  },
  painting: {
    size: { w: [0.4, 1.0], d: 0.04, h: [0.5, 0.9] }, place: 'hang', at: [1.35, 1.7], clear: 0,
    make(r, s, c) {
      const g = new THREE.Group(), tex = artTex(r, c, 256, Math.round(256 * s.h / s.w));
      g.add(at(box(s.w, s.h, 0.03, r.pick([c.trim, PAL.ink, c.wood, PAL.white]), { mat: 'paper', ink: 0.005 }), 0, 0, 0));
      const p = flatPic(s.w - 0.08, s.h - 0.08, tex); p.position.z = 0.017; g.add(p);
      g.userData.art = p;                                                    // slot: an Infinite Field render can go here
      return g;
    },
  },
  wall_shelf: {
    size: { w: [0.6, 1.2], d: 0.22, h: 0.3 }, place: 'hang', at: [1.3, 1.6], clear: 0,
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick([c.wood, PAL.white, c.accent2]);
      g.add(at(box(s.w, 0.03, s.d, col, wood(col)), 0, 0, 0));
      for (const x of [-1, 1]) g.add(at(box(0.02, 0.12, s.d * 0.8, PAL.ink, met()), x * s.w * 0.35, -0.07, 0));
      books(g, s.w * 0.55, 0.015, 0, r, c, 0.16);
      g.children.slice(3).forEach(b => { b.position.x -= s.w * 0.2; });
      if (r.chance(0.7)) g.add(at(cyl(0.045, 0.035, 0.1, c.pot, { ...F, mat: 'clay' }, 12), s.w * 0.35, 0.065, 0));
      return g;
    },
  },
  desk: {
    size: { w: [1.0, 1.5], d: [0.55, 0.7], h: 0.74 }, place: 'wall', clear: 0.8,
    use: s => [{ kind: 'sit', x: 0, z: s.d / 2 + 0.3, face: Math.PI }],
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick([c.wood, PAL.white, c.accent2]);
      g.add(at(box(s.w, 0.04, s.d, col, wood(col)), 0, s.h - 0.02, 0)); legs(g, s.w, s.d, s.h - 0.04, col, r);
      if (r.chance(0.5)) { g.add(at(box(0.38, 0.42, s.d - 0.06, col, wood(col)), s.w / 2 - 0.22, s.h - 0.25, 0)); g.add(at(handle(), s.w / 2 - 0.22, s.h - 0.15, s.d / 2 - 0.02)); }
      if (r.chance(0.6)) { g.add(at(box(0.6, 0.36, 0.03, PAL.ink, plas), -0.05, s.h + 0.3, -s.d / 2 + 0.15)); g.add(at(box(0.56, 0.32, 0.005, '#2A1A9E', { ink: false, unlit: true }), -0.05, s.h + 0.3, -s.d / 2 + 0.168)); g.add(at(box(0.04, 0.12, 0.04, PAL.ink, plas), -0.05, s.h + 0.06, -s.d / 2 + 0.13)); g.add(at(box(0.4, 0.02, 0.13, PAL.lav, plas), -0.05, s.h + 0.01, 0.05)); }
      else { const lp = new THREE.Group(); lp.add(at(box(0.34, 0.015, 0.24, PAL.metal || '#C9CCD6', met('x')), 0, 0.008, 0)); const sc = at(box(0.34, 0.22, 0.012, '#C9CCD6', met('x')), 0, 0.11, -0.12); sc.rotation.x = -0.25; lp.add(sc); g.add(at(lp, -0.05, s.h, 0.02)); }
      if (r.chance(0.7)) g.add(at(box(0.07, 0.025, 0.1, PAL.lav, plas), 0.28, s.h + 0.012, 0.06));                              // mouse
      if (r.chance(0.7)) g.add(at(cyl(0.045, 0.04, 0.1, r.pick([PAL.spiral, PAL.white, c.accent, PAL.teal]), glaze, 14), s.w / 2 - 0.2, s.h + 0.05, 0.08));   // mug
      if (r.chance(0.55)) g.add(at(armLamp(r.pick([PAL.teal, c.accent, PAL.ink, PAL.red])), s.w / 2 - 0.15, s.h, -s.d / 2 + 0.14, -0.35 + Math.PI));
      if (r.chance(0.5)) g.add(at(succulent(r), -s.w / 2 + 0.1, s.h, -s.d / 2 + 0.12));
      // chair in front, pushed in a little
      const ch = FURN.chair.make(r.child('chair'), { w: 0.46, d: 0.48, h: 0.86 }, c); ch.rotation.y = Math.PI; ch.position.set(r.jitter(0.1), 0, s.d / 2 + 0.12 + r.range(0, 0.15)); g.add(ch);
      return g;
    },
  },
  chair: {
    size: { w: 0.46, d: 0.48, h: [0.8, 0.92] }, place: 'free', clear: 0.3,
    use: () => [{ kind: 'sit', x: 0, z: 0.05, face: 0 }],
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick([c.wood, c.accent, PAL.ink, c.accent2, PAL.white]), o = col === c.wood ? wood(col) : paint('x');
      g.add(at(box(s.w, 0.035, s.d, col, o), 0, 0.45, 0)); legs(g, s.w, s.d, 0.45, col, r, r.pick(['post', 'metal', 'taper']));
      const back = r.pick(['slats', 'panel', 'bar']);
      for (const x of [-1, 1]) g.add(at(box(0.035, s.h - 0.45, 0.035, col, o), x * (s.w / 2 - 0.03), (s.h + 0.45) / 2, -s.d / 2 + 0.02));
      if (back === 'panel') g.add(at(box(s.w - 0.04, 0.24, 0.025, col, o), 0, s.h - 0.15, -s.d / 2 + 0.02));
      if (back === 'bar') { g.add(at(box(s.w, 0.06, 0.03, col, o), 0, s.h - 0.04, -s.d / 2 + 0.02)); g.add(at(box(s.w, 0.04, 0.03, col, o), 0, s.h - 0.2, -s.d / 2 + 0.02)); }
      if (back === 'slats') for (let i = -1; i <= 1; i++) g.add(at(box(0.04, s.h - 0.5, 0.02, col, o), i * s.w * 0.25, (s.h + 0.5) / 2, -s.d / 2 + 0.02));
      if (r.chance(0.3)) g.add(at(box(s.w - 0.06, 0.04, s.d - 0.06, c.fabric, fab), 0, 0.49, 0));
      if (r.chance(0.22)) {                                                     // a shirt / scarf thrown over the back
        const cc = r.pick([c.fabric2, c.accent, PAL.white, PAL.blue, PAL.mag]);
        g.add(at(box(s.w * 0.8, 0.03, 0.22, cc, fab), r.jitter(0.04), s.h + 0.005, -s.d / 2 + 0.02, r.jitter(0.15)));
        g.add(at(box(s.w * 0.7, 0.4, 0.03, cc, fab), r.jitter(0.04), s.h - 0.2, -s.d / 2 - 0.02));
        g.add(at(box(s.w * 0.6, 0.25, 0.03, cc, fab), 0, s.h - 0.13, -s.d / 2 + 0.06));
      }
      return g;
    },
  },
  dining: {
    size: { w: [1.0, 1.7], d: [0.75, 0.95], h: 0.75 }, place: 'free', clear: 0.15, pad: 0.55,
    use: s => [{ kind: 'sit', x: 0, z: s.d / 2 + 0.3, face: Math.PI }],
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick([c.wood, PAL.white, c.wood2]);
      g.add(at(box(s.w, 0.045, s.d, col, wood(col)), 0, s.h - 0.022, 0)); legs(g, s.w, s.d, s.h - 0.045, col, r);
      const cs = { w: 0.44, d: 0.46, h: 0.86 }, cr = r.child('chairs'), style = cr.child('style').seed;   // one chair design, a set
      const seats = s.w > 1.35 ? [-0.32, 0.32] : [0];
      for (const z of [-1, 1]) for (const x of seats) { const ch = FURN.chair.make(rng(style), cs, c); ch.userData.use = [{ kind: 'sit', x: 0, z: 0.05, face: 0 }]; ch.rotation.y = z > 0 ? Math.PI : 0; ch.position.set(x * s.w + cr.jitter(0.04), 0, z * (s.d / 2 + 0.1) + cr.jitter(0.05)); g.add(ch); }
      if (r.chance(0.6)) g.add(at(cyl(0.06, 0.05, 0.16, c.pot, glaze, 12), 0, s.h + 0.08, 0));
      if (r.chance(0.6)) g.add(at(cyl(0.12, 0.1, 0.02, PAL.white, glaze, 16), -s.w * 0.25, s.h + 0.01, 0.1));
      return g;
    },
  },
  // ------------------------------------------------------------------ kitchen (counter modules, 0.6 deep, top at 0.9)
  counter: {
    size: { w: [0.6, 3.0], d: 0.6, h: 0.9 }, place: 'run', clear: 0.9,
    use: s => [{ kind: 'cook', x: 0, z: 0.75, face: Math.PI }],
    make(r, s, c) { return counterRun(r, s, c, []); },
  },
  fridge: {
    size: { w: [0.6, 0.75], d: 0.65, h: [1.6, 1.9] }, place: 'wall', clear: 0.9, tall: true,
    use: s => [{ kind: 'open', x: 0, z: s.d / 2 + 0.5, face: Math.PI }],
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick([PAL.white, c.metal, c.accent, PAL.cream, '#7FA6FF']);
      g.add(at(box(s.w, s.h, s.d, col, { ...F, mat: 'paint', matAxis: 'y' }), 0, s.h / 2, 0));
      const split = s.h * r.range(0.6, 0.7);
      g.add(at(box(s.w, 0.012, 0.01, PAL.ink, { mat: 'plastic', ink: false }), 0, split, s.d / 2 + 0.003));
      for (const y of [split + (s.h - split) / 2, split * 0.6]) g.add(at(box(0.025, 0.3, 0.035, c.metal === col ? PAL.ink : c.metal, { mat: 'plastic', ink: 0.003 }), s.w / 2 - 0.07, y, s.d / 2 + 0.02));
      for (let i = 0; i < r.int(0, 3); i++) g.add(at(box(0.07, 0.07, 0.008, r.pick([PAL.red, PAL.spiral, PAL.teal, PAL.mag]), { mat: 'plastic', ink: 0.002 }), r.range(-0.15, 0.1), split + r.range(0.1, 0.5), s.d / 2 + 0.006, r.jitter(0.3)));   // magnets
      return g;
    },
  },
  upper_cabinets: {
    size: { w: [0.8, 2.4], d: 0.33, h: 0.7 }, place: 'hang', at: [1.45, 1.55], clear: 0,
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick([c.accent2, PAL.white, c.wood, c.wall2]);
      g.add(at(box(s.w, s.h, s.d, col, paint('x')), 0, s.h / 2, 0));
      const n = Math.max(1, Math.round(s.w / 0.5)), dw = s.w / n;
      for (let i = 0; i < n; i++) { g.add(at(box(0.008, s.h - 0.03, 0.01, PAL.ink, { mat: 'metal', ink: false }), -s.w / 2 + dw * i, s.h / 2, s.d / 2 + 0.003)); g.add(at(handle(), -s.w / 2 + dw * (i + 0.5), 0.08, s.d / 2 + 0.012)); }
      return g;
    },
  },
  // ------------------------------------------------------------------ bathroom
  toilet: {
    size: { w: 0.4, d: [0.62, 0.7], h: 0.8 }, place: 'wall', clear: 0.6,
    use: s => [{ kind: 'sit', x: 0, z: 0.05, face: 0 }],
    make(r, s, c) {
      const g = new THREE.Group(), col = PAL.white;
      g.add(at(cyl(0.14, 0.12, 0.38, col, glaze, 18), 0, 0.19, 0.06));
      g.add(at(ball(0.2, col, glaze, 1, 0.32, 1.3), 0, 0.4, 0.08));
      g.add(at(ball(0.19, r.pick([col, c.accent2, PAL.ink]), glaze, 1, 0.08, 1.25), 0, 0.46, 0.08));
      g.add(at(box(0.38, 0.38, 0.18, col, glaze), 0, 0.62, -s.d / 2 + 0.09));
      g.add(at(box(0.08, 0.03, 0.04, c.metal, { mat: 'metal', ink: 0.003 }), 0.08, 0.82, -s.d / 2 + 0.12));
      return g;
    },
  },
  basin: {
    size: { w: [0.5, 0.8], d: [0.4, 0.5], h: 0.85 }, place: 'wall', clear: 0.7, spanH: 2.0,
    use: s => [{ kind: 'wash', x: 0, z: s.d / 2 + 0.3, face: Math.PI }],
    make(r, s, c) {
      const g = new THREE.Group(), vanity = r.chance(0.5);
      if (vanity) { const col = r.pick([c.wood, c.accent2, PAL.white]); g.add(at(box(s.w, s.h - 0.15, s.d, col, wood(col)), 0, (s.h - 0.15) / 2 + 0.1, 0)); g.add(at(handle(), 0, s.h - 0.2, s.d / 2 + 0.01)); }
      else g.add(at(cyl(0.08, 0.11, s.h - 0.12, PAL.white, glaze, 14), 0, (s.h - 0.12) / 2, -0.05));
      g.add(at(box(s.w, 0.14, s.d, PAL.white, glaze), 0, s.h - 0.07, 0));
      g.add(at(cyl(0.16, 0.12, 0.02, '#CFE3F7', { mat: 'glaze', ink: 0.004 }, 18), 0, s.h + 0.001, 0.02));
      g.add(at(cyl(0.012, 0.012, 0.18, c.metal, met(), 8), 0, s.h + 0.09, -s.d / 2 + 0.08)); g.add(at(box(0.024, 0.024, 0.12, c.metal, met('z')), 0, s.h + 0.17, -s.d / 2 + 0.13));
      // mirror above (hung on the wall behind)
      const mw = Math.min(s.w, r.range(0.45, 0.7)), mh = r.range(0.55, 0.8), round = r.chance(0.4);
      const mg = new THREE.Group(); mg.userData.onWall = true; g.add(mg);
      if (round) mg.add(rot((at(cyl(mw / 2, mw / 2, 0.02, '#CFE3F7', { mat: 'glass', ink: 0.006 }, 28), 0, s.h + 0.35 + mw / 2, -s.d / 2 + 0.01)), 'x', Math.PI / 2));
      else { mg.add(at(box(mw + 0.05, mh + 0.05, 0.02, c.trim, { mat: 'wood', ink: 0.005 }), 0, s.h + 0.35 + mh / 2, -s.d / 2 + 0.01)); mg.add(at(box(mw, mh, 0.01, '#CFE3F7', { mat: 'glass', ink: false }), 0, s.h + 0.35 + mh / 2, -s.d / 2 + 0.022)); }
      return g;
    },
  },
  shower: {
    size: { w: [0.8, 1.0], d: [0.8, 1.0], h: 2.0 }, place: 'corner', clear: 0.5, tall: true,
    use: s => [{ kind: 'wash', x: 0, z: s.d / 2 - 0.25, face: 0 }],   // stood just inside the tray's lip, the head behind
    make(r, s, c) {
      const g = new THREE.Group();
      g.add(at(box(s.w, 0.08, s.d, PAL.white, glaze), 0, 0.04, 0));
      g.add(at(cyl(0.03, 0.03, 0.01, PAL.ink, { mat: 'metal', ink: false }, 12), 0, 0.085, 0));
      g.add(at(cyl(0.01, 0.01, s.h - 0.1, c.metal, met(), 6), s.w / 2 - 0.08, s.h / 2, -s.d / 2 + 0.05));
      g.add(at(cyl(0.08, 0.06, 0.02, c.metal, met(), 14), s.w / 2 - 0.2, s.h - 0.05, -s.d / 2 + 0.1));
      // curtain on an L rail (front + open side), bunched toward the wall
      g.add(at(box(s.w, 0.02, 0.02, c.metal, met('x')), 0, s.h, s.d / 2));
      const cw = s.w * r.range(0.45, 0.75), cc = r.pick([c.accent, c.fabric, PAL.white, c.accent2, '#7FA6FF']);
      for (let i = 0; i < 6; i++) g.add(at(box(cw / 6 + 0.02, s.h - 0.25, 0.04, cc, fab), -s.w / 2 + cw / 12 + i * cw / 6, (s.h - 0.25) / 2 + 0.2, s.d / 2 + (i % 2 ? 0.02 : -0.02)));
      return g;
    },
  },
  bathtub: {
    size: { w: [1.5, 1.7], d: [0.7, 0.8], h: 0.55 }, place: 'wall', clear: 0.6,
    use: s => [{ kind: 'lie', x: 0, z: 0, face: 0 }],
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick([PAL.white, c.accent2, '#7FA6FF', PAL.white]);
      g.add(at(box(s.w, s.h, s.d, col, glaze), 0, s.h / 2, 0));
      g.add(at(box(s.w - 0.12, 0.01, s.d - 0.12, '#CFE3F7', { mat: 'glaze', ink: 0.004 }), 0, s.h - 0.06, 0));
      g.add(at(cyl(0.015, 0.015, 0.2, c.metal, met(), 8), -s.w / 2 + 0.12, s.h + 0.1, -s.d / 2 + 0.06));
      return g;
    },
  },
  washing_machine: {
    size: { w: 0.6, d: 0.6, h: 0.85 }, place: 'wall', clear: 0.7,
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick([PAL.white, PAL.white, c.metal]);
      g.add(at(box(s.w, s.h, s.d, col, plas), 0, s.h / 2, 0));
      g.add(rot((at(cyl(0.2, 0.2, 0.03, c.metal, met(), 24), 0, s.h * 0.45, s.d / 2 + 0.01)), 'x', Math.PI / 2));
      g.add(rot((at(cyl(0.15, 0.15, 0.01, '#9AD6FA', { mat: 'glass', ink: false }, 24), 0, s.h * 0.45, s.d / 2 + 0.027)), 'x', Math.PI / 2));
      g.add(at(box(s.w - 0.06, 0.08, 0.01, PAL.ink, { mat: 'plastic', ink: false }), 0, s.h - 0.07, s.d / 2 + 0.003));
      return g;
    },
  },
  towel_rail: {
    size: { w: [0.5, 0.7], d: 0.1, h: 0.6 }, place: 'hang', at: [1.0, 1.2], clear: 0,
    make(r, s, c) {
      const g = new THREE.Group();
      g.add(rot((at(cyl(0.012, 0.012, s.w, c.metal, met('x'), 8), 0, 0.3, 0.05)), 'z', Math.PI / 2));
      for (let i = 0; i < r.int(1, 2); i++) g.add(at(box(s.w * 0.4, 0.55, 0.03, r.pick([c.accent, PAL.white, c.fabric, PAL.spiral]), fab), (i - 0.5) * s.w * 0.45, 0.05, 0.06));
      return g;
    },
  },
};

// a kitchen counter run of length s.w: modules left to right; extras = ['sink', 'stove'] embedded at seeded slots
export function counterRun(r, s, c, extras) {
  const g = new THREE.Group(), col = r.pick([c.accent2, PAL.white, c.wood, c.wall2, c.accent]), top = r.pick([PAL.white, '#C9C2B0', PAL.ink, c.wood, '#E8C6A0']);
  const n = Math.max(1, Math.round(s.w / 0.6)), mw = s.w / n;
  g.add(at(box(s.w, s.h - 0.1, s.d - 0.05, col, paint('x')), 0, (s.h - 0.1) / 2 + 0.1, -0.025));
  g.add(at(box(s.w - 0.02, 0.1, s.d - 0.1, PAL.ink, { mat: 'wood', ink: false }), 0, 0.05, -0.05));
  g.add(at(box(s.w + 0.02, 0.04, s.d + 0.02, top, { ...F, mat: top === c.wood ? 'wood' : 'lino' }), 0, s.h - 0.02, 0));
  const slots = r.shuffle([...Array(n).keys()]), used = {};
  for (const e of extras) used[e] = slots.find(i => !Object.values(used).includes(i));
  for (let i = 0; i < n; i++) {
    const x = -s.w / 2 + mw * (i + 0.5);
    g.add(at(box(0.008, s.h - 0.16, 0.01, PAL.ink, { mat: 'metal', ink: false }), -s.w / 2 + mw * i, (s.h - 0.06) / 2 + 0.07, s.d / 2 - 0.045));
    if (used.stove === i && r.chance(0.65)) {
      const st = '#C9CCD6';
      g.add(at(box(mw - 0.04, 0.09, 0.4, r.pick([st, PAL.ink, st]), met('x')), x, s.h + 0.045, -0.02));
      for (const dx of [-0.14, 0.14]) { g.add(at(cyl(0.075, 0.075, 0.012, PAL.ink, { ink: 0.003, mat: 'metal' }, 16), x + dx, s.h + 0.096, -0.04)); g.add(at(cyl(0.035, 0.035, 0.015, '#3A3445', { ink: false, mat: 'metal' }, 12), x + dx, s.h + 0.1, -0.04)); }
      for (const dx of [-0.06, 0.06]) g.add(rot(at(cyl(0.018, 0.018, 0.02, PAL.ink, { ink: 0.002, mat: 'plastic' }, 10), x + dx, s.h + 0.05, 0.19), 'x', Math.PI / 2));
      if (r.chance(0.65)) {                                                  // pressure cooker on a burner
        const cx = x + r.pick([-0.14, 0.14]);
        g.add(at(cyl(0.1, 0.1, 0.16, st, met(), 18), cx, s.h + 0.18, -0.04)); g.add(at(ball(0.1, st, met(), 1, 0.25, 1), cx, s.h + 0.26, -0.04));
        g.add(at(cyl(0.012, 0.016, 0.06, PAL.ink, { ink: 0.002 }, 8), cx, s.h + 0.3, -0.04)); g.add(at(box(0.25, 0.025, 0.03, PAL.ink, plas), cx + 0.2, s.h + 0.25, -0.04));
      } else if (r.chance(0.6)) g.add(at(cyl(0.12, 0.1, 0.05, PAL.ink, met(), 18), x - 0.14, s.h + 0.125, -0.04));   // a tawa / kadhai
      g.add(at(box(mw - 0.06, s.h - 0.22, 0.01, '#1A1438', { mat: 'wood', ink: false }), x, (s.h - 0.12) / 2 + 0.06, s.d / 2 - 0.044));   // the open cupboard below (its dark inside)
      const cy = new THREE.Group();                                         // the gas cylinder, standing in it
      cy.add(at(cyl(0.15, 0.15, 0.5, PAL.red, { ...F, mat: 'paint', matAxis: 'y' }, 20), 0, 0.27, 0)); cy.add(at(ball(0.15, PAL.red, { ...F, mat: 'paint' }, 1, 0.3, 1), 0, 0.52, 0));
      cy.add(at(cyl(0.1, 0.1, 0.1, PAL.red, { ...F, mat: 'paint' }, 16), 0, 0.6, 0)); cy.add(at(cyl(0.025, 0.025, 0.06, '#E8C66A', met(), 8), 0, 0.66, 0));
      cy.add(at(cyl(0.15, 0.15, 0.03, PAL.ink, met(), 20), 0, 0.015, 0));
      g.add(at(cy, x + r.jitter(0.05), 0, s.d / 2 - 0.1));
    } else if (used.stove === i) {
      for (const [dx, dz] of [[-0.13, -0.12], [0.13, -0.12], [-0.13, 0.12], [0.13, 0.12]]) g.add(at(cyl(0.07, 0.07, 0.01, PAL.ink, { mat: 'metal', ink: 0.003 }, 16), x + dx, s.h + 0.005, dz));
      g.add(at(box(mw - 0.08, s.h * 0.45, 0.01, PAL.ink, { mat: 'glass', ink: false }), x, s.h * 0.45, s.d / 2 - 0.045));
      g.add(at(box(mw - 0.16, s.h * 0.3, 0.005, '#2A1A9E', { mat: 'glass', ink: false }), x, s.h * 0.45, s.d / 2 - 0.038));
      g.add(at(box(mw * 0.7, 0.025, 0.03, c.metal, { mat: 'metal', ink: 0.003 }), x, s.h * 0.72, s.d / 2 - 0.02));
      if (r.chance(0.7)) { g.add(at(cyl(0.11, 0.1, 0.12, r.pick([PAL.red, c.metal, PAL.teal, PAL.ink]), met(), 16), x - 0.13, s.h + 0.07, 0.12)); }
    } else if (used.sink === i) {
      g.add(at(box(mw - 0.14, 0.012, s.d - 0.2, '#CFE3F7', { mat: 'glass', ink: 0.004 }), x, s.h + 0.002, 0));
      g.add(at(cyl(0.012, 0.012, 0.28, c.metal, met(), 8), x, s.h + 0.14, -s.d / 2 + 0.07)); g.add(at(box(0.024, 0.024, 0.18, c.metal, met('z')), x, s.h + 0.28, -s.d / 2 + 0.15));
      g.add(at(handle(), x, s.h - 0.12, s.d / 2 - 0.035));
    } else {
      g.add(at(handle(), x, s.h - 0.12, s.d / 2 - 0.035));
      if (r.chance(0.35)) {                                                 // counter clutter: jar, board, kettle, fruit bowl
        const k = r.pick(['jar', 'board', 'kettle', 'bowl']);
        if (k === 'jar') for (let j = 0; j < 3; j++) g.add(at(cyl(0.045, 0.045, r.range(0.12, 0.2), r.pick([PAL.white, c.accent, PAL.spiral]), glaze, 12), x - 0.12 + j * 0.11, s.h + 0.08, -s.d / 2 + 0.12));
        if (k === 'board') g.add(at(box(0.36, 0.02, 0.24, c.wood, wood(c.wood)), x, s.h + 0.01, 0.02, r.jitter(0.3)));
        if (k === 'kettle') g.add(at(cyl(0.07, 0.09, 0.18, r.pick([PAL.red, c.metal, PAL.ink, PAL.teal]), met(), 14), x, s.h + 0.09, -0.08));
        if (k === 'bowl') { g.add(at(ball(0.13, r.pick([PAL.white, c.accent2]), glaze, 1, 0.45, 1), x, s.h + 0.05, 0)); for (let j = 0; j < 3; j++) g.add(at(ball(0.04, r.pick([PAL.orange, PAL.red, PAL.spiral, PAL.green]), { ink: 0.003 }), x + r.jitter(0.06), s.h + 0.09, r.jitter(0.06))); }
      }
    }
  }
  return g;
}

// sample a kit's size from its ranges (tidy to 5 cm) and build it
export function makeItem(id, r, c, fixed = {}) {
  const k = FURN[id]; if (!k) throw new Error('no furniture kit ' + id);
  const q = v => Math.round(v * 20) / 20;
  const s = { w: fixed.w ?? q(r.span(k.size.w)), d: fixed.d ?? q(r.span(k.size.d)), h: fixed.h ?? q(r.span(k.size.h)) };
  if (k.flat) s.h = k.size.h;
  if (fixed.flap) s.flap = fixed.flap;                               // a counter's staff gap: which end (-1 or +1)
  const g = k.make(r, s, c);
  g.name = id; g.userData.kit = id; if (k.flat) g.userData.flatKit = true; g.userData.size = s; g.userData.use = k.use ? k.use(s) : [];
  return { group: g, size: s, kit: k };
}
