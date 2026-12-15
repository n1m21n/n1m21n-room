// Shop goods and fixtures, shared by the shopfronts (shops.js) and the fitted interiors (shopfit.js): the things a real
// shop is full of (packs, tins, bottles, fruit, papers, sleeves, garments) and what holds them (gondolas, wall bays,
// chillers, tills, produce trestles, news racks, clothes rails, nesting tables, mannequins, fitting rooms, record bins,
// a listening post). Sizes from research/open-world/design/refs/shops.md. Frame: metres, origin on the floor at the
// fixture's centre, front (the side a customer faces) +z.
//
// Everything small goes into a Bucket: pieces of one colour fuse into one mesh (kit.js fuse), placed through a frame
// stack, so a whole shop of goods costs a few dozen meshes. Printed faces (sleeves, magazines, pack fronts, papers) are
// quads on one drawn atlas, fused into one unlit mesh.
import * as THREE from 'three';
import { rng } from '../seed.js';
import { box, at, canvasTex, flatPic, geoPart, due } from '../parts.js';
import { fuse, glass, glassOf, letterTex, inkFor, unitHull, cylHull } from '../assets/kit.js';

export const GOODS_COL = ['#E8263F', '#2E3BDB', '#F2643A', '#2E9E5B', '#FBF8E8', '#E0368F', '#F4D35E', '#3FC1B0', '#5A22B8', '#141026'];
const CHROME = '#C9CCD6', IRON = '#2A2A35', KRAFT = '#C8A27A';

// ---------------------------------------------------------------- the atlas: 8 x 8 cells of 128 px
// rows 0-3 record sleeves, rows 4-5 magazines, row 6 pack fronts, row 7 papers (0-3) and sweet wrappers (4-7)
const CELL = 128, N = 8;
export const ATLAS = { bg: [], tex: null };
function drawAtlas() {
  const r = rng(90210), C = ['#E8263F', '#2E3BDB', '#F2643A', '#2E9E5B', '#FBF8E8', '#E0368F', '#F4D35E', '#3FC1B0', '#5A22B8', '#141026', '#C8553D', '#B8B5F0', '#9AD0C2', '#F7A39F'];
  ATLAS.tex = canvasTex(CELL * N, CELL * N, (g) => {
    const ink = (lw = 3) => { g.strokeStyle = '#0B0B0B'; g.lineWidth = lw; };
    for (let k = 0; k < N * N; k++) {
      const cx = (k % N) * CELL, cy = Math.floor(k / N) * CELL, row = Math.floor(k / N);
      const bg = r.pick(C); let fg = r.pick(C); while (fg === bg) fg = r.pick(C);
      ATLAS.bg[k] = bg;
      g.save(); g.beginPath(); g.rect(cx, cy, CELL, CELL); g.clip(); g.translate(cx, cy);
      g.fillStyle = bg; g.fillRect(0, 0, CELL, CELL);
      if (row < 4) {                                                         // a sleeve: one bold motif, a small title
        const m = r.int(0, 6); g.fillStyle = fg; ink();
        if (m === 0) { g.beginPath(); g.arc(64, 64, r.range(26, 50), 0, 7); g.fill(); g.stroke(); }
        if (m === 1) for (let i = 0; i < 6; i++) g.fillRect(0, 10 + i * 20, CELL, 9);
        if (m === 2) { g.beginPath(); g.moveTo(14, 112); g.lineTo(64, 16); g.lineTo(114, 112); g.closePath(); g.fill(); g.stroke(); }
        if (m === 3) for (let y = 16; y < CELL; y += 24) for (let x = 16; x < CELL; x += 24) { g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); }
        if (m === 4) { g.font = '900 92px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String.fromCharCode(65 + r.int(0, 25)), 64, 70); }
        if (m === 5) { g.beginPath(); g.ellipse(64, 70, 30, 40, 0, 0, 7); g.fill(); g.stroke(); g.fillStyle = bg; for (const x of [52, 76]) { g.beginPath(); g.arc(x, 62, 5, 0, 7); g.fill(); } }
        if (m === 6) { g.fillRect(0, 64, CELL, 64); g.fillStyle = r.pick(C); g.beginPath(); g.arc(64, 64, 22, Math.PI, 0); g.fill(); }
        g.fillStyle = m === 1 ? bg : fg; g.fillRect(10, 10, r.range(30, 70), 6);
      } else if (row < 6) {                                                  // a magazine: masthead band, a figure, lines
        g.fillStyle = fg; g.fillRect(0, 0, CELL, 30);
        g.fillStyle = bg === '#FBF8E8' ? '#141026' : '#FBF8E8'; g.font = '900 24px Arial Black, Arial'; g.fillText(['MODE', 'NOW', 'BEAT', 'HOME', 'GO', 'CITY', 'FILM', 'PLAY'][k % 8], 8, 24);
        g.fillStyle = r.pick(C); g.beginPath(); g.ellipse(70, 92, 26, 36, 0, 0, 7); g.fill(); ink(2); g.stroke();
        g.fillStyle = '#FBF8E8'; for (let i = 0; i < 3; i++) g.fillRect(8, 46 + i * 12, 30, 5);
      } else if (row === 6) {                                                // a pack front: band, round badge, name bar
        g.fillStyle = fg; g.fillRect(0, 34, CELL, 44); g.fillStyle = '#FBF8E8'; g.beginPath(); g.arc(64, 56, 20, 0, 7); g.fill(); ink(2); g.stroke();
        g.fillStyle = r.pick(C); g.beginPath(); g.arc(64, 56, 11, 0, 7); g.fill(); g.fillStyle = fg; g.fillRect(16, 96, 96, 10);
      } else if (k % N < 4) {                                                // a newspaper: masthead, headline, columns
        ATLAS.bg[k] = '#EDEBE2'; g.fillStyle = '#EDEBE2'; g.fillRect(0, 0, CELL, CELL);
        g.fillStyle = '#141026'; g.font = '900 20px Georgia, serif'; g.fillText(['The Daily', 'Courier', 'The Post', 'Evening'][k % 4], 8, 22); g.fillRect(6, 28, 116, 2);
        g.fillStyle = r.pick(['#E8263F', '#141026']); g.fillRect(8, 36, 112, 18);
        g.fillStyle = '#8E8A80'; for (let c = 0; c < 3; c++) for (let i = 0; i < 6; i++) g.fillRect(8 + c * 38, 64 + i * 10, 32, 4);
      } else {                                                               // a sweet wrapper: stripes and a name lozenge
        for (let i = 0; i < 8; i += 2) { g.fillStyle = fg; g.fillRect(i * 16, 0, 16, CELL); }
        g.fillStyle = '#FBF8E8'; g.beginPath(); g.ellipse(64, 64, 44, 20, 0, 0, 7); g.fill(); ink(2); g.stroke();
      }
      g.restore();
    }
  }, false);
}
const cellRange = { sleeve: [0, 32], mag: [32, 48], pack: [48, 56], paper: [56, 60], sweet: [60, 64] };
export const pickCell = (r, kind) => r.int(cellRange[kind][0], cellRange[kind][1] - 1);
function cellQuad(k, w, h) {
  const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv, u0 = (k % N) / N, v0 = 1 - (Math.floor(k / N) + 1) / N;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) / N, v0 + uv.getY(i) / N);
  return g;
}

