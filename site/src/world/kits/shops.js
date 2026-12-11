// Shopfront kit: the ground floor of a street building opened up as a shop. One kit, five kinds (grocery, kiosk,
// clothes, cafe, records); a seed picks the name, colours, layout of the window display and the shutter.
// Origin: the building's outer face at the pavement, x along the front, +z toward the street.
// Real shopfront anatomy (refs/shops.md): pilasters with console brackets, a fascia under a cornice, a stall riser, glass
// split by mullions, a shutter box with guide rails, a door with a kick plate and a pull bar. Behind the glass is a
// shallow window box with a real 3D display (tins, mannequins, sleeves, cakes) in front of a painted back screen, and
// the pavement gets the kind's spill (a produce trestle, a news rack, a bargain crate, a café table).
import * as THREE from 'three';
import { rng, childSeed } from '../seed.js';
import { box, at, canvasTex, flatPic, tiledBox, geoPart, due } from '../parts.js';
import { PAL } from '../../textures.js';
import { glass, letterTex, rod, tube, lathe } from '../assets/kit.js';
import { CAFE } from '../assets/cafe.js';
import { cafeLookOf } from './shopfit.js';
import { bucket, can, bottle, pack, jar, faceRow, produceStandSteps, priceCard, newsRack, packWall, sweetJars, clothesRail, mannequin, pickCell, ATLAS, GOODS_COL, poster } from './shopgoods.js';

export const SHOP_KINDS = {
  grocery: { names: ['Fresh Mart', 'Corner Grocer', 'Daily Greens', 'Good Food', 'Market 24', 'Green Basket'], w: 4 },
  kiosk: { names: ['Smokes & News', 'Kiosk', 'Newsstand', 'Tobacco', 'Quick Stop', 'Papers'], w: 2 },
  clothes: { names: ['Threads', 'Second Skin', 'Thrift', 'Outfitters', 'Loop Wear', 'Tailor & Co'], w: 3 },
  cafe: { names: ['Cafe', 'Little Cup', 'Bean There', 'Morning', 'Slow Coffee', 'Kettle'], w: 3 },
  records: { names: ['Records', 'Wax', 'Side B', 'Groove', 'Crate Diggers', 'Loud Records'], w: 2 },
  clinic: { names: ['Clinic', 'Family Clinic', 'Health Clinic', 'Care Clinic', 'Doctor', 'Walk-in Clinic'], w: 3 },   // plan 32: the agents' clinics
  'game room': { names: ['Game Room', 'Table Games', 'The Hall', 'Play House', 'Rec Room', 'Corner Club'], w: 3 },   // entertainment -> founding: the agents' game rooms
};
const SIGN = [['#2A1A9E', '#F6E27A'], ['#E0368F', '#FBF8E8'], ['#141026', '#F2643A'], ['#2E9E5B', '#FBF8E8'], ['#F4D35E', '#141026'], ['#FBF8E8', '#E8263F'], ['#3FC1B0', '#141026'], ['#F2643A', '#141026']];

export function planShop(seed, opts = {}) {
  const r = rng(seed);
  const kind = opts.kind || r.weighted({ grocery: 3, kiosk: 2, clothes: 2, cafe: 2, records: 1 });
  const [bg, fg] = r.pick(SIGN);
  return { seed, kind, name: r.pick(SHOP_KINDS[kind].names), bg, fg, frame: r.pick([PAL.ink, '#2A1A9E', '#2E9E5B', '#C8553D', '#FBF8E8']), shutter: r.chance(0.35) ? r.range(0.25, 0.7) : 0, doorAt: r.pick([-1, 1]), crates: kind === 'grocery' && r.chance(0.8) };
}

