// 35 buildings r2: a building's outside says what is inside it. Each ground-floor room that meets an outer wall puts its
// own thing on that wall, and each room puts its own thing on the roof over it, so the outside is read off the plan
// (the rooms the program asked for) and never drawn per building type:
//   platform        a long canopy on posts along its outer wall, benches under it         (people wait out of the sun)
//   garage_bay      a roller shutter across its outer wall, a ramp at its foot            (a vehicle drives in)
//   auction_floor, shed, weighbridge, pavilion   a deep open canopy on posts                (work and watching outdoors)
//   classroom, lab, ward, dormitory, staff_room, reading_room   a verandah on posts, each floor (the corridor in the open)
//   kiosk, stall    an awning over a hatch                                                (served through a window)
//   office, cabin, control_room, consult_room, judge_chamber, records   a cooling unit by its outer window
//   auditorium, sports_hall, pool, machine_hall, courtroom, prayer_hall, small_hall, mess_hall   a raised roof with a
//                   strip of glass round it over the room                                 (a tall room, lit from above)
//   glasshouse      a glass ridge roof over the room                                      (plants need the sky)
//   big_kitchen, restaurant, mess_hall   a flue stack                                     (smoke goes up)
//   cold_room, plant_room   a condenser on the roof                                       (cold made, heat thrown out)
//   toilet          a water tank on the roof over it                                      (water by gravity)
//   bandstand       a pointed roof on the roof over it
// Sizes are the body's and the thing's own: posts a body's reach apart, canopies a shade's depth, a tank a day's water.
//   roomFace(b)     a THREE.Group in the building's frame (front +z, as buildings.js)
import * as THREE from 'three';
import { box, cyl, at, due } from './parts.js';

export const RF = {
  canopy: { h: 3.3, d: 3.2, post: 4.2 },      // a platform shade: a bus roof's height, a body lying down's depth deep, posts a span apart
  open: { d: 4.2 },                           // an open work canopy: a cart's length deep
  verandah: { d: 2.0, post: 3.2 },            // a verandah: two people passing, a classroom bay apart
  shutter: { h: 3.6 },                        // a lorry's height
  clere: { h: 1.6 },                          // the raised roof over a tall room: a window strip's height
  flue: { h: 2.6, w: 0.6 },                   // clear of a body on the roof
  tank: { r: 0.65, h: 1.3 },                  // about 1.7 kl: a day's water for a toilet block
};
const nocol = o => { o.userData.phys = 'none'; o.userData.noCollide = true; return o; };
const OPEN = new Set(['auction_floor', 'shed', 'weighbridge', 'pavilion']);
const VERANDAH = new Set(['classroom', 'lab', 'ward', 'dormitory', 'staff_room', 'reading_room']);
const COOL = new Set(['office', 'cabin', 'control_room', 'consult_room', 'judge_chamber', 'records']);
const TALL = new Set(['auditorium', 'sports_hall', 'pool', 'machine_hall', 'courtroom', 'prayer_hall', 'small_hall', 'mess_hall']);
const FLUE = new Set(['big_kitchen', 'restaurant', 'mess_hall']);
const COLD = new Set(['cold_room', 'plant_room']);

