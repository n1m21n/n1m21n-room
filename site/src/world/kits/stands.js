// Stands for an open-air ground (a stadium; a program row with `stands`): the field, the pitch strip, the boundary
// rope, and terraced banks on the three sides away from the pavilion (the pavilion is the kit A building at +z, the
// road side). Built in the pavilion's frame: x along the ground's width, z along its depth, +z to the road.
//   standsKit({ w, d, seed, gap })  -> THREE.Group (solid parts; bake it), group.userData.rows
// Sizes from a terrace's own build: a row is a tread (0.8 m) and a riser (0.4 m), a bench along each tread, a crush
// rail every fourth row, aisles every 24 m so no seat is more than 12 m from a stair. The bank stops `gap` short of
// the pavilion side so the road front stays open, and its depth is what fits between the field and the edge.
import * as THREE from 'three';
import { box, at } from '../parts.js';
import { rng } from '../seed.js';

const TREAD = 0.8, RISER = 0.4, AISLE = 24, AISLE_W = 1.4, ROWS_MAX = 14;
const CONC = { mat: 'concrete', ink: 0.012 }, STEEL = { mat: 'metal', ink: 0.006 }, PAINT = { mat: 'paint', ink: 0.004 };

export function standsKit({ w, d, seed = 1, gap = 30 }) {
  const g = new THREE.Group(), r = rng(seed);
  const hw = w / 2 - 4, hd = d / 2 - 4;                                   // the bank's back: 4 m in from the ground's edge
  const field = Math.min(hw, hd) * 0.62;                                   // the field: an oval in what is left
  const rows = Math.max(4, Math.min(ROWS_MAX, Math.floor((Math.min(hw, hd) - field - 6) / TREAD)));
  const depth = rows * TREAD, colours = ['#2F6FA8', '#C8402E', '#E2B43A', '#3E8A5A'], tone = r.pick(colours);
  // one bank: along local x from -L/2 to L/2, its front row at z = 0, rising to -z; placed by (cx, cz, ry)
  const bank = (L, cx, cz, ry, roof) => {
    const b = new THREE.Group(), n = Math.max(1, Math.round(L / AISLE));
    for (let k = 0; k < rows; k++) {
      const z = -k * TREAD - TREAD / 2, y = (k + 1) * RISER;
      b.add(at(box(L, y, TREAD, '#B9B2A4', CONC), 0, y / 2, z));                         // the step, down to the ground
      for (let s = 0; s < n; s++) {                                                       // benches between the aisles
        const x0 = -L / 2 + s * L / n + AISLE_W / 2, x1 = -L / 2 + (s + 1) * L / n - AISLE_W / 2;
        b.add(at(box(x1 - x0, 0.06, 0.3, k % 2 ? tone : '#D9D4C8', PAINT), (x0 + x1) / 2, y + 0.42, z + 0.15));
        for (let x = x0 + 0.25; x < x1; x += 4) b.add(at(box(0.08, 0.4, 0.08, '#6E6A62', STEEL), x, y + 0.2, z + 0.15));
      }
      if (k % 4 === 3) b.add(at(box(L, 0.05, 0.05, '#8A8F96', STEEL), 0, y + 1.05, z + TREAD / 2 - 0.05));   // crush rail
    }
    for (let s = 0; s <= n; s++) {                                                        // aisle steps (two per row)
      const x = -L / 2 + s * L / n;
      for (let k = 0; k < rows * 2; k++) b.add(at(box(AISLE_W, 0.05, TREAD / 2, '#E8E2D2', PAINT), x, (k + 1) * RISER / 2 + 0.02, -k * TREAD / 2 - TREAD / 4));
    }
    const top = rows * RISER;
    b.add(at(box(L, 0.9, 0.2, '#A39C8E', CONC), 0, top + 0.45, -depth - 0.1));           // the back wall
    b.add(at(box(L, 1.1, 0.06, '#8A8F96', STEEL), 0, 0.55, 0.4));                         // the front fence
    for (let x = -L / 2; x <= L / 2; x += 3) b.add(at(box(0.06, 1.2, 0.06, '#5E636A', STEEL), x, 0.6, 0.4));
    if (roof) {                                                                           // the main stand's cantilever roof
      for (let x = -L / 2; x <= L / 2 + 0.01; x += 8) b.add(at(box(0.3, top + 4.5, 0.3, '#6E737A', STEEL), x, (top + 4.5) / 2, -depth - 0.4));
      const rf = new THREE.Group(); rf.add(at(box(L + 1, 0.18, depth + 2, '#D2D6DA', { mat: 'metal', ink: 0.004 }), 0, 0, 0));
      rf.position.set(0, top + 4.4, -depth / 2 + 0.6); rf.rotation.x = -0.08; b.add(rf);
    }
    b.position.set(cx, 0, cz); b.rotation.y = ry; g.add(b);
    return b;
  };
  const back = bank(2 * hw - 2 * depth, 0, -hd + depth, 0, true);                          // the far bank faces the road, roofed
  bank(2 * hd - gap, -hw + depth, -gap / 2, Math.PI / 2, false);           // the two side banks face in, short of the road front
  bank(2 * hd - gap, hw - depth, -gap / 2, -Math.PI / 2, false);
  void back;
  // the field: a pitch strip, a boundary rope on short posts
  g.add(at(box(3.05, 0.02, 20.12, '#C8B07A', { mat: 'earth', ink: false }), 0, 0.05, 0));   // the pitch: 22 yards by 10 ft
  for (const s of [-1, 1]) for (let k = -1; k <= 1; k++) g.add(at(box(0.04, 0.71, 0.04, '#F2EEE4', PAINT), k * 0.11, 0.4, s * 10.06));   // the stumps
  const rope = field * 0.96, ry = Math.min(1, hd / hw);
  for (let k = 0; k < 96; k++) { const a = k / 96 * Math.PI * 2; g.add(at(box(0.06, 0.35, 0.06, '#E8E2D2', PAINT), Math.cos(a) * rope, 0.18, Math.sin(a) * rope * ry)); }
  // floodlights at the four corners: a lattice mast and a bank of lamps tilted to the middle
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const x = sx * (hw + 2), z = sz * (hd + 2), H = 32, m = new THREE.Group();
    for (const [dx, dz] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) m.add(at(box(0.12, H, 0.12, '#7A7F86', STEEL), dx, H / 2, dz));
    for (let y = 2; y < H; y += 2.5) { m.add(at(box(1.1, 0.06, 0.06, '#7A7F86', STEEL), 0, y, -0.5)); m.add(at(box(1.1, 0.06, 0.06, '#7A7F86', STEEL), 0, y, 0.5)); m.add(at(box(0.06, 0.06, 1.1, '#7A7F86', STEEL), -0.5, y, 0)); m.add(at(box(0.06, 0.06, 1.1, '#7A7F86', STEEL), 0.5, y, 0)); }
    const head = new THREE.Group();
    head.add(at(box(5, 3, 0.25, '#4A4E54', STEEL), 0, 0, 0));
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) head.add(at(box(1, 0.8, 0.1, '#F4F6EA', { ink: false, unlit: true }), -1.8 + i * 1.2, -0.95 + j * 0.95, 0.15));
    head.position.set(0, H + 1.5, 0); head.rotation.y = Math.atan2(-x, -z); head.rotation.x = 0.35; m.add(head);
    m.position.set(x, 0, z); g.add(m);
  }
  g.userData.rows = rows;
  return g;
}
