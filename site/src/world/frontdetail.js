// 35 buildings r3: the front a passer-by reads. A building's character (its hue, age, upkeep and means: the same one
// its rooms are painted from, kits/rooms_public.js) decides its paint and what its people have put on it, and its own
// rooms decide what stands outside them. Nothing is listed per building type except the few things a trade cannot do
// without (a cinema its poster frames, a market its crates), and those read off the rooms too.
//   paintFront(F, ch)        recolours a facade in place from the building's character
//   frontDetail(b, seed)     a THREE.Group in the building's frame (front +z, as buildings.js)
import * as THREE from 'three';
import { box, cyl, at, tmat } from './parts.js';
import { rng, childSeed } from './seed.js';
import { streetDoorSpans } from './kits/buildings.js';

export const FD = {
  paintS: [0.12, 0.4], paintL: [0.62, 0.83], trimL: [0.36, 0.52], greyAge: 0.5,       // chalky paint, never loud; old paint greys
  shade: { d: 0.5, th: 0.08, over: 0.18 },                                             // a sunshade: a forearm deep, past the window by a hand
  bar: { gap: 0.16, t: 0.025, proud: 0.09 },                                           // grille bars a child's head apart, just off the glass
  wall: 0.17,                                                                           // the outer face past the room's wall (wall + skin)
  clear: 3.7,                                                                           // ground kept clear either side of the street door (the widest porch)
  pot: { r: 0.22, h: 0.36 }, bench: { w: 1.5, h: 0.45, d: 0.42 }, bin: { r: 0.28, h: 0.9 },
  bike: { r: 0.31, gap: 0.55 },                                                         // a 26 inch wheel; parked a handlebar apart
  course: { h: 0.14, d: 0.09 },                                                         // the ledge at each floor slab, a brick's edge proud
  pier: { w: 0.28, d: 0.1, gap: 3.2 },                                                  // piers where the frame's columns stand, a room's span apart
  tooth: { w: 0.16, h: 0.14, d: 0.16, gap: 0.42 },                                      // the brackets under the parapet
  pipe: 0.055,                                                                          // a rain pipe's radius
  mural: { min: 2.4, h: 2.2 },                                                          // a blank stretch this wide takes a painting
  arch: { t: 0.09, rise: 0.55 },                                                        // [S] a moulding a hand wide; the head over a window a low curve
  plinth: { h: 0.45, d: 0.07 },
  blind: { min: 3.2, gap: 1.7, w: 0.75, h: 1.3 }, // [S] a row of blind arched windows where a long wall has none                                                         // [S] a knee-high base band
};
const nocol = o => { o.userData.phys = 'none'; o.userData.noCollide = true; return o; };
const hsl = (h, s, l) => '#' + new THREE.Color().setHSL((((h % 360) + 360) % 360) / 360, s, l).getHexString();
const lerp = ([a, b], t) => a + (b - a) * t;
const ARCH = new THREE.TorusGeometry(1, 0.075, 4, 12, Math.PI), TUFT = new THREE.IcosahedronGeometry(1, 0);
// a curved head of moulding over an opening: half-width half, springing at y, on a wall facing ry
function arch(g, x, y, z, ry, half, rise, col) {
  const m = box(1, 1, 1, col, { mat: 'concrete', ink: false }); m.geometry = ARCH;
  m.position.set(x, y, z); m.rotation.y = ry; m.scale.set(half, half * rise, FD.arch.t * 8); g.add(nocol(m));
}
// a soft faceted tuft of leaves or flowers
function tuft(g, x, y, z, s, col, turn) {
  const m = box(1, 1, 1, col, { mat: 'leaf', ink: false }); m.geometry = TUFT;
  m.position.set(x, y, z); m.rotation.set(turn, turn * 2.3, 0); m.scale.set(s, s * 0.85, s); g.add(nocol(m));
}

export function paintFront(F, ch) {
  const dull = 1 - ch.age * FD.greyAge * (1 - ch.upkeep);
  const s = lerp(FD.paintS, ch.means * 0.5 + ch.upkeep * 0.5) * dull, l = lerp(FD.paintL, ch.upkeep);
  const wall = hsl(ch.hue, s, l), trim = hsl(ch.hue + (ch.means > 0.5 ? 180 : 20), s * 0.8, lerp(FD.trimL, ch.means));
  F.a = F.b = wall; F.trim = trim; F.door = hsl(ch.hue + 140, 0.34, 0.42); F.frame = hsl(ch.hue + 180, 0.25, 0.22);
  if (F.base) F.base.a = hsl(ch.hue, s * 0.6, l * 0.7);
  if (F.para) F.para = F.para.map((_, i) => hsl(ch.hue + 150 + i * 24, s + 0.1, 0.52));
  if (F.accent) F.accent = trim;
  return F;
}