// a room's outer wall as a run along the building's skin: x/z of its two ends, its outward normal
function walls(b, c, m) {
  const x0 = m.rect.x0 + (c.ox || 0), x1 = m.rect.x1 + (c.ox || 0), z0 = m.rect.z0, z1 = m.rect.z1, out = [];
  for (const s of m.outside || []) {
    if (s === 'S' && z1 >= b.z1 - 0.3) out.push({ s, a: [x0, b.z1], e: [x1, b.z1], n: [0, 1] });
    if (s === 'N' && z0 <= b.z0 + 0.3) out.push({ s, a: [x1, b.z0], e: [x0, b.z0], n: [0, -1] });
    if (s === 'E' && x1 >= b.x1 - 0.3) out.push({ s, a: [b.x1, z1], e: [b.x1, z0], n: [1, 0] });
    if (s === 'W' && x0 <= b.x0 + 0.3) out.push({ s, a: [b.x0, z0], e: [b.x0, z1], n: [-1, 0] });
  }
  return out;
}
// a slab along a wall run, d deep, at height y, and posts at its outer edge every `post` metres
function lean(g, w, d, y, col, post, th = 0.14) {
  const L = Math.hypot(w.e[0] - w.a[0], w.e[1] - w.a[1]); if (L < 1.5) return;
  const cx = (w.a[0] + w.e[0]) / 2 + w.n[0] * (0.2 + d / 2), cz = (w.a[1] + w.e[1]) / 2 + w.n[1] * (0.2 + d / 2), ry = Math.atan2(w.n[0], w.n[1]);
  g.add(at(box(L - 0.2, th, d, col, { mat: 'concrete', ink: 0.01 }), cx, y, cz, ry));
  if (!post) return;
  const n = Math.max(2, Math.round(L / post) + 1), ux = (w.e[0] - w.a[0]) / L, uz = (w.e[1] - w.a[1]) / L;
  for (let k = 0; k < n; k++) { const t = 0.3 + (L - 0.6) * k / (n - 1), px = w.a[0] + ux * t + w.n[0] * (0.2 + d - 0.2), pz = w.a[1] + uz * t + w.n[1] * (0.2 + d - 0.2);
    g.add(at(cyl(0.11, 0.12, y, '#D8D2C4', { mat: 'concrete' }), px, y / 2, pz)); }
}

