// A trade run from home (social/prices.js BUSINESSES with site false: kitchen, tailoring, tuition) shows at the home's
// front: a cook's serving ledge beside the door (a gas ring and kettle, a covered pot, a stack of breads, glasses), a
// tailor's work table (the machine, cloth on rolls, a rail of finished pieces), a tutor's board on the wall. The sim
// already counts these businesses and pays their owners; this is what they look like where they are run.
// Building frame (towngen: x along the front, +z out to the street, y up from the ground floor). The front's face is at
// z0 (the building's z1 + its wall); every piece stands out from it at most DEPTH so the walk keeps most of its width.
//   tradeFront(kind, seed, { x, z0, away }) -> { g, keeper: { x, z, ry } } or null for a kind with nothing out front.
// away (+1 or -1) is the side away from the door: the kit is mirrored so its keeper stands there, half turned to the
// street and half to the work.
import * as THREE from 'three';
import { rng } from '../world/seed.js';
import { box, cyl, ball, at } from '../world/parts.js';
import { rod, letterTex } from '../world/assets/kit.js';

export const DEPTH = { kitchen: 0.4, tailoring: 0.55, tuition: 0.03 };   // m out from the face: a ledge, a table, a board
const TURN = 0.6;                                                            // how far the keeper turns from the street to the work (tan)
export const WIDTH = { kitchen: 1.6, tailoring: 1.6, tuition: 0.5 };      // m along the face, the awning and the tailor's rail included
const STEEL = '#B9BEC4', WOOD = ['#8C5A3C', '#7A4C32', '#A46B44'], BOARD = [['#1E2622', '#F4F0DC'], ['#2A1A9E', '#FBF8E8'], ['#8A1F3D', '#FBF8E8']];
const sign = (r, text, w, h) => { const [bg, fg] = r.pick(BOARD); return box(w, h, 0.02, '#ffffff', { mat: 'paint', map: letterTex(text, bg, fg, 256, Math.round(256 * h / w)), ink: 0.004 }); };
const awning = (g, r, w, y, out) => {                           // a striped cloth on two arms, sloping to the street
  const c = r.pick(['#E0368F', '#2E9E5B', '#E8263F', '#2E3BDB', '#F29A2E']);
  const cloth = box(w, 0.02, out, c, { mat: 'fabric', ink: 0.004 }); cloth.rotation.x = 0.28; cloth.position.set(0, y, out / 2); g.add(cloth);
  for (const x of [-w / 2 + 0.03, w / 2 - 0.03]) g.add(rod([x, y + 0.05, 0], [x, y - out * 0.28, out], 0.008, 0.008, '#2A2A35', { mat: 'metal' }));
};

