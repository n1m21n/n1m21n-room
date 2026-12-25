// The town hall of the spiral town's core square (research/open-world/objects/town-hall.md): a 600-seat auditorium,
// built 1966-71, with the town's music and dance school in its west wing. Its references are Tagore Memorial Hall,
// Ahmedabad (board-marked concrete, triangular folds along the side walls) and Laurie Baker's Kerala brick (a brick
// jali across the foyer front).
//
// The frame: the lot's centre, metres. +x east, -z is the front (it faces the square). The ground is y 0.
//   forecourt z -21..-17 (5 steps of 0.15 up to a 0.75 plinth)   foyer z -17..-11   house z -11..9   stage + fly tower z 9..21
//   school wing x -23..-11, z -15..9
// buildTownHall returns { solid, glow, seats }: solid is baked with collision. glow holds the warm panes that show only
// after dark (the caller toggles it), and seats are sit spots on the front steps, as [x, y, z, face].
import * as THREE from 'three';
import { box, cyl, ball, at, tiledBox, canvasTex, flatPic, due, bakeSteps } from '../parts.js';
import { boxDetailSteps } from './detail.js';
import { ceilingFan } from './furniture.js';
import { finish } from '../finishes.js';
import { rng, childSeed } from '../seed.js';

export const HALL = { plinth: 0.75, foyerH: 5, houseTop: 11.75, towerTop: 16.75, front: -21, back: 21 };
const PL = HALL.plinth;
// one hall a town, rebuilt each time its chunk loads: its canvases are drawn once a seed and kept, never re-made
const TEX = new Map(), memo = (k, f) => TEX.has(k) ? TEX.get(k) : (TEX.set(k, f()), TEX.get(k));

// board-marked concrete, 2 m a tile: grey with shuttering lines every 0.15 m, the plank joints staggered, and black
// streaks from the drips; aged 50 years by the seed
function concreteTex(r, tone) {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = tone; g.fillRect(0, 0, w, h);
    const bh = h / 13;
    for (let j = 0; j < 13; j++) {
      g.fillStyle = `rgba(${r.f() < 0.5 ? '70,66,60' : '255,250,240'},${0.04 + r.f() * 0.06})`; g.fillRect(0, j * bh, w, bh);
      g.fillStyle = 'rgba(40,36,32,0.12)'; g.fillRect(0, j * bh, w, 1);
      if (r.f() < 0.6) { g.fillStyle = 'rgba(40,36,32,0.07)'; g.fillRect(Math.floor(r.f() * w), j * bh, 1, bh); }   // planks run 2-4 m: a joint in some boards only
    }
    for (let k = 0; k < 9; k++) {                                     // drip streaks, darkest at the top, fading down
      const x = r.f() * w, sw = 3 + r.f() * 10, len = h * (0.3 + r.f() * 0.7), gr = g.createLinearGradient(0, 0, 0, len);
      gr.addColorStop(0, `rgba(36,34,32,${0.18 + r.f() * 0.2})`); gr.addColorStop(1, 'rgba(36,34,32,0)'); g.fillStyle = gr; g.fillRect(x, 0, sw, len);
    }
  });
}
// the materials its rooms are chosen for (src/world/spaces.js: look and sound together). Soft-board: 0.6 m tiles of
// off-white fibre board, pin-holed, on dark T-runners, the school rooms' ceiling of the 1960s-70s
function softboardTex(r) {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#E8E2D2'; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 1400; k++) { g.fillStyle = `rgba(90,84,72,${0.25 + r.f() * 0.25})`; g.fillRect(Math.floor(r.f() * w), Math.floor(r.f() * h), 1, 1); }
    for (let k = 0; k < 3; k++) { const x = r.f() * w, y = r.f() * h, gr = g.createRadialGradient(x, y, 0, x, y, 30 + r.f() * 40); gr.addColorStop(0, 'rgba(150,120,70,0.10)'); gr.addColorStop(1, 'rgba(150,120,70,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }   // old water marks
    g.fillStyle = '#4A443C'; g.fillRect(0, 0, w, 4); g.fillRect(0, 0, 4, h);   // the T-runners
  });
}
// perforated panels: cream hardboard holed on a 25 mm grid over mineral wool, 1.2 m panels in teak cover strips
function perfTex() {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#D9CDB2'; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(70,58,44,0.22)';   // faint: from the seats the holes read as a texture, not a grid (a strong grid shimmers)
    for (let y = 12; y < h - 6; y += 11) for (let x = 12; x < w - 6; x += 11) { g.beginPath(); g.arc(x, y, 1.8, 0, 7); g.fill(); }
    g.fillStyle = '#6B4A2E'; g.fillRect(0, 0, w, 6); g.fillRect(0, 0, 6, h);
  });
}
// the sign over the doors on a cream board
function signTex() {
  return canvasTex(1024, 160, (g, w, h) => {
    g.fillStyle = '#EFE6D2'; g.fillRect(0, 0, w, h); g.strokeStyle = '#3A3028'; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, h - 16);
    g.fillStyle = '#3A2E26'; g.textBaseline = 'middle'; g.textAlign = 'center';
    g.font = '900 72px "Arial Black", Arial, sans-serif'; g.fillText('TOWN HALL', w * 0.5, h * 0.5);
    g.fillStyle = '#8A7A68'; g.font = '700 22px Arial'; g.fillText('1971', w * 0.5, h * 0.82);
  }, false);
}
const SHOWS = ['String recital', 'Dance evening', 'Choir night', 'School prize day', 'A play in two acts', 'Drum duet', 'Song night', 'Monsoon festival', 'Solo dance', 'Folk night'];
function posterTex(r) {
  const bg = r.pick(['#E2513A', '#2F5DA8', '#F2B53C', '#2E8A6E', '#7A3E8C']), fg = '#FBF4E4';
  const title = r.pick(SHOWS), day = r.pick(['Sat', 'Sun', 'Wed', 'Fri']), hr = r.pick(['6:30', '7:00', '7:30']);
  return canvasTex(256, 384, (g, w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.fillStyle = fg; g.globalAlpha = 0.18; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(w * r.f(), h * (0.15 + r.f() * 0.4), 30 + r.f() * 60, 0, 7); g.fill(); } g.globalAlpha = 1;
    g.textAlign = 'center'; g.font = '900 34px "Arial Black", Arial'; const words = title.split(' ');
    words.forEach((s, i) => g.fillText(s, w / 2, h * 0.62 + i * 38 - (words.length - 1) * 19));
    g.font = '700 22px Arial'; g.fillText(`${day} · ${hr} pm`, w / 2, h * 0.86); g.fillText('Town Hall', w / 2, h * 0.93);
  }, false);
}
// the founding mural on the school's east wall: the banyan, the village and the spiral, in the seed's colours
function muralTex(r) {
  const pal = r.shuffle ? r.shuffle(['#C8553D', '#F2A541', '#2E86AB', '#4C9F70', '#7B4B94']) : ['#C8553D', '#F2A541', '#2E86AB', '#4C9F70', '#7B4B94'];
  return canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = '#E9DCC0'; g.fillRect(0, 0, w, h);
    g.globalAlpha = 0.85; g.fillStyle = pal[0]; g.beginPath(); g.arc(w * 0.22, h * 0.42, h * 0.3, 0, 7); g.fill();     // the banyan's crown
    g.fillStyle = '#5A4130'; g.fillRect(w * 0.21, h * 0.5, w * 0.025, h * 0.4);
    g.strokeStyle = pal[2]; g.lineWidth = 10; g.beginPath();                                             // the spiral
    for (let t = 0; t < 14; t += 0.1) { const rr = 6 + t * 7; g.lineTo(w * 0.64 + Math.cos(t) * rr, h * 0.5 + Math.sin(t) * rr * 0.8); } g.stroke();
    for (let k = 0; k < 7; k++) { g.fillStyle = pal[(k % 3) + 1]; g.fillRect(w * (0.38 + k * 0.035), h * 0.7, w * 0.03, h * 0.18); }   // the village
    g.globalAlpha = 1; g.fillStyle = '#3A2E26'; g.font = '700 22px Arial'; g.textAlign = 'right'; g.fillText('1966', w - 20, h - 18);
    g.globalAlpha = 0.25; g.fillStyle = '#FFFFFF'; for (let k = 0; k < 40; k++) g.fillRect(r.f() * w, r.f() * h, 4 + r.f() * 20, 2 + r.f() * 5);   // flaked paint
  }, false);
}

// a straight wall with openings: along z at x = c (axis 'x') or along x at z = c (axis 'z'), from a0 to a1, y0 to y1,
// t thick; holes are [from, to, bottom, top]. make(w, h, d, x, y, z) puts one piece
function holed(axis, c, a0, a1, y0, y1, t, holes, make) {
  const put = (a, b, ya, yb) => { if (b - a < 0.01 || yb - ya < 0.01) return; const m = (a + b) / 2, h = yb - ya, y = (ya + yb) / 2;
    if (axis === 'x') make(t, h, b - a, c, y, m); else make(b - a, h, t, m, y, c); };
  let a = a0;
  for (const [ha, hb, ya, yb] of [...holes].sort((p, q) => p[0] - q[0])) { put(a, ha, y0, y1); put(ha, hb, y0, ya); put(ha, hb, yb, y1); a = hb; }
  put(a, a1, y0, y1);
}
// the ticket window's and the office's boards and the scale on the vocal room's blackboard
function boardTex(en) {
  return canvasTex(512, 96, (g, w, h) => {
    g.fillStyle = '#2E5D4B'; g.fillRect(0, 0, w, h); g.fillStyle = '#F4EBD4'; g.textBaseline = 'middle'; g.textAlign = 'center';
    g.font = '900 44px "Arial Black", Arial, sans-serif'; g.fillText(en, w * 0.5, h * 0.55);
  }, false);
}
const ticketTex = () => boardTex('TICKETS'), officeTex = () => boardTex('OFFICE');
function chalkTex() {
  return canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = '#2E3B33'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(240,240,230,0.85)'; g.textAlign = 'left'; g.textBaseline = 'middle';
    g.font = '600 40px Arial, sans-serif';
    g.fillText('C D E F G A B C', 30, h * 0.3); g.font = '600 30px Arial, sans-serif';
    g.fillText('scales · 4/4', 30, h * 0.62);
    const r = rng(7); g.fillStyle = 'rgba(240,240,230,0.12)'; for (let k = 0; k < 18; k++) g.fillRect(r.f() * w, r.f() * h, 20 + r.f() * 60, 6);   // old rubbings
  }, false);
}