export function roomFace(b) { const it = roomFaceSteps(b); let r; while (!(r = it.next()).done); return r.value; }
// the same, stepped: it may yield between rooms (a big building's ran 40 ms in one step)
export function* roomFaceSteps(b) {
  const g = new THREE.Group(); g.name = 'roomface';
  const top = b.floors * b.FH, seen = { tank: 0 };
  for (const c of b.cols) if (c.type === 'unit' && c.unit0) for (const m of c.unit0.rooms) {
    if (g.children.length && due()) yield 'roomface';
    const k = m.type, ox = c.ox || 0, cx = (m.rect.x0 + m.rect.x1) / 2 + ox, cz = (m.rect.z0 + m.rect.z1) / 2, rw = m.rect.x1 - m.rect.x0, rd = m.rect.z1 - m.rect.z0;
    for (const w of walls(b, c, m)) {
      const L = Math.hypot(w.e[0] - w.a[0], w.e[1] - w.a[1]), ry = Math.atan2(w.n[0], w.n[1]), mx = (w.a[0] + w.e[0]) / 2, mz = (w.a[1] + w.e[1]) / 2;
      if (k === 'platform') {
        const y = Math.min(RF.canopy.h, b.FH - 0.3); lean(g, w, RF.canopy.d, y, '#9AA3A8', RF.canopy.post, 0.1);
        g.add(at(box(L - 0.4, 0.06, RF.canopy.d, '#C9C2B2', { mat: 'concrete' }), mx + w.n[0] * (0.2 + RF.canopy.d / 2), 0.03, mz + w.n[1] * (0.2 + RF.canopy.d / 2), ry));   // the platform's own floor, a kerb's height
        for (let t = 2; t < L - 1.5; t += 4.4) { const ux = (w.e[0] - w.a[0]) / L, uz = (w.e[1] - w.a[1]) / L;
          g.add(at(box(1.8, 0.45, 0.45, '#5C6B73', { mat: 'metal' }), w.a[0] + ux * t + w.n[0] * 0.9, 0.225, w.a[1] + uz * t + w.n[1] * 0.9, ry)); }   // benches against the wall
      } else if (k === 'garage_bay') {
        const h = Math.min(RF.shutter.h, b.FH - 0.4), sw = Math.min(L - 1, 4.2);
        g.add(nocol(at(box(sw, h, 0.08, '#8B9196', { mat: 'metal', seg: [1, Math.round(h / 0.12), 1] }), mx + w.n[0] * 0.08, h / 2, mz + w.n[1] * 0.08, ry)));
        g.add(nocol(at(box(sw + 0.4, 0.3, 0.3, '#6E747A', { mat: 'metal' }), mx + w.n[0] * 0.2, h + 0.15, mz + w.n[1] * 0.2, ry)));   // the roller's drum
      } else if (OPEN.has(k)) {
        lean(g, w, RF.open.d, Math.min(b.FH - 0.3, 4.2), '#A79F8F', RF.canopy.post);
      } else if (VERANDAH.has(k) && w.s !== 'S') {
        for (let f = 0; f < b.floors; f++) lean(g, w, RF.verandah.d, f * b.FH + Math.min(b.FH - 0.25, 3.1), '#E3DDD0', RF.verandah.post);
      } else if (k === 'kiosk' || k === 'stall') {
        g.add(at(box(Math.min(L - 0.4, 2.6), 0.08, 1.1, '#C0392B', { mat: 'fabric' }), mx + w.n[0] * 0.75, 2.45, mz + w.n[1] * 0.75, ry));
      } else if (COOL.has(k)) {
        g.add(nocol(at(box(0.85, 0.6, 0.32, '#E9E7E1', { mat: 'plastic', ink: 0.01 }), mx + w.n[0] * 0.38 + (w.e[0] - w.a[0]) / L * 0.9, Math.min(b.FH - 0.9, 2.5), mz + w.n[1] * 0.38 + (w.e[1] - w.a[1]) / L * 0.9, ry)));
      }
    }
    // the roof over it
    if (TALL.has(k) && rw > 4 && rd > 4) {
      const h = RF.clere.h;
      g.add(at(box(rw - 0.6, h, rd - 0.6, '#D9D2C2', { mat: 'plaster', ink: 0.01 }), cx, top + h / 2, cz));
      g.add(nocol(at(box(rw - 0.5, h * 0.45, rd - 0.5, '#4F6A78', { mat: 'glass' }), cx, top + h * 0.55, cz)));
      g.add(at(box(rw - 0.2, 0.16, rd - 0.2, '#8F877A', { mat: 'concrete' }), cx, top + h + 0.08, cz));
    }
    if (k === 'glasshouse' && rw > 3 && rd > 3) {
      for (const s of [-1, 1]) { const half = rd / 2, len = half / Math.cos(0.5), m2 = box(rw - 0.4, 0.05, len, '#BFE3D0', { mat: 'glass' }); m2.position.set(cx, top + Math.tan(0.5) * half / 2, cz + s * half / 2); m2.rotation.x = s * 0.5; g.add(nocol(m2)); }
      g.add(nocol(at(box(rw - 0.3, 0.12, 0.12, '#E8E8E0', { mat: 'metal' }), cx, top + Math.tan(0.5) * rd / 2, cz)));
    }
    if (FLUE.has(k)) g.add(at(box(RF.flue.w, RF.flue.h, RF.flue.w, '#7A6F64', { mat: 'brick', ink: 0.02 }), m.rect.x1 + ox - 0.8, top + RF.flue.h / 2, cz));
    if (COLD.has(k)) g.add(nocol(at(box(1.6, 1.0, 0.9, '#C9CDD0', { mat: 'metal' }), cx, top + 0.5, cz)));
    if (k === 'toilet') { seen.tank++; g.add(nocol(at(cyl(RF.tank.r, RF.tank.r, RF.tank.h, '#2A2A2A', { mat: 'plastic' }), cx, top + 0.25 + RF.tank.h / 2, cz)));
      g.add(nocol(at(box(1.6, 0.25, 1.6, '#9C958A', { mat: 'concrete' }), cx, top + 0.125, cz))); }
    if (k === 'bandstand') { const r = Math.min(rw, rd) / 2; g.add(at(cyl(0.05, r + 0.4, 1.8, '#7B3F2A', { mat: 'clay' }, 8), cx, top + 0.9, cz)); }
  }
  return g;
}