// every window on an outer wall, floor by floor: its middle on the wall face, which way out, its size
function* windows(b) {
  for (const c of b.cols) {
    if (c.type !== 'unit' || !c.unit0) continue;
    for (const m of c.unit0.rooms) for (const o of m.openings || []) {
      if (o.kind !== 'window' || !(m.outside || []).includes(o.wall)) continue;
      const rc = m.rect, t = (o.t0 + o.t1) / 2, e = FD.wall;
      const [x, z, nx, nz] = o.wall === 'N' ? [rc.x0 + t, rc.z0 - e, 0, -1] : o.wall === 'S' ? [rc.x1 - t, rc.z1 + e, 0, 1]
        : o.wall === 'E' ? [rc.x1 + e, rc.z0 + t, 1, 0] : [rc.x0 - e, rc.z1 - t, -1, 0];
      yield { x: x + (c.ox || 0), z: z + (c.oz || 0), nx, nz, ry: Math.atan2(nx, nz), w: o.t1 - o.t0, y0: o.y0, y1: o.y1, wall: o.wall, room: m.type };
    }
  }
}

function potPlant(g, r, x, z, col) {
  g.add(at(cyl(FD.pot.r, FD.pot.r * 0.72, FD.pot.h, col, { mat: 'clay', ink: 0.006 }, 10), x, FD.pot.h / 2, z));
  const n = r.int(2, 4), green = r.pick(['#52744A', '#6C8A55', '#426453', '#849A58']);
  for (let k = 0; k < n; k++) { const s = r.range(0.13, 0.24);
    tuft(g, x + r.range(-0.1, 0.1), FD.pot.h + s * 0.7 + k * 0.1, z + r.range(-0.1, 0.1), s, green, r.range(0, 3)); }
}
function bike(g, r, x, z, col) {
  const R = FD.bike.r;
  for (const s of [-0.5, 0.5]) { const w = new THREE.Mesh(new THREE.TorusGeometry(R, 0.025, 6, 18), tmat('#1C1C1E', { mat: 'rubber' })); w.position.set(x, R, z + s * 0.95); w.rotation.y = Math.PI / 2; g.add(nocol(w)); }
  const bar = (len, y, dz, tilt) => { const m = box(0.035, 0.035, len, col, { mat: 'paint', ink: false }); m.position.set(x, y, z + dz); m.rotation.x = tilt; g.add(len > 0.9 ? m : nocol(m)); };   // the main tube is solid: nobody walks through a parked bike
  bar(0.95, 0.5, 0, 0); bar(0.6, 0.62, -0.22, 0.8); bar(0.55, 0.64, 0.25, -0.8);
  g.add(nocol(at(box(0.1, 0.05, 0.22, '#2A2A2A', { mat: 'rubber', ink: false }), x, 0.86, z - 0.22)));
  g.add(nocol(at(box(0.46, 0.035, 0.035, '#2A2A2A', { mat: 'metal', ink: false }), x, 0.94, z + 0.4)));
}

