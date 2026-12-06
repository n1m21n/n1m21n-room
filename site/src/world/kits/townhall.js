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
import { box, at, tiledBox, canvasTex, flatPic } from '../parts.js';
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
// the sign over the doors: Devanagari and Latin on a cream board
function signTex() {
  return canvasTex(1024, 160, (g, w, h) => {
    g.fillStyle = '#EFE6D2'; g.fillRect(0, 0, w, h); g.strokeStyle = '#3A3028'; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, h - 16);
    g.fillStyle = '#3A2E26'; g.textBaseline = 'middle'; g.textAlign = 'center';
    g.font = '700 70px "Kohinoor Devanagari", "Devanagari Sangam MN", "Noto Sans Devanagari", sans-serif'; g.fillText('नगर भवन', w * 0.27, h * 0.54);
    g.font = '900 64px "Arial Black", Arial, sans-serif'; g.fillText('TOWN HALL', w * 0.7, h * 0.54);
    g.fillStyle = '#8A7A68'; g.font = '700 22px Arial'; g.fillText('1971', w * 0.5, h * 0.82);
  }, false);
}
const SHOWS = ['Sitar recital', 'Kathak evening', 'Bhajan sandhya', 'School prize day', 'Natak: Andha Yug', 'Tabla jugalbandi', 'Ghazal night', 'Monsoon festival', 'Bharatanatyam', 'Qawwali'];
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

