// Shop interiors: the ground-floor unit behind a shopfront, fitted out for its kind (grocery aisles, a kiosk's wall of
// small goods, clothes rails, a cafe's counter and tables, record bins), with a counter where the keeper stands and
// a seeded price list. Frame: the unit's centre on its floor, x across the frontage, +z toward the street (the
// shopfront), so the door side matches the shopfront's doorAt. Pure plan (planFit) + build (buildFit), like the kits.
// Fixtures and goods come from shopgoods.js (sizes from research/open-world/design/refs/shops.md); the cafe reuses
// the cafe heroes (assets/cafe.js) in the shop's own colours.
import * as THREE from 'three';
import { rng, childSeed } from '../seed.js';
import { box, at, canvasTex, tiledBox, bake } from '../parts.js';
import { CAFE, cafeLook } from '../assets/cafe.js';
import {
  GOODS, GOODS_COL, bucket, gondola, chiller, till, newsRack, packWall, sweetJars, produceStand, priceCard, crate,
  clothesRail, nestTables, mannequin, fittingRoom, mirror, recordBin, sleeveWall, listeningPost, poster, faceRow,
} from './shopgoods.js';

export { GOODS };
// merge a group of hero parts into a few meshes, keeping the group's own place and turn
const baked = grp => { const o = bake(grp); o.position.copy(grp.position); o.quaternion.copy(grp.quaternion); grp.traverse(m => m.geometry?.dispose()); return o; };
export function priceList(s) {
  const r = rng(childSeed(s.seed, 'prices'));
  return (GOODS[s.kind] || []).map(g => ({ ...g, price: Math.max(1, Math.round(g.price * r.range(0.85, 1.15))) }));
}
// one cafe look per shop, shared by its front (shops.js) and its inside: the cafe heroes in the shop's own colours
export const cafeLookOf = s => ({ ...cafeLook(rng(childSeed(s.seed, 'cafelook'))), brand: s.bg, brand2: s.fg, name: s.name });

// the room's look per kind: wall, floor pattern and colours, fixture colour; each a short seeded choice
const LOOKS = {
  grocery: { wall: ['#F4EFD8', '#E6F0E4', '#F6E9D8', '#EAF2F4'], floor: [['check', '#EDEBE2', '#C9D6CF'], ['check', '#F1E9D2', '#E3B7A0'], ['tile', '#E8E2D0', '#D4CCB8']], fix: ['#E6E1D3', '#FBF8E8', '#D8E4E0'] },
  kiosk: { wall: ['#F6E27A', '#F7A39F', '#9AD0C2', '#B8B5F0'], floor: [['check', '#B9B4A8', '#A9A496'], ['tile', '#C9C2B0', '#B0A890']], fix: ['#8C5A3C', '#3A3550', '#2A2340'] },
  clothes: { wall: ['#F1E9D2', '#FBF8E8', '#E8E2EE', '#F4E4DA'], floor: [['board', '#C9A27A', '#BC9468'], ['board', '#D8C8A8', '#C8B898'], ['tile', '#E8E2D0', '#DCD4C0']], fix: ['#141026', '#C8A27A', '#FBF8E8'] },
  cafe: { wall: ['#E8C6A0', '#F1E9D2', '#DDE6D8', '#F4D8C8'], floor: [['board', '#8C5A3C', '#7A4C32'], ['check', '#EDEBE2', '#3A3550'], ['tile', '#C8553D', '#B04A34']], fix: ['#5A4A6E', '#6B3A26', '#141026'] },
  clinic: { wall: ['#EEF4F0', '#F4F2EA', '#E4EEF2', '#F2EEE4'], floor: [['tile', '#E8E6DE', '#D4D2C8'], ['check', '#EDEBE2', '#C9D6CF']], fix: ['#FBF8E8', '#E6E1D3', '#C9D6CF'] },
  'game room': { wall: ['#2E4A3A', '#3A3550', '#E8C6A0', '#DDE6D8'], floor: [['board', '#8C5A3C', '#7A4C32'], ['check', '#EDEBE2', '#3A3550'], ['tile', '#C9C2B0', '#B0A890']], fix: ['#5A4A32', '#3A3550', '#2A2340'] },
  records: { wall: ['#B8B5F0', '#3A3550', '#F2643A', '#9AD0C2'], floor: [['board', '#3A3550', '#2E2A42'], ['check', '#141026', '#3A3550'], ['board', '#8C5A3C', '#7A4C32']], fix: ['#8C5A3C', '#141026', '#C8A27A'] },
};
const floorTex = {};
const floorOf = ([kind, a, b]) => floorTex[kind + a + b] ||= canvasTex(64, 64, (g, w, h) => {
  g.fillStyle = a; g.fillRect(0, 0, w, h); g.fillStyle = b;
  if (kind === 'check') { g.fillRect(0, 0, w / 2, h / 2); g.fillRect(w / 2, h / 2, w / 2, h / 2); }
  else if (kind === 'tile') { g.fillRect(0, 0, w, 2); g.fillRect(0, 0, 2, h); g.fillRect(0, h / 2, w, 2); g.fillRect(w / 2, 0, 2, h); }
  else for (let y = 0; y < h; y += 16) { g.fillRect(0, y, w, 2); g.fillRect(((y / 16) % 2) * w / 2, y, 2, 16); }
});