// what each kind sells, with a base price in the nation's currency (constant 2026 value, like social/kit.js) and what it
// does for him: food and drink move his motives at once, the rest goes in his bag. Prices vary +-15% by shop.
export const GOODS = {
  grocery: [
    { id: 'bread', label: 'a loaf of bread', price: 3, eat: { hunger: 0.15 } },
    { id: 'fruit', label: 'a bag of fruit', price: 4, eat: { hunger: 0.12, comfort: 0.03 } },
    { id: 'milk', label: 'milk', price: 2, eat: { hunger: 0.06 } },
    { id: 'rice', label: 'a sack of rice', price: 14 },
    { id: 'soap', label: 'soap', price: 3, eat: { hygiene: 0.08 } },
    { id: 'flowers', label: 'flowers', price: 6, eat: { comfort: 0.08, fun: 0.04 } },
  ],
  kiosk: [
    { id: 'paper', label: 'the paper', price: 2, eat: { curiosity: 0.1 } },
    { id: 'cola', label: 'a cold drink', price: 2, eat: { hunger: 0.04, energy: 0.05 } },
    { id: 'snack', label: 'a snack', price: 2, eat: { hunger: 0.06, fun: 0.03 } },
    { id: 'gum', label: 'gum', price: 1, eat: { fun: 0.02 } },
    { id: 'topup', label: 'phone credit', price: 10, eat: { social: 0.08 } },
  ],
  clothes: [
    { id: 'tee', label: 'a tee', price: 18, eat: { pride: 0.08 } },
    { id: 'scarf', label: 'a scarf', price: 12, eat: { comfort: 0.05 } },
    { id: 'trousers', label: 'trousers', price: 30, eat: { pride: 0.08 } },
    { id: 'shoes', label: 'shoes', price: 45, eat: { pride: 0.12, comfort: 0.05 } },
    { id: 'jacket', label: 'a jacket', price: 65, eat: { pride: 0.18, comfort: 0.08 } },
  ],
  // a tea stall run from home (open/hometrade.js): a glass of tea from the kettle, a bun off the stack; less than the cafe's
  'tea stall': [
    { id: 'tea', label: 'a glass of tea', price: 2, eat: { energy: 0.08, comfort: 0.06 } },
    { id: 'bun', label: 'a bun', price: 1, eat: { hunger: 0.06 } },
  ],
  cafe: [
    { id: 'coffee', label: 'a coffee', price: 4, eat: { energy: 0.15 } },
    { id: 'tea', label: 'a tea', price: 3, eat: { energy: 0.08, comfort: 0.06 } },
    { id: 'pastry', label: 'a pastry', price: 4, eat: { hunger: 0.1, fun: 0.04 } },
    { id: 'sandwich', label: 'a sandwich', price: 7, eat: { hunger: 0.25 } },
    { id: 'juice', label: 'a juice', price: 5, eat: { hunger: 0.05, energy: 0.05 } },
  ],
  records: [
    { id: 'single', label: 'a single', price: 6, eat: { fun: 0.08 } },
    { id: 'tape', label: 'a tape', price: 5, eat: { fun: 0.06 } },
    { id: 'usedlp', label: 'a used LP', price: 9, eat: { fun: 0.15 } },
    { id: 'lp', label: 'a new LP', price: 28, eat: { fun: 0.25, pride: 0.05 } },
    { id: 'poster', label: 'a poster', price: 4, eat: { pride: 0.03 } },
  ],
};

// ---------------------------------------------------------------- the bucket
// what a part is made of when no B.as() says: the fixture colours are steel, chrome, wood and kraft; printed
// card (packs, sleeves, papers) is paper; any other colour is a painted fixture. Goods say what they are with B.as()
const MAT_BY_COL = { [IRON]: 'steel', [CHROME]: 'metal', '#8C5A3C': 'wood', [KRAFT]: 'wood', '#141026': 'plastic', '#0B0B0B': 'vinyl' };
const matOf = col => MAT_BY_COL[col] || (ATLAS.bg.includes(col) ? 'paper' : 'paint');
// B.box(col, w, h, d, [x, y, z], [rx, ry, rz]); B.cyl / B.ball / B.lathe / B.rod / B.geo; B.print(cell, w, h, p, rot);
// B.in(x, y, z, ry, fn) runs fn inside a moved frame; B.into(group) makes the meshes.
export function bucket(ink = 0.0035) {
  if (!ATLAS.tex) drawAtlas();
  const F = new Map(), o3 = new THREE.Object3D(), tmp = new THREE.Matrix4();
  let frame = new THREE.Matrix4(), cur = null;                            // cur: the material B.as() is drawing in
  // boxes, balls and cylinders carry a shared unit hull (welding each fruit's own sphere was half a grocery front's cost)
  const put = (col, geo, p = [0, 0, 0], rot = [0, 0, 0], sc = [1, 1, 1], hh = null) => {
    o3.position.set(...p); o3.rotation.set(...rot); o3.scale.set(...sc); o3.updateMatrix();
    tmp.multiplyMatrices(frame, o3.matrix);
    const key = col === '@print' ? col : `${col}|${cur || matOf(col)}`;
    (F.get(key) || (F.set(key, fuse()), F.get(key))).addM(geo, tmp, hh);
    return B;
  };
  const B = {
    geo: (col, geo, p, rot, sc) => put(col, geo, p, rot, sc),
    box: (col, w, h, d, p, rot) => put(col, new THREE.BoxGeometry(w, h, d), p, rot, undefined, { g: unitHull('box', () => new THREE.BoxGeometry(1, 1, 1)), s: [w, h, d] }),
    cyl: (col, rt, rb, h, p, rot, seg = 10) => put(col, new THREE.CylinderGeometry(rt, rb, h, seg), p, rot, undefined, cylHull(rt, rb, h, seg)),
    ball: (col, rad, p, sc = [1, 1, 1], seg = 8) => put(col, new THREE.SphereGeometry(rad, seg, 6), p, [0, 0, 0], sc, { g: unitHull(`b${seg}|6`, () => new THREE.SphereGeometry(1, seg, 6)), s: [rad, rad, rad] }),
    lathe: (col, prof, p, seg = 10, sc) => put(col, new THREE.LatheGeometry(prof.map(([x, y]) => new THREE.Vector2(Math.max(0.0005, x), y)), seg), p, [0, 0, 0], sc),
    rod(col, a, b, rad, seg = 6) {
      const A = new THREE.Vector3(...a), D = new THREE.Vector3(...b).sub(A), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), D.clone().normalize());
      const e = new THREE.Euler().setFromQuaternion(q); const len = D.length(); return put(col, new THREE.CylinderGeometry(rad, rad, len, seg), A.addScaledVector(D, 0.5).toArray(), [e.x, e.y, e.z], undefined, cylHull(rad, rad, len, seg));
    },
    print: (cell, w, h, p, rot) => put('@print', cellQuad(cell, w, h), p, rot),
    as(mat, fn) { const prev = cur; cur = mat; fn(); cur = prev; return B; },   // everything fn draws is made of mat
    in(x, y, z, ry, fn, rx = 0) {
      const prev = frame; o3.position.set(x, y, z); o3.rotation.set(rx, ry, 0, 'YXZ'); o3.scale.set(1, 1, 1); o3.updateMatrix();
      frame = prev.clone().multiply(o3.matrix); fn(); frame = prev; return B;
    },
    // a frame to draw in, for generators (B.in takes a callback, which cannot yield): const f = B.enter(...); ...; B.leave(f)
    enter(x, y, z, ry, rx = 0) { const prev = frame; o3.position.set(x, y, z); o3.rotation.set(rx, ry, 0, 'YXZ'); o3.scale.set(1, 1, 1); o3.updateMatrix(); frame = prev.clone().multiply(o3.matrix); return prev; },
    leave(prev) { frame = prev; return B; },
    into(g) { const it = B.intoSteps(g); while (!it.next().done); return g; },
    *intoSteps(g) {
      for (const [k, f] of F) {
        if (!f.count) continue;
        if (due()) yield 'into';
        if (k === '@print') { const m = new THREE.Mesh(f.geometry(), flatPic(1, 1, ATLAS.tex).material); m.material.side = THREE.DoubleSide; g.add(m); }
        else { const [col, mat] = k.split('|'); g.add(f.mesh(col, { ink, mat })); }
      }
      F.clear(); return g;
    },
  };
  return B;
}

