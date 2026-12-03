// Plan -> three.js. The shell (floor, walls cut around doors and windows, skirting, frames, curtains) plus every planned
// item built from its furniture kit with its own child seed. cut: walls drawn as low stubs (dollhouse view for the lab
// and for building cutaways); own: walls get their own materials so a game camera can fade them one by one.
import * as THREE from 'three';
import { rng, childSeed } from '../seed.js';
import { box, at, tiledBox } from '../parts.js';
import { finish } from '../finishes.js';
import { wallLen, wallToRoom } from '../layout.js';
import { makeItem, counterRun } from './furniture.js';
import { PAL } from '../../textures.js';

const T = 0.12;                                       // wall thickness
const HANG_Y = { painting: 'centre', towel_rail: 0.25 };

// one wall: pieces between and around openings, the texture continuous across them
function buildWall(room, w, H, plan, opts, grp) {
  const L = wallLen(room, w), ext = w === 'N' || w === 'S' ? T : 0;   // N/S run over the corners
  const ops = room.openings.filter(o => o.wall === w).sort((a, b) => a.t0 - b.t0);
  const stub = opts.cut?.includes(w) ? (opts.stub ?? 0.18) : 0;
  const fin = finish(plan.wall.kind, plan.wall.a, plan.wall.b, plan.wall.seed);
  const band = plan.band && (plan.type === 'bathroom' || plan.items.some(i => i.wall === w && i.id === 'counter')) ? plan.band : null;
  const bfin = band && finish(band.kind, band.a, band.b, band.seed);
  const top = stub || H;
  // a rectangle of wall [a, b] x [y0, y1] in wall coords, split into band / paint
  const piece = (a, b, y0, y1) => {
    if (b - a < 0.01 || y1 - y0 < 0.01) return;
    const cuts = band ? [[y0, Math.min(y1, band.y0), fin], [Math.max(y0, band.y0), Math.min(y1, band.y1), bfin], [Math.max(y0, band.y1), y1, fin]] : [[y0, y1, fin]];
    for (const [c0, c1, f] of cuts) {
      if (c1 - c0 < 0.01) continue;
      const m = tiledBox(b - a, c1 - c0, T, f.tex, f.tile, { u0: a, v0: c0, ink: 0.01, own: !!opts.own });
      const p = wallToRoom(room, w, (a + b) / 2, -T / 2);
      m.position.set(p.x, (c0 + c1) / 2, p.z); m.rotation.y = p.ry; m.userData.wall = w; grp.add(m);
    }
  };
  let s = -ext;
  for (const o of ops) {
    piece(s, o.t0, 0, top);
    if (!stub) { piece(o.t0, o.t1, 0, o.y0); piece(o.t0, o.t1, o.y1, H); }
    else if (o.kind === 'window') piece(o.t0, o.t1, 0, Math.min(stub, o.y0));
    s = o.t1;
  }
  piece(s, L + ext, 0, top);
  // skirting along the base, broken at doors
  const sk = plan.scheme.trim; let a = 0;
  for (const o of [...ops.filter(o => o.kind === 'door'), { t0: L, t1: L }]) {
    if (o.t0 - a > 0.05) { const p = wallToRoom(room, w, (a + o.t0) / 2, 0.01); grp.add(at(box(o.t0 - a, 0.08, 0.02, sk, { ink: 0.004 }), p.x, 0.04, p.z, p.ry)); }
    a = o.t1;
  }
}

function buildWindow(room, o, plan, r, grp, stubbed) {
  const c = plan.scheme, w = o.t1 - o.t0, h = o.y1 - o.y0, mid = (o.t0 + o.t1) / 2;
  const P = (t, out) => wallToRoom(room, o.wall, t, out);
  const frame = r.pick([c.trim, PAL.white, c.accent, PAL.ink]);
  if (stubbed) return;
  const g = new THREE.Group(), p = P(mid, -T / 2); g.position.set(p.x, 0, p.z); g.rotation.y = p.ry; grp.add(g);
  g.add(at(box(w, h, 0.01, '#CFE3F7', { ink: false, unlit: true }), 0, o.y0 + h / 2, -0.02));                 // sky
  for (const [x, y, bw, bh] of [[0, o.y0 + 0.03, w, 0.06], [0, o.y1 - 0.03, w, 0.06], [-w / 2 + 0.03, o.y0 + h / 2, 0.06, h], [w / 2 - 0.03, o.y0 + h / 2, 0.06, h], [0, o.y0 + h / 2, 0.04, h], ...(h > 1 ? [[0, o.y0 + h * 0.62, w, 0.04]] : [])])
    g.add(at(box(bw, bh, T + 0.02, frame, { ink: 0.005 }), x, y, 0));
  g.add(at(box(w + 0.1, 0.04, T / 2 + 0.12, frame, { ink: 0.005 }), 0, o.y0 - 0.02, T / 2 + 0.04));                 // sill
  if (plan.type !== 'bathroom' && plan.type !== 'kitchen' && r.chance(0.7)) {                                    // curtains, bunched at the sides
    const cc = r.pick([c.fabric, c.fabric2, c.accent2, PAL.cream]), ch = Math.min(room.H - 0.1, o.y1 + 0.15) - Math.max(0.05, o.y0 - 0.3);
    g.add(at(box(w + 0.5, 0.025, 0.025, PAL.ink, { ink: false }), 0, o.y1 + 0.17, T / 2 + 0.08));
    for (const sx of [-1, 1]) for (let k = 0; k < 3; k++)
      g.add(at(box(0.11, ch, 0.05, cc, { ink: 0.005, mat: 'fabric' }), sx * (w / 2 + 0.1 - k * 0.09), o.y1 + 0.15 - ch / 2, T / 2 + 0.1 + (k % 2) * 0.03));
  }
}

