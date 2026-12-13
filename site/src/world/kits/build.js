// Plan -> three.js. The shell (floor, walls cut around doors and windows, skirting, frames, curtains) plus every planned
// item built from its furniture kit with its own child seed. cut: walls drawn as low stubs (dollhouse view for the lab
// and for building cutaways); own: walls get their own materials so a game camera can fade them one by one.
import * as THREE from 'three';
import { rng, childSeed } from '../seed.js';
import { box, cyl, at, tiledBox, due } from '../parts.js';
import { finish } from '../finishes.js';
import { wallLen, wallToRoom } from '../layout.js';
import { makeItem, counterRun, ceilingFan, FURN } from './furniture.js';
import './furniture_public.js';                         // room pack P1's pieces join FURN
import './furniture_learning.js';                       // room pack P2's pieces join FURN
import { PAL } from '../../textures.js';
const FAN_SEE = 3;                                 // m past its room's walls the turning blades are still drawn (through a door)
import { roomDetail } from './detail.js';
import { WEAR_VARIANTS } from '../finishes.js';

const T = 0.12;                                       // wall thickness
const HANG_Y = { painting: 'centre', towel_rail: 0.25 };
// plan 20: which worn variant of its finishes a room wears (0: new; opts.detail false: the plain room, for before/after)
const wearOf = (plan, opts) => (opts.detail === false ? 0 : 1 + plan.seed % WEAR_VARIANTS);

// one wall: pieces between and around openings, the texture continuous across them
function buildWall(room, w, H, plan, opts, grp) {
  // half: walls shared with a neighbour room inside a unit, each side builds its own half of the thickness
  const th = x => (opts.half?.includes(x) ? T / 2 : T), Tw = th(w);
  const L = wallLen(room, w);
  const e0 = w === 'N' ? th('W') : w === 'S' ? th('E') : 0, e1 = w === 'N' ? th('E') : w === 'S' ? th('W') : 0;   // N/S run over the corners
  const ops = room.openings.filter(o => o.wall === w).sort((a, b) => a.t0 - b.t0);
  const stub = opts.cut?.includes(w) ? (opts.stub ?? 0.18) : 0;
  const wr = wearOf(plan, opts), fin = finish(plan.wall.kind, plan.wall.a, plan.wall.b, plan.wall.seed, wr);
  const band = plan.band && (plan.type === 'bathroom' || plan.band.all || plan.items.some(i => i.wall === w && i.id === 'counter')) ? plan.band : null;
  const bfin = band && finish(band.kind, band.a, band.b, band.seed, wr);
  const top = stub || H;
  // a rectangle of wall [a, b] x [y0, y1] in wall coords, split into band / paint
  const piece = (a, b, y0, y1) => {
    if (b - a < 0.01 || y1 - y0 < 0.01) return;
    const cuts = band ? [[y0, Math.min(y1, band.y0), fin], [Math.max(y0, band.y0), Math.min(y1, band.y1), bfin], [Math.max(y0, band.y1), y1, fin]] : [[y0, y1, fin]];
    for (const [c0, c1, f] of cuts) {
      if (c1 - c0 < 0.01) continue;
      const m = tiledBox(b - a, c1 - c0, Tw, f.tex, f.tile, { u0: a, v0: c0, ink: 0.01, own: !!opts.own });
      const p = wallToRoom(room, w, (a + b) / 2, -Tw / 2);
      m.position.set(p.x, (c0 + c1) / 2, p.z); m.rotation.y = p.ry; m.userData.wall = w; grp.add(m);
    }
  };
  let s = -e0;
  for (const o of ops) {
    piece(s, o.t0, 0, top);
    if (!stub) { piece(o.t0, o.t1, 0, o.y0); piece(o.t0, o.t1, o.y1, H); }
    else if (o.kind === 'window') piece(o.t0, o.t1, 0, Math.min(stub, o.y0));
    s = o.t1;
  }
  piece(s, L + e1, 0, top);
  // skirting along the base, broken at doors
  const sk = plan.scheme.trim; let a = 0;
  for (const o of [...ops.filter(o => o.kind === 'door'), { t0: L, t1: L }]) {
    if (o.t0 - a > 0.05) { const p = wallToRoom(room, w, (a + o.t0) / 2, 0.01); grp.add(at(box(o.t0 - a, 0.08, 0.02, sk, { mat: 'wood', ink: 0.004 }), p.x, 0.04, p.z, p.ry)); }
    a = o.t1;
  }
}