// ---------------------------------------------------------------- goods (base at y, centred at x, front at z + d/2)
export function pack(B, r, x, y, z, w, h, d) {
  const k = pickCell(r, 'pack'); B.box(ATLAS.bg[k], w, h, d, [x, y + h / 2, z]); B.print(k, w * 0.98, h * 0.98, [x, y + h / 2, z + d / 2 + 0.002]);
}
export function can(B, x, y, z, rad, h, col) {
  B.as('metal', () => B.cyl(col, rad, rad, h, [x, y + h / 2, z])); B.cyl(CHROME, rad * 0.92, rad, 0.008, [x, y + h + 0.004, z]);
}
export function bottle(B, x, y, z, rad, h, col, cap = '#141026') {
  B.as('glass', () => B.lathe(col, [[0, 0], [rad, 0], [rad, h * 0.58], [rad * 0.42, h * 0.78], [rad * 0.36, h * 0.92], [0, h * 0.92]], [x, y, z]));
  B.as('plastic', () => B.cyl(cap, rad * 0.4, rad * 0.4, h * 0.08, [x, y + h * 0.96, z]));
}
export function jar(B, x, y, z, rad, h, col) { B.as('glass', () => B.cyl(col, rad, rad, h * 0.85, [x, y + h * 0.425, z])); B.cyl(r0(col), rad * 1.02, rad * 1.02, h * 0.15, [x, y + h * 0.925, z]); }
const r0 = c => (c === '#F4D35E' ? '#E8263F' : '#F4D35E');                 // a jar's lid: a colour that reads against it

// one shelf's worth of goods: blocks of the same product side by side (real shelves are faced in blocks), x0..x1
// along the front at z (front edge), y the shelf top, room = clear height above it
export function faceRow(B, r, x0, x1, y, z, depth, room, set = 'grocery') {
  const T = SETS[set];
  for (let x = x0; x < x1 - 0.04;) {
    const kind = r.weighted(T), col = r.pick(GOODS_COL), n = r.int(2, 5), S = SIZE[kind](r, room, depth);
    for (let i = 0; i < n && x + S.w <= x1; i++, x += S.w + 0.006) {
      const cx = x + S.w / 2, cz = z - S.d / 2 - 0.01;
      if (kind === 'pack' || kind === 'smallpack') pack(B, r, cx, y, cz, S.w, S.h, S.d);
      else if (kind === 'can') { can(B, cx, y, cz, S.w / 2, S.h, col); if (S.h * 2.1 < room) can(B, cx, y + S.h + 0.01, cz, S.w / 2, S.h, col); }
      else if (kind === 'bottle') bottle(B, cx, y, cz, S.w / 2, S.h, col, r.pick(['#141026', '#FBF8E8', '#E8263F']));
      else if (kind === 'jar') jar(B, cx, y, cz, S.w / 2, S.h, col);
      else if (kind === 'bar') { const k = pickCell(r, 'sweet'); B.box(ATLAS.bg[k], S.w, S.h, S.d, [cx, y + S.h / 2, cz], [-0.35, 0, 0]); }
      else if (kind === 'sack') B.as('fabric', () => B.box(r.pick(['#E9DDBF', '#D8C8A8', '#C8A27A']), S.w, S.h, S.d, [cx, y + S.h / 2, cz], [0, r.range(-0.08, 0.08), 0]));
    }
    x += 0.02;
  }
}
const SETS = {
  grocery: { pack: 4, can: 3, bottle: 2, jar: 2, sack: 0.5 },
  kiosk: { smallpack: 4, can: 2, bottle: 2, bar: 3 },
  drinks: { bottle: 4, can: 3 },
  cafe: { jar: 3, pack: 2, bottle: 1 },
};
const SIZE = {
  pack: (r, room, d) => ({ w: r.range(0.13, 0.22), h: Math.min(room - 0.03, r.range(0.18, 0.32)), d: Math.min(d * 0.9, r.range(0.06, 0.1)) }),
  smallpack: (r, room) => ({ w: r.range(0.05, 0.07), h: Math.min(room - 0.02, r.range(0.08, 0.11)), d: 0.025 }),
  can: (r, room) => ({ w: r.pick([0.066, 0.074, 0.1]), h: Math.min(room / 2.2 > 0.07 ? r.range(0.1, 0.125) : room - 0.02, room - 0.02), d: 0.07 }),
  bottle: (r, room) => ({ w: r.pick([0.06, 0.07, 0.09]), h: Math.min(room - 0.03, r.range(0.22, 0.32)), d: 0.07 }),
  jar: (r, room) => ({ w: r.range(0.07, 0.1), h: Math.min(room - 0.02, r.range(0.09, 0.14)), d: 0.08 }),
  bar: (r, room) => ({ w: r.range(0.04, 0.06), h: Math.min(room - 0.02, 0.12), d: 0.015 }),
  sack: (r, room, d) => ({ w: r.range(0.22, 0.3), h: Math.min(room - 0.03, r.range(0.3, 0.4)), d: Math.min(d * 0.9, 0.16) }),
};