// the painted interior behind the glass
function interiorTex(s, w, h) {
  const r = rng(s.seed + 7), px = 96;
  return canvasTex(Math.round(w * px), Math.round(h * px), (g, W, H) => {
    g.fillStyle = { grocery: '#F7E7B5', kiosk: '#F6E27A', clothes: '#F1E9D2', cafe: '#E8C6A0', records: '#B8B5F0', clinic: '#EAF2EF', 'game room': '#2E4A3A' }[s.kind]; g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(20,11,82,0.18)'; g.fillRect(0, H * 0.82, W, H * 0.18);                     // floor
    const ink = (lw = 3) => { g.strokeStyle = '#0B0B0B'; g.lineWidth = lw; };
    if (s.kind === 'grocery' || s.kind === 'kiosk') {                                              // shelves of goods
      const rows = s.kind === 'kiosk' ? 5 : 4;
      for (let k = 0; k < rows; k++) {
        const y = H * (0.12 + k * 0.17);
        g.fillStyle = '#8C5A3C'; g.fillRect(0, y + H * 0.11, W, 5);
        for (let x = 6; x < W - 10;) {
          const bw = r.range(10, s.kind === 'kiosk' ? 16 : 26), bh = r.range(H * 0.05, H * 0.1);
          g.fillStyle = r.pick(['#E8263F', '#2E3BDB', '#F2643A', '#2E9E5B', '#FBF8E8', '#E0368F', '#F4D35E']); g.fillRect(x, y + H * 0.11 - bh, bw, bh);
          ink(1.5); g.strokeRect(x, y + H * 0.11 - bh, bw, bh); x += bw + 3;
        }
      }
    }
    if (s.kind === 'clothes') {                                                                     // a rail of hangers
      g.fillStyle = '#0B0B0B'; g.fillRect(0, H * 0.22, W, 4);
      for (let x = 14; x < W - 20; x += r.range(20, 30)) {
        const c = r.pick(['#E0368F', '#2E3BDB', '#141026', '#F2643A', '#9AD0C2', '#F4D35E', '#5A22B8']), cw = 26, ch = r.range(H * 0.28, H * 0.42);
        g.fillStyle = c; g.beginPath(); g.moveTo(x - cw / 2, H * 0.25); g.lineTo(x + cw / 2, H * 0.25); g.lineTo(x + cw / 2 + 4, H * 0.25 + ch); g.lineTo(x - cw / 2 - 4, H * 0.25 + ch); g.fill(); ink(2); g.stroke();
      }
      g.fillStyle = '#FBF8E8'; for (const fx of [0.25, 0.7]) { g.beginPath(); g.ellipse(W * fx, H * 0.45, 18, 22, 0, 0, 7); g.fill(); g.fillRect(W * fx - 24, H * 0.5, 48, H * 0.3); }   // dummies
    }
    if (s.kind === 'cafe') {                                                                        // counter, lamps, little tables
      g.fillStyle = '#5A4A6E'; g.fillRect(W * 0.05, H * 0.5, W * 0.6, H * 0.32); ink(); g.strokeRect(W * 0.05, H * 0.5, W * 0.6, H * 0.32);
      g.fillStyle = '#C9C2B0'; g.fillRect(W * 0.12, H * 0.38, 40, H * 0.12); ink(2); g.strokeRect(W * 0.12, H * 0.38, 40, H * 0.12);   // the machine
      for (const fx of [0.25, 0.5, 0.75]) { g.fillStyle = '#F6E27A'; g.beginPath(); g.arc(W * fx, H * 0.14, 12, Math.PI, 0); g.fill(); ink(2); g.stroke(); g.beginPath(); g.moveTo(W * fx, 0); g.lineTo(W * fx, H * 0.14); g.stroke(); }
      g.fillStyle = '#FBF8E8'; g.beginPath(); g.ellipse(W * 0.82, H * 0.62, 28, 7, 0, 0, 7); g.fill(); ink(2); g.stroke(); g.fillRect(W * 0.82 - 3, H * 0.62, 6, H * 0.2);
    }
    if (s.kind === 'game room') {                                                                   // two tables under low lamps, a score board on the wall
      for (const fx of [0.3, 0.72]) {
        g.fillStyle = r.pick(['#2E7D4F', '#2E5C9E', '#8C2E3E']); g.fillRect(W * fx - 50, H * 0.58, 100, H * 0.1); ink(2); g.strokeRect(W * fx - 50, H * 0.58, 100, H * 0.1);
        g.fillStyle = '#5A4A32'; g.fillRect(W * fx - 46, H * 0.68, 6, H * 0.14); g.fillRect(W * fx + 40, H * 0.68, 6, H * 0.14);
        g.fillStyle = '#F6E27A'; g.beginPath(); g.arc(W * fx, H * 0.2, 14, Math.PI, 0); g.fill(); ink(2); g.stroke(); g.beginPath(); g.moveTo(W * fx, 0); g.lineTo(W * fx, H * 0.2); g.stroke();
      }
      g.fillStyle = '#141026'; g.fillRect(W * 0.46, H * 0.16, 44, 26); ink(2); g.strokeRect(W * 0.46, H * 0.16, 44, 26);
    }
    if (s.kind === 'records') {                                                                     // sleeves on the wall, crates below
      for (let y = H * 0.08; y < H * 0.5; y += 44) for (let x = 10; x < W - 40; x += 46) {
        g.fillStyle = r.pick(['#E8263F', '#141026', '#F4D35E', '#2E3BDB', '#E0368F', '#FBF8E8', '#3FC1B0']); g.fillRect(x, y, 38, 38); ink(2); g.strokeRect(x, y, 38, 38);
        if (r.chance(0.5)) { g.fillStyle = r.pick(['#0B0B0B', '#FBF8E8']); g.beginPath(); g.arc(x + 19, y + 19, r.range(6, 14), 0, 7); g.fill(); }
      }
      g.fillStyle = '#8C5A3C'; for (let x = 10; x < W - 60; x += 80) { g.fillRect(x, H * 0.62, 66, H * 0.2); ink(2); g.strokeRect(x, H * 0.62, 66, H * 0.2); }
    }
  }, false);
}
function signTex(s, w, h) {
  const px = 128;
  return canvasTex(Math.round(w * px), Math.round(h * px), (g, W, H) => {
    g.fillStyle = s.bg; g.fillRect(0, 0, W, H);
    g.strokeStyle = s.fg; g.lineWidth = 4; g.strokeRect(8, 8, W - 16, H - 16);
    let size = H * 0.56; const font = sz => `900 ${sz}px "Arial Black", Arial, sans-serif`;
    do { g.font = font(size); size -= 2; } while (g.measureText(s.name.toUpperCase()).width > W - 40 && size > 10);
    g.fillStyle = s.fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s.name.toUpperCase(), W / 2, H * 0.54);
  }, false);
}