function buildWindow(room, o, plan, r, grp, stubbed) {
  const c = plan.scheme, w = o.t1 - o.t0, h = o.y1 - o.y0, mid = (o.t0 + o.t1) / 2;
  const P = (t, out) => wallToRoom(room, o.wall, t, out);
  const frame = r.pick([c.trim, PAL.white, c.accent, PAL.ink]);
  if (stubbed) return;
  const g = new THREE.Group(), p = P(mid, -T / 2); g.position.set(p.x, 0, p.z); g.rotation.y = p.ry; grp.add(g);
  g.add(at(box(w, h, 0.01, '#CFE3F7', { ink: false, unlit: true, mat: 'daypane' }), 0, o.y0 + h / 2, -0.02));   // sky
  for (const [x, y, bw, bh] of [[0, o.y0 + 0.03, w, 0.06], [0, o.y1 - 0.03, w, 0.06], [-w / 2 + 0.03, o.y0 + h / 2, 0.06, h], [w / 2 - 0.03, o.y0 + h / 2, 0.06, h], [0, o.y0 + h / 2, 0.04, h], ...(h > 1 ? [[0, o.y0 + h * 0.62, w, 0.04]] : [])])
    g.add(at(box(bw, bh, T + 0.02, frame, { mat: 'paint', ink: 0.005 }), x, y, 0));
  g.add(at(box(w + 0.1, 0.04, T / 2 + 0.12, frame, { mat: 'paint', ink: 0.005 }), 0, o.y0 - 0.02, T / 2 + 0.04));                 // sill
  if (plan.type !== 'bathroom' && plan.type !== 'kitchen' && (plan.public ? plan.curtains && r.chance(0.85) : r.chance(0.7))) {                                    // curtains, bunched at the sides
    const cc = r.pick([c.fabric, c.fabric2, c.accent2, PAL.cream]), ch = Math.min(room.H - 0.1, o.y1 + 0.15) - Math.max(0.05, o.y0 - 0.3);
    g.add(at(box(w + 0.5, 0.025, 0.025, PAL.ink, { mat: 'metal', ink: false }), 0, o.y1 + 0.17, T / 2 + 0.08));
    for (const sx of [-1, 1]) for (let k = 0; k < 3; k++)
      g.add(at(box(0.11, ch, 0.05, cc, { ink: 0.005, mat: 'fabric' }), sx * (w / 2 + 0.1 - k * 0.09), o.y1 + 0.15 - ch / 2, T / 2 + 0.1 + (k % 2) * 0.03));
  }
}