export function buildTownHall(seed, { lod = 'full' } = {}) {
  const r = rng(childSeed(seed, 'townhall')), solid = new THREE.Group(), glow = new THREE.Group(), seats = [];
  const tone = r.pick(['#BDB8AE', '#C4BEB2', '#B6B2AA']), conc = memo(seed + 'c', () => concreteTex(rng(childSeed(seed, 'thconc')), tone)), CT = 2;
  const brickA = r.pick(['#A9573A', '#B5643F', '#9E5236']), brick = finish('brick', brickA, '#D9CBB4', childSeed(seed, 'thbrick') % 1000);
  const C = (w, h, d, x, y, z, ry = 0) => solid.add(at(tiledBox(w, h, d, conc, CT, { mat: 'concrete', ink: 0.012 }), x, y, z, ry));
  const B = (w, h, d, x, y, z, ry = 0) => solid.add(at(tiledBox(w, h, d, brick.tex, brick.tile, { mat: 'brick', ink: 0.01 }), x, y, z, ry));
  const S = (w, h, d, col, x, y, z, o = {}) => { const m = at(box(w, h, d, col, { mat: 'concrete', ink: 0.006, ...o }), x, y, z, o.ry || 0); solid.add(m); return m; };

  // far: the same exterior (it is the square's landmark, seen from the spawn), only the hand-sized details left out
  const near = lod === 'full';

  // the forecourt: 5 steps of 0.15 up to the plinth, across the hall's whole front; the landing under the canopy
  for (let k = 0; k < 5; k++) S(40, 0.15 * (k + 1), 0.3, k % 2 ? '#B9B1A2' : '#B3AB9C', 0, 0.075 * (k + 1), -21 + 0.15 + k * 0.3);
  S(40, PL, 2.5, '#BDB5A6', 0, PL / 2, -18.25, { mat: 'paving' });
  S(46, PL, 2, '#BDB5A6', -3, PL / 2, -16);                             // the plinth under the foyer and the school
  if (near) for (let k = 0; k < 9; k++) seats.push([-16 + k * 4, 0.3, -19.95, Math.PI]);   // the steps: sit on the 4th tread (0.6) facing the square, feet on the 2nd (0.3); a seat's y is the floor before it
  // worn treads: a darker band down the middle where the town walks
  S(10, 0.012, 1.4, '#9F9688', 0, PL + 0.006, -18.6, { mat: 'paving', ink: false });

  // the foyer: a glass wall set 0.6 m behind a brick jali; 3 pairs of doors. The glass is dark by day; a warm pane in
  // the same place shows after dark
  const fz = -17, fw = 22, fh = HALL.foyerH, doorsX = [-5, 0, 5], DW = 1.8, DH = 2.4;
  S(fw, 0.4, 0.3, '#8D877C', 0, PL + fh - 0.2, fz + 0.15);              // the head beam
  // the glass wall: panels between the doors
  const cuts = [-fw / 2, ...doorsX.flatMap(x => [x - DW / 2, x + DW / 2]), fw / 2];
  for (let k = 0; k < cuts.length; k += 2) { const a = cuts[k], b = cuts[k + 1], w = b - a, mx = (a + b) / 2;
    S(w, fh - 0.4, 0.06, '#2F3A44', mx, PL + (fh - 0.4) / 2, fz + 0.6, { mat: 'glass', ink: 0.004 });
    glow.add(at(box(w - 0.1, fh - 0.6, 0.02, '#F6CF7A', { ink: false, unlit: true }), mx, PL + (fh - 0.4) / 2, fz + 0.55)); }
  for (const x of doorsX) {
    S(DW, fh - 0.4 - DH, 0.06, '#2F3A44', x, PL + DH + (fh - 0.4 - DH) / 2, fz + 0.6, { mat: 'glass', ink: 0.004 });          // the transom
    for (const sd of [-1, 1]) S(DW / 2 - 0.04, DH, 0.07, '#6B4A2E', x + sd * DW / 4, PL + DH / 2, fz + 0.62, { mat: 'wood', ink: 0.006 });   // the leaves (teak)
    if (near) for (const sd of [-1, 1]) S(0.03, 0.4, 0.06, '#C9B27A', x + sd * 0.08, PL + 1.05, fz + 0.56, { mat: 'metal', ink: false });   // pull handles
  }
  // the jali: brick fins 0.115 wide every 0.3 m, held by brick courses every 0.45 m; the door bays stay open
  const jz = fz, jali = new THREE.Group();
  for (let x = -fw / 2 + 0.15; x < fw / 2; x += 0.3) {
    if (doorsX.some(d => Math.abs(x - d) < DW / 2 + 0.1)) { jali.add(at(tiledBox(0.115, fh - 0.4 - DH - 0.2, 0.23, brick.tex, brick.tile, { mat: 'brick', ink: 0.004 }), x, PL + DH + 0.2 + (fh - 0.4 - DH - 0.2) / 2, jz)); continue; }
    jali.add(at(tiledBox(0.115, fh - 0.4, 0.23, brick.tex, brick.tile, { mat: 'brick', ink: 0.004 }), x, PL + (fh - 0.4) / 2, jz));
  }
  for (let y = PL + 0.45; y < PL + fh - 0.4; y += 0.45) {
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

  // the house: plain inner walls, and outside them the folds (the Tagore Hall move): panels that zigzag in plan, 2.4 m a
  // fold, 1.1 m deep, all the way along both sides from the foyer to the tower; the roof's edge follows the walls
  const hx = 11, H1 = HALL.houseTop;
  C(0.3, H1, 20, -hx, H1 / 2, -1); C(0.3, H1, 26, hx, H1 / 2, -4);
  for (const sd of [-1, 1]) {
    const z0 = sd < 0 ? -11 : -17, z1 = 9, n = Math.round((z1 - z0) / 2.4), step = (z1 - z0) / n;
    for (let k = 0; k < n; k++) for (const half of [0, 1]) {
      const za = z0 + k * step + half * step / 2, zb = za + step / 2, xa = sd * (hx + (half ? 1.1 : 0)), xb = sd * (hx + (half ? 0 : 1.1));
      const len = Math.hypot(xb - xa, zb - za), a = Math.atan2(zb - za, xb - xa), top = za < -11 ? PL + fh + 0.45 : H1;
      C(len + 0.05, top, 0.28, (xa + xb) / 2, top / 2, (za + zb) / 2, -a);
    }
  }
  C(2 * hx + 2.8, 0.5, 20.4, 0, H1 + 0.25, -1);                          // the house roof, a deep fascia
  S(2 * hx + 0.4, 0.9, 20, '#A39E94', 0, H1 + 0.95, -1, { mat: 'concrete', ink: 0.008 });   // the parapet over it
  C(2 * hx - 0.6, 0.6, 1.2, 0, PL + fh + 0.75, -11.6);                    // the step from the foyer roof up to the house

  // the stage house: the fly tower, plain and tall, and the stage door at the back
  const tw = 24, tz0 = 9, tz1 = 21;
  C(tw, HALL.towerTop, tz1 - tz0, 0, HALL.towerTop / 2, (tz0 + tz1) / 2);
  S(tw + 0.3, 0.6, tz1 - tz0 + 0.3, '#A39E94', 0, HALL.towerTop + 0.3, (tz0 + tz1) / 2);
  for (const y of [5, 10, 14]) S(tw + 0.08, 0.06, tz1 - tz0 + 0.08, '#8F8A80', 0, y, (tz0 + tz1) / 2, { ink: false });   // the pour lines
  S(2.4, 3.2, 0.1, '#5E6B6A', 4, 1.6, tz1 + 0.02, { mat: 'metal' }); S(1.2, 2.1, 0.1, '#6B4A2E', -6, 1.05, tz1 + 0.02, { mat: 'wood' });   // scenery dock, stage door
  S(1.6, 0.15, 1, '#B3AB9C', -6, 0.075, tz1 + 0.55);

  // the school wing: two floors of brick, 3.6 m each, a row of tall windows a floor, the mural on its front
  const sx0 = -23, sx1 = -11.3, sz0 = -15, sz1 = 9, sh = 7.2, scx = (sx0 + sx1) / 2, scz = (sz0 + sz1) / 2;
  B(sx1 - sx0, sh, sz1 - sz0, scx, PL + sh / 2, scz);
  S(sx1 - sx0 + 0.4, 0.35, sz1 - sz0 + 0.4, '#A39E94', scx, PL + sh + 0.17, scz);
  S(sx1 - sx0 + 0.1, 0.25, sz1 - sz0 + 0.1, '#A39E94', scx, PL + 3.6, scz, { ink: 0.004 });   // the floor band
  const win = (x, y, z, ry, lit) => { const g = new THREE.Group();
    g.add(at(box(1.2, 2.0, 0.06, '#33404A', { mat: 'glass', ink: 0.004 }), 0, 0, 0));
    g.add(at(box(1.4, 0.12, 0.3, '#A39E94', { mat: 'concrete', ink: 0.004 }), 0, -1.06, -0.1));      // the sill
    g.add(at(box(1.5, 0.12, 0.6, '#A39E94', { mat: 'concrete', ink: 0.004 }), 0, 1.2, -0.25));        // the sunshade
    g.add(at(box(0.04, 2.0, 0.07, '#2F5D50', { mat: 'paint', ink: false }), 0, 0, -0.02));
    at(g, x, y, z, ry); solid.add(g);
    if (lit) glow.add(at(box(1.1, 1.9, 0.02, '#FFF2C8', { ink: false, unlit: true }), x - Math.sin(ry) * 0.05, y, z - Math.cos(ry) * 0.05, ry));
  };
  for (const fl of [0, 1]) {
    const y = PL + fl * 3.6 + 1.9;
    for (let z = sz0 + 2.5; z < sz1 - 1; z += 3) win(sx0 - 0.03, y, z, Math.PI / 2, r.chance(0.6));        // the west side
    for (let x = sx0 + 2; x < sx1 - 1; x += 3) win(x, y, sz1 + 0.03, Math.PI, r.chance(0.5));              // the back
  }
  for (let x = sx0 + 1.6; x < sx1 - 5; x += 2.6) win(x, PL + 3.6 + 1.9, sz0 - 0.03, 0, r.chance(0.6));      // the front, upstairs
  S(1.2, 2.1, 0.1, '#6B4A2E', sx0 + 2, PL + 1.05, sz0 - 0.05, { mat: 'wood' });                            // the school's own door
  const mural = memo(seed + 'm', () => muralTex(rng(childSeed(seed, 'mural'))));
  solid.userData.mural = { x: sx1 - 4.2, y: PL + 1.9, z: sz0 - 0.06, w: 6.4, h: 3.2, tex: mural };

  // moss at the plinth's foot and a monsoon stain band low on the concrete
  if (near) S(46, 0.25, 0.04, '#6F7A54', -3, 0.125, -17.02, { mat: 'concrete', ink: false });
  return { solid, glow, seats };
}

// the flat pictures (sign, posters, mural) as unlit meshes, kept out of the bake so their canvas stays its own
export function hallPictures(solid) {
  const g = new THREE.Group(), u = solid.userData, pic = (tex, w, h, x, y, z) => { const m = flatPic(w, h, tex); m.position.set(x, y, z); m.rotation.y = Math.PI; g.add(m); };
  if (u.sign) pic(u.sign, 9, 1.4, 0, HALL.plinth + 5.25, -20.97);
  for (const k of [0, 1]) { const p = u['poster' + k]; if (p) pic(p.tex, 1.0, 1.5, p.x, p.y, p.z); }
  if (u.mural) pic(u.mural.tex, u.mural.w, u.mural.h, u.mural.x, u.mural.y, u.mural.z);
  return g;
}