// the front's own traits, from a child seed (the plan's draws stay as they were, so seeded towns keep their shops)
export function frontLook(s) {
  const t = rng(childSeed(s.seed, 'front'));
  return {
    sign: t.weighted({ painted: 3, script: 2, lightbox: 2, board: 2 }), classic: t.chance(0.45),
    riser: t.pick(['tile', 'tile', 'panel', 'stone']), tile: t.pick(['#FBF8E8', '#2E9E5B', '#2A1A9E', '#8A1F3D', '#141026', '#3FC1B0', '#F4D35E']),
    riserH: t.range(0.42, 0.6), mull: t.int(0, 2), upper: t.chance(0.4), shutterKit: s.shutter > 0 || t.chance(0.5),
    blade: t.chance(s.kind === 'clothes' || s.kind === 'records' ? 0.6 : 0.3), lamps: t.chance(0.35), pull: t.pick(['bar', 'plate', 'knob']),
    screen: t.pick(['#F1E9D2', '#E8E2D0', '#FBF8E8', '#2A2340', '#3A3550']), bed: t.pick(['#FBF8E8', '#8C5A3C', '#141026', '#D8C8A8']),
  };
}
const tileTex = {};
const tilesOf = (c) => tileTex[c] ||= canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#E8E2D0'; g.fillRect(0, 0, w, h); g.fillStyle = c; for (const [x, y] of [[0, 0], [32, 0], [0, 32], [32, 32]]) g.fillRect(x + 2, y + 2, 28, 28); g.fillStyle = 'rgba(255,255,255,0.35)'; for (const [x, y] of [[0, 0], [32, 0], [0, 32], [32, 32]]) g.fillRect(x + 4, y + 4, 8, 3); });
// a console bracket: a scroll-ish wedge, profile in y-z, thickness along x
function consoleGeo() {
  const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(0.05, 0); sh.quadraticCurveTo(0.06, 0.2, 0.15, 0.32); sh.quadraticCurveTo(0.22, 0.4, 0.2, 0.52); sh.lineTo(0.22, 0.6); sh.lineTo(0, 0.6); sh.lineTo(0, 0);
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.13, bevelEnabled: false }); g.rotateY(-Math.PI / 2); g.translate(0.065, 0, 0); return g;
}