function buildDoor(room, o, plan, r, grp, stubbed) {
  const c = plan.scheme, w = o.t1 - o.t0;
  const col = r.pick([c.accent, c.wood, PAL.white, c.accent2]);
  const hinge = wallToRoom(room, o.wall, o.t0 + 0.02, 0.02);
  if (o.leaf === false) return;                                              // the other side of a unit door: its room owns leaf and frame
  if (o.shutter) {                                                            // a rolling shutter, drawn up: the drum over the opening, its guides
    if (stubbed) return;
    const p = wallToRoom(room, o.wall, (o.t0 + o.t1) / 2, -T / 2), g = new THREE.Group(), sc = r.pick(['#7A8088', '#5E7C6A', '#8A8478', '#4A6A8A']);
    g.position.set(p.x, 0, p.z); g.rotation.y = p.ry; grp.add(g);
    const drum = at(cyl(0.17, 0.17, w + 0.1, sc, { ink: 0.006, mat: 'metal' }, 12), 0, o.y1 + 0.18, -T / 2 - 0.12); drum.rotation.z = Math.PI / 2; g.add(drum);
    g.add(at(box(w + 0.1, 0.22, 0.03, sc, { ink: 0.005, mat: 'metal', matAxis: 'x' }), 0, o.y1 - 0.1, -T / 2 - 0.05));   // the last slats hanging below the drum
    for (const x of [-1, 1]) g.add(at(box(0.06, o.y1, 0.08, sc, { ink: 0.005, mat: 'metal' }), x * (w / 2 + 0.03), o.y1 / 2, -T / 2 - 0.04));
    return;
  }
  // swings into the room and stands open near the wall (under 80 deg a 1 m door left him under his 0.6 m); the way in (he
  // just came through it) stands wide open, so the lens can follow him. Over 1.3 m it is a pair of leaves, one per jamb: a
  // single 1.8 m leaf stood out into the room like a wall and shut the post office's queue lanes off
  const swing = r.range(1.42, 1.55), ang = o.entrance ? 1.5 : swing, two = w > 1.3, lw = two ? w / 2 : w;
  if (stubbed) return;                                                       // dollhouse: an open gap, no leaf in the way
  for (const side of two ? [0, 1] : [0]) {
    const h = side ? wallToRoom(room, o.wall, o.t1 - 0.02, 0.02) : hinge, leaf = new THREE.Group();
    leaf.position.set(h.x, 0, h.z); leaf.rotation.y = side ? h.ry + Math.PI + ang : h.ry - ang;
    leaf.add(at(box(lw - 0.04, 2.05, 0.04, col, { ink: 0.008, mat: 'paint', matAxis: 'y' }), (lw - 0.04) / 2, 1.025, 0));
    leaf.add(at(box(0.12, 0.025, 0.04, PAL.ink, { mat: 'metal', ink: 0.003 }), lw - 0.14, 1.0, side ? -0.04 : 0.04));
    grp.add(leaf);
  }
  const p = wallToRoom(room, o.wall, (o.t0 + o.t1) / 2, -T / 2), frame = c.trim;
  const g = new THREE.Group(); g.position.set(p.x, 0, p.z); g.rotation.y = p.ry; grp.add(g);
  for (const [x, y, bw, bh] of [[-w / 2 - 0.03, 1.07, 0.07, 2.14], [w / 2 + 0.03, 1.07, 0.07, 2.14], [0, 2.13, w + 0.13, 0.07]]) g.add(at(box(bw, bh, T + 0.04, frame, { mat: 'paint', ink: 0.005 }), x, y, 0));
}