// fruit and veg heaped in a crate interior w x d whose floor is at y (a low mound, real heaps are lower than you think)
const PRODUCE = {
  apples: { rad: 0.038, cols: ['#E8263F', '#C81E3A', '#F2643A'] }, greens: { rad: 0.038, cols: ['#8CC63F', '#5FBF7A'] },
  oranges: { rad: 0.042, cols: ['#F2643A', '#F58A2E'] }, lemons: { rad: 0.034, cols: ['#F4D35E'], sc: [1.3, 1, 1] },
  tomatoes: { rad: 0.034, cols: ['#E8263F', '#D7263D'] }, aubergine: { rad: 0.045, cols: ['#4A1F5C', '#3A1748'], sc: [1.8, 0.85, 0.85] },
  cabbage: { rad: 0.085, cols: ['#8CC63F', '#A7D26A'] }, potatoes: { rad: 0.04, cols: ['#C8A27A', '#B88E62'], sc: [1.3, 0.85, 1] },
  onions: { rad: 0.036, cols: ['#C8853D', '#B8723A', '#8A2E4A'] }, bananas: { rad: 0.03, cols: ['#F4D35E'], sc: [3.2, 0.9, 1] },
};
export const PRODUCE_KINDS = Object.keys(PRODUCE);
export function heap(B, r, kind, w, d, y) {
  const P = PRODUCE[kind], R = P.rad, sc = P.sc || [1, 1, 1], sx = R * 2 * sc[0] * 0.95, sz = R * 2 * sc[2] * 0.95;
  const nx = Math.max(1, Math.floor(w / sx)), nz = Math.max(1, Math.floor(d / sz));
  for (let layer = 0; layer < 3; layer++) {
    const shrink = layer, yy = y + R * sc[1] * (1 + layer * 1.55);
    for (let i = shrink; i < nx - shrink; i++) for (let j = shrink; j < nz - shrink; j++) {
      if (layer && r.chance(0.25)) continue;
      const px = -w / 2 + sx * (i + 0.5 + (layer % 2) * 0.5), pz = -d / 2 + sz * (j + 0.5 + (layer % 2) * 0.5);
      if (px > w / 2 - sx / 2 || pz > d / 2 - sz / 2) continue;
      B.as('fruit', () => B.ball(r.pick(P.cols), R, [px + r.range(-0.006, 0.006), yy, pz + r.range(-0.006, 0.006)], [sc[0], sc[1], sc[2]].map(v => v * r.range(0.9, 1.08))));
    }
  }
}
// a slatted crate, open top, base at y=0: 4 sides of slats with gaps, a floor
export function crate(B, w, d, h, col = KRAFT) {
  B.box(col, w, 0.012, d, [0, 0.006, 0]);
  for (const sz of [-1, 1]) for (let k = 0; k < 3; k++) B.box(col, w, h / 3 - 0.012, 0.012, [0, (k + 0.5) * h / 3, sz * (d / 2 - 0.006)]);
  for (const sx of [-1, 1]) for (let k = 0; k < 3; k++) B.box(col, 0.012, h / 3 - 0.012, d - 0.024, [sx * (w / 2 - 0.006), (k + 0.5) * h / 3, 0]);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) B.box(col, 0.03, h, 0.03, [sx * (w / 2 - 0.018), h / 2, sz * (d / 2 - 0.018)]);
}
// a price card on a stick, stuck in a heap: white card, the price in ink
export function priceCard(g, text, x, y, z, ry = 0) {
  const c = flatPic(0.1, 0.06, letterTex(text, '#FBF8E8', '#141026', 128, 76)); c.position.set(x, y + 0.08, z); c.rotation.set(-0.3, ry, 0); g.add(c);
}

// ---------------------------------------------------------------- fixtures
// produce trestle: rows of crates tilted to the street, stepping up to the back
export function produceStand(B, r, len, tiers = 2, col = KRAFT) { const it = produceStandSteps(B, r, len, tiers, col); let x; while (!(x = it.next()).done); return x.value; }
export function* produceStandSteps(B, r, len, tiers = 2, col = KRAFT) {
  const legH = 0.55, cw = 0.5, cd = 0.34, ch = 0.22, n = Math.max(1, Math.floor(len / (cw + 0.04)));
  for (const sx of [-1, 1]) for (const z of [0.3, -0.3]) B.rod(IRON, [sx * (len / 2 - 0.05), 0, z], [sx * (len / 2 - 0.05), legH + (z < 0 ? 0.25 : 0), z], 0.014);
  B.box('#8C5A3C', len, 0.03, 0.4, [0, legH, 0.18]); if (tiers > 1) B.box('#8C5A3C', len, 0.03, 0.4, [0, legH + 0.25, -0.22]);
  const kinds = [];
  for (let t = 0; t < tiers; t++) for (let i = 0; i < n; i++) {
    if (due()) yield 'crate';
    const x = -len / 2 + (len - n * (cw + 0.04)) / 2 + (i + 0.5) * (cw + 0.04), y = legH + 0.015 + t * 0.25, z = t ? -0.22 : 0.18, kind = r.pick(PRODUCE_KINDS);
    B.in(x, y + 0.06, z, 0, () => { crate(B, cw, cd, ch, col); heap(B, r, kind, cw - 0.04, cd - 0.04, 0.012 + ch * 0.45); }, 0.3);
    kinds.push({ x, y: y + ch * 0.8, z: z + 0.05, kind });
  }
  return kinds;
}