// w: frontage width (m). Returns a group at the face. The door maths (inner, doorW, dx) is read by open/main.js
// (shopDoorOf): keep it in step.
export function buildShop(s, w) { const it = buildShopSteps(s, w); let x; while (!(x = it.next()).done); return x.value; }
// in steps, so a street of shops spreads over frames (a grocery front with its produce was the longest single step)
export function* buildShopSteps(s, w) {
  const g = new THREE.Group(), r = rng(s.seed + 3), q = rng(childSeed(s.seed, 'display')), L = frontLook(s), F = s.frame;
  if (s.shut) L.shutterKit = true;                                         // shut: always a shutter (the look's other draws stay as they were)
  const B = bucket(), Bf = bucket(0.006);
  const hGlass = 2.25, fy0 = 2.44, fh = 0.62, fy = fy0 + fh / 2, rH = L.riserH;
  const inner = w - 0.36, doorW = Math.min(1.0, inner * 0.4), glassW = inner - doorW - 0.08, gx = -s.doorAt * (doorW + 0.08) / 2, dx = s.doorAt * (inner - doorW) / 2;
  const kiosk = s.kind === 'kiosk';

  // ---- pilasters, consoles, fascia, cornice
  const pr = rng(childSeed(s.seed, 'pier'));                               // the two piers are never the same: one was rebuilt, one is the party wall
  for (const sx of [-1, 1]) {
    const pw = pr.range(0.16, 0.3), px = sx * (w / 2 - pw / 2);
    Bf.box(F, pw, fy0, 0.16, [px, fy0 / 2, 0.08]);
    if (L.classic) {
      Bf.box(F, 0.22, 0.36, 0.2, [px, 0.18, 0.1]); Bf.box(F, 0.22, 0.05, 0.2, [px, 0.385, 0.1]);         // plinth
      Bf.box(F, 0.22, 0.06, 0.21, [px, fy0 - 0.03, 0.105]);                                              // capital
      Bf.geo(F, consoleGeo(), [px, fy0, 0.0]);
    }
  }
  const fw = L.classic ? w - 0.36 : w;
  if (L.sign === 'lightbox') {
    Bf.box(F, w, fh, 0.12, [0, fy, 0.06]);
    Bf.box('#C9CCD6', fw - 0.08, fh - 0.06, 0.2, [0, fy, 0.12]);
    const sg = flatPic(fw - 0.16, fh - 0.14, signTex(s, fw - 0.16, fh - 0.14)); sg.position.set(0, fy, 0.222); g.add(sg);
  } else if (L.sign === 'board') {
    Bf.box(F, w, fh, 0.14, [0, fy, 0.07]);
    const bw = Math.min(fw - 0.2, Math.max(1.4, s.name.length * 0.22)), wr = rng(childSeed(s.seed, 'hang'));   // hung by hand: off centre, not level
    const bx = wr.range(-1, 1) * Math.max(0, fw - 0.2 - bw) / 2, tilt = wr.range(-0.025, 0.025);
    Bf.box(s.bg, bw, fh - 0.16, 0.05, [bx, fy, 0.165], [0, 0, tilt]);
    const sg = flatPic(bw - 0.06, fh - 0.22, letterTex(s.name, s.bg, s.fg, 512, 128, 'board')); sg.position.set(bx, fy, 0.191); sg.rotation.z = tilt; g.add(sg);
  } else {
    Bf.box(s.bg, fw, fh, 0.14, [0, fy, 0.07]);
    const tex = L.sign === 'script' ? letterTex(s.name, s.bg, s.fg, 640, 128, 'fascia') : signTex(s, fw - 0.08, fh - 0.08);
    const sg = flatPic(fw - 0.08, fh - 0.08, tex); sg.position.set(0, fy, 0.142); g.add(sg);
  }
  Bf.box(F, w + 0.06, 0.05, 0.22, [0, fy0 + fh + 0.025, 0.11]); Bf.box(F, w + 0.1, 0.035, 0.26, [0, fy0 + fh + 0.068, 0.13]);   // cornice
  const xr = rng(childSeed(s.seed, 'flex'));
  if (xr.chance(0.3)) {                                                     // a printed flex banner tied over part of the front, crooked
    const bw2 = Math.min(w - 0.3, xr.range(1.2, 2.6)), bh2 = xr.range(0.45, 0.7), bx2 = xr.range(-1, 1) * (w - 0.3 - bw2) / 2, by2 = xr.chance(0.5) ? fy : hGlass - bh2 / 2 + 0.1;
    const [bg2, fg2] = xr.pick(SIGN), word0 = xr.pick(['SALE', 'NEW STOCK', 'OFFER', 'OPEN', '50% OFF', 'FRESH', 'BEST PRICE']), word = s.shut ? 'TO LET' : word0, rz = xr.range(-0.05, 0.05);
    const fl = flatPic(bw2, bh2, letterTex(word, bg2, fg2, 512, 160, 'board')); fl.position.set(bx2, by2, 0.26); fl.rotation.z = rz; g.add(fl);
    for (const sx of [-1, 1]) B.box('#F1E4C0', 0.012, 0.18, 0.012, [bx2 + sx * (bw2 / 2 - 0.02), by2 + bh2 / 2 + 0.06, 0.24]);   // the ties
  }
  if (L.lamps) for (let k = 0; k < Math.max(2, Math.round(w / 1.6)); k++) {                                                   // goose-neck lamps over the sign
    const x = -w / 2 + (k + 0.5) * w / Math.max(2, Math.round(w / 1.6));
    B.geo('#141026', new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(x, fy0 + fh + 0.08, 0.12), new THREE.Vector3(x, fy0 + fh + 0.3, 0.3), new THREE.Vector3(x, fy0 + fh + 0.12, 0.5)), 8, 0.01, 6));
    B.cyl('#141026', 0.02, 0.09, 0.1, [x, fy0 + fh + 0.09, 0.52]);
  }

  if (due()) yield 'shop';
  // ---- transom band: shutter box, or a plain rail
  if (L.shutterKit) Bf.box('#8C8577', inner, 0.19, 0.22, [0, (hGlass + fy0) / 2, 0.11]);
  else Bf.box(F, inner, fy0 - hGlass, 0.1, [0, (hGlass + fy0) / 2, 0.05]);

  if (due()) yield 'shop';
  // ---- the window section
  const wx0 = gx - glassW / 2, wx1 = gx + glassW / 2, bedTop = kiosk ? 1.0 : rH;
  if (L.riser === 'tile') g.add(at(tiledBox(glassW, bedTop, 0.12, tilesOf(L.tile), 0.3, { mat: 'glaze', ink: 0.006 }), gx, bedTop / 2, 0.06));
  else if (L.riser === 'stone') Bf.box('#3A3550', glassW, bedTop, 0.12, [gx, bedTop / 2, 0.06]);
  else { Bf.box(F, glassW, bedTop, 0.12, [gx, bedTop / 2, 0.06]); const n = Math.max(1, Math.round(glassW / 0.9)); for (let k = 0; k < n; k++) Bf.box(F, glassW / n - 0.12, bedTop - 0.16, 0.03, [wx0 + (k + 0.5) * glassW / n, bedTop / 2, 0.13]); }
  Bf.box(F, glassW + 0.06, 0.05, 0.17, [gx, bedTop + 0.025, 0.09]);                                    // cill
  Bf.box(F, glassW + 0.06, 0.08, 0.08, [gx, hGlass, 0.06]);                                            // head
  const mulls = kiosk ? 0 : L.mull, upY = 1.95;
  const mr = rng(childSeed(s.seed, 'mull'));                               // glazing bars set by a fitter, not a grid: uneven panes
  for (let k = 1; k <= mulls; k++) Bf.box(F, 0.05, hGlass - bedTop, 0.07, [wx0 + (k + mr.range(-0.22, 0.22)) * glassW / (mulls + 1), (hGlass + bedTop) / 2, 0.06]);
  if (L.upper && !kiosk) Bf.box(F, glassW, 0.05, 0.07, [gx, upY, 0.06]);
  if (kiosk) {                                                                                          // the hatch: one pane slid across, a ledge out front
    const gl = glass(glassW / 2, hGlass - bedTop - 0.06, 0.01); gl.position.set(gx - s.doorAt * glassW / 4, (hGlass + bedTop) / 2, 0.04); g.add(gl);
    Bf.box(F, 0.04, hGlass - bedTop, 0.06, [gx, (hGlass + bedTop) / 2, 0.06]);
    Bf.box('#FBF8E8', glassW + 0.1, 0.04, 0.4, [gx, bedTop + 0.07, 0.2]);
    B.in(gx + s.doorAt * glassW * 0.22, bedTop + 0.09, 0.22, 0, () => sweetJars(B, g, q, Math.max(1, Math.min(3, Math.floor(glassW / 0.4))), 0.15));
  } else { const gl = glass(glassW, hGlass - bedTop - 0.04, 0.01); gl.position.set(gx, (hGlass + bedTop) / 2, 0.05); g.add(gl); }

  if (due()) yield 'shop';
  // the window box: bed, cheeks, ceiling with spots, the back screen with the painted shop beyond it
  const deep = kiosk ? 1.0 : 0.62;
  Bf.box(L.bed, glassW, bedTop, deep, [gx, bedTop / 2, -deep / 2]);
  for (const x of [wx0, wx1]) Bf.box(L.screen, 0.04, hGlass, deep, [x, hGlass / 2, -deep / 2]);
  Bf.box(L.screen, glassW, 0.04, deep, [gx, hGlass - 0.02, -deep / 2]);
  for (let x = wx0 + 0.4; x < wx1 - 0.2; x += 0.8) { B.cyl('#141026', 0.035, 0.05, 0.08, [x, hGlass - 0.09, -deep * 0.45]); }
  if (kiosk) {
    B.in(gx, bedTop, -deep + 0.2, 0, () => packWall(B, Bf, q, glassW - 0.1, hGlass - bedTop - 0.06));
    B.in(gx - s.doorAt * glassW * 0.25, bedTop, -0.3, 0, () => { B.box('#141026', 0.32, 0.1, 0.28, [0, 0.05, 0]); B.box('#141026', 0.24, 0.16, 0.02, [0, 0.2, -0.08], [-0.4, 0, 0]); });
  } else {
    Bf.box(L.screen, glassW, hGlass - bedTop, 0.04, [gx, (hGlass + bedTop) / 2, -deep + 0.02]);
    const it = flatPic(glassW - 0.1, hGlass - bedTop - 0.1, interiorTex(s, glassW - 0.1, hGlass - bedTop - 0.1)); it.position.set(gx, (hGlass + bedTop) / 2, -deep + 0.042); g.add(it);
    if (!s.shut) windowDisplay(g, B, Bf, q, s, wx0 + 0.08, wx1 - 0.08, bedTop, -deep + 0.08, -0.06);   // a shut shop: nothing behind the shutter
  }

  if (due()) yield 'shop';
  // ---- the door: frame, glass leaf (the painted shop through it), kick plate, pull, an open sign, a step
  for (const [bw, bh, x, y] of [[0.07, hGlass, dx - doorW / 2 + 0.035, hGlass / 2], [0.07, hGlass, dx + doorW / 2 - 0.035, hGlass / 2], [doorW, 0.1, dx, hGlass - 0.05], [doorW, 0.28, dx, 0.14]]) Bf.box(F, bw, bh, 0.06, [x, y, 0.04]);
  const dg = flatPic(doorW - 0.14, hGlass - 0.38, interiorTex({ ...s, seed: s.seed + 1 }, doorW - 0.14, hGlass - 0.38)); dg.position.set(dx, 0.28 + (hGlass - 0.38) / 2, 0.03); g.add(dg);
  const dgl = glass(doorW - 0.14, hGlass - 0.38, 0.005); dgl.position.set(dx, 0.28 + (hGlass - 0.38) / 2, 0.06); g.add(dgl);
  B.box('#B9BCC6', doorW - 0.02, 0.24, 0.006, [dx, 0.14, 0.074]);                                       // kick plate
  const hx = dx - s.doorAt * (doorW / 2 - 0.13);
  if (L.pull === 'bar') { B.rod('#C9CCD6', [hx, 0.75, 0.13], [hx, 1.35, 0.13], 0.014); for (const y of [0.8, 1.3]) B.rod('#C9CCD6', [hx, y, 0.07], [hx, y, 0.13], 0.008); }
  else if (L.pull === 'plate') B.box('#C9CCD6', 0.1, 0.3, 0.008, [hx, 1.15, 0.076]);
  else B.ball('#C9A65A', 0.03, [hx, 1.0, 0.1]);
  const os = flatPic(0.22, 0.1, letterTex(r.chance(0.85) ? 'open' : 'closed', '#FBF8E8', '#E8263F', 256, 112)); os.position.set(dx, 1.55, 0.065); g.add(os);
  Bf.box('#8E8A80', doorW + 0.1, 0.04, 0.3, [dx, 0.02, 0.15]);                                         // threshold step

  if (due()) yield 'shop';
  // ---- roller shutter over the window: guide rails, ribbed slats, a heavy bottom bar with a handle
  if (L.shutterKit) {
    for (const x of [wx0, wx1]) Bf.box('#8C8577', 0.05, hGlass, 0.06, [x, hGlass / 2, 0.15]);
    if (s.shut) {                                                                                       // plan 12 step 3: shut, the shutter is right down over window and door to the step
      const n = Math.round(hGlass / 0.075);
      for (let k = 0; k < n; k++) B.box(k % 2 ? '#B9B4A8' : '#C9C2B0', inner, hGlass / n - 0.01, 0.025, [0, hGlass - (k + 0.5) * hGlass / n, 0.16]);
      Bf.box('#5E5A52', inner, hGlass, 0.01, [0, hGlass / 2, 0.142]);                                    // the slats' back: nothing shows through the gaps
      for (const x of [-inner / 2, inner / 2]) Bf.box('#8C8577', 0.05, hGlass, 0.06, [x, hGlass / 2, 0.15]);
      Bf.box('#6E6A60', inner, 0.06, 0.05, [0, 0.03, 0.17]);
      for (const x of [-inner / 4, inner / 4]) { B.box('#141026', 0.06, 0.07, 0.03, [x, 0.12, 0.19]); B.box('#C9A65A', 0.045, 0.05, 0.02, [x, 0.06, 0.2]); }   // floor hasps, padlocked
    } else if (s.shutter > 0) {
      const sh = (hGlass - bedTop) * s.shutter, n = Math.max(3, Math.round(sh / 0.075));
      for (let k = 0; k < n; k++) B.box(k % 2 ? '#B9B4A8' : '#C9C2B0', glassW, sh / n - 0.01, 0.025, [gx, hGlass - (k + 0.5) * sh / n, 0.15]);
      Bf.box('#6E6A60', glassW, 0.06, 0.05, [gx, hGlass - sh - 0.03, 0.15]);
      B.box('#141026', 0.14, 0.03, 0.03, [gx, hGlass - sh - 0.07, 0.18]);
    }
  }

  if (due()) yield 'shop';
  // ---- a blade sign on the door side pilaster
  if (L.blade) {
    const px = s.doorAt * (w / 2 - 0.09), y = 2.95;
    B.box('#141026', 0.12, 0.22, 0.03, [px, y - 0.05, 0.175]); B.rod('#141026', [px, y, 0.17], [px, y, 0.95], 0.012);
    B.geo('#141026', new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(px, y - 0.15, 0.18), new THREE.Vector3(px, y - 0.12, 0.45), new THREE.Vector3(px, y, 0.65)), 8, 0.007, 5));
    for (const z of [0.3, 0.8]) B.rod('#141026', [px, y - 0.12, z], [px, y, z], 0.004);
    const tex = letterTex(s.name, s.bg, s.fg, 512, 512, 'blade');
    Bf.box(s.bg, 0.05, 0.56, 0.62, [px, y - 0.42, 0.55]);
    for (const sd of [-1, 1]) { const f = flatPic(0.56, 0.5, tex); f.position.set(px + sd * 0.026, y - 0.42, 0.55); f.rotation.y = sd * Math.PI / 2; g.add(f); }
  }

  if (due()) yield 'shop';
  // ---- the pavement: what this kind puts out front (nothing when shut)
  if (!s.shut) {
  if (s.kind === 'grocery' && s.crates) {                                                             // the produce trestle, price cards in the heaps
    const len = Math.max(0.9, glassW - 0.2), h = new THREE.Group(); h.position.set(gx, 0, 0.62); g.add(h);
    const fr = B.enter(gx, 0, 0.62, 0), ks = yield* produceStandSteps(B, q, len, len > 1.4 ? 2 : 1); B.leave(fr);
    for (const k of ks) { const c = s.cards?.length && q.chance(0.6) ? s.cards[q.int(0, s.cards.length - 1)] : null; if (c) priceCard(h, c, k.x, k.y, k.z); }   // 35 Markets r2: its own prices, or none
  }
  if (kiosk) B.in(gx, 0, 0.45, 0, () => newsRack(B, q, Math.min(0.9, glassW - 0.1)));
  if (s.kind === 'records' || (kiosk && q.chance(0.4))) aBoard(g, B, q, -dx * 0.3 + (kiosk ? -s.doorAt * 0.2 : 0), 1.05, s);
  if (s.kind === 'records' && glassW > 1.2) B.in(gx, 0, 0.55, 0, () => {                             // a bargain crate on a trestle
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) B.rod('#2A2A35', [sx * 0.3, 0, sz * 0.15], [sx * 0.3, 0.6, sz * 0.15], 0.012);
    B.box('#8C5A3C', 0.75, 0.03, 0.42, [0, 0.6, 0]);
    B.in(0, 0.615, 0, 0, () => { for (let z = -0.15; z < 0.14; z += 0.01) { const c = pickCell(q, 'sleeve'); B.box(ATLAS.bg[c], 0.31, 0.31, 0.004, [0, 0.16, z], [-0.2, 0, 0]); } B.box('#C8A27A', 0.36, 0.22, 0.012, [0, 0.11, 0.18]); B.box('#C8A27A', 0.36, 0.22, 0.012, [0, 0.11, -0.18]); });
    const c = flatPic(0.2, 0.09, letterTex('bargains', '#F4D35E', '#141026', 256, 112)); c.position.set(0, 0.85, 0.2); c.rotation.x = -0.2; const h = new THREE.Group(); h.add(c); h.position.set(gx, 0, 0.55); g.add(h);
  });
  if (s.kind === 'cafe' && glassW > 1.4) {                                                             // a bistro table and two chairs, the café's own
    const Lc = cafeLookOf(s);
    const mk = (k, x, z, ry) => { const a = CAFE[k], sp = a.spec(q.child(k), Lc); g.add(at(a.make(sp, Lc), x, 0, z, ry)); };
    const chair = q.pick(['chair-bentwood', 'chair-steel', 'chair-wood']);
    mk('table-bistro', gx, 0.85, 0); mk(chair, gx - 0.5, 0.85, Math.PI / 2 + 0.2); mk(chair, gx + 0.5, 0.85, -Math.PI / 2 - 0.15);
  }
  if (s.kind === 'clothes' && q.chance(0.35) && glassW > 1.4) B.in(gx, 0, 0.6, 0, () => clothesRail(B, Bf, q, Math.min(1.2, glassW - 0.3), { h: 1.45 }));
  }

  yield* B.intoSteps(g); yield* Bf.intoSteps(g);
  g.userData.shop = s; g.userData.front = L;
  return g;
}
// an A-board: two boards hinged at the top, chalk lettering on the front
function aBoard(g, B, r, x, z, s) {
  const h = 0.8, sp = 0.16;
  for (const sd of [-1, 1]) B.box('#141026', 0.5, h, 0.025, [x, h / 2, z + sd * sp / 2], [sd * 0.2, 0, 0]);
  const t = flatPic(0.4, 0.55, letterTex(r.pick(['new in', 'come in', 'today', s.kind === 'records' ? 'vinyl' : 'cold drinks']), '#1E2A33', '#FBF8E8', 256, 352));
  t.position.set(x, h / 2 + 0.02, z + sp / 2 + 0.03); t.rotation.x = -0.2; g.add(t);
}
// the window display on its bed: x0..x1 along the glass, z0 (back) .. z1 (front), y the bed top
function windowDisplay(g, B, Bf, r, s, x0, x1, y, z0, z1) {
  const W = x1 - x0, cx = (x0 + x1) / 2, D = z1 - z0;
  if (s.kind === 'grocery') {
    for (const k of [0, 1]) Bf.box('#FBF8E8', W * 0.9, 0.025, 0.25, [cx, y + 0.35 + k * 0.4, z0 + 0.15]);   // two glass-edge shelves on the back screen
    for (const k of [0, 1]) faceRow(B, r, x0 + 0.05, x1 - 0.05, y + 0.36 + k * 0.4, z0 + 0.27, 0.24, 0.36, 'grocery');
    let x = x0 + 0.1;                                                                                        // a pyramid of tins and a row of bottles
    const col = r.pick(GOODS_COL), R = 0.04;
    for (let row = 0; row < 4; row++) for (let i = 0; i < 4 - row; i++) can(B, x + R + row * R + i * 2 * R, y + row * 0.115, z1 - 0.12, R, 0.11, col);
    x += 0.4; for (; x < x1 - 0.1; x += 0.09) bottle(B, x, y, z1 - 0.15, 0.035, 0.28, r.pick(GOODS_COL));
  }
  if (s.kind === 'clothes') {
    const n = Math.max(1, Math.min(3, Math.floor(W / 0.7)));
    for (let i = 0; i < n; i++) B.in(x0 + (i + 0.5) * W / n, y, (z0 + z1) / 2 + 0.05, r.range(-0.3, 0.3), () => mannequin(B, r));
    B.rod('#C9CCD6', [x0 + 0.1, 2.05, z0 + 0.12], [x1 - 0.1, 2.05, z0 + 0.12], 0.012);
    for (let i = 0; i < Math.floor(W / 0.5); i++) { const p = flatPic(0.3, 0.42, ATLAS_ICON(r)); p.position.set(x0 + 0.25 + i * 0.5, 1.75, z0 + 0.06); g.add(p); }
  }
  if (s.kind === 'records') {                                                                                // sleeves on wire easels at three heights, posters behind
    for (let x = x0 + 0.2; x < x1 - 0.15; x += 0.38) {
      const hgt = r.pick([0.05, 0.35, 0.65]), z = z0 + 0.15 + r.range(0, D * 0.4), c = pickCell(r, 'sleeve');
      B.rod('#141026', [x - 0.1, y, z + 0.08], [x - 0.08, y + hgt + 0.2, z], 0.005); B.rod('#141026', [x + 0.1, y, z + 0.08], [x + 0.08, y + hgt + 0.2, z], 0.005); B.rod('#141026', [x, y, z - 0.1], [x, y + hgt + 0.2, z], 0.005);
      B.box(ATLAS.bg[c], 0.315, 0.315, 0.004, [x, y + hgt + 0.16, z + 0.02], [-0.18, 0, 0]); B.print(c, 0.31, 0.31, [x, y + hgt + 0.16, z + 0.024], [-0.18, 0, 0]);
    }
    for (let x = x0 + 0.25; x < x1 - 0.2; x += 0.55) poster(g, r, 0.36, 0.5, x, 1.65, z0 + 0.065);
  }
  if (s.kind === 'cafe') {                                                                                   // cake stands and a jar row
    for (let x = x0 + 0.3; x < x1 - 0.2; x += 0.55) {
      B.lathe('#FBF8E8', [[0.08, 0], [0.03, 0.02], [0.02, 0.18], [0.15, 0.19], [0.15, 0.2], [0, 0.2]], [x, y, z1 - 0.2], 16);
      const cake = r.pick(['#F7A39F', '#8A4A2E', '#F6E27A', '#FBF8E8']);
      B.cyl('#F0CFA0', 0.11, 0.11, 0.05, [x, y + 0.225, z1 - 0.2], [0, 0, 0], 18); B.cyl(cake, 0.112, 0.112, 0.03, [x, y + 0.265, z1 - 0.2], [0, 0, 0], 18); B.cyl('#F0CFA0', 0.11, 0.11, 0.04, [x, y + 0.3, z1 - 0.2], [0, 0, 0], 18);
    }
    Bf.box('#5A4A6E', W * 0.9, 0.025, 0.22, [cx, y + 0.6, z0 + 0.12]);
    for (let x = x0 + 0.1; x < x1 - 0.1; x += 0.13) jar(B, x, y + 0.613, z0 + 0.12, 0.045, 0.16, r.pick(['#8A4A2E', '#C8853D', '#6B3A26', '#F1E9D2']));
  }
}
// small fashion posters in the clothes window: the magazine cells read as editorial shots
const ATLAS_ICON = (r) => { const k = pickCell(r, 'mag'), t = ATLAS.tex.clone(); t.needsUpdate = true; t.repeat.set(1 / 8, 1 / 8); t.offset.set((k % 8) / 8, 1 - (Math.floor(k / 8) + 1) / 8); return t; };