export function buildRoom(plan, opts = {}) {
  const it = buildRoomSteps(plan, opts); let s;
  while (!(s = it.next()).done);
  return s.value;
}
// the same, stepped (the interiors runtime's time slices): yields once the build clock is due, after the walls, each
// opening and each item. A big public room is a few hundred parts, too much for one slice
export function* buildRoomSteps(plan, opts = {}) {
  const { room, scheme: c } = plan, grp = new THREE.Group(), r = rng(childSeed(plan.seed, 'build'));
  grp.name = `room:${plan.type}:${plan.seed}`;
  const ff = finish(plan.floor.kind, plan.floor.a, plan.floor.b, plan.floor.seed, wearOf(plan, opts));
  const th = x => (opts.half?.includes(x) ? T / 2 : T);
  const floor = tiledBox(room.W + th('W') + th('E'), 0.1, room.D + th('N') + th('S'), ff.tex, ff.tile, { ink: 0.01 });
  floor.position.set((th('E') - th('W')) / 2, -0.05, (th('S') - th('N')) / 2); grp.add(floor);
  for (const w of ['N', 'E', 'S', 'W']) { buildWall(room, w, room.H, plan, opts, grp); if (due()) yield 'wall'; }
  let nd = 0;
  for (const o of room.openings) {
    const stubbed = !!opts.cut?.includes(o.wall);
    if (o.kind === 'window') buildWindow(room, o, plan, r.child('win' + o.wall + o.t0.toFixed(2)), grp, stubbed);
    else buildDoor(room, o, plan, r.child(nd++ ? 'door' + nd : 'door'), grp, stubbed);
    if (due()) yield 'opening';
  }
  for (const [i, it] of plan.items.entries()) {
    if (it.hung && opts.cut?.includes(it.wall)) continue;                   // nothing hangs on a cut-away wall
    const ir = rng(childSeed(it.seed, 'make' + i));
    let g;
    if (it.id === 'counter') { g = counterRun(ir, { w: it.bw, d: 0.6, h: 0.9 }, c, it.extras || []); g.userData.kit = 'counter'; }
    else g = makeItem(it.id, ir, c, { w: it.bw, d: it.bd, h: it.h, flap: it.flap }).group;
    if (opts.cut?.includes(it.wall)) g.traverse(o => { if (o.userData.onWall) o.visible = false; });   // mirrors etc. above a cut wall
    let y = 0;
    if (it.hung) y = (HANG_Y[it.id] ?? (FURN[it.id]?.hangCentre ? 'centre' : 0)) === 'centre' ? it.y + it.h / 2 : it.y + (HANG_Y[it.id] || 0);
    g.position.set(it.x, y, it.z); g.rotation.y = it.ry;
    // a use point is where a body stands: a hung piece's (a notice board, a blackboard) is on the floor under it, not at
    // the height it hangs (it put the townsperson reading it, and the hero, in the air)
    if (it.hung && g.userData.use) g.userData.use = g.userData.use.map(u => ({ ...u, y: (u.y || 0) - y }));
    for (const u of g.userData.use || []) if (u.queue) u.queue = `${plan.type}:${plan.seed}:${i}:${u.queue}`;   // queues are global ids: one line per window per room
    g.userData.plan = it; grp.add(g);
    if (due()) yield it.id;
  }
  if (plan.type !== 'bathroom' && !plan.noFan && !opts.noFan) {                            // the ceiling fan, centred (over the bed / sofa side a little)
    const fan = ceilingFan(r.child('fan'), c, room.H > 2.85 ? 0.45 : 0.32); fan.position.set(0, room.H, 0); fan.name = 'ceiling fan'; grp.add(fan);
    fan.userData.blades.userData.detail = [-room.W / 2 - FAN_SEE, -room.H, -room.D / 2 - FAN_SEE, room.W / 2 + FAN_SEE, 0.1, room.D / 2 + FAN_SEE];   // its room and a few metres round it
  }
  if (opts.detail !== false) { if (due()) yield 'fan'; grp.add(roomDetail(plan, { cut: opts.cut })); }   // plan 20: wear, corner shade, clutter (three draw calls)
  grp.userData = { plan, W: room.W, D: room.D, H: room.H };
  return grp;
}

// three.js: every room at its place. cut/stub as in buildRoom, applied to every wall (a plan cutaway) when cut === 'all'
export function buildUnit(unit, opts = {}) {
  const g = new THREE.Group(); g.name = `unit:${unit.kind}:${unit.seed}`;
  for (const m of unit.rooms) {
    const cut = opts.cut === 'all' ? ['N', 'E', 'S', 'W'] : opts.cut;
    const rg = buildRoom(m.plan, { half: m.half, cut, stub: opts.stub, own: opts.own, detail: opts.detail });
    rg.position.set((m.rect.x0 + m.rect.x1) / 2, 0, (m.rect.z0 + m.rect.z1) / 2);
    g.add(rg);
  }
  g.userData = { unit, W: unit.W, D: unit.D, H: unit.H };
  return g;
}