// buildTownHall builds it all at once (the gate, tests). townHallSteps is the same build as a generator that yields
// whenever the build clock (parts.js STEP) runs out, so the world can spread it over frames. part: 'all' (everything),
// 'shell' (all but the furnishings: what the chunk carries, with every declaration: rooms, portals, doors, stairs,
// lights) or 'inside' (only the furnishings, for the interiors runtime, world/interiors.js: { inside, seats, pics })
export function buildTownHall(seed, o = {}) { const it = townHallSteps(seed, o); let r; while (!(r = it.next()).done); return r.value; }
export function* townHallSteps(seed, { lod = 'full', part = 'all' } = {}) {
  const r = rng(childSeed(seed, 'townhall')), solid = new THREE.Group(), inside = new THREE.Group(), glow = new THREE.Group(), seats = [], house = [], pics = [], lights = [], rooms = [];
  let tgt = solid;                                                      // where the builders put parts: the shell, then (near) the furnishings
  const tone = r.pick(['#BDB8AE', '#C4BEB2', '#B6B2AA']), conc = memo(seed + 'c', () => concreteTex(rng(childSeed(seed, 'thconc')), tone)), CT = 2;
  const brickA = r.pick(['#A9573A', '#B5643F', '#9E5236']), brick = finish('brick', brickA, '#D9CBB4', childSeed(seed, 'thbrick') % 1000);
  const C = (w, h, d, x, y, z, ry = 0) => tgt.add(at(tiledBox(w, h, d, conc, CT, { mat: 'concrete', ink: 0.012 }), x, y, z, ry));
  const B = (w, h, d, x, y, z, ry = 0) => tgt.add(at(tiledBox(w, h, d, brick.tex, brick.tile, { mat: 'brick', ink: 0.01 }), x, y, z, ry));
  const S = (w, h, d, col, x, y, z, o = {}) => { const m = at(box(w, h, d, col, { mat: 'concrete', ink: 0.006, ...o }), x, y, z, o.ry || 0); tgt.add(m); return m; };

  // far: the same exterior (it is the square's landmark, seen from the spawn), only the hand-sized details left out
  const near = lod === 'full';

  // the forecourt: 5 steps of 0.15 up to the plinth, across the hall's whole front; the landing under the canopy
  for (let k = 0; k < 5; k++) S(40, 0.15 * (k + 1), 0.3, k % 2 ? '#B9B1A2' : '#B3AB9C', 0, 0.075 * (k + 1), -21 + 0.15 + k * 0.3);
  S(40, PL, 2.5, '#BDB5A6', 0, PL / 2, -18.25, { mat: 'paving' });
  S(46, PL, 2, '#BDB5A6', -3, PL / 2, -16);                             // the plinth under the foyer and the school
  if (near) for (let k = 0; k < 9; k++) seats.push([-16 + k * 4, 0.3, -19.95, Math.PI]);   // the steps: sit on the 4th tread (0.6) facing the square, feet on the 2nd (0.3); a seat's y is the floor before it
  // worn treads: a darker band down the middle where the town walks
  S(10, 0.012, 1.4, '#9F9688', 0, PL + 0.006, -18.6, { mat: 'paving', ink: false });

  if (due()) yield 'hall';
  // the foyer: a glass wall set 0.6 m behind a brick jali; 3 pairs of doors. The glass is dark by day; a warm pane in
  // the same place shows after dark
  const fz = -17, fw = 22, fh = HALL.foyerH, doorsX = [-5, 0, 5], DW = 1.8, DH = 2.4;
  S(fw, 0.4, 0.3, '#8D877C', 0, PL + fh - 0.2, fz + 0.15);              // the head beam
  // the glass wall: panels between the doors
  const cuts = [-fw / 2, ...doorsX.flatMap(x => [x - DW / 2, x + DW / 2]), fw / 2];
  for (let k = 0; k < cuts.length; k += 2) { const a = cuts[k], b = cuts[k + 1], w = b - a, mx = (a + b) / 2;
    // the light comes through (phys none: the probes see past it); a 1 m strip low down is what stops him
    S(w, 1.0, 0.06, '#2F3A44', mx, PL + 0.5, fz + 0.6, { mat: 'glass', ink: 0.004 });
    S(w, fh - 1.4, 0.06, '#2F3A44', mx, PL + 1.0 + (fh - 1.4) / 2, fz + 0.6, { mat: 'glass', ink: false }).userData.phys = 'none';
    glow.add(at(box(w - 0.1, fh - 0.6, 0.02, '#F6CF7A', { ink: false, unlit: true }), mx, PL + (fh - 0.4) / 2, fz + 0.55)); }
  for (const x of doorsX) {
    S(DW, fh - 0.4 - DH, 0.06, '#2F3A44', x, PL + DH + (fh - 0.4 - DH) / 2, fz + 0.6, { mat: 'glass', ink: 0.004 }).userData.phys = 'none';   // the transom
    // the leaves (teak), hooked open against the reveals while the hall is open: hinged at the bay's edges, swung in
    for (const sd of [-1, 1]) {
      const lw = DW / 2 - 0.04, hx0 = x + sd * (DW / 2 - 0.05);
      S(0.07, DH, lw, '#6B4A2E', hx0, PL + DH / 2, fz + 0.62 + 0.04 + lw / 2, { mat: 'wood', ink: 0.006 });
      if (near) S(0.06, 0.4, 0.03, '#C9B27A', hx0 - sd * 0.06, PL + 1.05, fz + 0.62 + lw - 0.08, { mat: 'metal', ink: false });   // pull handle
    }
  }
  // the jali: brick fins 0.115 wide every 0.3 m, held by brick courses every 0.45 m; the door bays stay open
  const jz = fz, jali = new THREE.Group();
  for (let x = -fw / 2 + 0.15; x < fw / 2; x += 0.3) {
    if (due()) yield 'hall';
    if (doorsX.some(d => Math.abs(x - d) < DW / 2 + 0.1)) { jali.add(at(tiledBox(0.115, fh - 0.4 - DH - 0.2, 0.23, brick.tex, brick.tile, { mat: 'brick', ink: 0.004 }), x, PL + DH + 0.2 + (fh - 0.4 - DH - 0.2) / 2, jz)); continue; }
    jali.add(at(tiledBox(0.115, fh - 0.4, 0.23, brick.tex, brick.tile, { mat: 'brick', ink: 0.004 }), x, PL + (fh - 0.4) / 2, jz));
  }
  for (let y = PL + 0.45; y < PL + fh - 0.4; y += 0.45) {
    if (due()) yield 'hall';
    const segs = y < PL + DH + 0.1 ? cuts.reduce((s, _, k) => k % 2 ? s : [...s, [cuts[k], cuts[k + 1]]], []) : [[-fw / 2, fw / 2]];
    for (const [a, b] of segs) jali.add(at(tiledBox(b - a, 0.075, 0.23, brick.tex, brick.tile, { mat: 'brick', ink: 0.004 }), (a + b) / 2, y, jz));
  }
  solid.add(jali);                                                      // he meets the jali's face; its door bays stay open to the doors
  for (const x of [-fw / 2, fw / 2]) B(0.6, fh, 0.6, x, PL + fh / 2, jz + 0.3);   // the end piers
  // the canopy over the landing: a thin folded concrete slab on two pairs of columns, the sign on its fascia
  C(24, 0.3, 4, 0, PL + 4.35, -19, 0);
  for (const x of [-9, 9]) S(0.35, 4.2, 0.35, '#A9A398', x, PL + 2.1, -20.6);
  solid.add(at(box(9.3, 1.6, 0.12, '#3A3028', { ink: 0.006 }), 0, PL + 5.25, -20.9)); solid.userData.sign = memo('sign', signTex);   // stands on the canopy's front edge, read from the square
  // the posters, two by the doors, lit at night by a lamp over each
  for (const [k, x] of [[0, -8.2], [1, 8.2]]) {
    S(1.1, 1.6, 0.06, '#2B2622', x, PL + 1.6, fz - 0.45);
    solid.userData['poster' + k] = { x, y: PL + 1.6, z: fz - 0.49, tex: memo(seed + 'p' + k, () => posterTex(rng(childSeed(seed, 'poster' + k)))) };
    S(0.3, 0.08, 0.3, '#2B2622', x, PL + 2.6, fz - 0.6, { mat: 'metal' });
    glow.add(at(box(0.24, 0.02, 0.24, '#FFE6A8', { ink: false, unlit: true }), x, PL + 2.555, fz - 0.6));
  }
  // the foyer roof
  C(fw + 0.6, 0.45, 6.4, 0, PL + fh + 0.22, -14);

  if (due()) yield 'hall';
  // the house: plain inner walls, and outside them the folds (the Tagore Hall move): panels that zigzag in plan, 2.4 m a
  // fold, 1.1 m deep, all the way along both sides from the foyer to the tower; the roof's edge follows the walls
  const hx = 11, H1 = HALL.houseTop;
  C(0.3, H1, 20, -hx, H1 / 2, -1); C(0.3, H1, 26, hx, H1 / 2, -4);
  for (const sd of [-1, 1]) {
    const z0 = sd < 0 ? -11 : -17, z1 = 9, n = Math.round((z1 - z0) / 2.4), step = (z1 - z0) / n;
    for (let k = 0; k < n; k++) for (const half of [0, 1]) {
    if (due()) yield 'hall';
      const za = z0 + k * step + half * step / 2, zb = za + step / 2, xa = sd * (hx + (half ? 1.1 : 0)), xb = sd * (hx + (half ? 0 : 1.1));
      const len = Math.hypot(xb - xa, zb - za), a = Math.atan2(zb - za, xb - xa), top = za < -11 ? PL + fh + 0.45 : H1;
      C(len + 0.05, top, 0.28, (xa + xb) / 2, top / 2, (za + zb) / 2, -a);
    }
  }
  C(2 * hx + 2.8, 0.5, 20.4, 0, H1 + 0.25, -1);                          // the house roof, a deep fascia
  S(2 * hx + 0.4, 0.9, 20, '#A39E94', 0, H1 + 0.95, -1, { mat: 'concrete', ink: 0.008 });   // the parapet over it
  C(2 * hx - 0.6, 0.6, 1.2, 0, PL + fh + 0.75, -11.6);                    // the step from the foyer roof up to the house

  if (due()) yield 'hall';
  // the stage house: the fly tower, plain and tall, and the stage door at the back
  const tw = 24, tz0 = 9, tz1 = 21;
  // hollow: two side walls, the back wall, and the proscenium wall at the front with the stage opening (12 x 7) in it
  const TT = HALL.towerTop, PX = 6, PY0 = 1.15, PY1 = 8.15;
  for (const sd of [-1, 1]) C(0.3, TT, tz1 - tz0, sd * (tw / 2 - 0.15), TT / 2, (tz0 + tz1) / 2);
  C(tw, TT, 0.3, 0, TT / 2, tz1 - 0.15);
  for (const sd of [-1, 1]) C(tw / 2 - PX, TT, 0.3, sd * (tw / 2 + PX) / 2, TT / 2, tz0 + 0.15);
  C(2 * PX, TT - PY1, 0.3, 0, (PY1 + TT) / 2, tz0 + 0.15);
  S(tw + 0.3, 0.6, tz1 - tz0 + 0.3, '#A39E94', 0, TT + 0.3, (tz0 + tz1) / 2);
  for (const y of [5, 10, 14]) {                                        // the pour lines, on the outside faces only
    for (const sd of [-1, 1]) S(0.04, 0.06, tz1 - tz0 + 0.08, '#8F8A80', sd * (tw / 2 + 0.02), y, (tz0 + tz1) / 2, { ink: false });
    S(tw + 0.08, 0.06, 0.04, '#8F8A80', 0, y, tz1 + 0.02, { ink: false });
    if (y > H1) S(tw + 0.08, 0.06, 0.04, '#8F8A80', 0, y, tz0 - 0.02, { ink: false });
  }
  S(2.4, 3.2, 0.1, '#5E6B6A', 4, 1.6, tz1 + 0.02, { mat: 'metal' }); S(1.2, 2.1, 0.1, '#6B4A2E', -6, 1.05, tz1 + 0.02, { mat: 'wood' });   // scenery dock, stage door
  S(1.6, 0.15, 1, '#B3AB9C', -6, 0.075, tz1 + 0.55);

  if (due()) yield 'hall';
  // the school wing: two floors of brick, 3.6 m each, a row of tall windows a floor, the mural on its front
  const sx0 = -23, sx1 = -11.3, sz0 = -15, sz1 = 9, sh = 7.2, scx = (sx0 + sx1) / 2, scz = (sz0 + sz1) / 2;
  // hollow brick walls from the ground (the plinth's height is the floor inside), the ground-floor windows cut through
  const WT = 0.3, SH = PL + sh, wy0 = PL + 0.9, wy1 = PL + 2.9;
  const wZ = [], wX = []; for (let z = sz0 + 2.5; z < sz1 - 1; z += 3) wZ.push(z); for (let x = sx0 + 2; x < sx1 - 1; x += 3) wX.push(x);
  holed('x', sx0 + WT / 2, sz0, sz1, 0, SH, WT, wZ.map(z => [z - 0.6, z + 0.6, wy0, wy1]), B);             // west
  holed('z', sz1 - WT / 2, sx0, sx1, 0, SH, WT, wX.map(x => [x - 0.6, x + 0.6, wy0, wy1]), B);             // back
  holed('x', sx1 - WT / 2, sz0, sz1, 0, SH, WT, [], B);                                                     // east, against the house
  holed('z', sz0 + WT / 2, sx0, sx1, 0, SH, WT, [[sx0 + 1.4, sx0 + 2.6, PL, PL + 2.1]], B);                // front, the school door
  S(sx1 - sx0 - 2 * WT, PL, sz1 - sz0 - 2 * WT, '#9C4A36', scx, PL / 2, scz, { mat: 'paving', ink: false });   // red oxide floor
  S(sx1 - sx0 + 0.4, 0.35, sz1 - sz0 + 0.4, '#A39E94', scx, PL + sh + 0.17, scz);
  S(sx1 - sx0 + 0.1, 0.25, sz1 - sz0 + 0.1, '#A39E94', scx, PL + 3.6, scz, { ink: 0.004 });   // the floor band
  const win = (x, y, z, ry, lit) => { const g = new THREE.Group();
    const pane = g.add(at(box(1.2, 2.0, 0.06, '#33404A', { mat: 'glass', ink: 0.004 }), 0, 0, 0)).children.at(-1); pane.userData.phys = 'none';   // daylight in; the sill wall stops him
    g.add(at(box(1.4, 0.12, 0.3, '#A39E94', { mat: 'concrete', ink: 0.004 }), 0, -1.06, -0.1));      // the sill
    g.add(at(box(1.5, 0.12, 0.6, '#A39E94', { mat: 'concrete', ink: 0.004 }), 0, 1.2, -0.25));        // the sunshade
    g.add(at(box(0.04, 2.0, 0.07, '#2F5D50', { mat: 'paint', ink: false }), 0, 0, -0.02));
    at(g, x, y, z, ry); solid.add(g);
    if (lit) glow.add(at(box(1.1, 1.9, 0.02, '#FFF2C8', { ink: false, unlit: true }), x - Math.sin(ry) * 0.05, y, z - Math.cos(ry) * 0.05, ry));
  };
  for (const fl of [0, 1]) {
    if (due()) yield 'hall';
    const y = PL + fl * 3.6 + 1.9;
    for (let z = sz0 + 2.5; z < sz1 - 1; z += 3) win(sx0 - 0.03, y, z, Math.PI / 2, r.chance(0.6));        // the west side
    for (let x = sx0 + 2; x < sx1 - 1; x += 3) win(x, y, sz1 + 0.03, Math.PI, r.chance(0.5));              // the back
  }
  for (let x = sx0 + 1.6; x < sx1 - 5; x += 2.6) win(x, PL + 3.6 + 1.9, sz0 - 0.03, 0, r.chance(0.6));      // the front, upstairs
  S(0.06, 2.1, 1.1, '#6B4A2E', sx0 + 1.45, PL + 1.05, sz0 + WT + 0.56, { mat: 'wood' });                   // the school's own door, open
  S(1.5, 0.12, 0.34, '#A39E94', sx0 + 2, PL + 2.16, sz0 - 0.1, { ink: 0.004 });                              // its lintel
  const mural = memo(seed + 'm', () => muralTex(rng(childSeed(seed, 'mural'))));
  solid.userData.mural = { x: sx1 - 4.2, y: PL + 1.9, z: sz0 - 0.06, w: 6.4, h: 3.2, tex: mural };

  // moss at the plinth's foot and a monsoon stain band low on the concrete
  if (near) S(46, 0.25, 0.04, '#6F7A54', -3, 0.125, -17.02, { mat: 'concrete', ink: false });

  if (due()) yield 'hall';
  // ---- inside: walked into through the open doors, built only near (the far view sees the foyer's floor through the glass)
  const PLAST = '#E6DCC6', FY = PL + 0.01, XI = hx - 0.15, XLAND = 2.31;   // XLAND: the back cross aisle's level
  const terr = finish('terrazzo', '#D8D0C0', '#8A7F70', childSeed(seed, 'thterr') % 1000);
  solid.add(at(tiledBox(2 * XI, FY, -11 - (fz + 0.6), terr.tex, terr.tile, { ink: false }), 0, FY / 2, (fz + 0.6 - 11) / 2));   // the foyer floor
  S(0.3, PL + fh, -11 - (fz + 0.6), PLAST, -hx, (PL + fh) / 2, (fz + 0.6 - 11) / 2, { mat: 'plaster' });                       // its west end wall
  if (due()) yield 'hall';
  // the wall between foyer and house, its two doors at the top of the foyer stairs, onto the back cross aisle
  const DX0 = 8.8, DX1 = 10.4, DTOP = XLAND + 2.4;
  holed('z', -11, -XI, XI, 0, H1, 0.3, [[-DX1, -DX0, XLAND, DTOP], [DX0, DX1, XLAND, DTOP]], (w, h, d, x, y, z) => S(w, h, d, PLAST, x, y, z, { mat: 'plaster' }));
  // the house's back wall above the doors is perforated panelling: it takes the echo off the back so the stage does
  // not hear itself late (hall_house in spaces.js: 21.7 x 6 m)
  solid.add(at(tiledBox(2 * XI, H1 - DTOP - 0.2, 0.03, memo('perf', perfTex), 1.2, { mat: 'wood', ink: 0.004 }), 0, (DTOP + 0.2 + H1) / 2, -11 + 0.165));
  if (due()) yield 'hall';
  // the house floor: 19 rows at 0.85, each 0.12 above the one before, the front row 1.0 below the stage. A row's tread
  // is one box from the ground; the back cross aisle at the top meets the doors
  const NR = 19, RP = 0.85, RR = 0.12, Z0 = 6.8, rowY = k => 0.15 + RR * k, rowZ = k => Z0 - RP * k;
  const carpet = finish('carpet', '#6E2A2A', '#4E1C1E', childSeed(seed, 'thcarp') % 1000);
  for (let k = 0; k < NR; k++) {
    const za = rowZ(k) - RP / 2, zb = k === 0 ? tz0 : rowZ(k) + RP / 2;              // the front row's tread runs to the stage
    solid.add(at(tiledBox(2 * XI, rowY(k), zb - za, carpet.tex, carpet.tile, { ink: 0.004 }), 0, rowY(k) / 2, (za + zb) / 2));
    if (due()) yield 'hall';
  }
  { const za = -11 + 0.15, zb = rowZ(NR - 1) - RP / 2; solid.add(at(tiledBox(2 * XI, XLAND, zb - za, carpet.tex, carpet.tile, { ink: 0.004 }), 0, XLAND / 2, (za + zb) / 2)); }
  if (due()) yield 'hall';
  // the stage: 1.15 high from the ground, an apron 1.3 m into the house, plank floor; the proscenium's painted frame
  const planks = finish('planks', '#8A6440', '#5E4128', childSeed(seed, 'thstage') % 1000);
  solid.add(at(tiledBox(2 * PX, PY0, 1.3, planks.tex, planks.tile, { ink: 0.006 }), 0, PY0 / 2, tz0 + 0.3 - 0.65));
  solid.add(at(tiledBox(tw - 0.6, PY0, tz1 - tz0 - 0.6, planks.tex, planks.tile, { ink: false }), 0, PY0 / 2, (tz0 + 0.3 + tz1 - 0.3) / 2));
  S(2 * PX + 0.04, 0.08, 0.04, '#3A2E26', 0, PY0 - 0.04, tz0 - 1.02, { ink: false });                                         // the apron's nosing
  // stage steps: a short flight up each side of the apron, from the front row's tread to the stage (6 risers of 1/6 m),
  // tucked between the front row and the proscenium wall so the stage is reached on foot
  const SSN = 6, SSR = (PY0 - rowY(0)) / SSN, SSG = 0.28, SSZ0 = tz0 - 1.05, SSZ1 = tz0 - 0.02;
  for (const sd of [-1, 1]) for (let k = 0; k < SSN - 1; k++) {
    const h = rowY(0) + SSR * (k + 1);
    solid.add(at(tiledBox(SSG, h, SSZ1 - SSZ0, planks.tex, planks.tile, { ink: 0.006 }), sd * (PX + SSG * (SSN - 1 - k) - SSG / 2), h / 2, (SSZ0 + SSZ1) / 2));
  }
  for (const sd of [-1, 1]) S(0.5, PY1 - PY0 + 0.5, 0.06, '#C9A45C', sd * (PX + 0.25), (PY0 + PY1 + 0.5) / 2, tz0 - 0.03, { mat: 'paint' });
  S(2 * PX + 1, 0.5, 0.06, '#C9A45C', 0, PY1 + 0.25, tz0 - 0.03, { mat: 'paint' });
  if (due()) yield 'hall';
  // house walls: teak panelling to 3.2 m, a rail over it, plaster above (the board-marked concrete is the outside's),
  // and brass sconces lit while the hall is open
  const LIN = '#E2D6BE';
  S(2 * PX + 1, H1 - PY1 - 0.5, 0.02, LIN, 0, (PY1 + 0.5 + H1) / 2, tz0 - 0.015, { mat: 'plaster', ink: false });
  for (const sd of [-1, 1]) {
    S(0.02, H1 - 3.28, 19.7, LIN, sd * (XI - 0.012), (3.28 + H1) / 2, -1.1, { mat: 'plaster', ink: false });
    S(XI - PX - 0.5, H1, 0.02, LIN, sd * (PX + 0.5 + XI) / 2, H1 / 2, tz0 - 0.015, { mat: 'plaster', ink: false });
    S(0.04, 3.2, 19.7, '#7B5434', sd * (XI - 0.02), 1.6, -1.1, { mat: 'wood', ink: 0.004 });
    S(0.08, 0.08, 19.7, '#5A3A24', sd * (XI - 0.05), 3.24, -1.1, { mat: 'wood', ink: false });
    for (let z = -9; z < 8; z += 3.4) {
      S(0.04, 0.5, 0.3, '#A8874E', sd * (XI - 0.02), 5.2, z, { mat: 'metal', ink: false });
      S(0.16, 0.36, 0.2, '#FFE2A0', sd * (XI - 0.1), 5.25, z, { ink: false, unlit: true }); lights.push({ x: sd * (XI - 0.4), y: 5.2, z, kind: 'bulbs' });
    }
  }
  if (due()) yield 'hall';
  // the furnishings' lamps are declared by the shell too (data, lit at night whether or not the inside is built)
  const GLOBES = [-6, -3, 0, 3, 6], TUBES = [[-18, -7.5], [-18, -0.5], [-18, 5.8], [-14.3, -13.5], [-20, -13.2], [-12.5, -6], [-12.5, 2]], s0 = seats.length;
  if (near && part !== 'shell') {
    tgt = inside;                                                       // drawn only while the camera is at the hall (open/main.js)
    // the seats: 30 a row in blocks of 8 | 14 | 8, two 1.2 m aisles and the side aisles. A seat: red back and cushion on
    // a dark pedestal, teak arms, a teak shell behind. Every seat by an aisle (and the whole front row) is a sit spot
    const SECT = [[-8.7, 8], [-3.5, 14], [4.7, 8]], SW = 0.5;
    for (let k = 0; k < NR; k++) {
      if (due()) yield 'hall';
      const y = rowY(k), B0 = rowZ(k) - RP / 2;
      for (const [x0, n] of SECT) {
    if (due()) yield 'hall';
        const w = n * SW, xm = x0 + w / 2;
        S(w, 0.6, 0.05, '#6E2224', xm, y + 0.6, B0 + 0.025, { mat: 'fabric', ink: 0.004 });                   // the shell, upholstered
        S(w - 0.1, 0.3, 0.3, '#2B2622', xm, y + 0.17, B0 + 0.26, { ink: false }).userData.noStep = true;      // the pedestal
        for (let i = 0; i < n; i++) {
    if (due()) yield 'hall';
          const x = x0 + SW * (i + 0.5);
          S(0.44, 0.5, 0.07, '#9E2B2E', x, y + 0.68, B0 + 0.085, { mat: 'fabric', ink: 0.003 });               // the back
          S(0.44, 0.12, 0.44, '#A8302F', x, y + 0.38, B0 + 0.34, { mat: 'fabric', ink: 0.003 }).userData.noStep = true;   // the cushion
          if (k === 0 || i === 0 || i === n - 1) seats.push([x, y, B0 + 0.34, 0]);
          house.push([x, y, B0 + 0.34, 0, x0 - 0.6 > -XI + 0.3 && (i < n / 2 || x0 + w + 0.6 > XI - 0.3) ? x0 - 0.6 : x0 + w + 0.6, -10.2]);   // every seat, for the audience (world/occupancy.js): [x, y, z, face, its aisle's x, the aisle's top z]
        }
        for (let i = 0; i <= n; i++) {                                                                        // arms; the row ends are full standards
          const end = i === 0 || i === n, m = end ? S(0.06, 0.7, 0.55, '#6B4A2E', x0 + SW * i, y + 0.35, B0 + 0.3, { mat: 'wood', ink: 0.004 })
            : S(0.05, 0.05, 0.4, '#5A3A24', x0 + SW * i, y + 0.6, B0 + 0.33, { mat: 'wood', ink: false });
          m.userData.noStep = true;
        }
      }
    }
    if (due()) yield 'hall';
    // the stage, set for tonight's recital: a red floor rug, a white floor cushion, hand drums and a reed organ; the curtains drawn back
    // in folds, the pelmet, and a deep blue cyclorama
    const sy = PY0;
    S(6, 0.02, 4, '#B8452E', 0, sy + 0.01, 12.5, { mat: 'fabric', ink: false }); S(5.4, 0.022, 3.4, '#E0A84A', 0, sy + 0.012, 12.5, { mat: 'fabric', ink: false });
    S(5, 0.024, 3, '#B8452E', 0, sy + 0.013, 12.5, { mat: 'fabric', ink: false });
    S(2.4, 0.1, 1.4, '#EDE6D6', 0, sy + 0.07, 12.2, { mat: 'fabric', ink: 0.004 });
    for (const [x, z] of [[-0.6, 12.6], [0.9, 12.5]]) {
      tgt.add(at(cyl(0.085, 0.095, 0.26, '#4A2E1E', { mat: 'wood', ink: 0.004 }), x - 0.15, sy + 0.25, z));     // dayan
      tgt.add(at(cyl(0.13, 0.1, 0.22, '#9C6B3E', { mat: 'metal', ink: 0.004 }), x + 0.15, sy + 0.24, z));        // bayan
      for (const [dx, r0, top] of [[-0.15, 0.06, 0.385], [0.15, 0.07, 0.355]]) tgt.add(at(cyl(r0, r0, 0.01, '#1A1A1A', { ink: false }), x + dx, sy + top, z));
    }
    S(0.62, 0.26, 0.34, '#5A3A24', 0.1, sy + 0.25, 11.8, { mat: 'wood', ink: 0.004 }); S(0.6, 0.03, 0.12, '#EDE6D6', 0.1, sy + 0.39, 11.72, { ink: false });   // reed organ, its keys
    for (const sd of [-1, 1]) {
      for (let f = 0; f < 8; f++) S(0.32, PY1 - PY0 - 0.1, 0.1, f % 2 ? '#7A1A1F' : '#8E1F24', sd * (PX - 0.16 - f * 0.3), (PY0 + PY1) / 2, tz0 + 0.45 + (f % 2) * 0.08, { mat: 'fabric', ink: 0.003 });
    }
    S(2 * PX + 0.6, 0.9, 0.12, '#7A1A1F', 0, PY1 - 0.4, tz0 + 0.38, { mat: 'fabric', ink: 0.004 }); S(2 * PX + 0.6, 0.08, 0.13, '#C9A45C', 0, PY1 - 0.86, tz0 + 0.38, { ink: false });
    S(16, 7, 0.1, '#2B3A66', 0, sy + 3.5, tz1 - 1.2, { mat: 'fabric', ink: 0.004 });
    S(14, 0.25, 0.25, '#2B2622', 0, PY1 + 1.2, tz0 + 1.5, { mat: 'metal', ink: false });                   // the lighting bar
    for (let x = -6; x <= 6; x += 2) S(0.2, 0.3, 0.25, '#2B2622', x, PY1 + 0.9, tz0 + 1.5, { mat: 'metal', ink: false });

    if (due()) yield 'hall';
    // the foyer: stairs up both ends to the house doors, a ticket window at the west end, the trophy case at the east,
    // the notice board between the stairs and two benches against the glass
    const STEPS = 10, SX = 5.4, SDZ = 1.6, sz = -11.15 - SDZ / 2;
    for (const sd of [-1, 1]) {
      for (let i = 0; i < STEPS; i++) {
        const top = FY + (XLAND - FY) * (i + 1) / STEPS, x = sd * (SX + 0.3 * i + 0.15);
        S(0.3, top, SDZ, i % 2 ? '#CFC6B4' : '#C9C0AE', x, top / 2, sz, { mat: 'stone', ink: 0.004 });
        S(0.3, top + 0.9, 0.1, PLAST, x, (top + 0.9) / 2, sz - SDZ / 2 - 0.05, { mat: 'plaster', ink: 0.004 });   // the solid balustrade
      }
      const lx0 = SX + 0.3 * STEPS, lw = XI - lx0;
      S(lw, XLAND, SDZ, '#CFC6B4', sd * (lx0 + lw / 2), XLAND / 2, sz, { mat: 'stone', ink: 0.004 });
      S(lw, XLAND + 0.9, 0.1, PLAST, sd * (lx0 + lw / 2), (XLAND + 0.9) / 2, sz - SDZ / 2 - 0.05, { mat: 'plaster', ink: 0.004 });
      S(lw, 0.06, 0.14, '#5A3A24', sd * (lx0 + lw / 2), XLAND + 0.93, sz - SDZ / 2 - 0.05, { mat: 'wood', ink: false });   // the rail's cap
    }
    if (due()) yield 'hall';
    // ticket window: a teak booth with a counter, glass over it and the board on its head
    { const bx0 = -XI, bx1 = -8.5, bz0 = -16.2, bz1 = -13.6, bm = (bx0 + bx1) / 2, zm = (bz0 + bz1) / 2;
      for (const z of [bz0, bz1]) S(bx1 - bx0, 2.6, 0.1, '#D9C9A8', bm, FY + 1.3, z, { mat: 'paint' });
      S(0.1, 1.05, bz1 - bz0, '#7B5434', bx1, FY + 0.525, zm, { mat: 'wood' });
      S(0.36, 0.05, bz1 - bz0, '#5A3A24', bx1 + 0.1, FY + 1.075, zm, { mat: 'wood', ink: false });
      S(0.04, 1.2, bz1 - bz0 - 0.1, '#9FB8C0', bx1, FY + 1.7, zm, { mat: 'glass', ink: 0.004 });
      S(0.12, 0.32, bz1 - bz0 + 0.1, '#2E5D4B', bx1, FY + 2.46, zm); S(bx1 - bx0 + 0.1, 0.08, bz1 - bz0 + 0.1, '#7B5434', bm, FY + 2.64, zm, { mat: 'wood' });
      S(0.5, 0.75, 0.5, '#5A3A24', bx1 - 0.8, FY + 0.375, zm, { mat: 'wood' });                           // the clerk's stool
      pics.push({ tex: memo('ticket', ticketTex), w: 2.2, h: 0.28, x: bx1 + 0.065, y: FY + 2.46, z: zm, ry: Math.PI / 2 }); }
    // the trophy case: a teak cabinet, glass sides, two shelves of cups and shields
    { const cx = 10.05, cz = -14.6;
      S(1.4, 0.9, 2.2, '#5A3A24', cx, FY + 0.45, cz, { mat: 'wood' }); S(1.5, 0.08, 2.3, '#5A3A24', cx, FY + 2.24, cz, { mat: 'wood' });
      for (const dz of [-1.08, 1.08]) S(1.4, 1.3, 0.04, '#B8CCD2', cx, FY + 1.55, cz + dz, { mat: 'glass', ink: 0.003 });
      for (const [dx, dz] of [[-0.68, -1.08], [-0.68, 1.08]]) S(0.05, 1.3, 0.05, '#5A3A24', cx + dx, FY + 1.55, cz + dz, { mat: 'wood', ink: false });
      S(1.3, 0.04, 2.1, '#6B4A2E', cx, FY + 1.5, cz, { mat: 'wood', ink: false });
      const tr = rng(childSeed(seed, 'trophies'));
      for (const sy2 of [FY + 0.9, FY + 1.52]) for (let k = 0; k < 5; k++) {
        const z = cz - 0.8 + k * 0.4, h = 0.18 + tr.f() * 0.22;
        if (tr.chance(0.7)) { tgt.add(at(cyl(0.07, 0.03, h, '#D4AF37', { mat: 'metal', ink: 0.003 }), cx - 0.2, sy2 + h / 2, z)); tgt.add(at(cyl(0.06, 0.06, 0.05, '#3A2E26', { ink: false }), cx - 0.2, sy2 + 0.025, z)); }
        else S(0.03, h + 0.1, 0.22, '#C0C0C0', cx + 0.3, sy2 + (h + 0.1) / 2, z, { mat: 'metal', ink: 0.003 });
      } }
    if (due()) yield 'hall';
    // the notice board: cork in a teak frame, the season's papers pinned up, a programme poster in the middle
    { const nz = -11.15 - 0.03, nr = rng(childSeed(seed, 'notices'));
      S(4.2, 1.6, 0.04, '#5A3A24', 0, FY + 1.9, nz, { mat: 'wood', ink: 0.004 }); S(4, 1.4, 0.05, '#B98A55', 0, FY + 1.9, nz - 0.005, { ink: false });
      for (let k = 0; k < 11; k++) { const x = -1.8 + nr.f() * 3.6, y = FY + 1.35 + nr.f() * 1.1; if (Math.abs(x) < 0.6) continue;
        S(0.26 + nr.f() * 0.12, 0.3 + nr.f() * 0.12, 0.01, nr.pick(['#F4EEDC', '#F4EEDC', '#F7E08A', '#BFD8E8', '#F2C2B0']), x, y, nz - 0.06, { ink: false }); }
      pics.push({ tex: memo(seed + 'p2', () => posterTex(rng(childSeed(seed, 'poster2')))), w: 0.8, h: 1.2, x: 0, y: FY + 1.9, z: nz - 0.07, ry: Math.PI }); }
    if (due()) yield 'hall';
    // benches against the glass, and the foyer's globe lamps
    for (const bx of [-2.5, 2.5, 7.4]) {   // the third by the trophy case; the west end is the ticket line's
      for (const [w, h, d, y, z] of [[2, 0.06, 0.45, 0.42, -15.85], [2, 0.36, 0.05, 0.72, -16.05]]) S(w, h, d, '#6B4A2E', bx, FY + y, z, { mat: 'wood', ink: 0.004 }).userData.noStep = true;
      for (const dx of [-0.85, 0.85]) S(0.06, 0.39, 0.4, '#3A2E26', bx + dx, FY + 0.195, -15.85, { mat: 'metal', ink: false }).userData.noStep = true;
      for (const dx of [-0.5, 0.5]) seats.push([bx + dx, FY, -15.85, 0]);
    }
    for (let x = -6; x <= 6; x += 3) { S(0.02, 0.9, 0.02, '#3A2E26', x, PL + fh - 0.45, -14, { ink: false }); tgt.add(at(ball(0.22, '#FFE9B8', { ink: false, unlit: true }), x, PL + fh - 1.05, -14)); }
    if (due()) yield 'hall';
    // the foyer's walls and floor dressed, each town hall its own: teak panelling under a rail between the stairs, a
    // painted mural high over the notice board, two framed programmes, potted palms and a runner in from the middle doors
    { const fr = rng(childSeed(seed, 'foyer')), wz = -11.15 - 0.02, teak = fr.pick(['#6B4A2E', '#5A3A24', '#7B5434', '#4E3626']), rail = fr.pick(['#D4AF37', '#8A6A3A', '#3A2E26']);
      for (const sd of [-1, 1]) {
        const x0 = 2.15, x1 = SX - 0.05, wm = sd * (x0 + x1) / 2;
        S(x1 - x0, 1.05, 0.04, teak, wm, FY + 0.525, wz, { mat: 'wood', ink: 0.004 }); S(x1 - x0, 0.06, 0.07, rail, wm, FY + 1.08, wz - 0.01, { mat: 'metal', ink: false });
        for (let x = x0 + 0.3; x < x1; x += 0.65) S(0.45, 0.7, 0.012, '#8A6440', sd * x, FY + 0.52, wz - 0.026, { mat: 'wood', ink: 0.003 });
        S(1.04, 1.44, 0.04, rail, sd * 3.75, FY + 2.15, wz, { mat: 'wood', ink: 0.004 });
        pics.push({ tex: memo(seed + 'prog' + sd, () => posterTex(rng(childSeed(seed, 'prog' + sd)))), w: 0.9, h: 1.3, x: sd * 3.75, y: FY + 2.15, z: wz - 0.03, ry: Math.PI });
      }
      if (due()) yield 'hall';
      S(6.7, 1.84, 0.05, teak, 0, FY + 3.85, wz, { mat: 'wood', ink: 0.006 });
      pics.push({ tex: memo(seed + 'foymural', () => muralTex(rng(childSeed(seed, 'foymural')))), w: 6.4, h: 1.6, x: 0, y: FY + 3.85, z: wz - 0.035, ry: Math.PI });
      const pot = fr.pick(['#B5562F', '#2E5D4B', '#3C5A7A', '#8E5A2B']);
      for (const x of [-4.8, -2.65, 2.65, 4.8]) {
        tgt.add(at(cyl(0.22, 0.16, 0.42, pot, { mat: 'paint', ink: 0.005 }), x, FY + 0.21, -11.45));
        for (let k = 0, n = fr.int(5, 8); k < n; k++) tgt.add(at(ball(0.1 + fr.f() * 0.09, fr.pick(['#4F7A3A', '#3F6A34', '#6A8F3F']), { ink: 0.003 }), x + (fr.f() - 0.5) * 0.28, FY + 0.55 + fr.f() * 0.6, -11.45 + (fr.f() - 0.5) * 0.14));
      }
      const run = finish('carpet', fr.pick(['#7A2E2E', '#2E4A5D', '#3F5A34', '#6A3A5A']), '#2E2018', childSeed(seed, 'throwr') % 1000);
      tgt.add(at(tiledBox(1.9, 0.012, 3.9, run.tex, run.tile, { ink: false }), 0, FY + 0.006, -14.2));
      // the terrazzo inlaid in this hall's own two stones: a border down both long sides, a tie between each pair of lamps
      // with a square set on its point; and the season's banners hung from the roof, clear of a head on the stair
      const [stone, fleck] = fr.pick([['#7E3E34', '#D9B36A'], ['#2E5D4B', '#E3D3A8'], ['#33506B', '#D6C7A0'], ['#5A3A5A', '#D9B36A']]);
      const flat = (w, d, x, z, col, ry = 0, lift = 0) => S(w, 0.005, d, col, x, FY + 0.003 + lift, z, { mat: 'stone', ink: false, ry });
      for (const z of [-16.15, -12.95]) { flat(2 * XI - 0.4, 0.24, 0, z, stone); flat(2 * XI - 0.4, 0.06, 0, z + (z < -14 ? 0.24 : -0.24), fleck); }
      for (let x = -7.5; x <= 7.5; x += 3) { if (Math.abs(x) < 1.6) continue; flat(0.14, 2.9, x, -14.55, stone); }
      for (let x = -6; x <= 6; x += 3) { if (!x) continue; flat(0.85, 0.85, x, -14.55, stone, Math.PI / 4); flat(0.42, 0.42, x, -14.55, fleck, Math.PI / 4, 0.002); }
      for (const x of [-7.5, -4.5, 4.5, 7.5]) {
        const hue = fr.pick(['#9C2F2F', '#C98F2E', '#2E6E5E', '#34528C', '#7A3A6A']);
        for (const [w, h, y, col, d] of [[0.9, 1.5, -1.0, hue, 0.02], [0.66, 0.12, -0.55, fleck, 0.035], [0.34, 0.34, -1.05, fleck, 0.035], [1.02, 0.05, -0.24, '#3A2E26', 0.05]])
          S(w, h, d, col, x, PL + fh + y, -13.25, { mat: 'fabric', ink: false }).userData.noCollide = true;
        S(0.015, 0.22, 0.015, '#3A2E26', x, PL + fh - 0.11, -13.25, { ink: false }).userData.noCollide = true;
      }
    }

    if (due()) yield 'hall';
    // the school: a lobby and the office at the front, a corridor down the east side, the drum, vocal and dance rooms
    // off it, plaster partitions to the upper floor's slab
    const FL = PL, CEIL = PL + 3.475, ix0 = sx0 + WT, ix1 = sx1 - WT, cx0 = -13.4;
    const P = (w, h, d, x, y, z) => S(w, h, d, '#E9E1CF', x, y, z, { mat: 'plaster', ink: 0.004 });
    holed('x', cx0, -11, sz1 - WT, FL, CEIL, 0.15, [[-8.5, -7.5, FL, FL + 2.1], [-1.5, -0.5, FL, FL + 2.1], [4.5, 5.5, FL, FL + 2.1]], P);
    for (const z of [-11, -4, 3]) P(cx0 - ix0, CEIL - FL, 0.15, (ix0 + cx0) / 2, (FL + CEIL) / 2, z);
    P(0.15, CEIL - FL, 2.5, -17, (FL + CEIL) / 2, sz0 + WT + 1.25);                                          // the office
    holed('z', -12.2, -17, ix1, FL, CEIL, 0.15, [[-15.5, -14.5, FL, FL + 2.1]], P);
    // the dance room's sprung teak floor, its mirror wall and barre
    tgt.add(at(tiledBox(cx0 - ix0, 0.03, sz1 - WT - 3.08, planks.tex, planks.tile, { ink: false }), (ix0 + cx0) / 2, FL + 0.015, (3.08 + sz1 - WT) / 2));
    S(0.03, 2.2, 5, '#CFE0E6', ix0 + 0.02, FL + 1.4, 5.85, { mat: 'glass', ink: 0.004 });
    S(0.05, 0.05, 5, '#8A6440', ix0 + 0.3, FL + 1.0, 5.85, { mat: 'wood', ink: false });
    S(0.4, 0.6, 0.35, '#2B2622', cx0 - 0.4, FL + 0.3, 8.2, { mat: 'metal', ink: 0.004 });                     // a speaker
    if (due()) yield 'hall';
    // drum room: a floor rug, three practice pairs on cushions; vocal room: floor rug, reed organ, two drone lutes and the blackboard
    const sr = rng(childSeed(seed, 'school'));
    for (const [zc, col] of [[-7.5, '#B8452E'], [-0.5, '#2F5DA8']]) { S(5, 0.015, 3.6, col, -18, FL + 0.008, zc, { mat: 'fabric', ink: false }); S(4.4, 0.018, 3, '#E0A84A', -18, FL + 0.009, zc, { mat: 'fabric', ink: false }); S(4.2, 0.02, 2.8, col, -18, FL + 0.01, zc, { mat: 'fabric', ink: false }); }
    for (const x of [-19.6, -18, -16.4]) {
      S(0.7, 0.08, 0.7, '#EDE6D6', x, FL + 0.06, -7.2, { mat: 'fabric', ink: 0.003 });
      seats.push([x, FL, -7.2, Math.PI]);   // sit at the drums
      tgt.add(at(cyl(0.085, 0.095, 0.26, '#4A2E1E', { mat: 'wood', ink: 0.004 }), x - 0.13, FL + 0.23, -7.6));
      tgt.add(at(cyl(0.13, 0.1, 0.22, sr.pick(['#9C6B3E', '#7C7C7C']), { mat: 'metal', ink: 0.004 }), x + 0.17, FL + 0.21, -7.6));
    }
    S(0.62, 0.26, 0.34, '#5A3A24', -18, FL + 0.15, -0.2, { mat: 'wood', ink: 0.004 });
    for (const z of [-2.6, -1.8]) { tgt.add(at(ball(0.24, '#B07A3C', { mat: 'wood', ink: 0.004 }, 1, 0.85, 1), ix0 + 0.35, FL + 0.22, z)); S(0.08, 1.15, 0.07, '#7A5230', ix0 + 0.25, FL + 0.95, z, { mat: 'wood', ink: 0.003 }); }
    S(0.04, 1.2, 2.4, '#5A3A24', ix0 + 0.02, FL + 1.6, 0.6, { ink: 0.004 });
    pics.push({ tex: memo('chalk', chalkTex), w: 2.2, h: 1.05, x: ix0 + 0.05, y: FL + 1.6, z: 0.6, ry: Math.PI / 2 });
    // the office: a desk and chair, a grey steel almirah, files; the lobby's bench
    S(1.4, 0.05, 0.7, '#6B4A2E', -14.6, FL + 0.75, -13.7, { mat: 'wood', ink: 0.004 }); S(1.3, 0.72, 0.05, '#5A3A24', -14.6, FL + 0.37, -13.4, { mat: 'wood', ink: false });
    S(0.45, 0.45, 0.45, '#3A2E26', -14.6, FL + 0.23, -14.25, { ink: 0.003 }).userData.noStep = true;
    pics.push({ tex: memo('office', officeTex), w: 1.7, h: 0.24, x: -15, y: FL + 2.36, z: -12.2 + 0.085, ry: 0 });   // over the office door, to the lobby: where 'ask at the office' is
    S(0.9, 1.9, 0.5, '#7D8A8C', ix1 - 0.3, FL + 0.95, -14.2, { mat: 'metal', ink: 0.004 });
    for (let k = 0; k < 4; k++) S(0.3, 0.06, 0.24, sr.pick(['#C9B27A', '#B05A3C', '#4F6E8C']), -15 + k * 0.32, FL + 0.81, -13.75, { ink: false });
    for (const [w, h, d, y] of [[1.8, 0.06, 0.4, 0.42], [1.8, 0.4, 0.05, 0.7]]) S(w, h, d, '#6B4A2E', -18.8, FL + y, sz0 + WT + 0.25 + (h > 0.1 ? -0.17 : 0), { mat: 'wood', ink: 0.004 }).userData.noStep = true;
    for (const dx of [-0.75, 0.75]) S(0.06, 0.39, 0.36, '#3A2E26', -18.8 + dx, FL + 0.195, sz0 + WT + 0.25, { ink: false }).userData.noStep = true;
    for (const dx of [-0.45, 0.45]) seats.push([-18.8 + dx, FL, sz0 + WT + 0.25, 0]);
    if (due()) yield 'hall';
    // soft-board ceilings, hung just under the slab, in the three rooms and the office (school_* in spaces.js)
    const sb = memo('softboard', () => softboardTex(rng(childSeed(seed, 'softboard'))));
    for (const [x0, x1, z0, z1] of [[ix0, cx0, -11, -4], [ix0, cx0, -4, 3], [ix0, cx0, 3, sz1 - WT], [-17, ix1, sz0 + WT, -12.2]])
      tgt.add(at(tiledBox(x1 - x0 - 0.15, 0.02, z1 - z0 - 0.15, sb, 0.6, { mat: 'plaster', ink: false }), (x0 + x1) / 2, CEIL - 0.015, (z0 + z1) / 2));   // above the tube lights' fittings
    // each of the three rooms furnished its own way by the seed: panelling, a curtained window, a store cupboard or open shelves,
    // framed programmes, a plant in the corner and a bench by the wall
    for (const [i, [z0, z1]] of [[-11, -4], [-4, 3], [3, sz1 - WT]].entries()) {
      const fr = rng(childSeed(seed, 'room' + i)), a = z0 + 0.09, b = z1 - 0.09, wide = cx0 - ix0;
      const dado = fr.pick(['#7B5434', '#46705F', '#8A4B3A', '#4F6E8C', '#9A7B45']), cloth = fr.pick(['#B8452E', '#2F5DA8', '#3E7A52', '#8E4A7A', '#C98A2E']), wood = fr.pick(['#5A3A24', '#6B4A2E', '#8A6440']);
      const dh = fr.range(0.85, 1.25);
      for (const [z, side] of [[a, 1], [b, -1]]) {
        S(wide - 0.1, dh, 0.03, dado, ix0 + wide / 2, FL + dh / 2, z, { mat: 'wood', ink: false });
        S(wide - 0.1, 0.06, 0.06, wood, ix0 + wide / 2, FL + dh + 0.03, z + side * 0.015, { mat: 'wood', ink: 0.003 });
      }
      if (i < 2) {   // the dance room's west wall is its mirror
        const wz = (z0 + z1) / 2 + fr.range(-1.2, 1.2);
        S(0.04, 1.3, 1.8, '#9FC3D4', ix0 + 0.03, FL + 1.85, wz, { mat: 'glass', ink: 0.004 });
        S(0.06, 0.05, 2.5, wood, ix0 + 0.1, FL + 2.62, wz, { mat: 'wood', ink: false });
        for (const sd of [-1, 1]) for (let f = 0; f < 3; f++) S(0.05 + (f % 2) * 0.03, 1.75, 0.13, cloth, ix0 + 0.1, FL + 1.73, wz + sd * (0.95 + f * 0.12), { mat: 'fabric', ink: 0.003 });
      }
      const cx = ix0 + fr.range(1, 2.2);
      if (fr.chance(0.5)) {   // a two-door cupboard
        S(1.1, 1.85, 0.45, wood, cx, FL + 0.925, a + 0.25, { mat: 'wood', ink: 0.005 });
        S(0.02, 1.7, 0.01, '#2B2018', cx, FL + 0.93, a + 0.485, { ink: false });
        for (const dx of [-0.09, 0.09]) S(0.04, 0.16, 0.03, '#C9A45C', cx + dx, FL + 1.0, a + 0.49, { mat: 'metal', ink: false });
      } else {                // open shelves of cases and books
        for (const y of [0.05, 0.6, 1.15, 1.7]) S(1.5, 0.05, 0.36, wood, cx, FL + y, a + 0.21, { mat: 'wood', ink: 0.004 });
        for (const dx of [-0.75, 0.75]) S(0.05, 1.75, 0.36, wood, cx + dx, FL + 0.875, a + 0.21, { mat: 'wood', ink: 0.004 });
        for (const y of [0.075, 0.625, 1.175]) for (let x = -0.68; x < 0.55;) { const w = fr.range(0.07, 0.26), h = fr.range(0.18, 0.44); S(w, h, 0.24, fr.pick(['#B05A3C', '#4F6E8C', '#C9B27A', '#3A2E26', '#46705F']), cx + x + w / 2, FL + y + h / 2, a + 0.22, { ink: 0.003 }); x += w + fr.range(0.01, 0.12); }
      }
      const n = fr.int(2, 4), px = cx + 1.5;
      for (let k = 0; k < n; k++) {
        const w = fr.range(0.45, 0.8), h = fr.range(0.55, 0.95), x = px + k * 1.15, y = FL + 1.95 + fr.range(-0.1, 0.12);
        if (x + w > cx0 - 0.3) break;
        S(w + 0.08, h + 0.08, 0.03, wood, x, y, a + 0.03, { mat: 'wood', ink: 0.004 }); S(w, h, 0.02, '#F1E9D4', x, y, a + 0.05, { ink: false });
        S(w * 0.7, h * fr.range(0.3, 0.6), 0.01, fr.pick(['#B8452E', '#2F5DA8', '#3E7A52', '#C98A2E']), x, y + h * 0.08, a + 0.065, { ink: false });
      }
      const gx = ix0 + 0.4, gz = b - 0.4;   // the corner plant
      tgt.add(at(cyl(0.2, 0.15, 0.38, fr.pick(['#B5623C', '#7A7A72', '#4F6E8C']), { ink: 0.004 }), gx, FL + 0.19, gz));
      for (let k = 0, m = fr.int(3, 6); k < m; k++) tgt.add(at(ball(fr.range(0.13, 0.26), fr.pick(['#3E7A42', '#4F8F4A', '#2F6638']), { ink: 0.004 }, 1, 1.15, 1), gx + fr.range(-0.12, 0.12), FL + 0.55 + k * 0.13, gz + fr.range(-0.12, 0.12)));
      const bx = ix0 + fr.range(2.4, 5.5), bl = fr.range(1.4, 2.4);
      S(bl, 0.06, 0.36, wood, bx, FL + 0.42, b - 0.24, { mat: 'wood', ink: 0.004 }).userData.noStep = true;
      for (const dx of [-bl / 2 + 0.1, bl / 2 - 0.1]) S(0.06, 0.39, 0.32, '#3A2E26', bx + dx, FL + 0.195, b - 0.24, { mat: 'metal', ink: false }).userData.noStep = true;
      for (let k = 0, m = fr.int(0, 3); k < m; k++) S(fr.range(0.24, 0.42), fr.range(0.16, 0.3), 0.24, fr.pick(['#3A2E26', '#8A4B3A', '#2F5DA8']), bx - bl / 2 + 0.25 + k * 0.48, FL + 0.57, b - 0.24, { mat: 'fabric', ink: 0.004 });
    }
    if (due()) yield 'hall';
    // the three rooms in use, not just dressed: a second row and the teacher's place in the drum room with a rack of spare
    // drums, a ring of floor cushions round the organ, the dance room's mat pile and the accompanist's corner; a shoe rack
    // inside each door (bare feet on the rugs and the teak), a clock over it, two fans under the soft-board
    const ur = rng(childSeed(seed, 'school-use'));
    const drumPair = (x, z, face) => {   // face: +1 the drums sit on +z of the cushion, -1 on -z
      tgt.add(at(cyl(0.085, 0.095, 0.26, '#4A2E1E', { mat: 'wood', ink: 0.004 }), x - 0.13, FL + 0.23, z + face * 0.4));
      tgt.add(at(cyl(0.13, 0.1, 0.22, ur.pick(['#9C6B3E', '#7C7C7C']), { mat: 'metal', ink: 0.004 }), x + 0.17, FL + 0.21, z + face * 0.4));
    };
    for (const x of [-19.2, -17.2]) { S(0.7, 0.08, 0.7, '#EDE6D6', x, FL + 0.06, -5.6, { mat: 'fabric', ink: 0.003 }); seats.push([x, FL, -5.6, Math.PI]); drumPair(x, -5.6, -1); }
    S(0.85, 0.1, 0.85, '#B8452E', -18, FL + 0.07, -9.95, { mat: 'fabric', ink: 0.003 }); seats.push([-18, FL, -9.95, 0]); drumPair(-18, -9.95, 1);   // the teacher, facing the class
    for (const y of [0.18, 0.62]) S(0.42, 0.04, 1.5, '#6B4A2E', cx0 - 0.3, FL + y, -5.35, { mat: 'wood', ink: 0.004 }).userData.noStep = true;   // the rack of spare drums
    for (const dz of [-0.7, 0.7]) S(0.42, 0.66, 0.05, '#5A3A24', cx0 - 0.3, FL + 0.33, -5.35 + dz, { mat: 'wood', ink: 0.003 }).userData.noStep = true;
    for (let k = 0; k < 4; k++) tgt.add(at(cyl(0.11, 0.1, 0.24, ur.pick(['#4A2E1E', '#9C6B3E', '#7C7C7C']), { mat: k % 2 ? 'metal' : 'wood', ink: 0.004 }), cx0 - 0.3, FL + (k < 2 ? 0.32 : 0.76), -5.35 + (k % 2 ? 0.35 : -0.35)));
    for (let k = 0; k < 5; k++) {   // the singers sit round the organ, each facing it, a notebook on a low desk before them
      const t = -1.05 + k * 0.525, x = -18 + 1.95 * Math.cos(t), z = -0.2 + 1.95 * Math.sin(t), yaw = Math.atan2(-18 - x, -0.2 - z);
      S(0.6, 0.08, 0.6, ur.pick(['#EDE6D6', '#E0A84A', '#C9B27A']), x, FL + 0.06, z, { mat: 'fabric', ink: 0.003 }); seats.push([x, FL, z, yaw]);
      const dx = Math.sin(yaw) * 0.5, dz = Math.cos(yaw) * 0.5;
      const desk = S(0.46, 0.04, 0.28, '#6B4A2E', x + dx, FL + 0.24, z + dz, { mat: 'wood', ink: 0.003 }); desk.rotation.y = yaw; desk.userData.noStep = true;
      const book = S(0.24, 0.015, 0.18, ur.pick(['#F1E9D4', '#E8DFC8']), x + dx, FL + 0.268, z + dz, { ink: false }); book.rotation.y = yaw + ur.range(-0.2, 0.2);
    }
    S(0.04, 1.1, 0.04, '#2B2622', -18, FL + 0.55, 0.45, { mat: 'metal', ink: 0.003 }); S(0.45, 0.32, 0.02, '#2B2622', -18, FL + 1.15, 0.42, { mat: 'metal', ink: 0.003 });   // the teacher's music stand
    S(0.4, 0.28, 0.01, '#F1E9D4', -18, FL + 1.17, 0.405, { ink: false });
    for (let k = 0, m = ur.int(4, 7); k < m; k++) S(1.6, 0.05, 0.6, ur.pick(['#3E7A52', '#2F5DA8', '#8E4A7A']), cx0 - 1.0, FL + 0.025 + k * 0.05, 6.8 + ur.range(-0.04, 0.04), { mat: 'fabric', ink: k === m - 1 ? 0.003 : false });   // the mat pile
    S(0.7, 0.08, 0.7, '#B8452E', cx0 - 1.1, FL + 0.06, 8.05, { mat: 'fabric', ink: 0.003 }); seats.push([cx0 - 1.1, FL, 8.05, -Math.PI / 2]);   // the accompanist, facing the floor
    tgt.add(at(cyl(0.13, 0.11, 0.4, '#4A2E1E', { mat: 'wood', ink: 0.004 }), cx0 - 1.55, FL + 0.2, 7.85));
    for (const [door, side] of [[-8.5, -1], [-1.5, -1], [4.5, -1]]) {   // a shoe rack beside each door, inside, and a clock over the door
      const zc = door + side * 0.55;
      for (const y of [0.05, 0.3]) S(0.34, 0.03, 0.8, '#6B4A2E', cx0 - 0.25, FL + y, zc, { mat: 'wood', ink: 0.003 }).userData.noStep = true;
      for (let k = 0, m = ur.int(2, 5); k < m; k++) S(0.11, 0.07, 0.26, ur.pick(['#3A2E26', '#8A4B3A', '#C9B27A', '#2B2622']), cx0 - 0.25 + ur.range(-0.06, 0.06), FL + (k % 2 ? 0.35 : 0.1), zc - 0.3 + Math.floor(k / 2) * 0.24 + (k % 2) * 0.12, { ink: false }).userData.noStep = true;
      tgt.add(at(cyl(0.16, 0.16, 0.04, '#F1E9D4', { ink: 0.003 }), cx0 - 0.1, FL + 2.55, door + 0.5).rotateZ(Math.PI / 2));
    }
    for (const zc of [-7.5, -0.5, 5.85]) for (const x of [-20.6, -15.6]) { const f = ceilingFan(ur, { accent2: '#8C5A3C' }, 0.45); f.position.set(x, CEIL - 0.02, zc); tgt.add(f); }
    // tube lights, on while the school is open
    for (const [x, z] of TUBES) {
      S(1.3, 0.05, 0.08, '#F4F8FF', x, CEIL - 0.06, z, { ink: false, unlit: true }); S(1.35, 0.04, 0.12, '#D8D8D0', x, CEIL - 0.02, z, { mat: 'metal', ink: false });
    }
  }
  tgt = solid;
  if (near) { for (const x of GLOBES) lights.push({ x, y: PL + fh - 1.1, z: -14, kind: 'bulbs' }); for (const [x, z] of TUBES) lights.push({ x, y: PL + 3.475 - 0.2, z, kind: 'tube' }); }
  // the rooms it makes, for the room-sound engine (src/world/spaces.js; the boxes in this frame: x0 y0 z0 x1 y1 z1)
  rooms.push({ space: 'hall_house', box: [-XI, 0, -11, XI, H1, tz0] }, { space: 'hall_stage', box: [-tw / 2 + 0.3, 0, tz0, tw / 2 - 0.3, TT, tz1 - 0.3] },
    { space: 'hall_foyer', box: [-XI, 0, fz + 0.6, XI, PL + fh, -11] },
    { space: 'square', box: [-45, -1, -90, 45, 30, fz + 0.6] });   // the square it faces: its front throws the one echo
  { const ix0 = sx0 + WT, ix1 = sx1 - WT, cx0 = -13.4, FL = PL, CEIL = PL + 3.475;   // the school's rooms, as built in the near block (the lobby is L-shaped: round the office to the corridor)
    rooms.push({ space: 'school_practice', box: [ix0, FL, -11, cx0, CEIL, -4] }, { space: 'school_practice', box: [ix0, FL, -4, cx0, CEIL, 3] },
      { space: 'school_dance', box: [ix0, FL, 3, cx0, CEIL, sz1 - WT] }, { space: 'school_office', box: [-17, FL, sz0 + WT, ix1, CEIL, -12.2] },
      { space: 'school_lobby', box: [ix0, FL, sz0 + WT, -17, CEIL, -11] }, { space: 'school_lobby', box: [-17, FL, -12.2, cx0, CEIL, -11] }, { space: 'school_corridor', box: [cx0, FL, -12.2, ix1, CEIL, sz1 - WT] }); }
  solid.userData.pics = pics; solid.userData.lights = lights;            // the lamps' light after dark (open/lights.js)
  if (due()) yield 'hall';
  // the doorways between them (portals): near one, the room through it is heard too ([x, y, z] its middle, w its half reach)
  const portals = [
    ...[-1, 1].map(sx => ({ a: 'hall_house', b: 'hall_foyer', at: [sx * (DX0 + DX1) / 2, XLAND + 1.2, -11], w: 2 })),
    ...doorsX.map(x => ({ a: 'hall_foyer', b: 'square', at: [x, PL + 1.2, fz + 0.6], w: 2.2 })),
    { a: 'hall_house', b: 'hall_stage', at: [0, 3.5, tz0], w: 6 },                                     // the proscenium
    { a: 'school_lobby', b: 'square', at: [sx0 + 2, PL + 1.05, sz0 + WT], w: 1.8 },                    // the school door
    ...[-8, -1, 5].map(z => ({ a: z < 3 ? 'school_practice' : 'school_dance', b: 'school_corridor', at: [-13.4, PL + 1.05, z], w: 1.6 })),
    { a: 'school_office', b: 'school_corridor', at: [-15, PL + 1.05, -12.2], w: 1.6 },
    { a: 'school_lobby', b: 'school_corridor', at: [-13.4, PL + 1.05, -11.6], w: 1.8 },
  ];
  // the door and stair data (S1, research/open-world/19 section 1): every doorway's clear opening and every flight's rise
  // and going, for the gate's dimensions pillar and the walk bot (tests/lib/walkbot.mjs measures them against the
  // collision). A door: a, b the spaces it joins, at [x, y, z] the middle of its sill, n the way from a to b in plan,
  // w the clear width and h the clear height (m), entry: a way in from outdoors. A flight: at its foot, top its head,
  // n steps of rise x going (m)
  const doors = [
    ...doorsX.map(x => ({ a: 'square', b: 'hall_foyer', at: [x, PL, fz + 0.6], n: [0, 1], w: +(DW - 0.1 - 0.07).toFixed(2), h: DH, entry: true })),   // between the leaves hooked open
    ...[-1, 1].map(sx => ({ a: 'hall_foyer', b: 'hall_house', at: [sx * (DX0 + DX1) / 2, XLAND, -11], n: [0, 1], w: +(DX1 - DX0).toFixed(2), h: +(DTOP - XLAND).toFixed(2) })),
    { a: 'square', b: 'school_lobby', at: [sx0 + 2, PL, sz0 + WT / 2], n: [0, 1], w: 1.18, h: 2.1, entry: true },              // the leaf hooked open at its west jamb, clear of the frame
    { a: 'school_lobby', b: 'school_corridor', at: [-13.4, PL, -11.6], n: [1, 0], w: 1.03, h: 3.475 },
    { a: 'school_corridor', b: 'school_office', at: [-15, PL, -12.2], n: [0, -1], w: 1, h: 2.1 },
    ...[-8, -1, 5].map(z => ({ a: 'school_corridor', b: z < 3 ? 'school_practice' : 'school_dance', at: [-13.4, PL, z], n: [-1, 0], w: 1, h: 2.1 })),
  ];
  const stairs = [
    { name: 'forecourt', at: [0, 0, -21.1], top: [0, PL, -19.6], n: 5, rise: 0.15, going: 0.3 },
    ...[-1, 1].map(sd => ({ name: sd < 0 ? 'foyer west' : 'foyer east', at: [sd * 5.3, FY, -11.95], top: [sd * 8.3, XLAND, -11.95], n: 10, rise: +((XLAND - FY) / 10).toFixed(3), going: 0.3 })),
    { name: 'house aisle', at: [-4.1, XLAND, -10.7], top: [-4.1, rowY(0), Z0], n: NR - 1, rise: RR, going: RP },                 // down the west aisle to the front row: the rows are its steps
    ...[-1, 1].map(sd => ({ name: sd < 0 ? 'stage steps west' : 'stage steps east', at: [sd * (PX + SSG * SSN + 0.1), rowY(0), (SSZ0 + SSZ1) / 2], top: [sd * (PX - 0.3), PY0, (SSZ0 + SSZ1) / 2], n: SSN, rise: +SSR.toFixed(3), going: SSG })),
  ];
  // S2 use points (open/use.js contract; the world reads them with open/useworld.js): the ticket window and the office
  // window with their lines and tills (open/till.js), the clerks' sides staff only, the notice board, the vocal room's
  // board, the dance class from its door, the reed organ on stage. Seats are the seat list's, not here.
  { const ix0 = sx0 + WT, H2 = Math.PI / 2;
    solid.userData.use = [
      { kind: 'buy', x: -7.95, y: FY, z: -14.9, face: -H2, h: 1.07, room: 'hall_foyer', queue: 'townhall/tickets', till: 'town hall tickets', label: 'buy at the ticket window' },
      { kind: 'work', x: -9.3, y: FY, z: -14.9, face: H2, h: 1.07, room: 'hall_foyer', staffOnly: true, label: 'work the ticket window' },
      { kind: 'read', x: 0, y: FY, z: -11.95, face: 0, room: 'hall_foyer', label: 'read the notices' },
      { kind: 'buy', x: -15, y: PL, z: -11.55, face: Math.PI, h: 1.0, room: 'school_lobby', queue: 'townhall/office', till: 'town hall', part: 'office', label: 'ask at the office' },
      { kind: 'work', x: -14.6, y: PL, z: -14.25, face: 0, h: 0.77, room: 'school_office', staffOnly: true, label: 'work at the desk' },
      { kind: 'read', x: ix0 + 0.95, y: PL, z: 0.6, face: -H2, room: 'school_practice', label: 'read the scale on the board' },
      { kind: 'watch', x: -14.1, y: PL, z: 5, face: -H2, room: 'school_dance', label: 'watch the dance class' },
      { kind: 'work', x: 0.1, y: PY0, z: 11.25, face: 0, h: 0.4, room: 'hall_stage', staffOnly: true, label: 'play the reed organ' },
    ]; }
  solid.userData.rooms = rooms; solid.userData.portals = portals; solid.userData.doors = doors; solid.userData.stairs = stairs;
  solid.userData.facility = 'town hall'; solid.userData.house = house;   // S5 people: which plan facility, and the house's seats (world/occupancy.js)
  // S4 hours (world/hours.js; the world shows them with open/hoursfx.js): the lamps answer to the part that is open, and
  // the parts below are shown by the hall's state
  for (const l of lights) l.gate = l.x < sx1 ? 'town hall:school' : 'town hall:hall';
  if (part === 'inside') return { inside, seats: seats.slice(s0), pics, house, rooms, doors, use: solid.userData.use, floorY: FY };
  const states = hallStates(fz, doorsX, DW, DH, sx0, sz0, WT);   // the shell's state parts only: the inside build skips them (a 6 ms slice)
  return { solid, inside, glow, seats, states };
}