export function frontDetail(b, seed) {
  const g = new THREE.Group(); g.name = 'frontdetail';
  const unit = b.cols.find(c => c.type === 'unit' && c.unit0); if (!unit) return g;
  const ch = unit.unit0.home.char, r = rng(childSeed(seed, 'front')), F = b.facade, front = b.z1 + FD.wall;
  // what this building's people do to windows: shade them (heat), bar them (something worth taking), grow under them
  const shade = r.chance(0.35 + ch.age * 0.5), barred = r.chance(0.2 + ch.means * 0.5), blooms = ch.upkeep * ch.means > r.range(0.15, 0.6);
  const awning = !shade && r.chance(0.6), cloth = hsl(r.range(0, 360), 0.34, 0.55), pot = r.pick(['#B5603C', '#D4874F', '#E8E2D4', hsl(ch.hue + 180, 0.4, 0.45)]);
  const shadeCol = r.chance(0.5) ? F.trim : '#E4DED2';
  const ground = [];
  for (const w of windows(b)) {
    if (w.wall === 'S') ground.push(w);
    for (let f = 0; f < b.floors; f++) {
      const y = f * b.FH, W = w.w + FD.shade.over * 2;
      const off = d => [w.x + w.nx * d, w.z + w.nz * d];
      if (shade) { const [x, z] = off(FD.shade.d / 2);
        g.add(nocol(at(box(W, FD.shade.th, FD.shade.d, shadeCol, { mat: 'concrete', ink: 0.008 }), x, y + w.y1 + 0.1, z, w.ry))); }
      else if (!awning && w.y0 < 1.6) arch(g, w.x + w.nx * 0.03, y + w.y1 + 0.02, w.z + w.nz * 0.03, w.ry, w.w / 2 + 0.06, FD.arch.rise, shadeCol);
      else if (awning && w.y0 < 1.6) { const [x, z] = off(0.34), m = box(W, 0.04, 0.72, cloth, { mat: 'fabric', ink: 0.006 });
        m.position.set(x, y + w.y1 + 0.02, z); m.rotation.order = 'YXZ'; m.rotation.y = w.ry; m.rotation.x = 0.45; g.add(nocol(m)); }
      if (barred && f === 0) {
        const [x, z] = off(FD.bar.proud), h = w.y1 - w.y0, n = Math.max(2, Math.round(w.w / FD.bar.gap));
        const tx = -w.nz, tz = w.nx;
        for (let k = 0; k <= n; k++) { const s = -w.w / 2 + w.w * k / n; g.add(nocol(at(box(FD.bar.t, h, FD.bar.t, F.frame, { mat: 'steel', ink: false }), x + tx * s, w.y0 + h / 2, z + tz * s, w.ry))); }
        for (const yy of [w.y0, w.y0 + h * 0.5, w.y1]) g.add(nocol(at(box(w.w + 0.05, FD.bar.t, FD.bar.t, F.frame, { mat: 'steel', ink: false }), x, yy, z, w.ry)));
      }
      if (blooms && w.y0 > 0.5 && r.chance(0.7)) {
        const [x, z] = off(0.17);
        g.add(nocol(at(box(w.w * 0.9, 0.16, 0.22, pot, { mat: 'clay', ink: 0.005 }), x, y + w.y0 - 0.12, z, w.ry)));
        const bloom = r.pick(['#C9728E', '#D89A62', '#E2D58C', '#B85A5A', '#9A80BC']);
        for (let k = 0; k < Math.max(2, Math.round(w.w / 0.28)); k++) { const s = r.range(-w.w * 0.4, w.w * 0.4);
          tuft(g, x - w.nz * s, y + w.y0 + 0.02, z + w.nx * s, 0.11, k % 2 ? bloom : '#5C7E46', s * 7); }
      }
    }
  }
  // the forecourt: only along the front, clear of the doors and of rooms that open onto it (a bay, a platform, a stall)
  const rooms = unit.unit0.rooms, busy = rooms.filter(m => (m.outside || []).includes('S') && ['platform', 'garage_bay', 'kiosk', 'stall', 'auction_floor', 'shed', 'weighbridge', 'pavilion'].includes(m.type))
    .map(m => [m.rect.x0 + unit.ox, m.rect.x1 + unit.ox]);
  const doors = streetDoorSpans(b).map(d => d[0]);
  const free = (x, half) => x - half > b.x0 + 0.2 && x + half < b.x1 - 0.2 && !doors.some(d => Math.abs(d - x) < FD.clear / 2 + half) && !busy.some(([a, e]) => x + half > a && x - half < e);
  const taken = [], claim = half => { for (let k = 0; k < 24; k++) { const x = r.range(b.x0 + half + 0.3, b.x1 - half - 0.3);
    if (free(x, half) && !taken.some(([a, h]) => Math.abs(a - x) < h + half + 0.2)) { taken.push([x, half]); return x; } } return null; };
  // the entrance is the symmetrical thing: a round head over the door and a matched pair of pots
  for (const [x, , w, h] of streetDoorSpans(b)) {
    arch(g, x, h + 0.04, front + 0.05, 0, w / 2 + 0.14, 1, shadeCol);
    for (const s of [-1, 1]) { const px = x + s * (w / 2 + 0.5);
      if (px > b.x0 + 0.3 && px < b.x1 - 0.3 && !busy.some(([a, e]) => px > a && px < e)) potPlant(g, rng(childSeed(seed, 'pair' + x.toFixed(1))), px, front + FD.pot.r + 0.08, pot); }
  }
  // a notice board where people are told things: any building the public queues in
  if (rooms.some(m => ['counter_hall', 'waiting', 'reading_room'].includes(m.type)) && r.chance(0.75)) {
    const x = claim(0.9);
    if (x != null) { const z = front + 0.55;
      for (const s of [-0.7, 0.7]) g.add(at(box(0.07, 1.9, 0.07, '#4A4A4C', { mat: 'metal' }), x + s, 0.95, z));
      g.add(at(box(1.55, 0.95, 0.07, '#7A5636', { mat: 'wood', ink: 0.008 }), x, 1.45, z));
      for (let k = 0; k < r.int(3, 8); k++) g.add(nocol(at(box(r.range(0.18, 0.32), r.range(0.22, 0.38), 0.015, r.pick(['#F4F1E6', '#F2E49A', '#CFE3F7', '#F7C6C0']), { mat: 'paper', ink: false }), x + r.range(-0.55, 0.55), 1.45 + r.range(-0.22, 0.22), z + 0.045))); }
  }
  // bikes of those who work here, as many as the rooms are for
  const bikes = Math.min(6, Math.round(rooms.length * r.range(0.2, 0.7)));
  if (bikes) { const x = claim(bikes * FD.bike.gap / 2); if (x != null) for (let k = 0; k < bikes; k++) bike(g, r, x - bikes * FD.bike.gap / 2 + FD.bike.gap * (k + 0.5), front + 0.8, hsl(r.range(0, 360), 0.3, 0.4)); }
  // somewhere to sit and wait outside
  for (let k = 0; k < (rooms.some(m => m.type === 'waiting') ? r.int(1, 2) : 0); k++) { const x = claim(FD.bench.w / 2); if (x == null) break;
    const B = FD.bench, z = front + 0.45;
    g.add(at(box(B.w, 0.07, B.d, '#8C5A34', { mat: 'wood', ink: 0.006 }), x, B.h, z));
    g.add(at(box(B.w, 0.4, 0.06, '#8C5A34', { mat: 'wood', ink: 0.006 }), x, B.h + 0.35, z - B.d / 2));
    for (const s of [-1, 1]) g.add(at(box(0.08, B.h, B.d, '#3E4448', { mat: 'metal' }), x + s * (B.w / 2 - 0.1), B.h / 2, z)); }
  // plants by the wall, more where it is looked after
  for (let k = 0; k < Math.round(ch.upkeep * 8); k++) { const x = claim(FD.pot.r); if (x == null) break; potPlant(g, r, x, front + FD.pot.r + 0.08, pot); }
  // a bin, a hose reel or a water tap
  if (r.chance(0.7)) { const x = claim(FD.bin.r); if (x != null) {
    g.add(at(cyl(FD.bin.r, FD.bin.r * 0.85, FD.bin.h, r.pick(['#2F7A4A', '#2F5E9E', '#6E747A']), { mat: 'plastic', ink: 0.008 }, 12), x, FD.bin.h / 2, front + FD.bin.r + 0.1));
    g.add(nocol(at(cyl(FD.bin.r + 0.03, FD.bin.r + 0.03, 0.06, '#2A2A2C', { mat: 'plastic' }, 12), x, FD.bin.h + 0.03, front + FD.bin.r + 0.1))); } }
  // goods by the door where goods come
  if (rooms.some(m => ['store', 'stall', 'auction_floor', 'shed', 'cold_room', 'pharmacy', 'big_kitchen'].includes(m.type)) && r.chance(0.55)) {
    const x = claim(0.7); if (x != null) for (let k = 0; k < r.int(2, 6); k++) { const s = r.range(0.34, 0.5), col = r.pick(['#B58A56', '#9C6F3E', '#C7A06A']);
      g.add(at(box(s, s * 0.7, s, col, { mat: 'wood', ink: 0.008 }), x - 0.4 + (k % 3) * 0.42, s * 0.35 + Math.floor(k / 3) * 0.36, front + 0.42, r.range(-0.2, 0.2))); } }
  // a show house shows what is on: lit poster frames along the front
  if (rooms.some(m => m.type === 'auditorium')) for (let k = 0; k < 4; k++) { const x = claim(0.65); if (x == null) break;
    g.add(nocol(at(box(1.2, 1.7, 0.08, '#2A2224', { mat: 'metal', ink: 0.008 }), x, 1.55, front + 0.05)));
    const hue = r.range(0, 360);
    g.add(nocol(at(box(1.02, 1.5, 0.02, hsl(hue, 0.7, 0.45), { unlit: true }), x, 1.55, front + 0.1)));
    g.add(nocol(at(box(0.55, 0.7, 0.025, hsl(hue + 160, 0.75, 0.6), { unlit: true }), x + r.range(-0.15, 0.15), 1.65, front + 0.11)));
    g.add(nocol(at(box(0.85, 0.18, 0.03, '#F6EFD8', { unlit: true }), x, 1.0, front + 0.12))); }
  // a clock where people are due at a time
  if (rooms.some(m => ['counter_hall', 'classroom', 'platform', 'courtroom'].includes(m.type)) && b.floors * b.FH > 4 && r.chance(0.55)) {
    const x = (b.x0 + b.x1) / 2, y = b.floors * b.FH - 0.9;
    const face = cyl(0.55, 0.55, 0.1, '#F6F2E4', { mat: 'paint' }, 20); face.position.set(x, y, front + 0.12); face.rotation.x = Math.PI / 2; g.add(nocol(face));
    g.add(nocol(at(box(0.06, 0.38, 0.02, '#1C1C1E', { mat: 'metal', ink: false }), x, y + 0.17, front + 0.19)));
    g.add(nocol(at(box(0.28, 0.06, 0.02, '#1C1C1E', { mat: 'metal', ink: false }), x + 0.12, y, front + 0.19)));
  }
  architecture(g, b, r, ch, front);
  return g;
}