// the plan: counter, keeper and customer spots (unit frame), so the world can stand the keeper and know where to talk
export function planFit(s, W, D) {
  const door = s.doorAt || 1, side = -door;                                 // the counter sits across from the door
  const kiosk = s.kind === 'kiosk';
  const counter = kiosk ? { x: 0, z: -D / 2 + 1.6, w: Math.min(W - 0.5, 4), d: 0.55 } : { x: side * (W / 2 - 0.75), z: D / 2 - 2.0 - Math.min(1.2, D * 0.1), w: 0.55, d: Math.min(2.6, 1.3 + D * 0.1) };
  const keeper = kiosk ? { x: 0, z: counter.z - 0.65, ry: 0 } : { x: side * (W / 2 - 0.3), z: counter.z, ry: side > 0 ? -Math.PI / 2 : Math.PI / 2 };
  const talk = kiosk ? { x: 0, z: counter.z + 0.7 } : { x: counter.x - side * 0.75, z: counter.z };
  return { door, side, counter, keeper, talk, W, D };
}

// the fitted unit. cut: the cutaway walls (1 m, so the camera sees in), as the building's interiors
export function buildFit(s, W, D, FH, { cut = true } = {}) {
  const g = new THREE.Group(), r = rng(childSeed(s.seed, 'fit')), P = planFit(s, W, D), wallH = cut ? 1.0 : FH - 0.05;
  const LK = LOOKS[s.kind] || LOOKS.grocery, L = { wall: r.pick(LK.wall), floor: r.pick(LK.floor), fix: r.pick(LK.fix) };
  const B = bucket(0.0025), Bf = bucket(0.005);
  g.name = `shopfit:${s.kind}:${s.seed}`;
  // fixtures in a moved frame: both buckets move together; sub(...) is a group in the same frame for glass and pictures
  const sub = (x, z, ry, y = 0) => { const q = new THREE.Group(); q.position.set(x, y, z); q.rotation.y = ry; g.add(q); return q; };
  const put = (x, z, ry, fn, y = 0) => B.in(x, y, z, ry, () => Bf.in(x, y, z, ry, () => fn(sub(x, z, ry, y))));
  const facing = sd => -sd * Math.PI / 2;                                   // a fixture on the wall at x side sd, facing in
  const onWall = (sd, z, fn, off = 0.08, y = 0) => put(sd * (W / 2 - off), z, facing(sd), fn, y);
  const backing = (len, h, col = L.fix) => { if (cut) Bf.box(col, len, h, 0.03, [0, h / 2, -0.03]); };   // cut walls are low: wall things get a board

  // the shell: floor, walls (cut low), a skirting line
  g.add(at(tiledBox(W, 0.04, D, floorOf(L.floor), 0.6, { mat: { check: 'lino', tile: 'glaze' }[L.floor[0]] || 'wood', ink: false }), 0, 0.02, 0));
  g.add(at(box(W, wallH, 0.08, L.wall, { mat: 'plaster', ink: 0.006 }), 0, wallH / 2, -D / 2 + 0.04));
  for (const sx of [-1, 1]) g.add(at(box(0.08, wallH, D, L.wall, { mat: 'plaster', ink: 0.006 }), sx * (W / 2 - 0.04), wallH / 2, 0));
  Bf.box('#3A3550', W - 0.16, 0.1, 0.02, [0, 0.05, -D / 2 + 0.09]);
  for (const sx of [-1, 1]) Bf.box('#3A3550', 0.02, 0.1, D, [sx * (W / 2 - 0.09), 0.05, 0]);

  const C = P.counter, side = P.side, door = P.door, back = -D / 2 + 0.3;
  // the free floor: wall to wall less the counter's strip, back fittings to the entry zone; fittings fill it on a grid
  const xa = side > 0 ? -W / 2 + 0.6 : -W / 2 + 1.9, xb = side > 0 ? W / 2 - 1.9 : W / 2 - 0.6;
  const za = back + 0.7, zb = D / 2 - 1.7;
  const grid = (a, e, step, pad) => { const n = Math.max(1, Math.floor((e - a - 2 * pad) / step) + 1), w = (n - 1) * step, o = (a + e) / 2 - w / 2; return [...Array(n).keys()].map(k => o + k * step); };
  const zc0 = C.z - C.d / 2 - 0.35;                                         // where the counter side wall is free, behind the counter
  // the side counter (every kind but the kiosk): a till turned to face the shop floor
  const sideTill = (o = {}) => put(C.x, C.z, facing(side), () => till(B, Bf, r, C.d, { body: o.body || L.fix, top: o.top || '#FBF8E8', face: o.face ?? (r.chance(0.5) ? s.bg : null) }));

  if (s.kind === 'grocery') {
    const strip = r.pick(['#F4D35E', '#E8263F', '#2E9E5B', s.bg]), h = r.pick([1.5, 1.6, 1.8]);
    const doors = W > 4.5 ? 3 : 2, cw = doors * 0.7;
    put(side * (W / 2 - 0.12 - cw / 2), -D / 2 + 0.46, 0, q => chiller(B, Bf, q, r, doors, { head: s.bg, word: r.pick(['COLD DRINKS', 'DAIRY', 'FRESH', 'CHILLED']) }));
    const bl = W - 0.3 - cw - 0.1;                                          // the back wall bay beside the chiller
    if (bl > 0.8) put(-side * (W / 2 - 0.15 - bl / 2), -D / 2 + 0.1, 0, () => { gondola(B, Bf, r, bl, 1.9, { double: false, dep: 0.42, col: L.fix, strip, fill: s.fill }); backing(bl, 1.9); });
    const dl = zb - back - 0.6;                                             // the door-side wall bay
    if (dl > 0.9) onWall(door, (back + 0.6 + zb) / 2, () => { gondola(B, Bf, r, dl, h, { double: false, dep: 0.38, col: L.fix, strip, fill: s.fill }); backing(dl, h); }, 0.1);
    const sl = zc0 - back - 0.6;                                            // the counter-side wall bay, behind the till
    if (sl > 0.9) onWall(side, (back + 0.6 + zc0) / 2, () => { gondola(B, Bf, r, sl, h, { double: false, dep: 0.38, col: L.fix, strip, fill: s.fill }); backing(sl, h); }, 0.1);
    sideTill({ body: L.fix });
    const produce = W >= 3.4, zEnd = produce ? zb - 1.25 : zb - 0.3, len = zEnd - (za + 0.2);
    // aisles: double gondolas with end caps, running toward the street
    if (len > 1.2 && xb - xa > 1.0) for (const x of grid(xa + 0.1, xb - 0.1, 1.95, 0.45)) put(x, (za + 0.2 + zEnd) / 2, Math.PI / 2, () => gondola(B, Bf, r, len, Math.min(h, 1.5), { double: true, dep: 0.36, col: L.fix, strip, ends: true, fill: s.fill }));
    if (produce) {                                                          // the produce island, met first
      const pl = Math.min(1.8, xb - xa - 0.2), px = (xa + xb) / 2, pz = zb - 0.45;
      put(px, pz, 0, q => { for (const k of produceStand(B, r, pl, 2)) { const c = s.cards?.length && r.chance(0.6) ? s.cards[r.int(0, s.cards.length - 1)] : null; if (c) priceCard(q, c, k.x, k.y + 0.12, k.z + 0.12); } });   // 35 Markets r2: the grocer's own prices
    }
    put(door * (W / 2 - 0.55), D / 2 - 0.75, 0, () => { for (let k = 0; k < 4; k++) B.in(0, 0.01 + k * 0.07, 0, r.range(-0.08, 0.08), () => crate(B, 0.42, 0.3, 0.2, r.pick(['#E8263F', '#2E3BDB', '#2E9E5B']))); });   // stacked baskets
  }

  if (s.kind === 'kiosk') {
    const pw = Math.min(W - 0.3, 4.2);                                      // the wall of small packs behind him
    put(0, -D / 2 + 0.26, 0, () => packWall(B, Bf, r, pw, 2.0, L.fix));
    put(C.x, C.z, 0, () => till(B, Bf, r, C.w, { body: L.fix, top: '#FBF8E8', face: s.bg }));
    if (C.w > 1.4) put(C.x + C.w / 2 - 0.75, C.z + 0.12, 0, q => sweetJars(B, q, r, C.w > 2.4 ? 3 : 2), 0.97);
    // the lotto stand: a little desk with a slip rack at the counter's end
    if (W / 2 - C.w / 2 > 0.65) put(C.x - door * (C.w / 2 + 0.35), C.z + 0.2, 0, () => { Bf.box(s.bg, 0.4, 1.1, 0.3, [0, 0.55, 0]); Bf.box('#FBF8E8', 0.42, 0.03, 0.34, [0, 1.11, 0], [-0.25, 0, 0]); for (let k = 0; k < 3; k++) B.box(r.pick(['#F4D35E', '#E8263F', '#FBF8E8']), 0.09, 0.12, 0.01, [-0.12 + k * 0.12, 0.75, 0.16]); });
    const fz = C.z + 1.0 + 0.7;
    if (fz + 0.7 < D / 2 - 1.2) onWall(side, fz, q => chiller(B, Bf, q, r, 2, { head: s.bg, word: 'COLD' }), 0.46);
    onWall(door, D / 2 - 1.1, () => newsRack(B, r, 0.8), 0.35);            // the paper rack by the door
    const wl = D / 2 - 1.7 - (C.z + 0.8);                                   // shelves on the door side, the customer's side
    if (wl > 0.9) onWall(door, C.z + 0.8 + wl / 2, () => { gondola(B, Bf, r, wl, 1.5, { double: false, dep: 0.3, set: 'kiosk', col: L.fix, strip: s.bg }); backing(wl, 1.5); }, 0.1);
    const z0 = C.z + 1.5, len = D / 2 - 2.3 - z0;                           // a wide kiosk is a corner store: low stands in the middle
    if (W > 5.5 && len > 1.2) for (const x of grid(-W / 2 + 1.6, W / 2 - 1.6, 2.2, 0.2)) put(x, z0 + len / 2, Math.PI / 2, () => gondola(B, Bf, r, len, 1.1, { double: true, dep: 0.3, set: 'kiosk', col: L.fix, strip: s.bg, ends: true }));
  }

  if (s.kind === 'clothes') {
    const fw = 1.0, pal = null;
    put(side * (W / 2 - 0.12 - fw / 2), -D / 2 + 0.6, 0, q => fittingRoom(B, Bf, q, r, fw, { curtain: r.pick([s.bg, '#E0368F', '#3A3550', '#8A1F3D']) }));
    const bl = W - 0.3 - fw - 0.15;                                         // the back wall: a rail, folded stacks on a shelf above
    if (bl > 0.8) put(-side * (W / 2 - 0.15 - bl / 2), -D / 2 + 0.4, 0, () => {
      clothesRail(B, Bf, r, bl, { h: 1.55, wall: true, palette: pal }); backing(bl, 2.1);
      Bf.box(L.fix, bl, 0.03, 0.34, [0, 1.95, -0.15]);
      for (let x = -bl / 2 + 0.2; x < bl / 2 - 0.15; x += 0.36) { const col = r.pick(GOODS_COL), m = r.int(3, 6); for (let k = 0; k < m; k++) B.box(r.chance(0.8) ? col : r.pick(GOODS_COL), 0.3, 0.028, 0.24, [x, 1.98 + k * 0.03, -0.15]); }
    });
    const dl = zb - back - 0.4;
    if (dl > 0.8) onWall(door, (back + 0.4 + zb) / 2, () => { clothesRail(B, Bf, r, dl, { h: 1.55, wall: true }); backing(dl, 1.8); }, 0.42);
    const sl = zc0 - back - 0.9;
    if (sl > 0.8) onWall(side, (back + 0.9 + zc0) / 2 + 0.3, () => { clothesRail(B, Bf, r, sl, { h: 1.55, wall: true }); backing(sl, 1.8); }, 0.42);
    onWall(door, back + 0.55, q => mirror(Bf, q, 0.55, 1.75, L.fix === '#FBF8E8' ? '#141026' : L.fix), 0.1);
    sideTill({ body: L.fix === '#FBF8E8' ? '#C8A27A' : L.fix });
    const xs = grid(xa + 0.6, xb - 0.6, 2.1, 0.2), zs = grid(za + 0.8, zb - 0.6, 2.4, 0.2);
    if (xb - xa > 1.5) xs.forEach((x, k) => zs.forEach((z, m) => {
      if ((k + m) % 2 === 0) put(x, z, r.pick([0, Math.PI / 2]) + r.range(-0.1, 0.1), () => nestTables(B, Bf, r, { wood: L.fix === '#141026' ? '#C8A27A' : L.fix === '#FBF8E8' ? '#D8C8A8' : L.fix }));
      else put(x, z, Math.PI / 2, () => clothesRail(B, Bf, r, 1.4, { h: 1.5 }));
    }));
    const mz = Math.min(zb - 0.2, zs[zs.length - 1] + 1.3);                 // two mannequins near the door, looking out
    for (const dx of [-0.45, 0.45]) if (mz > za && xb - xa > 1.0) put((xa + xb) / 2 + dx, mz, r.range(-0.3, 0.3), () => mannequin(B, r));
  }

  if (s.kind === 'cafe') {
    const Lc = cafeLookOf(s), cr = r.child('cafe');
    const mk = (k, slot, x, y, z, ry = 0, over = {}) => { const a = CAFE[k], sp = { ...a.spec(cr.child(slot), Lc), ...over }; const q = a.make(sp, Lc); q.position.set(x, y, z); q.rotation.y = ry; return [q, sp]; };
    // the counter set against the side wall: counter, machine and grinder facing the barista, the case, the menu board
    const cnt = new THREE.Group(), cs = CAFE.counter.spec(cr.child('counter'), Lc);
    cs.L = Math.max(2.4, Math.min(cs.L, zb - back - 0.5));
    const span = cs.L / 2, cz = Math.min(Math.max(C.z, back + 0.3 + span), D / 2 - 1.4 - span);
    cnt.add(at(CAFE.counter.make(cs, Lc), 0, 0, 0.75));
    cnt.add(mk('espresso-machine', 'm', -cs.L / 2 + 0.6, 1.05, 0.68, Math.PI)[0]);
    cnt.add(mk('grinder', 'g', -cs.L / 2 + 1.12, 1.05, 0.62, Math.PI)[0]);
    cnt.add(mk('pastry-case', 'p', cs.L / 2 - 1.15, 1.05, 0.78)[0]);
    if (!cut) cnt.add(mk('menu-board', 'b', 0.7, 0, 0.0)[0]);
    cnt.position.set(side * (W / 2 - 0.08), 0, cz); cnt.rotation.y = facing(side); g.add(baked(cnt));
    // shelves of tins and jars on the back wall; a bench seat under them when the room is wide
    const sw = Math.min(2.4, W - 1.6);
    if (sw > 0.8) put(-side * 0.4, -D / 2 + 0.1, 0, () => {
      backing(sw, 1.9);
      for (const y of [1.35, 1.7]) { Bf.box(Lc.woodD, sw, 0.03, 0.22, [0, y, 0.11]); faceRow(B, r, -sw / 2 + 0.05, sw / 2 - 0.05, y + 0.015, 0.2, 0.2, 0.25, 'cafe'); }
    });
    const bench = W > 3.8;
    if (bench) {
      const bw = W - 2.4, bx = -side * 0.5;
      put(bx, -D / 2 + 0.32, 0, () => { Bf.box(Lc.woodD, bw, 0.42, 0.45, [0, 0.21, 0]); B.box(Lc.brand, bw - 0.04, 0.07, 0.43, [0, 0.455, 0.01]); B.box(Lc.brand, bw - 0.04, 0.45, 0.08, [0, 0.72, -0.19], [-0.12, 0, 0]); });
    }
    // tables: one chair kind for the whole room, two chairs each (one when the table is at the bench)
    const tables = new THREE.Group(), chair = cr.pick(['chair-bentwood', 'chair-steel', 'chair-wood']), chairOver = CAFE[chair].spec(cr.child('chair'), Lc), tOver = CAFE['table-bistro'].spec(cr.child('table'), Lc);
    const zs = grid(za + (bench ? 0.5 : 0), zb - 0.2, 1.7, 0.45), xs = grid(xa, xb, 1.8, 0.55);
    for (const x of xs) for (const z of zs) {
      tables.add(mk('table-bistro', 't', x, 0, z, 0, tOver)[0]);
      const atBench = bench && z === zs[0] && z - (-D / 2 + 0.55) < 1.0;
      for (const sx of atBench ? [1] : [-1, 1]) tables.add(mk(chair, 'c', x, 0, z + sx * 0.55, sx > 0 ? Math.PI : 0, chairOver)[0]);
      if (!cut) { B.rod('#141026', [x, 2.45, z], [x, 2.75, z], 0.006); B.lathe(Lc.brand2, [[0.02, 0.3], [0.05, 0.28], [0.14, 0.08], [0.15, 0]], [x, 2.15, z], 16); }
    }
    g.add(baked(tables));
    if (W > 4.0) { const [pl] = mk('planter', 'pl', door * (W / 2 - 0.7), 0, D / 2 - 1.0); g.add(baked(pl)); }
  }

  if (s.kind === 'records') {
    const wood = L.fix === '#141026' ? '#8C5A3C' : L.fix;
    const dl = zb - back - 0.3;                                             // sleeves faced out above a row of bins on the door side
    if (dl > 0.9) onWall(door, (back + 0.3 + zb) / 2, () => { sleeveWall(B, Bf, r, dl, 2, 1.25, wood); backing(dl, 2.0, '#141026'); }, 0.1);
    if (dl > 0.9) onWall(door, (back + 0.3 + zb) / 2, () => recordBin(B, Bf, r, Math.min(dl, 3.2), { wood }), 0.36);
    const sl = zc0 - back - 0.3;                                            // sleeves on the counter-side wall, behind the till
    if (sl > 0.9) onWall(side, (back + 0.3 + zc0) / 2, () => { sleeveWall(B, Bf, r, sl, 2, 1.25, wood); backing(sl, 2.0, '#141026'); }, 0.1);
    // the back wall: posters over low shelves of crates; the listening post in the door-side corner
    const bw = W - 1.4;
    put(-door * 0.35, -D / 2 + 0.1, 0, q => {
      backing(bw, 1.0, wood);
      Bf.box(wood, bw, 0.03, 0.42, [0, 0.42, 0.21]);
      for (let x = -bw / 2 + 0.22; x < bw / 2 - 0.2; x += 0.4) B.in(x, 0.44, 0.2, 0, () => { crate(B, 0.36, 0.36, 0.2, r.pick(['#C8A27A', '#E8263F', '#3A3550'])); for (let z = -0.15; z < 0.12; z += 0.014) B.box(r.pick(GOODS_COL), 0.31, 0.31, 0.004, [0, 0.16, z], [-0.15, 0, 0]); });
      if (!cut) for (let k = 0, n = Math.max(1, Math.floor(bw / 0.7)); k < n; k++) poster(q, r, 0.5, 0.7, -bw / 2 + 0.35 + k * (bw - 0.7) / Math.max(1, n - 1), 1.9 + r.range(-0.08, 0.08), 0.02, 0);
    });
    onWall(door, back + 0.35, q => listeningPost(B, Bf, q, r, '#2A2340'), 0.3);
    // island bins back to back, in rows toward the street
    const il = Math.min(2.0, zb - za - 0.4);
    if (il > 0.8) for (const x of grid(xa + 0.2, xb - 0.2, 1.85, 0.4)) for (const z of grid(za, zb, il + 1.1, il / 2)) for (const sd of [-1, 1]) put(x + sd * 0.22, z, sd * Math.PI / 2, () => recordBin(B, Bf, r, il, { wood, crates: true }));
    sideTill({ body: wood });                                               // the till, and the shop's deck on the counter
    if (C.d >= 1.5) put(C.x, C.z, facing(side), () => B.in(0.05, 0.95, -0.05, 0, () => { B.box('#3A3550', 0.45, 0.09, 0.36, [0, 0.045, 0]); B.cyl('#0B0B0B', 0.15, 0.15, 0.012, [-0.05, 0.1, 0], [0, 0, 0], 24); B.cyl(r.pick(GOODS_COL), 0.05, 0.05, 0.005, [-0.05, 0.108, 0], [0, 0, 0], 14); }));
  }

  if (s.kind === 'clinic') {
    // the desk where the patient pays and is called; behind it a glass-fronted medicine cabinet on the wall
    sideTill({ body: L.fix, top: '#FBF8E8' });
    const ml = Math.min(1.6, zc0 - back - 0.5);
    if (ml > 0.6) onWall(side, Math.max(back + 0.4 + ml / 2, zc0 - ml / 2), () => {
      Bf.box(L.fix, ml, 1.9, 0.34, [0, 0.95, 0.17]); Bf.box('#BFD8E0', ml - 0.08, 1.0, 0.01, [0, 1.35, 0.345]);
      for (let k = 0; k < 3; k++) for (let j = 0, n = Math.floor(ml / 0.12); j < n; j++) if (r.chance(0.7))
        B.box(r.pick(['#FBF8E8', '#E8263F', '#2E3BDB', '#F4D35E', '#2E9E5B']), 0.07, 0.11, 0.07, [-ml / 2 + 0.1 + j * 0.12, 0.98 + k * 0.33, 0.2]);
    }, 0.02);
    // the waiting bench along the door-side wall: a steel frame and a seat board, a calendar above it
    const bl = Math.min(3.2, zb - back - 1.6);
    if (bl > 0.9) onWall(door, (back + 1.4 + zb) / 2, () => {
      Bf.box('#C9D6CF', bl, 0.05, 0.42, [0, 0.45, 0.25]); Bf.box('#C9D6CF', bl, 0.4, 0.04, [0, 0.68, 0.05]);
      for (const x of [-bl / 2 + 0.1, bl / 2 - 0.1]) Bf.box('#8C8577', 0.04, 0.45, 0.4, [x, 0.225, 0.25]);
      if (!cut) B.box('#FBF8E8', 0.32, 0.45, 0.01, [0, 1.6, 0.01]);
    }, 0.06);
    // the couch at the back behind a screen of three panels
    const cw2 = Math.min(1.9, W - 1.6);
    if (cw2 > 1.2) put(-side * (W / 2 - 0.2 - cw2 / 2) * 0.4, back + 0.25, 0, () => {
      Bf.box('#E6E1D3', cw2, 0.6, 0.62, [0, 0.3, 0.31]); Bf.box('#9AD0C2', cw2 - 0.04, 0.1, 0.6, [0, 0.65, 0.31]); Bf.box('#FBF8E8', 0.4, 0.08, 0.5, [-cw2 / 2 + 0.25, 0.73, 0.31]);
      for (let k = 0; k < 3; k++) Bf.box('#BFD8E0', 0.6, 1.6, 0.02, [-0.6 + k * 0.6, 0.85, 0.95], [0, (k - 1) * 0.2, 0]);
    });
  }

  if (s.kind === 'game room') {
    // the keeper's counter takes the stakes and lends the pieces; tables stand on the floor in rows, each with a bench or two
    sideTill({ body: L.fix, top: '#E8C6A0' });
    const felt = r.pick(['#2E7D4F', '#2E5C9E', '#8C2E3E']);
    const tw = 1.5, td = 2.6;                                               // a table: the play surface (a board game's or a ball game's), its legs and rim
    // tables sit whole inside the free floor (a table's own half-width in from the counter strip and the walls), and a lane
    // a body wide is kept down the front, from the door to the counter's customer spot (the founded-inside walk check)
    const px = tw / 2 + 0.05, pz = td / 2 + 0.05, zt = zb - 0.9;
    const xs = xb - xa >= tw + 0.1 ? grid(xa, xb, tw + 1.0, px) : [], zs = zt - za >= td + 0.1 ? grid(za, zt, td + 0.9, pz) : [];
    for (const x of xs) for (const z of zs) put(x, z, 0, () => {
      Bf.box('#5A4A32', tw + 0.1, 0.08, td + 0.1, [0, 0.76, 0]); B.box(felt, tw, 0.04, td, [0, 0.82, 0]);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) Bf.box('#3A2E20', 0.07, 0.74, 0.07, [sx * (tw / 2 - 0.05), 0.37, sz * (td / 2 - 0.05)]);
      B.box('#FBF8E8', 0.02, 0.1, td * 0.96, [0, 0.89, 0]);                // the net or centre rail across the long way
      B.cyl('#E8263F', 0.04, 0.04, 0.02, [tw * 0.2, 0.86, -td * 0.25], [0, 0, 0], 12); B.cyl('#F4D35E', 0.04, 0.04, 0.02, [-tw * 0.2, 0.86, td * 0.2], [0, 0, 0], 12);   // the pieces
    });
    // a score board on the back wall, and a bench along the door-side wall
    onWall(-side, (back + zb) / 2, () => { Bf.box('#141026', 1.3, 0.7, 0.04, [0, 1.7, 0.02]); for (let k = 0; k < 6; k++) B.box('#FBF8E8', 0.12, 0.05, 0.01, [-0.5 + k * 0.2, 1.7 + (k % 2 ? 0.12 : -0.12), 0.05]); }, 0.03);
    const bl = Math.min(3.0, zb - back - 1.2);
    if (bl > 0.9) onWall(door, (back + 1.2 + zb) / 2, () => { Bf.box('#5A4A32', bl, 0.05, 0.4, [0, 0.45, 0.25]); for (const x of [-bl / 2 + 0.1, bl / 2 - 0.1]) Bf.box('#3A2E20', 0.05, 0.45, 0.36, [x, 0.225, 0.25]); }, 0.06);
  }

  B.into(g); Bf.into(g);
  g.userData.fit = P;
  return g;
}