// the hall's state parts, in the hall's frame, each { part, g, by? }: hoursfx shows a part while its state holds
//   shut   the foyer's teak leaves closed across the 3 bays and a board on the middle pair (while neither the office nor
//          a show has it open); the school's door closed (while the school and the office are shut)
//   watch  the night watchman (watchman) on his stool by the middle doors, his stick, a bulb over him
//   show   a string of bulbs along the canopy's edge on show nights
//   wet    the monsoon: standing water on the landing and the square, the treads dark with it
const closedTex = () => memo('closed', () => canvasTex(256, 96, (g, w, h) => {
  g.fillStyle = '#F1E6C8'; g.fillRect(0, 0, w, h); g.strokeStyle = '#8A2A1E'; g.lineWidth = 6; g.strokeRect(5, 5, w - 10, h - 10);
  g.fillStyle = '#8A2A1E'; g.textAlign = 'center'; g.font = 'bold 34px sans-serif'; g.fillText('CLOSED', w / 2, 46); g.font = '18px sans-serif'; g.fillText('10 - 5.45 · school 4 - 8', w / 2, 76);
}, false));
function hallStates(fz, doorsX, DW, DH, sx0, sz0, WT) {
  const T = (col, o = {}) => ({ mat: 'wood', ink: 0.006, ...o }), out = [];
  const shut = new THREE.Group(), school = new THREE.Group(), watch = new THREE.Group(), show = new THREE.Group(), wet = new THREE.Group();
  // the foyer doors shut: two leaves a bay in the glass line, the pull handles meeting, a padlocked hasp
  for (const x of doorsX) for (const sd of [-1, 1]) {
    const lw = DW / 2 - 0.02;
    shut.add(at(box(lw, DH, 0.07, '#6B4A2E', T()), x + sd * lw / 2, PL + DH / 2, fz + 0.6));
    shut.add(at(box(lw - 0.3, DH - 0.5, 0.02, '#5A3D25', T(0, { ink: false })), x + sd * lw / 2, PL + DH / 2, fz + 0.555));   // the raised panel
    shut.add(at(box(0.03, 0.4, 0.03, '#C9B27A', { mat: 'metal', ink: false }), x + sd * 0.08, PL + 1.05, fz + 0.54));
  }
  for (const x of doorsX) shut.add(at(box(0.12, 0.08, 0.05, '#3A3A3A', { mat: 'metal', ink: false }), x, PL + 1.3, fz + 0.53));
  const board = flatPic(0.9, 0.34, closedTex()); board.position.set(0, PL + 1.65, fz + 0.52); board.rotation.y = Math.PI; shut.add(board);
  out.push({ part: 'shut', g: shut, by: ['office', 'show'] });
  // the school's door shut (its open leaf stays hooked back in the shell; this one fills the opening)
  school.add(at(box(1.16, 2.08, 0.06, '#6B4A2E', T()), sx0 + 2, PL + 1.04, sz0 + WT / 2));
  school.add(at(box(0.12, 0.08, 0.05, '#3A3A3A', { mat: 'metal', ink: false }), sx0 + 2.45, PL + 1.1, sz0 - 0.02));
  out.push({ part: 'shut', g: school, by: ['school', 'office'] });
  // the watchman: sat on a stool under the canopy facing the square (-z), khaki, a navy cap, his stick against the pier
  { const x = 2.5, z = fz - 1.1, y = PL, K = '#A08F62', skin = '#7A4E34', add = (m, px, py, pz, ry = 0) => watch.add(at(m, x + px, y + py, z + pz, ry));
    add(box(0.38, 0.42, 0.34, '#5A4632', T()), 0, 0.21, 0.05);                                          // the stool
    add(box(0.34, 0.14, 0.46, '#4A4A52', { mat: 'fabric', ink: 0.006 }), 0, 0.5, -0.12);                // thighs (dark trousers)
    for (const sd of [-1, 1]) { add(box(0.12, 0.44, 0.13, '#4A4A52', { mat: 'fabric', ink: 0.006 }), sd * 0.09, 0.24, -0.33); add(box(0.12, 0.06, 0.24, '#2A2420', { ink: 0.004 }), sd * 0.09, 0.03, -0.4); }
    add(box(0.4, 0.56, 0.24, K, { mat: 'fabric', ink: 0.008 }), 0, 0.84, 0.02);                          // shirt
    for (const sd of [-1, 1]) { add(box(0.1, 0.42, 0.11, K, { mat: 'fabric', ink: 0.006 }), sd * 0.25, 0.86, -0.02); add(box(0.09, 0.09, 0.26, K, { mat: 'fabric', ink: 0.006 }), sd * 0.2, 0.62, -0.16); }
    add(box(0.09, 0.08, 0.07, '#2B2E3A', { ink: false }), 0.2, 1.06, 0.02);                             // the shoulder badge
    add(ball(0.115, skin, { mat: 'skin', ink: 0.006 }, 1, 1.12, 1), 0, 1.27, 0.0);                                   // head
    add(box(0.05, 0.03, 0.02, '#1E1A18', { ink: false }), 0, 1.24, -0.115);                              // the moustache
    add(cyl(0.12, 0.125, 0.09, '#2B2E3A', { ink: 0.004 }), 0, 1.38, 0.01);                              // cap
    add(cyl(0.016, 0.016, 1.55, '#6B4A2E', T(0, { ink: false }), 6), 0.42, 0.76, -0.12);                // stick, leaning
    watch.children.at(-1).rotation.z = -0.12;
    add(box(0.3, 0.05, 0.3, '#2B2622', { mat: 'metal' }), 0, 2.62, 0.75);                              // his bulb on the jali, and its glow
    add(ball(0.07, '#FFE2A0', { ink: false, unlit: true }), 0, 2.55, 0.75);
    add(box(0.9, 0.04, 0.5, '#5A4632', T()), -0.85, 0.02, 0.15);                                        // a mat folded by the stool
    watch.userData.lights = [{ x, y: y + 2.5, z: z + 0.7, kind: 'bulbs', gate: 'town hall:watch' }];
  }
  out.push({ part: 'watch', g: watch });
  // show night: bulbs along the canopy's front and sides, warm and pale by turns
  for (let x = -11.8; x <= 11.8; x += 0.4) show.add(at(ball(0.05, Math.round(x / 0.4) % 2 ? '#FFD27A' : '#FFF1C8', { ink: false, unlit: true }), x, PL + 4.12 - 0.08 * Math.cos(x * 0.8), -21.06));
  for (const sd of [-1, 1]) for (let z = -20.8; z <= -17.2; z += 0.4) show.add(at(ball(0.05, '#FFD27A', { ink: false, unlit: true }), sd * 12.06, PL + 4.12, z));
  show.userData.lights = [-9, -3, 3, 9].map(x => ({ x, y: PL + 4, z: -21.3, kind: 'bulbs', gate: 'town hall:show' }));
  out.push({ part: 'show', g: show, by: ['show'] });
  // monsoon: puddles where the paving dips, the treads darkened
  const pud = (w, d, x, y, z) => wet.add(at(box(w, 0.012, d, '#59626A', { mat: 'water', ink: false, shade: 0.8 }), x, y, z));
  for (const [w, d, x, z] of [[3.2, 1.1, -4, -18.6], [1.8, 0.7, 6.5, -18.1], [2.4, 0.9, 10, -19.2]]) pud(w, d, x, PL + 0.007, z);
  for (const [w, d, x, z] of [[4.5, 2.2, -2, -24], [2.6, 1.4, 7, -26.5], [3.4, 1.6, -11, -27], [1.6, 0.8, 13, -23]]) pud(w, d, x, 0.007, z);
  for (let k = 0; k < 5; k++) wet.add(at(box(40, 0.006, 0.3, '#8A8376', { mat: 'paving', ink: false }), 0, 0.15 * (k + 1) + 0.003, -21 + 0.15 + k * 0.3));
  out.push({ part: 'wet', g: wet });
  for (const s of out) s.g.traverse(o => { o.userData.phys = 'none'; });   // a state is a look; the doors' blocking is S1's (doors.js)
  return out;
}