function kitchen(r) {
  const g = new THREE.Group(), w = r.range(1.0, 1.3), d = DEPTH.kitchen, h = 1.0;
  g.add(at(box(w, 0.04, d, STEEL, { mat: 'metal', ink: 0.004 }), 0, h, d / 2));                                     // the ledge
  for (const x of [-w / 2 + 0.08, w / 2 - 0.08]) g.add(at(box(0.03, 0.3, d - 0.05, '#2A2A35', { mat: 'metal', ink: 0.003 }), x, h - 0.17, d / 2 - 0.02));   // brackets
  g.add(at(cyl(0.11, 0.11, 0.05, '#1E1E22', { mat: 'metal', ink: 0.003 }, 12), -w / 4, h + 0.045, d / 2));          // the gas ring
  g.add(at(cyl(0.07, 0.09, 0.14, '#C9CCD6', { mat: 'metal', ink: 0.003 }, 12), -w / 4, h + 0.14, d / 2));           // the kettle
  g.add(rod([-w / 4 + 0.07, h + 0.17, d / 2], [-w / 4 + 0.13, h + 0.24, d / 2], 0.008, 0.006, '#C9CCD6', { mat: 'metal' }));   // its spout
  g.add(at(cyl(0.15, 0.13, 0.2, '#C9CCD6', { mat: 'metal', ink: 0.004 }, 16), w / 4, h + 0.12, d / 2 - 0.02));       // the pot
  g.add(at(cyl(0.155, 0.155, 0.02, '#A9ADB5', { mat: 'metal', ink: 0.002 }, 16), w / 4, h + 0.23, d / 2 - 0.02));
  for (let k = 0; k < r.int(5, 9); k++) g.add(at(cyl(0.09, 0.09, 0.008, r.pick(['#E2B26A', '#D49A52', '#C8853D']), { mat: 'food', ink: 0.002 }, 14), 0.04, h + 0.025 + k * 0.009, d * 0.55));   // breads
  for (let k = 0; k < 5; k++) g.add(at(cyl(0.025, 0.02, 0.07, '#E8F2F4', { mat: 'glass', ink: 0.002 }, 8), -w / 2 + 0.12 + k * 0.06, h + 0.055, 0.08));   // glasses
  g.add(at(sign(r, r.pick(['Tea  Snacks', 'Hot Tea', 'Snacks', 'Breakfast', 'Tea & Bread']), 0.6, 0.22), 0, 2.15, 0.02));
  awning(g, r, w + 0.3, 2.35, 0.7);
  return { g, keeper: { x: w / 2 + 0.32, z: d * 0.6, ry: 0 } };
}
function tailoring(r) {
  const g = new THREE.Group(), w = r.range(0.9, 1.0), d = DEPTH.tailoring, h = 0.76, wood = r.pick(WOOD);
  g.add(at(box(w, 0.04, d, wood, { mat: 'wood', ink: 0.005 }), 0, h, d / 2));
  for (const x of [-1, 1]) for (const z of [0.04, d - 0.04]) g.add(at(box(0.04, h, 0.04, wood, { mat: 'wood', ink: 0.003 }), x * (w / 2 - 0.04), h / 2, z));
  const m = new THREE.Group(), mc = r.pick(['#141026', '#2A2A35', '#E8E2D0']);                                   // the machine
  m.add(at(box(0.36, 0.05, 0.16, mc, { mat: 'paint', ink: 0.003 }), 0, 0.025, 0)); m.add(at(box(0.06, 0.2, 0.1, mc, { mat: 'paint', ink: 0.003 }), 0.14, 0.15, 0));
  m.add(at(box(0.3, 0.07, 0.09, mc, { mat: 'paint', ink: 0.003 }), 0.01, 0.27, 0)); m.add(at(box(0.04, 0.1, 0.05, mc, { mat: 'paint', ink: 0.003 }), -0.13, 0.2, 0));
  m.add(at(cyl(0.06, 0.06, 0.02, '#C9CCD6', { mat: 'metal', ink: 0.002 }, 14).rotateZ(Math.PI / 2), 0.19, 0.24, 0));   // the hand wheel
  m.position.set(-w / 4, h + 0.02, d / 2); g.add(m);
  for (let k = 0; k < r.int(2, 4); k++) g.add(at(cyl(0.05, 0.05, d - 0.1, r.pick(['#E0368F', '#2E3BDB', '#F4F1E8', '#F29A2E', '#2AA198', '#6A4BE0']), { mat: 'fabric', ink: 0.003 }, 10).rotateX(Math.PI / 2), w / 4 - 0.06 + k * 0.06, h + 0.07 + (k % 2) * 0.05, d / 2));
  g.add(at(box(0.3, 0.01, 0.22, r.pick(['#F4F1E8', '#9AD0C2', '#F6E27A']), { mat: 'fabric', ink: 0.002 }), 0.05, h + 0.025, d / 2 + 0.04, r.range(-0.3, 0.3)));   // cut cloth
  const r0 = w / 2 + 0.05, r1 = r0 + 0.5;                                                                     // a rail of finished pieces
  g.add(rod([r0, 1.7, 0.14], [r1, 1.7, 0.14], 0.01, 0.01, '#2A2A35', { mat: 'metal' }));
  for (const x of [r0, r1]) g.add(rod([x, 1.7, 0.14], [x, 1.7, 0.02], 0.008, 0.008, '#2A2A35', { mat: 'metal' }));
  for (let k = 0; k < 3; k++) g.add(at(box(0.16, 0.55, 0.3, r.pick(['#E0368F', '#2E3BDB', '#F4F1E8', '#141026', '#F29A2E']), { mat: 'fabric', ink: 0.004 }), r0 + 0.1 + k * 0.15, 1.38, 0.14, Math.PI / 2 - 0.15 + k * 0.12));
  g.add(at(box(0.3, 0.04, 0.3, wood, { mat: 'wood', ink: 0.003 }), 0, 0.45, d + 0.3)); g.add(at(cyl(0.03, 0.03, 0.43, '#2A2A35', { mat: 'metal', ink: 0.002 }, 6), 0, 0.215, d + 0.3));   // the stool
  g.add(at(sign(r, r.pick(['Tailor', 'Alterations', 'Stitching', 'Tailor & Repairs']), 0.62, 0.2), 0, 2.15, 0.02));
  awning(g, r, w + 0.3, 2.35, 0.8);
  const mid = (r1 - w / 2) / 2; for (const c of g.children) c.position.x -= mid;                                // the table and its rail, centred on the span
  return { g, keeper: { x: r1 - mid + 0.3, z: 0.5, ry: 0 } };   // past the rail, clear of the stool
}
function tuition(r) {
  const g = new THREE.Group();
  g.add(at(sign(r, r.pick(['Tuition', 'Classes', 'Lessons', 'Home Tuition']), 0.5, 0.3), 0, 1.55, 0.015));
  return { g, keeper: null };
}
const KITS = { kitchen, tailoring, tuition };
export function tradeFront(kind, seed, { x, z0, away = 1 }) {
  const k = KITS[kind]; if (!k) return null;
  const o = k(rng(seed)); o.g.position.set(x, 0, z0); o.g.name = 'trade:' + kind;
  if (away < 0) for (const c of o.g.children) { c.position.x = -c.position.x; const q = c.quaternion; q.set(q.x, -q.y, -q.z, q.w); }   // mirror in x (each part is symmetric)
  if (o.keeper) { o.keeper.x *= away; o.keeper.ry = Math.atan2(-away * TURN, 1); }
  o.g.traverse(m => { if (m.isMesh) m.userData.phys ??= 'solid'; });
  if (o.keeper) { o.keeper.x += x; o.keeper.z += z0; }
  return o;
}