function buildDoor(room, o, plan, r, grp, stubbed) {
  const c = plan.scheme, w = o.t1 - o.t0;
  const col = r.pick([c.accent, c.wood, PAL.white, c.accent2]);
  const hinge = wallToRoom(room, o.wall, o.t0 + 0.02, 0.02);
  const leaf = new THREE.Group(); leaf.position.set(hinge.x, 0, hinge.z); leaf.rotation.y = hinge.ry - r.range(0.9, 1.4);                            // swings into the room
  leaf.add(at(box(w - 0.04, 2.05, 0.04, col, { ink: 0.008, mat: 'paint', matAxis: 'y' }), (w - 0.04) / 2, 1.025, 0));
  leaf.add(at(box(0.12, 0.025, 0.04, PAL.ink, { ink: 0.003 }), w - 0.14, 1.0, 0.04));
  if (stubbed) return;                                                       // dollhouse: an open gap, no leaf in the way
  grp.add(leaf);
  const p = wallToRoom(room, o.wall, (o.t0 + o.t1) / 2, -T / 2), frame = c.trim;
  const g = new THREE.Group(); g.position.set(p.x, 0, p.z); g.rotation.y = p.ry; grp.add(g);
  for (const [x, y, bw, bh] of [[-w / 2 - 0.03, 1.07, 0.07, 2.14], [w / 2 + 0.03, 1.07, 0.07, 2.14], [0, 2.13, w + 0.13, 0.07]]) g.add(at(box(bw, bh, T + 0.04, frame, { ink: 0.005 }), x, y, 0));
}

export function buildRoom(plan, opts = {}) {
  const { room, scheme: c } = plan, grp = new THREE.Group(), r = rng(childSeed(plan.seed, 'build'));
  grp.name = `room:${plan.type}:${plan.seed}`;
  const ff = finish(plan.floor.kind, plan.floor.a, plan.floor.b, plan.floor.seed);
  const floor = tiledBox(room.W + 2 * T, 0.1, room.D + 2 * T, ff.tex, ff.tile, { ink: 0.01 }); floor.position.y = -0.05; grp.add(floor);
  for (const w of ['N', 'E', 'S', 'W']) buildWall(room, w, room.H, plan, opts, grp);
  for (const o of room.openings) {
    const stubbed = !!opts.cut?.includes(o.wall);
    if (o.kind === 'window') buildWindow(room, o, plan, r.child('win' + o.wall + o.t0.toFixed(2)), grp, stubbed);
    else buildDoor(room, o, plan, r.child('door'), grp, stubbed);
  }
  plan.items.forEach((it, i) => {
    if (it.hung && opts.cut?.includes(it.wall)) return;                     // nothing hangs on a cut-away wall
    const ir = rng(childSeed(it.seed, 'make' + i));
    let g;
    if (it.id === 'counter') { g = counterRun(ir, { w: it.bw, d: 0.6, h: 0.9 }, c, it.extras || []); g.userData.kit = 'counter'; }
    else g = makeItem(it.id, ir, c, { w: it.bw, d: it.bd, h: it.h }).group;
    if (opts.cut?.includes(it.wall)) g.traverse(o => { if (o.userData.onWall) o.visible = false; });   // mirrors etc. above a cut wall
    let y = 0;
    if (it.hung) y = HANG_Y[it.id] === 'centre' ? it.y + it.h / 2 : it.y + (HANG_Y[it.id] || 0);
    g.position.set(it.x, y, it.z); g.rotation.y = it.ry;
    g.userData.plan = it; grp.add(g);
  });
  grp.userData = { plan, W: room.W, D: room.D, H: room.H };
  return grp;
}