// gondola: double (two faces back to back) or a wall bay (one face, back panel), shelves with a price strip, goods
export function gondola(B, Bf, r, len, h, { double = true, dep = 0.4, set = 'grocery', col = '#E6E1D3', strip = '#F4D35E', ends = false, fill = 1 } = {}) {
  const sides = double ? [1, -1] : [1], spine = 0.05, rows = Math.max(2, Math.round((h - 0.22) / 0.34));
  Bf.box(IRON, len, 0.12, double ? dep * 2 + spine : dep + spine, [0, 0.06, double ? 0 : dep / 2 - spine / 2 + 0.02]);   // the toe plinth
  Bf.box(col, len, h, spine, [0, h / 2, double ? 0 : -spine / 2]);                                                      // the spine
  for (const sx of [-1, 1]) Bf.box(col, 0.03, h, double ? dep * 2 + spine : dep + spine, [sx * (len / 2 - 0.015), h / 2, double ? 0 : dep / 2 - spine / 2]);
  for (const sd of sides) B.in(0, 0, 0, sd > 0 ? 0 : Math.PI, () => {
    for (let k = 0; k < rows; k++) {
      const y = 0.14 + k * (h - 0.2) / rows, room = (h - 0.2) / rows - 0.03, z0 = spine / 2;
      Bf.box(col, len - 0.06, 0.022, dep, [0, y, z0 + dep / 2 - (k === 0 ? 0 : 0.04 * (rows - k) / rows)]);
      B.box(strip, len - 0.06, 0.035, 0.006, [0, y - 0.004, z0 + dep + 0.003]);
      // 35 Markets r3: what has sold is a gap. fill: the share of the shelf's stock still there; each row empties from
      // one end, some sooner than others
      const w = len - 0.1, left = fill >= 1 ? 1 : Math.max(0, Math.min(1, fill * (0.7 + 0.6 * ((k * 5 + (sd > 0 ? 0 : 2)) % 7) / 6)));
      if (w * left > 0.12) faceRow(B, r, -len / 2 + 0.05, -len / 2 + 0.05 + w * left, y + 0.011, z0 + dep - 0.01, dep, room, set);
    }
  });
  if (ends && double) for (const sx of [-1, 1]) B.in(sx * len / 2, 0, 0, sx * Math.PI / 2, () => {           // end caps facing the aisle
    for (let k = 0; k < 3; k++) { const y = 0.14 + k * 0.38; Bf.box(col, dep * 2, 0.022, 0.3, [0, y, 0.15]); faceRow(B, r, -dep + 0.03, dep - 0.03, y + 0.011, 0.29, 0.3, 0.33, set); }
  });
}
// chiller: multi-door upright fridge with a lit header; bottles and cans on its shelves behind glass doors
export function chiller(B, Bf, g, r, doors = 2, { body = '#EDEBE2', head = '#2E3BDB', word = 'COLD DRINKS' } = {}) {
  const W = doors * 0.7, H = 2.0, D = 0.72;
  Bf.box(body, W, H, D, [0, H / 2, -0.02]);
  Bf.box('#1E2A33', W - 0.1, H - 0.4, 0.02, [0, H / 2 - 0.05, D / 2 - 0.01]);   // the dark lit recess shows as the back
  for (let k = 0; k < 5; k++) {
    const y = 0.22 + k * 0.31; Bf.box('#B9BCC6', W - 0.12, 0.012, 0.5, [0, y, D / 2 - 0.27]);
    faceRow(B, r, -W / 2 + 0.07, W / 2 - 0.07, y + 0.006, D / 2 - 0.03, 0.5, 0.28, 'drinks');
  }
  for (let i = 0; i < doors; i++) {
    const x = -W / 2 + (i + 0.5) * 0.7;
    for (const [bw, bh, px, py] of [[0.68, 0.035, 0, 0.17], [0.68, 0.035, 0, H - 0.22], [0.035, H - 0.39, -0.325, H / 2 - 0.025], [0.035, H - 0.39, 0.325, H / 2 - 0.025]]) Bf.box(IRON, bw, bh, 0.04, [x + px, py, D / 2 + 0.02]);
    const gl = glass(0.62, H - 0.43, 0.01, { tint: '#DDF3F7', opacity: 0.22 }); gl.position.set(x, H / 2 - 0.025, D / 2 + 0.02); g.add(gl);
    B.rod(CHROME, [x + (i % 2 ? -0.28 : 0.28), 0.7, D / 2 + 0.07], [x + (i % 2 ? -0.28 : 0.28), 1.5, D / 2 + 0.07], 0.012);
  }
  Bf.box(head, W, 0.2, 0.06, [0, H - 0.1, D / 2 + 0.03]);
  const t = flatPic(Math.min(W - 0.1, 1.2), 0.15, letterTex(word, head, '#FBF8E8', 512, 64)); t.position.set(0, H - 0.1, D / 2 + 0.062); g.add(t);
}
// till: counter with a front panel and toe kick, register with a tilted screen, a card reader, a gum rack on the customer side
export function till(B, Bf, r, w, { body = '#8C5A3C', top = '#FBF8E8', face = null } = {}) {
  const H = 0.9, D = 0.6;                                                 // a counter low enough to serve from a chair: "36 inches (915 mm) high maximum" (ADA 904.4.1)
  Bf.box(IRON, w - 0.06, 0.1, D - 0.1, [0, 0.05, -0.03]);
  Bf.box(body, w, H - 0.14, D - 0.04, [0, 0.1 + (H - 0.14) / 2, 0]);
  if (face) for (let x = -w / 2 + 0.08; x < w / 2 - 0.05; x += 0.12) Bf.box(face, 0.1, H - 0.2, 0.012, [x + 0.05, 0.12 + (H - 0.2) / 2, D / 2 - 0.01]);
  Bf.box(top, w + 0.04, 0.04, D + 0.04, [0, H - 0.02, 0]);
  B.in(-w / 2 + 0.3, H, -0.05, 0, () => {
    B.box('#141026', 0.34, 0.1, 0.3, [0, 0.05, 0]); B.box('#3A3550', 0.3, 0.025, 0.12, [0, 0.11, 0.06]);
    B.rod('#141026', [0, 0.1, -0.08], [0, 0.22, -0.08], 0.015);
    B.box('#141026', 0.26, 0.18, 0.02, [0, 0.3, -0.08], [-0.45, 0, 0]); B.box('#3FC1B0', 0.22, 0.14, 0.004, [0, 0.302, -0.067], [-0.45, 0, 0]);
  });
  B.box('#141026', 0.08, 0.02, 0.15, [w / 2 - 0.25, H + 0.01, 0.12], [0.2, 0, 0]); B.box('#3A3550', 0.07, 0.11, 0.02, [w / 2 - 0.25, H + 0.07, 0.07], [0.3, 0, 0]);   // card reader
  // 35 physical (money): the change on the counter: a steel dish of coins by the register (a few stacked, the rest
  // spilled flat) and a short pile of folded notes under a coin, on the customer side of the top
  B.in(-w / 2 + 0.62, H, 0.12, 0, () => {
    B.cyl(CHROME, 0.075, 0.06, 0.012, [0, 0.006, 0], [0, 0, 0], 16); B.cyl('#9AA0A6', 0.068, 0.068, 0.002, [0, 0.012, 0], [0, 0, 0], 16);
    const COIN = ['#C9A33A', '#B8BCC2', '#C08A4A', '#B8BCC2'];
    for (let i = 0; i < 9; i++) { const a = r.f() * Math.PI * 2, d = Math.sqrt(r.f()) * 0.05, c = COIN[Math.floor(r.f() * COIN.length)], rad = 0.009 + r.f() * 0.004; B.cyl(c, rad, rad, 0.0018, [Math.cos(a) * d, 0.015 + (i % 3) * 0.0025, Math.sin(a) * d], [(r.f() - 0.5) * 0.2, 0, (r.f() - 0.5) * 0.2], 12); }
    for (let k = 0; k < 4; k++) B.cyl('#B8BCC2', 0.011, 0.011, 0.0018, [0.03, 0.015 + k * 0.0022, -0.03], [0, 0, 0], 12);
    const NOTE = ['#8E7AA8', '#C7A35A', '#6F9A7A'];
    for (let k = 0; k < 3; k++) B.box(NOTE[Math.floor(r.f() * NOTE.length)], 0.12, 0.002, 0.06, [0.16, 0.001 + k * 0.0021, 0.0 + (r.f() - 0.5) * 0.01], [0, (r.f() - 0.5) * 0.3, 0]);
    B.cyl('#C9A33A', 0.012, 0.012, 0.0018, [0.16, 0.0085, 0], [0, 0, 0], 12);
  });
  B.in(w / 2 - 0.55, 0, D / 2 + 0.02, 0, () => {                             // the gum rack, hung on the customer side
    for (let k = 0; k < 3; k++) { B.box(CHROME, 0.32, 0.01, 0.08, [0, 0.5 + k * 0.13, 0.04]); for (let i = 0; i < 5; i++) { const c = pickCell(r, 'sweet'); B.box(ATLAS.bg[c], 0.05, 0.1, 0.012, [-0.12 + i * 0.06, 0.56 + k * 0.13, 0.05], [-0.3, 0, 0]); } }
  });
}
// news rack: wire frame, stepped trays of papers and magazines tilted to the reader
export function newsRack(B, r, w = 0.8) {
  for (const sx of [-1, 1]) { B.rod(IRON, [sx * w / 2, 0, 0.18], [sx * w / 2, 0.95, -0.15], 0.01); B.rod(IRON, [sx * w / 2, 0, -0.18], [sx * w / 2, 1.15, -0.18], 0.01); }
  for (let k = 0; k < 4; k++) {
    const y = 0.25 + k * 0.24, z = 0.12 - k * 0.09;
    B.box(IRON, w, 0.012, 0.2, [0, y, z], [-0.5, 0, 0]); B.rod(IRON, [-w / 2, y + 0.07, z + 0.06], [w / 2, y + 0.07, z + 0.06], 0.006);
    for (let x = -w / 2 + 0.13; x < w / 2 - 0.1; x += 0.24) {
      const paper = k < 2, cell = pickCell(r, paper ? 'paper' : 'mag'), cw = paper ? 0.22 : 0.2, chh = paper ? 0.3 : 0.27;
      for (let s = 0; s < 3; s++) B.box(paper ? '#EDEBE2' : ATLAS.bg[cell], cw, chh, 0.004, [x, y + 0.1 + s * 0.003, z + 0.02 - s * 0.006], [-0.5, 0, 0]);
      B.print(cell, cw * 0.98, chh * 0.98, [x, y + 0.11, z + 0.025], [-0.5, 0, 0]);
    }
  }
}
// pack wall: the cabinet of small packs behind a kiosk counter, a grid of cubbies
export function packWall(B, Bf, r, w, h, col = '#3A3550') {
  Bf.box(col, w, h, 0.32, [0, h / 2, 0]);
  const rows = Math.floor((h - 0.3) / 0.15);
  for (let k = 0; k < rows; k++) {
    const y = 0.25 + k * 0.15; Bf.box('#141026', w - 0.06, 0.012, 0.06, [0, y, 0.15]);
    faceRow(B, r, -w / 2 + 0.05, w / 2 - 0.05, y + 0.006, 0.17, 0.06, 0.13, 'kiosk');
  }
}
// sweet jars on a ledge: glass jars with coloured sweets inside, lids on
export function sweetJars(B, g, r, n, spacing = 0.16) {
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * spacing, col = r.pick(GOODS_COL.slice(0, 8)), h = r.range(0.2, 0.26), R = 0.06;
    g.add(at(glassOf(new THREE.CylinderGeometry(R, R, h, 14), { tint: '#E6F6F8', opacity: 0.25 }), x, h / 2, 0));
    B.as('glaze', () => { for (let s = 0; s < 14; s++) B.ball(r.chance(0.7) ? col : r.pick(GOODS_COL), 0.014, [x + r.range(-0.04, 0.04), 0.015 + r.range(0, h * 0.55), r.range(-0.04, 0.04)]); });   // boiled sweets: glassy
    B.cyl('#E8263F', R * 1.05, R * 1.05, 0.03, [x, h + 0.015, 0]);
  }
}