// the flat pictures (sign, posters, mural) as unlit meshes, kept out of the bake so their canvas stays its own
// plan 20 D0: the hall's detail from its rooms, doors, use points and the furniture's boxes (kits/detail.js boxDetail).
// The flat-floored rooms only: the house's raked rows and the stage get none. Two zones: the foyer, the school
export function* hallDetailSteps(seed, T, boxes) {
  const pick = (...names) => T.rooms.filter(r => names.includes(r.space)).map(r => ({ ...r, floor: r.space === 'hall_foyer' ? T.floorY : r.box[1] }));
  return yield* boxDetailSteps({ seed, boxes, doors: T.doors, use: T.use, zones: [{ name: 'foyer', rooms: pick('hall_foyer') }, { name: 'school', rooms: pick('school_practice', 'school_dance', 'school_office', 'school_lobby', 'school_corridor') }] });
}
export function hallPictures(solid) {
  const g = new THREE.Group(), u = solid.userData, pic = (tex, w, h, x, y, z) => { const m = flatPic(w, h, tex); m.position.set(x, y, z); m.rotation.y = Math.PI; g.add(m); };
  if (u.sign) pic(u.sign, 9, 1.4, 0, HALL.plinth + 5.25, -20.97);
  for (const k of [0, 1]) { const p = u['poster' + k]; if (p) pic(p.tex, 1.0, 1.5, p.x, p.y, p.z); }
  if (u.mural) pic(u.mural.tex, u.mural.w, u.mural.h, u.mural.x, u.mural.y, u.mural.z);
  for (const p of u.pics || []) { const m = flatPic(p.w, p.h, p.tex); m.position.set(p.x, p.y, p.z); m.rotation.y = p.ry; g.add(m); }   // the ones inside
  return g;
}

// the hall's inside for the interiors runtime (world/interiors.js): built, its sit spots marked, baked and its pictures
// hung, in steps (a step stops once parts.js STEP.ms has run). One baked group in the hall's own frame
export function* hallInsideSteps(seed, onHouse) {
  const T = yield* townHallSteps(seed, { part: 'inside' });
  onHouse?.(T.house);                                                   // S5: the house's seats go to the shell (world/occupancy.js)
  for (const [x, y, z, face] of T.seats) { const o = new THREE.Object3D(); o.position.set(x, y, z); o.userData.use = [{ kind: 'sit', face }]; T.inside.add(o); }
  if (due()) yield 'hall';
  const ib = yield* bakeSteps(T.inside);
  ib.add(hallPictures({ userData: { pics: T.pics } }));
  if (due()) yield 'hall';
  ib.add(yield* hallDetailSteps(seed, T, ib.boxes));                                // plan 20: wear, shade and papers, two zones (T7 hides each apart)
  T.inside.traverse(o => o.geometry?.dispose());
  return ib;
}