// the wall itself: ledges at the floors, piers between the windows, brackets under the parapet, rain pipes, and a painting
// where a long stretch has no window (a show house's side, a shed's front)
function architecture(g, b, r, ch, front) {
  const F = b.facade, top = b.floors * b.FH, e = FD.wall, W = b.x1 - b.x0, D = b.z1 - b.z0, cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
  const C = FD.course, stone = r.chance(0.5) ? F.trim : '#E4DED2';
  const faces = { S: { len: W, at: t => [b.x0 + t, b.z1 + e], n: [0, 1] }, N: { len: W, at: t => [b.x0 + t, b.z0 - e], n: [0, -1] },
    E: { len: D, at: t => [b.x1 + e, b.z0 + t], n: [1, 0] }, W: { len: D, at: t => [b.x0 - e, b.z0 + t], n: [-1, 0] } };
  const holes = [...windows(b)], doors = streetDoorSpans(b).map(d => d[0]);
  const open = (side, t, half) => { const [x, z] = faces[side].at(t), along = side === 'N' || side === 'S';
    return holes.some(w => w.wall === side && Math.abs(along ? w.x - x : w.z - z) < w.w / 2 + half + 0.1) || (side === 'S' && doors.some(d => Math.abs(d - x) < FD.clear / 2 + half)); };
  const piers = r.chance(0.4 + ch.means * 0.5), teeth = r.chance(0.25 + ch.age * 0.6);
  for (const [side, S] of Object.entries(faces)) {
    const [nx, nz] = S.n, ry = Math.atan2(nx, nz), put = (t, y, w, h, d, col, o) => { const [x, z] = S.at(t); g.add(nocol(at(box(w, h, d, col, o), x + nx * d / 2, y, z + nz * d / 2, ry))); };
    for (let t = 0.25; t < S.len; t += 0.5) if (!(side === 'S' && doors.some(d => Math.abs(d - (b.x0 + t)) < FD.clear / 2))) put(t, FD.plinth.h / 2, 0.5, FD.plinth.h, FD.plinth.d, '#B7AE9E', { mat: 'concrete', ink: false });
    put(S.len / 2, top + C.h / 2, S.len + 0.36, C.h, C.d * 2, stone, { mat: 'concrete', ink: 0.007 });
    for (let f = 1; f <= b.floors; f++) put(S.len / 2, f * b.FH - C.h / 2, S.len + 0.2, C.h, C.d, stone, { mat: 'concrete', ink: 0.007 });
    const n = Math.max(1, Math.round(S.len / FD.pier.gap));
    if (piers) for (let k = 0; k <= n; k++) { const t = Math.min(S.len - 0.2, Math.max(0.2, S.len * k / n));
      if (!open(side, t, FD.pier.w / 2)) put(t, top / 2, FD.pier.w, top, FD.pier.d, stone, { mat: 'plaster', ink: 0.007 }); }
    if (teeth) for (let t = 0.3; t < S.len - 0.2; t += FD.tooth.gap) put(t, top - C.h - FD.tooth.h / 2, FD.tooth.w, FD.tooth.h, FD.tooth.d, stone, { mat: 'concrete', ink: false });
    // the longest windowless stretch of this wall takes a painting, where the building has means or youth enough
    let best = null, from = null;
    for (let t = 0.5; t <= S.len - 0.25; t += 0.25) {
      const busy = open(side, t, 0.2) || t > S.len - 0.5;
      if (!busy && from == null) from = t;
      if (busy && from != null) { if (!best || t - from > best[1] - best[0]) best = [from, t]; from = null; }
    }
    const painted = best && best[1] - best[0] >= FD.mural.min && r.chance(side === 'S' ? 0.65 : 0.4);
    if (painted) {
      const w = Math.min(4.8, best[1] - best[0] - 0.4), t = (best[0] + best[1]) / 2, y = b.floors > 1 ? b.FH + 1.4 : Math.min(top - FD.mural.h / 2 - 0.4, 2.7), hue = r.range(0, 360);
      put(t, y, w, FD.mural.h, 0.03, hsl(hue, 0.28, 0.83), { mat: 'paint', ink: 0.012 });
      const lean = r.chance(0.5) ? 1 : -1;                                 // one big shape, two small, off centre, room to breathe
      [[-0.2, 0, 0.36, 0.62], [0.24, 0.2, 0.14, 0.24], [0.3, -0.22, 0.1, 0.14]].forEach(([u, v, pw, ph], k) => { const [x, z] = S.at(t + lean * u * w), d = 0.04 + k * 0.004;
        g.add(nocol(at(box(pw * w, ph * FD.mural.h, 0.012, hsl(hue + [150, 0, 40][k], 0.4, [0.5, 0.42, 0.62][k]), { mat: 'paint', ink: false }), x + nx * d, y + v * FD.mural.h, z + nz * d, ry))); });
    }
    // the kit's arched bays, so a shed wall is not one flat slab: high up where a tall single storey is blank above its
    // windows, else along a long stretch that has neither window nor painting
    const B = FD.blind, under = holes.reduce((m, w) => w.wall === side ? Math.max(m, w.y1) : m, 2.6), tall = b.floors === 1 && top - under > B.h + 1.1;
    const run = tall ? [0.6, S.len - 0.6] : !painted && best && best[1] - best[0] >= B.min ? best : null;
    if (run) { const len = run[1] - run[0], k = Math.floor(len / B.gap), h = Math.min(B.h, top * 0.4), y = tall ? (under + top) / 2 - 0.2 : top - C.h - h / 2 - B.w / 2 - 0.15;
      for (let i = 0; i < k; i++) { const t = run[0] + len * (i + 0.5) / k, [x, z] = S.at(t);
        put(t, y, B.w + 0.16, h + 0.08, 0.04, stone, { mat: 'concrete', ink: 0.007 });
        put(t, y, B.w, h - 0.06, 0.055, '#56666C', { mat: 'glass', ink: false });
        put(t, y, 0.05, h - 0.06, 0.07, stone, { mat: 'concrete', ink: false });
        arch(g, x + nx * 0.06, y + h / 2, z + nz * 0.06, ry, B.w / 2 + 0.06, FD.arch.rise, stone);
        put(t, y - h / 2 - 0.08, B.w + 0.3, 0.1, 0.12, stone, { mat: 'concrete', ink: 0.007 }); } }
  }
  // rain pipes down two corners, clamped at each floor
  for (const [x, z] of r.shuffle([[b.x0 - e - 0.08, b.z1 - 0.35], [b.x1 + e + 0.08, b.z1 - 0.35], [b.x0 - e - 0.08, b.z0 + 0.35], [b.x1 + e + 0.08, b.z0 + 0.35]]).slice(0, 2)) {
    g.add(nocol(at(cyl(FD.pipe, FD.pipe, top, '#6E747A', { mat: 'plastic', ink: 0.005 }, 8), x, top / 2, z)));
    for (let f = 0; f < b.floors; f++) g.add(nocol(at(box(0.18, 0.05, 0.18, '#3E4448', { mat: 'metal', ink: false }), x, f * b.FH + 1.4, z)));
  }
  // a lamp each side of the street door
  for (const d of doors) for (const s of [-1, 1]) { const x = d + s * (FD.clear / 2 - 0.15); if (x < b.x0 + 0.2 || x > b.x1 - 0.2) continue;
    g.add(nocol(at(box(0.08, 0.08, 0.22, '#2B2B2B', { mat: 'metal' }), x, 2.35, front + 0.11)));
    g.add(nocol(at(box(0.2, 0.3, 0.2, '#F4E3A1', { mat: 'glass', unlit: true }), x, 2.18, front + 0.24))); }
}