// ---------------------------------------------------------------- clothes
const GARMENT = new Map();
function garmentGeo(kind) {
  if (GARMENT.has(kind)) return GARMENT.get(kind);
  const P = {   // half outlines (x >= 0), from the neck down; mirrored
    tee: [[0.07, 0], [0.21, -0.04], [0.29, -0.2], [0.21, -0.25], [0.22, -0.7]],
    shirt: [[0.06, 0], [0.21, -0.04], [0.26, -0.55], [0.2, -0.57], [0.21, -0.78]],
    dress: [[0.06, 0], [0.16, -0.03], [0.16, -0.2], [0.14, -0.38], [0.3, -0.98]],
    coat: [[0.07, 0], [0.24, -0.05], [0.29, -0.8], [0.25, -0.82], [0.27, -0.98]],
    trousers: [[0.2, -0.02], [0.21, -0.62], [0.03, -0.62], [0, -0.52]],
  }[kind];
  const s = new THREE.Shape(); s.moveTo(-P[0][0], P[0][1]);
  for (let i = 1; i < P.length; i++) s.lineTo(-P[i][0], P[i][1]);
  for (let i = P.length - 1; i >= 0; i--) s.lineTo(P[i][0], P[i][1]);
  const geo = new THREE.ExtrudeGeometry(s, { depth: kind === 'coat' ? 0.05 : 0.03, bevelEnabled: false });
  geo.translate(0, 0, kind === 'coat' ? -0.025 : -0.015); geo.rotateY(Math.PI / 2);   // width now along z: hangs across the rail
  GARMENT.set(kind, geo); return geo;
}
const CLOTH = ['#E0368F', '#2E3BDB', '#141026', '#F2643A', '#9AD0C2', '#F4D35E', '#5A22B8', '#FBF8E8', '#C8553D', '#3FC1B0', '#8A1F3D', '#D8C8A8'];
// one garment on its hanger, hook top at (x, y, z); faceOut turns it to face +z (on a waterfall arm or a mannequin wall)
export function hanger(B, r, x, y, z, kind, col, faceOut = false) {
  const ry = faceOut ? Math.PI / 2 : 0, hc = r.pick(['#8C5A3C', '#141026', CHROME]);
  B.in(x, y, z, ry, () => {
    B.geo(hc, new THREE.TorusGeometry(0.022, 0.003, 4, 8, Math.PI * 1.3), [0, -0.005, 0], [0, Math.PI / 2, 0]);
    B.box(hc, 0.012, 0.012, 0.4, [0, -0.05, 0]);
    B.as('fabric', () => B.geo(col, garmentGeo(kind).clone(), [0, -0.05, 0]));
  });
}
// a rail: chrome tube on two uprights with round feet (or a wall rail when wall is true); garments along it
export function clothesRail(B, Bf, r, len, { h = 1.5, wall = false, kinds = ['tee', 'shirt', 'dress', 'coat', 'trousers'], palette = null } = {}) {
  const pal = palette || r.pick([CLOTH, CLOTH.slice(0, 6), ['#141026', '#3A3550', '#D8C8A8', '#FBF8E8', '#8A1F3D'], ['#F7A39F', '#B8B5F0', '#9AD0C2', '#F6E27A', '#FBF8E8']]);
  B.rod(CHROME, [-len / 2, h, 0], [len / 2, h, 0], 0.016, 8);
  if (wall) for (const sx of [-1, 1]) B.rod(CHROME, [sx * (len / 2 - 0.05), h, 0], [sx * (len / 2 - 0.05), h, -0.3], 0.012);
  else for (const sx of [-1, 1]) {
    B.rod(CHROME, [sx * len / 2, 0.03, 0], [sx * len / 2, h, 0], 0.016, 8);
    Bf.box(CHROME, 0.04, 0.03, 0.5, [sx * len / 2, 0.015, 0]); B.cyl('#141026', 0.025, 0.025, 0.03, [sx * len / 2, 0.02, 0.23], [Math.PI / 2, 0, 0]); B.cyl('#141026', 0.025, 0.025, 0.03, [sx * len / 2, 0.02, -0.23], [Math.PI / 2, 0, 0]);
  }
  const kind = r.pick(kinds), n = Math.floor((len - 0.1) / 0.07);
  for (let i = 0; i < n; i++) if (r.chance(0.85)) hanger(B, r, -len / 2 + 0.08 + i * 0.07 + r.range(-0.01, 0.01), h + 0.02, 0, r.chance(0.8) ? kind : r.pick(kinds), r.pick(pal));
}
// nesting tables: a tall one with a low one tucked half under it, folded stacks on both
export function nestTables(B, Bf, r, { wood = '#C8A27A', leg = IRON } = {}) {
  const T = [[1.4, 0.75, 0.82, 0, 0], [1.0, 0.6, 0.55, 0.32, 0.38]];
  for (const [w, d, h, x, z] of T) {
    Bf.box(wood, w, 0.04, d, [x, h - 0.02, z]);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) B.rod(leg, [x + sx * (w / 2 - 0.05), 0, z + sz * (d / 2 - 0.05)], [x + sx * (w / 2 - 0.05), h - 0.04, z + sz * (d / 2 - 0.05)], 0.018);
    const nx = Math.floor((w - 0.1) / 0.36), nz = Math.floor((d - 0.05) / 0.28);
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      if (h > 0.6 || j === nz - 1 || i === nx - 1) {
        const col = r.pick(CLOTH), m = r.int(3, 7);
        for (let k = 0; k < m; k++) B.as('fabric', () => B.box(r.chance(0.8) ? col : r.pick(CLOTH), 0.3, 0.028, 0.24, [x - w / 2 + 0.2 + i * 0.36 + r.range(-0.01, 0.01), h + 0.016 + k * 0.03, z - d / 2 + 0.16 + j * 0.28 + r.range(-0.01, 0.01)], [0, r.range(-0.05, 0.05), 0]));
      }
    }
  }
}
// mannequin: a standing figure on a rod and round base, dressed (top colour, legs colour), head on or a neck cap
export function mannequin(B, r, { top = r.pick(CLOTH), legs = r.pick(['#141026', '#2E3BDB', '#D8C8A8', '#3A3550']), skin = r.pick(['#F1E9D2', '#E8E2D0', '#3A3550']), pose = r.f() } = {}) {
  B.cyl('#141026', 0.17, 0.18, 0.025, [0, 0.0125, 0], [0, 0, 0], 20); B.rod(CHROME, [0, 0.02, -0.04], [0, 0.85, -0.04], 0.01);
  for (const sx of [-1, 1]) B.as('fabric', () => B.lathe(legs, [[0.0005, 0], [0.05, 0.02], [0.055, 0.45], [0.075, 0.9], [0.0005, 0.92]], [sx * 0.085 + (pose > 0.5 ? sx * 0.02 : 0), 0.06, sx * (pose - 0.5) * 0.06], 10));
  B.as('fabric', () => B.lathe(top, [[0.0005, 0], [0.16, 0.01], [0.15, 0.14], [0.13, 0.28], [0.16, 0.42], [0.18, 0.5], [0.12, 0.56], [0.045, 0.6], [0.0005, 0.6]], [0, 0.94, 0], 14, [1, 1, 0.62]));
  B.cyl(skin, 0.04, 0.045, 0.09, [0, 1.58, 0]);
  if (pose > 0.25) B.ball(skin, 0.1, [0, 1.73, 0], [0.85, 1.12, 0.95]);
  for (const sx of [-1, 1]) {                                                 // arms: down at the side, or one on the hip
    const hip = pose > 0.6 && sx > 0;
    B.as('fabric', () => B.rod(top, [sx * 0.19, 1.42, 0], [sx * (hip ? 0.3 : 0.22), hip ? 1.2 : 1.15, hip ? 0.02 : 0], 0.04, 8));
    B.rod(skin, [sx * (hip ? 0.3 : 0.22), hip ? 1.2 : 1.15, hip ? 0.02 : 0], [sx * (hip ? 0.2 : 0.23), hip ? 1.02 : 0.88, hip ? 0.04 : 0.02], 0.028, 8);
  }
}
// fitting room: two side panels, a curtain on a rail with folds (partly drawn), a bench and a hook; w wide, opens to +z
export function fittingRoom(B, Bf, g, r, w = 1.0, { panel = '#F1E9D2', curtain = '#E0368F' } = {}) {
  const D = 1.0, H = 2.1;
  for (const sx of [-1, 1]) Bf.box(panel, 0.04, H, D, [sx * (w / 2 + 0.02), H / 2, 0]);
  B.rod(CHROME, [-w / 2, 2.0, D / 2 - 0.05], [w / 2, 2.0, D / 2 - 0.05], 0.012);
  const cw = w * r.range(0.45, 1.0), geo = new THREE.PlaneGeometry(cw, 1.85, 24, 1), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) / cw * Math.PI * 2 * Math.max(3, Math.round(cw / 0.12))) * 0.035);
  geo.computeVertexNormals();
  const c = geoPart(geo, curtain, { mat: 'fabric', ink: 0.004, own: true }); c.material.side = THREE.DoubleSide; c.position.set(-w / 2 + cw / 2, 2.0 - 0.95, D / 2 - 0.05); g.add(c);
  Bf.box('#8C5A3C', w - 0.1, 0.04, 0.35, [0, 0.45, -D / 2 + 0.2]); for (const sx of [-1, 1]) B.rod(IRON, [sx * (w / 2 - 0.1), 0, -D / 2 + 0.2], [sx * (w / 2 - 0.1), 0.43, -D / 2 + 0.2], 0.015);
  B.rod(CHROME, [w / 2 - 0.02, 1.7, -0.1], [w / 2 - 0.12, 1.72, -0.1], 0.006);
  if (r.chance(0.6)) hanger(B, r, w / 2 - 0.12, 1.74, -0.1, r.pick(['tee', 'shirt']), r.pick(CLOTH));
}
// a tall mirror in a frame, standing against a wall (leaning 4 degrees) or flat on it
export function mirror(Bf, g, w = 0.55, h = 1.75, frame = '#141026') {
  const m = new THREE.Group();
  for (const [bw, bh, x, y] of [[w, 0.04, 0, 0.02], [w, 0.04, 0, h - 0.02], [0.04, h, -w / 2 + 0.02, h / 2], [0.04, h, w / 2 - 0.02, h / 2]]) m.add(at(box(bw, bh, 0.04, frame, { mat: 'steel', ink: 0.004 }), x, y, 0));
  m.add(at(box(w - 0.06, h - 0.06, 0.01, '#CFE0E6', { mat: 'glaze', ink: false }), 0, h / 2, -0.005));
  const s = box(0.05, h * 0.7, 0.002, '#FBF8E8', { ink: false, unlit: true }); s.position.set(-w * 0.15, h * 0.55, 0.002); s.rotation.z = -0.35; m.add(s);
  m.rotation.x = -0.07; g.add(m); return m;
}

// ---------------------------------------------------------------- records
const LP = 0.315;
// a browser bin: trough on legs, compartments of LPs leaning back, divider cards with tabs, crates on the shelf below
export function recordBin(B, Bf, r, len, { wood = '#8C5A3C', crates = true } = {}) {
  const D = 0.42, top = 0.92, base = top - 0.3, nc = Math.max(1, Math.floor(len / (LP + 0.03)));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) Bf.box(wood, 0.04, base, 0.04, [sx * (len / 2 - 0.02), base / 2, sz * (D / 2 - 0.02)]);
  Bf.box(wood, len, 0.02, D, [0, base, 0]);
  Bf.box(wood, len, 0.2, 0.02, [0, base + 0.1, D / 2 - 0.01]); Bf.box(wood, len, 0.3, 0.02, [0, base + 0.15, -D / 2 + 0.01]);
  for (let c = 0; c <= nc; c++) Bf.box(wood, 0.02, 0.24, D, [-len / 2 + 0.01 + c * (len - 0.02) / nc, base + 0.12, 0]);
  for (let c = 0; c < nc; c++) {
    const cx = -len / 2 + (c + 0.5) * len / nc, fill = r.range(0.6, 0.95);
    for (let z = -D / 2 + 0.03, i = 0; z < -D / 2 + D * fill; z += 0.0075, i++) {
      const lean = -0.18 - (z + D / 2) / D * 0.05, cell = pickCell(r, 'sleeve');
      if (i % 14 === 7) { B.box('#FBF8E8', LP, LP + 0.02, 0.002, [cx, base + 0.01 + (LP + 0.02) / 2, z], [lean, 0, 0]); B.box('#FBF8E8', 0.1, 0.025, 0.002, [cx + r.range(-0.1, 0.1), base + LP + 0.04, z], [lean, 0, 0]); }
      else B.box(ATLAS.bg[cell], LP, LP, 0.004, [cx, base + 0.01 + LP / 2, z], [lean, 0, 0]);
    }
    const zf = -D / 2 + D * fill; B.print(pickCell(r, 'sleeve'), LP * 0.98, LP * 0.98, [cx, base + 0.01 + LP / 2 + 0.003, zf + 0.004], [-0.2, 0, 0]);   // the sleeve you see first
  }
  if (crates) for (let x = -len / 2 + 0.2; x < len / 2 - 0.15; x += 0.38) B.in(x, 0.04, 0, 0, () => {
    crate(B, 0.34, 0.36, 0.2, r.pick([KRAFT, '#E8263F', '#2E3BDB', '#3A3550']));
    for (let z = -0.15; z < 0.12; z += 0.012) B.box(ATLAS.bg[pickCell(r, 'sleeve')], 0.31, 0.31, 0.004, [0, 0.16, z], [-0.15, 0, 0]);
  });
  Bf.box(wood, len - 0.04, 0.02, D - 0.04, [0, 0.04, 0]);
}
// sleeves faced out on wall ledges: rows of covers, each leaning back on a thin lip
export function sleeveWall(B, Bf, r, len, rows = 2, y0 = 1.15, col = '#8C5A3C') {
  for (let k = 0; k < rows; k++) {
    const y = y0 + k * (LP + 0.08); Bf.box(col, len, 0.02, 0.06, [0, y, 0.03]); Bf.box(col, len, 0.03, 0.006, [0, y + 0.02, 0.06]);
    for (let x = -len / 2 + LP / 2 + 0.02; x < len / 2 - LP / 2; x += LP + 0.03) { const cell = pickCell(r, 'sleeve'); B.box(ATLAS.bg[cell], LP, LP, 0.004, [x, y + 0.01 + LP / 2, 0.035], [-0.08, 0, 0]); B.print(cell, LP * 0.98, LP * 0.98, [x, y + 0.01 + LP / 2, 0.039], [-0.08, 0, 0]); }
  }
}
// listening post: a small cabinet with a deck, a record on the platter, a tone arm, headphones on a hook, a card
export function listeningPost(B, Bf, g, r, col = '#2A2340') {
  Bf.box(col, 0.52, 0.9, 0.45, [0, 0.45, 0]);
  B.in(0, 0.9, 0, 0, () => {
    B.box('#3A3550', 0.45, 0.09, 0.36, [0, 0.045, 0]); B.cyl('#8E94A3', 0.15, 0.15, 0.015, [-0.05, 0.1, 0], [0, 0, 0], 28);
    B.cyl('#0B0B0B', 0.15, 0.15, 0.004, [-0.05, 0.11, 0], [0, 0, 0], 28); B.cyl(r.pick(GOODS_COL), 0.05, 0.05, 0.005, [-0.05, 0.112, 0], [0, 0, 0], 16);
    B.cyl(CHROME, 0.02, 0.02, 0.04, [0.16, 0.11, -0.12]); B.rod(CHROME, [0.16, 0.13, -0.12], [0.02, 0.13, 0.06], 0.005); B.box('#141026', 0.02, 0.012, 0.035, [0.02, 0.125, 0.07]);
  });
  B.rod(CHROME, [0.27, 0.75, 0], [0.33, 0.75, 0], 0.006);
  B.geo('#141026', new THREE.TorusGeometry(0.085, 0.01, 6, 16, Math.PI), [0.33, 0.68, 0], [0, Math.PI / 2, 0]);
  for (const sz of [-1, 1]) B.cyl('#141026', 0.04, 0.04, 0.03, [0.33, 0.6, sz * 0.085], [Math.PI / 2, 0, 0], 14);
  const c = flatPic(0.18, 0.1, letterTex('listen', '#F4D35E', '#141026', 256, 128)); c.position.set(0, 0.7, 0.227); g.add(c);
}
// a poster: drawn graphic with a bold band of letters
export function posterTex(r, key) {
  const C = ['#E8263F', '#2E3BDB', '#F2643A', '#F4D35E', '#E0368F', '#3FC1B0', '#141026', '#FBF8E8', '#5A22B8'], seed = r.int(0, 1e6);
  return canvasTex(128, 180, (g) => {
    const q = rng(seed), bg = q.pick(C); let fg = q.pick(C); while (fg === bg) fg = q.pick(C);
    g.fillStyle = bg; g.fillRect(0, 0, 128, 180); g.fillStyle = fg;
    const m = q.int(0, 3);
    if (m === 0) { g.beginPath(); g.arc(64, 74, 44, 0, 7); g.fill(); }
    if (m === 1) for (let i = 0; i < 5; i++) g.fillRect(0, 20 + i * 24, 128, 10);
    if (m === 2) { g.beginPath(); g.moveTo(10, 130); g.lineTo(64, 16); g.lineTo(118, 130); g.fill(); }
    if (m === 3) { g.font = '900 110px Georgia, serif'; g.fillText(String.fromCharCode(65 + q.int(0, 25)), 22, 120); }
    g.fillStyle = '#141026'; g.fillRect(0, 140, 128, 40); g.fillStyle = '#FBF8E8'; g.font = '900 22px Arial Black, Arial'; g.fillText(['LIVE', 'TONIGHT', 'NEW LP', 'SOUND', 'DANCE', 'TOUR'][q.int(0, 5)], 8, 168);
  }, false);
}
export function poster(g, r, w, h, x, y, z, ry = 0) { const p = flatPic(w, h, posterTex(r)); p.position.set(x, y, z); p.rotation.y = ry; g.add(p); return p; }
export { inkFor };
