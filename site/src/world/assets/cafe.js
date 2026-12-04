// Café assets, group 3 of the Block 1 asset list (research/open-world/design/refs/cafe.md has the references and the
// measure sheet). Each asset = { label, size(s) -> [w, d, h] metres, spec(r, L) -> s, make(s, L) -> THREE.Group }.
// spec(null, L) is the hero: the hand-tuned version that gets approved first; spec(rng, L) is a seeded variant inside
// the hero's ranges. L is the café's look (brand colours, woods, name), shared by everything in one café.
import * as THREE from 'three';
import { box, cyl, ball, at, flatPic, tiledBox, geoPart } from '../parts.js';
import { rng } from '../seed.js';
import { finish } from '../finishes.js';
import { PAL } from '../../textures.js';
import { GOODS } from '../kits/shopgoods.js';
import { rod, tube, lathe, slab, ring, glass, inkFor, caneTex, marbleTex, chalkTex, letterTex, stripeTex } from './kit.js';

const MET = { mat: 'metal', matAxis: 'y' }, WOOD = { mat: 'wood' }, FAB = { mat: 'fabric' }, GLZ = { mat: 'glaze' }, PNT = { mat: 'paint', matAxis: 'y' };
const H = (r, hero, f) => (r ? f(r) : hero);                    // hero value, or a seeded one
const mirror = pts => pts.concat(pts.slice(0, -1).reverse().map(([x, y, z]) => [-x, y, z]));

// ---- the café's look
const BRANDS = [['#1B6B45', '#F6E27A'], ['#2A1A9E', '#F7A39F'], ['#8A1F3D', '#F1E9D2'], ['#E0368F', '#FBF8E8'], ['#141026', '#F2643A'],
  ['#3FC1B0', '#141026'], ['#F2643A', '#FBF8E8'], ['#2E3BDB', '#F6E27A'], ['#5A22B8', '#F6E27A'], ['#C8553D', '#F1E9D2']];
const NAMES = ['Café Mira', 'Lumo', 'The Corner Cup', 'Café Sola', 'Brew & Co', 'Kettle', 'Little Bean', 'Café Ondo', 'Second Cup', 'Halo'];
export const HERO_LOOK = { brand: '#1B6B45', brand2: '#F6E27A', cream: PAL.white, wood: '#C8553D', woodD: '#6B3A26', woodL: '#E2B07A', metal: '#2A2A35', chrome: '#C9CCD6', marble: '#F4F0E6', name: 'Café Mira', top: 'marble', face: 'tile' };
export function cafeLook(r) {
  if (!r) return HERO_LOOK;
  const [brand, brand2] = r.pick(BRANDS);
  return {
    brand, brand2, cream: r.pick([PAL.white, '#F1E9D2', '#F4EFD8']), wood: r.pick(['#C8553D', '#D49A62', '#A8673F', '#E2B07A']), woodD: r.pick(['#6B3A26', '#8A4A2E', '#4A2A1C']),
    woodL: r.pick(['#E2B07A', '#F0CFA0', '#D49A62']), metal: r.pick(['#2A2A35', '#141026', '#3A3550', brand]), chrome: '#C9CCD6', marble: r.pick(['#F4F0E6', '#EDEBE2', '#E8E2EE']),
    name: r.pick(NAMES), top: r.pick(['marble', 'wood', 'zinc']), face: r.pick(['tile', 'slats', 'panel']),
  };
}
const topLook = (kind, L) => kind === 'wood' ? [L.wood, WOOD] : kind === 'zinc' ? ['#B9BCC6', { mat: 'metal' }] : ['#ffffff', { map: marbleTex(L.marble), mat: 'plaster', matAmt: 0.3 }];

// small things that sit on tables and counters
function cup(col, saucer = true) {
  const g = new THREE.Group();
  const y = saucer ? 0.008 : 0;
  g.add(at(lathe([[0, 0], [0.026, 0], [0.032, 0.012], [0.04, 0.06], [0.04, 0.062], [0.036, 0.062], [0.034, 0.016], [0, 0.016]], col, { ...GLZ, ink: 0.003 }), 0, y, 0));
  g.add(at(tube([[0.038, 0.048, 0], [0.056, 0.04, 0], [0.04, 0.02, 0]], 0.004, col, { mat: 'glaze', ink: false }), 0, y, 0));
  if (saucer) g.add(lathe([[0, 0], [0.06, 0.004], [0.072, 0.012], [0.068, 0.014], [0, 0.006]], col, { ...GLZ, ink: 0.003 }));
  return g;
}
const pastry = {
  croissant: () => { const t = geoPart(new THREE.TorusGeometry(0.03, 0.017, 7, 12, Math.PI * 1.1).scale(1, 1, 0.75), '#E2A04A', { mat: 'food', ink: 0.003 }); t.rotation.x = -Math.PI / 2; t.position.y = 0.013; return t; },
  muffin: () => { const g = new THREE.Group(); g.add(at(cyl(0.028, 0.022, 0.035, '#F1E9D2', { ink: 0.003, mat: 'fabric' }, 12), 0, 0.0175, 0)); g.add(at(ball(0.033, '#8A4A2E', { mat: 'food', ink: 0.003 }, 1, 0.75, 1), 0, 0.04, 0)); return g; },
  donut: () => { const g = new THREE.Group(); for (const [y, r, c] of [[0.015, 0.015, '#D49A62'], [0.02, 0.0125, '#F7A39F']]) { const t = geoPart(new THREE.TorusGeometry(0.032, r, 8, 16), c, { mat: 'food', ink: y < 0.02 ? 0.003 : false }); t.rotation.x = Math.PI / 2; t.position.y = y; g.add(t); } return g; },
  slice: () => { const g = new THREE.Group(); for (const [y, h, c] of [[0, 0.018, '#F0CFA0'], [0.018, 0.01, '#FBF8E8'], [0.028, 0.018, '#F0CFA0'], [0.046, 0.006, '#E0368F']]) g.add(at(geoPart(new THREE.CylinderGeometry(0.06, 0.06, h, 10, 1, false, -0.35, 0.7), c, { mat: 'food', ink: 0.003 }), 0, y + h / 2, 0)); return g; },
  cookie: () => at(cyl(0.03, 0.03, 0.01, '#C8853D', { mat: 'food', ink: 0.003 }, 14), 0, 0.005, 0),
};
// swap a part's geometry (keeps its material and ink hull in step)
// an open surface (cone, curved panel, valance): its own double-sided material, ink hull built from the real shape
function sheet(geo, color, o) { const m = geoPart(geo, color, { ...o, own: true }); m.material.side = THREE.DoubleSide; return m; }

export const CAFE = {
  // ------------------------------------------------------------------ seating
  'chair-bentwood': {
    label: 'bentwood chair', size: s => [0.42, 0.52, s.H],
    spec: (r, L) => ({ seat: H(r, 0.46, r => r.range(0.45, 0.47)), H: H(r, 0.88, r => r.range(0.84, 0.92)), wood: H(r, L.woodD, r => r.pick([L.woodD, L.wood, '#141026', L.brand])), cane: H(r, true, r => r.chance(0.6)), inner: H(r, true, r => r.chance(0.7)) }),
    make(s, L) {
      const g = new THREE.Group(), sh = s.seat, top = s.H, c = s.wood, o = { ...WOOD, matAxis: 'y' };
      // the back loop: one bent piece, back leg -> seat -> back post -> over the top -> down the other side
      g.add(tube(mirror([[-0.17, 0, -0.205], [-0.155, 0.22, -0.175], [-0.14, sh, -0.15], [-0.145, sh + 0.16, -0.185], [-0.15, top - 0.1, -0.215], [-0.1, top - 0.005, -0.228], [0, top + 0.005, -0.232]]), 0.0145, c, o));
      if (s.inner) g.add(tube(mirror([[-0.1, sh + 0.005, -0.155], [-0.112, sh + 0.13, -0.18], [-0.08, sh + 0.24, -0.198], [0, sh + 0.262, -0.205]]), 0.011, c, o));
      for (const x of [-1, 1]) g.add(rod([x * 0.185, 0, 0.215], [x * 0.138, sh - 0.01, 0.135], 0.0135, 0.016, c, o));   // front legs splay out
      g.add(at(ring(0.229, 0.0105, c, { ...o, seg: 40 }), 0, 0.235, 0.005));                                            // the leg ring
      g.add(at(ring(0.2, 0.017, c, { ...o, seg: 40 }), 0, sh, 0));                                                     // seat rim
      g.add(at(cyl(0.192, 0.192, 0.014, s.cane ? '#ffffff' : L.wood, { mat: 'wood', ink: false, ...(s.cane ? { mat: 'wood', map: caneTex() } : WOOD) }, 32), 0, sh + 0.003, 0));   // cane, or a plywood seat
      for (const x of [-1, 1]) g.add(rod([x * 0.13, sh - 0.06, 0.12], [x * 0.16, sh - 0.005, 0.07], 0.007, 0.007, c, { ...o, ink: false }));   // the small bent braces under the seat
      return g;
    },
  },
  'chair-steel': {
    label: 'steel café chair', size: s => [0.44, 0.52, s.H],
    spec: (r, L) => ({ seat: H(r, 0.45, r => r.range(0.44, 0.46)), H: H(r, 0.85, r => r.range(0.83, 0.87)), col: H(r, '#E8263F', r => r.pick([L.brand, L.brand2, '#E8263F', '#141026', '#C9CCD6', '#F2643A', '#3FC1B0', '#FBF8E8'])), chips: H(r, 0.5, r => r.range(0.1, 0.9)) }),
    make(s, L) {
      const g = new THREE.Group(), sh = s.seat, c = s.col, o = { ...MET, ink: 0.0035 };
      g.add(at(slab(0.36, 0.37, 0.014, 0.05, c, { ...o, ink: 0.006 }), 0, sh - 0.014, 0));                            // pressed seat
      for (const [w, d, x, z] of [[0.34, 0.012, 0, 0.18], [0.34, 0.012, 0, -0.18], [0.012, 0.34, 0.175, 0], [0.012, 0.34, -0.175, 0]]) g.add(at(box(w, 0.028, d, c, { ...o, ink: 0.003 }), x, sh - 0.026, z));   // its rolled rim
      for (const x of [-1, 1]) {
        g.add(rod([x * 0.215, 0, 0.245], [x * 0.16, sh - 0.03, 0.155], 0.011, 0.015, c, o));                            // front legs
        g.add(rod([x * 0.21, 0, -0.255], [x * 0.158, sh - 0.03, -0.16], 0.011, 0.015, c, o));                           // back legs
        g.add(rod([x * 0.158, sh - 0.03, -0.16], [x * 0.152, s.H - 0.02, -0.225], 0.012, 0.011, c, o));                // back posts
        for (const z of [-1, 1]) g.add(rod([x * 0.19, sh - 0.2, z * 0.2], [x * 0.11, sh - 0.03, z * 0.12], 0.006, 0.006, c, { ...o, ink: false }));   // corner braces
      }
      // the curved back with three slots
      const R = 0.5, half = Math.asin(0.165 / R), bh = 0.2;
      const back = sheet(new THREE.CylinderGeometry(R, R, bh, 14, 1, true, Math.PI - half, half * 2), c, { ...o, ink: 0.004 });
      g.add(at(back, 0, s.H - bh / 2 - 0.01, -0.232 + R));
      for (const x of [-0.06, 0, 0.06]) g.add(at(box(0.022, 0.08, 0.006, '#141026', { mat: 'plastic', ink: false }), x, s.H - 0.1, -0.226 + (x * x) / (2 * R)));
      // worn paint: chips of bare steel on the rim and the back
      const r = rng(Math.round(s.chips * 1e4));
      for (let i = 0; i < Math.round(s.chips * 10); i++) {
        const x = r.range(-0.15, 0.15), onRim = r.chance(0.5);
        g.add(at(box(r.range(0.01, 0.025), 0.006, 0.003, '#9AA3B5', { mat: 'metal', ink: false }), x, onRim ? sh - 0.02 : s.H - r.range(0.03, 0.18), onRim ? 0.1875 : -0.232 + (x * x) / (2 * R) + 0.0015));
      }
      return g;
    },
  },
  'chair-wood': {
    label: 'wood café chair', size: s => [0.43, 0.5, s.H],
    spec: (r, L) => ({ seat: H(r, 0.45, r => r.range(0.44, 0.47)), H: H(r, 0.84, r => r.range(0.8, 0.9)), wood: H(r, L.wood, r => r.pick([L.wood, L.woodL, L.woodD])), seatCol: H(r, L.woodL, r => r.pick([L.woodL, L.brand, L.wood, L.cream])), rails: H(r, 2, r => r.int(2, 3)) }),
    make(s, L) {
      const g = new THREE.Group(), sh = s.seat, c = s.wood, o = { ...WOOD, matAxis: 'y' };
      for (const x of [-1, 1]) {
        g.add(rod([x * 0.185, 0, 0.19], [x * 0.18, sh - 0.025, 0.175], 0.016, 0.019, c, o));                            // front legs (turned taper)
        g.add(tube([[x * 0.18, 0, -0.205], [x * 0.18, sh, -0.185], [x * 0.175, s.H - 0.1, -0.22], [x * 0.17, s.H, -0.245]], 0.017, c, o));   // back legs run up into the posts
        g.add(rod([x * 0.183, 0.18, 0.18], [x * 0.183, 0.18, -0.2], 0.008, 0.008, c, { ...o, ink: false }));           // side stretchers
      }
      g.add(rod([-0.183, 0.14, 0], [0.183, 0.14, 0], 0.008, 0.008, c, { ...o, ink: false }));
      for (const [w, d, x, z] of [[0.38, 0.02, 0, 0.18], [0.38, 0.02, 0, -0.19], [0.02, 0.36, 0.18, 0], [0.02, 0.36, -0.18, 0]]) g.add(at(box(w, 0.05, d, c, { ...WOOD, ink: 0.003 }), x, sh - 0.05, z));   // apron
      g.add(at(slab(0.43, 0.42, 0.028, 0.04, s.seatCol, { ...WOOD, ink: 0.008 }), 0, sh - 0.028, 0));
      for (let k = 0; k < s.rails; k++) {                                                                                // bent back rails
        const y = s.H - 0.06 - k * 0.11, z = -0.22 - 0.02 * (1 - k * 0.3);
        const t = tube([[-0.17, y, z], [0, y, z - 0.035], [0.17, y, z]], 0.012, c, o); t.scale.set(1, 1, 1); g.add(t);
        g.add(at(box(0.33, 0.045 - k * 0.008, 0.016, c, { ...WOOD, ink: 0.003 }), 0, y, z - 0.024));
      }
      return g;
    },
  },
  // ------------------------------------------------------------------ tables
  'table-bistro': {
    label: 'round bistro table', size: s => [s.D, s.D, s.H],
    spec: (r, L) => ({ D: H(r, 0.6, r => r.pick([0.55, 0.6, 0.6, 0.65])), H: H(r, 0.73, r => r.range(0.72, 0.75)), top: H(r, L.top, r => r.pick(['marble', 'marble', 'wood', 'zinc'])), feet: H(r, 3, r => r.pick([3, 4])), iron: H(r, '#141026', r => r.pick(['#141026', '#2A2A35', L.brand])) }),
    make(s, L) {
      const g = new THREE.Group(), [col, o] = topLook(s.top, L), Ht = s.H, iron = s.iron, im = { ...MET, ink: 0.0035 };
      g.add(at(cyl(s.D / 2, s.D / 2 - 0.004, 0.026, col, { ...o, ink: 0.01 }, 40), 0, Ht - 0.013, 0));
      g.add(at(cyl(s.D / 2 + 0.003, s.D / 2 + 0.003, 0.008, s.top === 'zinc' ? '#8E94A3' : '#141026', { ink: false, ...MET }, 40), 0, Ht - 0.022, 0));   // the edge band
      g.add(lathe([[0.05, 0.05], [0.042, 0.075], [0.026, 0.1], [0.03, 0.13], [0.019, 0.17], [0.017, Ht - 0.16], [0.024, Ht - 0.13], [0.018, Ht - 0.1], [0.05, Ht - 0.045], [0.07, Ht - 0.03], [0, Ht - 0.03]], iron, { ...im, ink: 0.004 }));   // turned cast column
      for (let k = 0; k < s.feet; k++) {                                                                                 // splayed cast feet
        const a = k / s.feet * Math.PI * 2 + Math.PI / 6, cx = Math.sin(a), cz = Math.cos(a), R = 0.24;
        g.add(tube([[cx * 0.03, 0.08, cz * 0.03], [cx * 0.1, 0.07, cz * 0.1], [cx * 0.18, 0.04, cz * 0.18], [cx * R, 0.02, cz * R]], 0.016, iron, im));
        g.add(at(ball(0.02, iron, { mat: 'steel', ink: 0.003 }, 1, 0.6, 1), cx * R, 0.012, cz * R));
      }
      return g;
    },
  },
  'table-square': {
    label: 'square café table', size: s => [s.W, s.W, s.H],
    spec: (r, L) => ({ W: H(r, 0.7, r => r.pick([0.6, 0.7, 0.7, 0.8])), H: H(r, 0.74, r => r.range(0.73, 0.76)), top: H(r, 'wood', r => r.pick(['wood', 'marble', 'zinc'])), legs: H(r, L.metal, r => r.pick([L.metal, L.woodD, '#141026'])) }),
    make(s, L) {
      const g = new THREE.Group(), [col, o] = topLook(s.top, L);
      g.add(at(slab(s.W, s.W, 0.03, 0.03, col, { ...o, ink: 0.01 }), 0, s.H - 0.03, 0));
      const w = s.W / 2 - 0.05, lo = { ...MET, ink: 0.0035 };
      for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(rod([x * (w + 0.015), 0, z * (w + 0.015)], [x * w, s.H - 0.03, z * w], 0.014, 0.018, s.legs, lo));
      for (const [ww, d, x, z] of [[2 * w, 0.02, 0, w], [2 * w, 0.02, 0, -w], [0.02, 2 * w, w, 0], [0.02, 2 * w, -w, 0]]) g.add(at(box(ww, 0.06, d, s.legs, { ...MET, ink: 0.003 }), x, s.H - 0.06, z));
      for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(at(cyl(0.02, 0.02, 0.012, '#141026', { mat: 'plastic', ink: false }, 8), x * (w + 0.015), 0.006, z * (w + 0.015)));   // floor glides
      return g;
    },
  },
  'table-communal': {
    label: 'communal table', size: s => [s.L, 0.8, 0.75],
    spec: (r, L) => ({ L: H(r, 2.0, r => r.pick([1.6, 1.8, 2.0, 2.4])), wood: H(r, L.woodL, r => r.pick([L.woodL, L.wood, L.woodD])), frame: H(r, L.metal, r => r.pick([L.metal, '#141026', L.woodD])) }),
    make(s, L) {
      const g = new THREE.Group(), Ht = 0.75, fo = { ...MET, ink: 0.004 };
      g.add(at(slab(s.L, 0.8, 0.045, 0.02, s.wood, { ...WOOD, ink: 0.01 }), 0, Ht - 0.045, 0));
      for (let k = 0; k < 5; k++) g.add(at(box(s.L - 0.02, 0.002, 0.003, '#5A3A26', { mat: 'wood', ink: false }), 0, Ht + 0.001, -0.32 + k * 0.16));   // board joints
      for (const x of [-1, 1]) {
        const X = x * (s.L / 2 - 0.22);
        g.add(at(box(0.06, 0.04, 0.72, s.frame, fo), X, Ht - 0.065, 0));                                            // top rail
        g.add(at(box(0.07, 0.04, 0.7, s.frame, fo), X, 0.02, 0));                                                   // foot
        for (const z of [-1, 1]) g.add(rod([X, 0.04, z * 0.3], [X, Ht - 0.085, z * 0.12], 0.02, 0.02, s.frame, fo));   // the A legs
      }
      g.add(at(box(s.L - 0.5, 0.04, 0.04, s.frame, fo), 0, 0.3, 0));                                                // stretcher
      return g;
    },
  },
  // ------------------------------------------------------------------ the bar
  'espresso-machine': {
    label: 'espresso machine (2 group)', size: s => [s.W, 0.53, 0.56],
    spec: (r, L) => ({ W: H(r, 0.76, r => r.pick([0.66, 0.72, 0.76, 0.8])), body: H(r, L.brand, r => r.pick([L.brand, L.brand2, '#C9CCD6', '#141026', '#E8263F', L.cream])), trim: H(r, '#C9CCD6', r => r.pick(['#C9CCD6', '#E2B07A', '#141026'])), cups: H(r, 8, r => r.int(4, 10)) }),
    make(s, L) {
      const g = new THREE.Group(), W = s.W, D = 0.53, ch = { ...MET, ink: 0.004 }, z0 = D / 2;
      for (const x of [-1, 1]) for (const z of [-1, 1]) g.add(at(cyl(0.02, 0.025, 0.03, '#141026', { mat: 'rubber', ink: false }, 8), x * (W / 2 - 0.06), 0.015, z * (D / 2 - 0.06)));
      g.add(at(box(W, 0.09, D, s.trim, { ...ch, ink: 0.006 }), 0, 0.075, 0));                                     // base
      g.add(at(box(W * 0.78, 0.025, 0.2, '#2A2A35', { ...MET, ink: 0.004 }), 0, 0.13, z0 - 0.1));                   // drip tray
      for (let k = 0; k < 13; k++) g.add(at(box(0.012, 0.004, 0.17, s.trim, { mat: 'metal', ink: false }), -W * 0.36 + k * W * 0.06, 0.145, z0 - 0.1));   // its grille
      g.add(at(box(W, 0.33, D * 0.62, s.body, { ...PNT, ink: 0.006 }), 0, 0.285, -D * 0.19));                       // body
      g.add(at(box(W, 0.14, D * 0.4, s.body, { ...PNT, ink: 0.006 }), 0, 0.38, z0 - D * 0.2));                       // the group-head overhang
      g.add(at(box(W + 0.01, 0.025, D + 0.01, s.trim, ch), 0, 0.462, 0));                                            // top cap
      g.add(at(box(W - 0.06, 0.06, 0.01, '#141026', { mat: 'plastic', ink: false }), 0, 0.395, z0 + 0.001));                         // front panel strip
      const name = flatPic(W * 0.36, 0.045, letterTex(L.name, '#141026', s.trim === '#141026' ? L.cream : s.trim, 512, 64)); name.position.set(0, 0.395, z0 + 0.007); g.add(name);
      for (const x of [-1, 1]) {
        const gx = x * W * 0.22;
        g.add(at(cyl(0.05, 0.045, 0.05, s.trim, ch, 16), gx, 0.285, z0 - 0.09));                                    // group head
        g.add(at(cyl(0.042, 0.036, 0.035, s.trim, ch, 16), gx, 0.245, z0 - 0.09));                                   // portafilter basket
        g.add(rod([gx, 0.24, z0 - 0.05], [gx, 0.23, z0 + 0.06], 0.009, 0.009, s.trim, { ...MET, ink: false }));     // its arm
        g.add(rod([gx, 0.228, z0 + 0.06], [gx, 0.215, z0 + 0.17], 0.014, 0.017, '#141026', { mat: 'plastic', ink: 0.003 }));   // the grip
        for (const dx of [-0.012, 0.012]) g.add(at(cyl(0.006, 0.004, 0.02, s.trim, { mat: 'metal', ink: false }, 6), gx + dx, 0.218, z0 - 0.09));   // spouts
        for (let b = 0; b < 4; b++) g.add(at(box(0.022, 0.016, 0.008, b === 0 ? '#E8263F' : '#FBF8E8', { mat: 'plastic', ink: 0.002 }), gx - 0.039 + b * 0.026, 0.355, z0 + 0.004));   // buttons
        const gauge = at(cyl(0.03, 0.03, 0.012, '#FBF8E8', { mat: 'glaze', ink: 0.003 }, 20), x * W * 0.42, 0.37, z0 + 0.004); gauge.rotation.x = Math.PI / 2; g.add(gauge);
        g.add(at(box(0.002, 0.022, 0.002, '#E8263F', { mat: 'paint', ink: false }), x * W * 0.42 + 0.005, 0.375, z0 + 0.012).rotateZ(-0.6));
        // steam / water wand: a bent pipe down the side, a knob on top
        const wx = x * (W / 2 - 0.035);
        g.add(tube([[wx, 0.34, z0 - 0.02], [wx + x * 0.02, 0.3, z0 + 0.03], [wx + x * 0.035, 0.22, z0 + 0.05], [wx + x * 0.03, 0.16, z0 + 0.045]], 0.0055, s.trim, { ...MET, ink: false }));
        g.add(at(cyl(0.022, 0.022, 0.03, '#141026', { mat: 'plastic', ink: 0.003 }, 12), wx, 0.48, z0 - 0.06));
      }
      // cup warmer: a rail round the top, cups upside down on it
      for (const [a, b] of [[[-W / 2 + 0.02, 0.5, -D / 2 + 0.02], [W / 2 - 0.02, 0.5, -D / 2 + 0.02]], [[-W / 2 + 0.02, 0.5, D / 2 - 0.02], [W / 2 - 0.02, 0.5, D / 2 - 0.02]], [[-W / 2 + 0.02, 0.5, -D / 2 + 0.02], [-W / 2 + 0.02, 0.5, D / 2 - 0.02]], [[W / 2 - 0.02, 0.5, -D / 2 + 0.02], [W / 2 - 0.02, 0.5, D / 2 - 0.02]]]) g.add(rod(a, b, 0.006, 0.006, s.trim, { ...MET, ink: false }));
      for (const x of [-1, 1]) for (const z of [-1, 1]) g.add(rod([x * (W / 2 - 0.02), 0.475, z * (D / 2 - 0.02)], [x * (W / 2 - 0.02), 0.5, z * (D / 2 - 0.02)], 0.006, 0.006, s.trim, { mat: 'metal', ink: false }));
      for (let k = 0; k < s.cups; k++) { const c = cup(k % 3 === 2 ? L.brand2 : '#FBF8E8', false); c.rotation.x = Math.PI; c.position.set(-W / 2 + 0.08 + (k % 5) * (W - 0.16) / 4, 0.537, (k < 5 ? 0.09 : -0.08)); g.add(c); }
      return g;
    },
  },
  grinder: {
    label: 'coffee grinder', size: () => [0.2, 0.35, 0.62],
    spec: (r, L) => ({ col: H(r, '#141026', r => r.pick(['#141026', '#C9CCD6', L.brand, '#FBF8E8'])) }),
    make(s) {
      const g = new THREE.Group();
      g.add(at(slab(0.2, 0.32, 0.06, 0.03, s.col, { ...MET, ink: 0.006 }), 0, 0, -0.01));
      g.add(at(box(0.16, 0.26, 0.2, s.col, { ...PNT, ink: 0.006 }), 0, 0.19, -0.06));
      g.add(at(box(0.08, 0.05, 0.1, '#C9CCD6', { ...MET, ink: 0.003 }), 0, 0.24, 0.07));                           // dosing spout
      g.add(at(box(0.09, 0.012, 0.09, '#2A2A35', { mat: 'steel', ink: 0.003 }), 0, 0.07, 0.07));                                   // cup fork
      g.add(at(cyl(0.05, 0.06, 0.05, '#C9CCD6', { ...MET, ink: 0.004 }, 16), 0, 0.345, -0.06));                      // burr collar
      const hop = glass(0.01, 0.01, 0.01); hop.geometry.dispose(); hop.geometry = new THREE.CylinderGeometry(0.09, 0.05, 0.2, 18, 1, true); hop.position.set(0, 0.47, -0.06); g.add(hop);
      g.add(at(cyl(0.065, 0.045, 0.11, '#4A2A1C', { ink: false, mat: 'cork', matScale: 3 }, 16), 0, 0.425, -0.06));  // beans
      g.add(at(cyl(0.092, 0.092, 0.016, '#141026', { mat: 'plastic', ink: 0.004 }, 18), 0, 0.578, -0.06));                           // lid
      for (const y of [0.371, 0.57]) g.add(at(ring(0.09 - (0.57 - y) * 0.2, 0.004, '#141026', { mat: 'plastic', ink: false }), 0, y, -0.06));
      return g;
    },
  },
  'pastry-case': {
    label: 'pastry case', size: () => [0.76, 0.46, 0.56],
    spec: (r, L) => ({ wood: H(r, L.wood, r => r.pick([L.wood, L.woodD, L.brand, '#141026'])), tiers: H(r, 2, r => r.int(1, 2)), seed: H(r, 3, r => r.int(1, 999)) }),
    make(s, L) {
      const g = new THREE.Group(), W = 0.76, D = 0.46, Hc = 0.48, r = rng(s.seed), fr = { ...WOOD, ink: 0.004 };
      g.add(at(slab(W, D, 0.08, 0.01, s.wood, { ...WOOD, ink: 0.008 }), 0, 0, 0));
      g.add(at(box(W - 0.02, 0.006, D - 0.02, '#FBF8E8', { mat: 'paper', ink: false }), 0, 0.083, 0));                            // the base paper
      const ys = [0.086, ...Array.from({ length: s.tiers }, (_, k) => 0.086 + (k + 1) * (Hc - 0.04) / (s.tiers + 1))];
      for (let k = 1; k < ys.length; k++) { g.add(at(glass(W - 0.04, 0.008, D - 0.06, { opacity: 0.4 }), 0, ys[k], 0)); for (const x of [-1, 1]) g.add(at(box(0.012, 0.012, D - 0.06, '#9AA3B5', { mat: 'metal', ink: false }), x * (W / 2 - 0.03), ys[k] - 0.008, 0)); }
      const kinds = Object.keys(pastry);
      ys.forEach((y, k) => {                                                                                              // a tray per tier, rows of one kind each
        const kind = kinds[(k * 2 + s.seed) % kinds.length], kind2 = kinds[(k * 2 + 1 + s.seed) % kinds.length];
        for (const [row, kd] of [[-0.09, kind], [0.08, kind2]]) for (let i = 0; i < 6; i++) { const p = pastry[kd](); p.position.set(-W / 2 + 0.09 + i * 0.115 + r.jitter(0.006), y + 0.003, row + r.jitter(0.01)); p.rotation.y = r.range(-0.4, 0.4); g.add(p); }
        g.add(at(box(0.05, 0.025, 0.004, '#FBF8E8', { mat: 'paper', ink: 0.002 }), -W / 2 + 0.06, y + 0.015, D / 2 - 0.035));          // price tag
      });
      g.add(at(glass(W, Hc, D), 0, 0.08 + Hc / 2, 0));                                                                  // the glass box
      for (const x of [-1, 1]) for (const z of [-1, 1]) g.add(at(box(0.016, Hc, 0.016, s.wood, fr), x * (W / 2 - 0.008), 0.08 + Hc / 2, z * (D / 2 - 0.008)));
      g.add(at(slab(W + 0.01, D + 0.01, 0.02, 0.01, s.wood, { ...WOOD, ink: 0.006 }), 0, 0.08 + Hc, 0));
      g.add(at(box(0.1, 0.012, 0.012, '#C9CCD6', { ...MET, ink: 0.002 }), 0, 0.08 + Hc - 0.04, -D / 2 - 0.006));       // the sliding door's pull (barista side)
      return g;
    },
  },
  counter: {
    label: 'service counter', size: s => [s.L + 0.04, 0.74, 1.05],
    spec: (r, L) => ({ L: H(r, 2.8, r => r.pick([2.4, 2.8, 3.2, 3.6])), face: H(r, L.face, r => r.pick(['tile', 'slats', 'panel'])), top: H(r, L.top, r => r.pick(['marble', 'wood', 'zinc'])), faceCol: H(r, L.brand, r => r.pick([L.brand, L.cream, L.wood, L.brand2, '#141026'])), seed: H(r, 5, r => r.int(1, 999)) }),
    make(s, L) {
      const g = new THREE.Group(), Lc = s.L, D = 0.7, Ht = 1.05, r = rng(s.seed);
      g.add(at(box(Lc - 0.06, 0.1, D - 0.12, '#141026', { mat: 'paint', ink: 0.004 }), 0, 0.05, -0.04));                          // toe kick
      const bodyH = Ht - 0.1 - 0.04;
      if (s.face === 'tile') {
        const f = finish('tile', s.faceCol, PAL.white, s.seed);
        g.add(at(tiledBox(Lc, bodyH, D, f.tex, 0.45, { mat: 'glaze', ink: 0.01 }), 0, 0.1 + bodyH / 2, 0));
      } else {
        g.add(at(box(Lc, bodyH, D, s.face === 'slats' ? L.woodD : s.faceCol, { ...PNT, ink: 0.01 }), 0, 0.1 + bodyH / 2, 0));
        if (s.face === 'slats') for (let x = -Lc / 2 + 0.035; x < Lc / 2; x += 0.07) g.add(at(box(0.05, bodyH - 0.02, 0.015, s.faceCol === L.cream ? L.woodL : L.wood, { ...WOOD, matAxis: 'y', ink: 0.003 }), x, 0.1 + bodyH / 2, D / 2 + 0.008));
        else { const n = Math.max(2, Math.round(Lc / 0.8)); for (let k = 0; k < n; k++) { const w = Lc / n - 0.12; g.add(at(box(w, bodyH - 0.2, 0.012, s.faceCol, { ...PNT, mat: 'paint', ink: 0.005 }), -Lc / 2 + (k + 0.5) * Lc / n, 0.1 + bodyH / 2, D / 2 + 0.008)); g.add(at(box(w + 0.03, bodyH - 0.17, 0.006, L.cream, { mat: 'paint', ink: false }), -Lc / 2 + (k + 0.5) * Lc / n, 0.1 + bodyH / 2, D / 2 + 0.003)); } }
      }
      const [tc, to] = topLook(s.top, L);
      g.add(at(slab(Lc + 0.04, D + 0.04, 0.04, 0.015, tc, { ...to, ink: 0.01 }), 0, Ht - 0.04, 0.02));
      // the barista side: an under-counter shelf of cups and milk jugs
      g.add(at(box(Lc - 0.1, 0.02, 0.3, L.woodL, { ...WOOD, ink: 0.004 }), 0, 0.55, -D / 2 - 0.0));
      // on top: till, tip jar, sugar, napkins, a stack of cups
      const till = new THREE.Group();
      till.add(at(box(0.32, 0.1, 0.36, '#141026', { mat: 'plastic', ink: 0.005 }), 0, 0.05, 0));
      const scr = at(box(0.3, 0.2, 0.025, '#2A2A35', { mat: 'plastic', ink: 0.004 }), 0, 0.22, 0.02); scr.rotation.x = 0.35; till.add(scr);
      till.add(at(box(0.04, 0.12, 0.03, '#2A2A35', { mat: 'plastic', ink: false }), 0, 0.12, -0.02));
      g.add(at(till, Lc / 2 - 0.35, Ht, 0.02, Math.PI));                                                              // faces the barista, screen turned out
      const jar = glass(0.01, 0.01, 0.01); jar.geometry.dispose(); jar.geometry = new THREE.CylinderGeometry(0.055, 0.05, 0.14, 16); jar.position.set(Lc / 2 - 0.65, Ht + 0.07, D / 2 - 0.1); g.add(jar);
      for (let k = 0; k < 6; k++) g.add(at(box(0.03, 0.002, 0.05, r.pick(['#7FC8A0', '#E2B07A', '#C9CCD6']), { mat: 'paper', ink: false }), Lc / 2 - 0.65 + r.jitter(0.02), Ht + 0.005 + k * 0.006, D / 2 - 0.1 + r.jitter(0.02)));   // coins and notes
      g.add(at(letterLabel('tips', 0.07, 0.03), Lc / 2 - 0.65, Ht + 0.08, D / 2 - 0.044));
      g.add(at(box(0.12, 0.1, 0.06, '#C9CCD6', { ...MET, ink: 0.004 }), Lc / 2 - 0.82, Ht + 0.05, D / 2 - 0.1));      // napkins
      g.add(at(box(0.1, 0.005, 0.05, '#FBF8E8', { mat: 'paper', ink: false }), Lc / 2 - 0.82, Ht + 0.1, D / 2 - 0.1));
      for (let k = 0; k < 7; k++) { const c = lathe([[0, 0], [0.032, 0], [0.042, 0.1], [0.04, 0.1], [0.03, 0.006], [0, 0.006]], k === 6 ? L.brand : '#FBF8E8', { ...GLZ, ink: 0.003 }); c.position.set(-Lc / 2 + 0.25, Ht + k * 0.018, -0.15); g.add(c); }   // takeaway cup stack
      return g;
    },
  },
  'menu-board': {
    label: 'menu board (wall)', wall: true, size: () => [0.9, 0.04, 2.25],
    spec: (r, L) => ({ frame: H(r, L.wood, r => r.pick([L.wood, L.woodD, L.brand, '#141026'])) }),
    make(s, L) {
      const g = new THREE.Group(), W = 0.9, Hb = 1.2, y0 = 1.05;
      g.add(at(flatPic(W - 0.1, Hb - 0.1, chalkTex(L.name, GOODS.cafe.map(x => ({ label: x.label, price: x.price })), 360, 480)), 0, y0 + Hb / 2, 0.022));
      for (const [w, h, x, y] of [[W, 0.05, 0, y0 + 0.025], [W, 0.05, 0, y0 + Hb - 0.025], [0.05, Hb, -W / 2 + 0.025, y0 + Hb / 2], [0.05, Hb, W / 2 - 0.025, y0 + Hb / 2]]) g.add(at(box(w, h, 0.04, s.frame, { ...WOOD, ink: 0.006 }), x, y, 0.02));
      g.add(at(box(W - 0.1, 0.02, 0.05, s.frame, { ...WOOD, ink: 0.003 }), 0, y0 - 0.02, 0.03));                   // chalk ledge
      for (const [x, c] of [[-0.2, '#FBF8E8'], [-0.12, '#F6E27A'], [0.25, '#F7A39F']]) g.add(at(box(0.07, 0.012, 0.012, c, { mat: 'paper', ink: false }), x, y0 - 0.004, 0.035));
      return g;
    },
  },
  'a-frame': {
    label: 'pavement board', size: () => [0.6, 0.55, 1.0],
    spec: (r, L) => ({ frame: H(r, L.brand, r => r.pick([L.brand, L.wood, L.woodD, '#141026'])) }),
    make(s, L) {
      const g = new THREE.Group(), W = 0.6, Hb = 1.0, lean = 0.27;
      const items = GOODS.cafe.slice(0, 3).map(x => ({ label: x.label, price: x.price }));
      for (const side of [1, -1]) {
        const p = new THREE.Group();
        p.add(at(flatPic(W - 0.08, Hb - 0.14, chalkTex(L.name, items, 300, 440, 'af')), 0, Hb / 2 + 0.02, 0.014));
        for (const [w, h, x, y] of [[W, 0.04, 0, 0.02], [W, 0.06, 0, Hb - 0.03], [0.04, Hb, -W / 2 + 0.02, Hb / 2], [0.04, Hb, W / 2 - 0.02, Hb / 2]]) p.add(at(box(w, h, 0.025, s.frame, { ...PNT, ink: 0.005 }), x, y, 0));
        p.rotation.x = -side * lean; p.position.z = side * Math.sin(lean) * Hb * 0.5;
        if (side < 0) p.rotation.y = Math.PI, p.rotation.x = -lean;
        g.add(p);
      }
      for (const x of [-1, 1]) g.add(rod([x * 0.26, 0.42, -0.11], [x * 0.26, 0.42, 0.11], 0.004, 0.004, '#9AA3B5', { mat: 'metal', ink: false }));   // the stay chain
      return g;
    },
  },
  // ------------------------------------------------------------------ outdoors
  umbrella: {
    label: 'terrace umbrella', size: s => [s.R * 2, s.R * 2, 2.5],
    spec: (r, L) => ({ R: H(r, 1.35, r => r.pick([1.1, 1.25, 1.35, 1.5])), a: H(r, L.brand, r => r.pick([L.brand, L.cream, L.brand2])), b: H(r, L.cream, r => r.pick([L.cream, L.brand, '#141026'])), stripes: H(r, true, r => r.chance(0.5)), pole: H(r, L.woodL, r => r.pick([L.woodL, '#C9CCD6', '#141026'])) }),
    make(s, L) {
      const g = new THREE.Group(), R = s.R, top = 2.5, ch = 0.42, ribs = 8;
      g.add(at(slab(0.5, 0.5, 0.045, 0.02, '#2A2A35', { ...MET, ink: 0.006 }), 0, 0, 0));                        // weighted base plate
      g.add(at(cyl(0.05, 0.06, 0.12, '#2A2A35', { ...MET, ink: 0.004 }, 14), 0, 0.105, 0));
      g.add(at(cyl(0.019, 0.019, top - 0.05, s.pole, { ...(s.pole === s.pole ? WOOD : MET), matAxis: 'y', ink: 0.0035 }, 12), 0, (top - 0.05) / 2, 0));
      g.add(at(cyl(0.03, 0.03, 0.1, s.pole, { mat: 'wood', ink: 0.003 }, 12), 0, 1.75, 0));                                      // the runner
      const cone = sheet(new THREE.ConeGeometry(R, ch, ribs, 1, true), s.a, { ...FAB, ink: 0.01, ...(s.stripes ? { map: stripeTex(s.a, s.b, ribs * 2) } : {}) });
      g.add(at(cone, 0, top - ch / 2 - 0.02, 0));
      const corner = k => { const a = k / ribs * Math.PI * 2; return [Math.sin(a) * R, top - ch - 0.02, Math.cos(a) * R]; };
      for (let k = 0; k < ribs; k++) {
        const [x, y, z] = corner(k), [x2, , z2] = corner(k + 1);
        g.add(rod([x * 0.02, top - 0.03, z * 0.02], [x * 0.99, y + 0.01, z * 0.99], 0.007, 0.007, '#C9CCD6', { mat: 'metal', ink: false }));   // rib (shows under the canopy)
        g.add(rod([0, 1.78, 0], [x * 0.5, top - ch * 0.55, z * 0.5], 0.006, 0.006, '#C9CCD6', { mat: 'metal', ink: false }));                     // stretcher from the runner
        const vw = Math.hypot(x2 - x, z2 - z), val = box(vw, 0.16, 0.006, k % 2 && s.stripes ? s.b : s.a, { ...FAB, ink: 0.004 });   // the valance flap
        val.position.set((x + x2) / 2, y - 0.075, (z + z2) / 2); val.rotation.y = Math.atan2(x2 - x, z2 - z) - Math.PI / 2; g.add(val);
      }
      g.add(at(ball(0.035, s.pole, { mat: 'wood', ink: 0.003 }), 0, top + 0.01, 0));                                             // finial
      return g;
    },
  },
  'string-lights': {
    label: 'string lights', size: s => [s.span + 0.1, 0.1, 3.0],
    spec: (r, L) => ({ span: H(r, 5, r => r.pick([4, 5, 6, 8])), sag: H(r, 0.1, r => r.range(0.08, 0.12)), bulb: H(r, '#FFE7A0', r => r.pick(['#FFE7A0', '#FFD27A', '#FFF3CF'])), lit: H(r, true, () => true) }),
    make(s) {
      const g = new THREE.Group(), half = s.span / 2, top = 2.85, sag = s.span * s.sag;
      for (const x of [-1, 1]) { g.add(rod([x * half, 0, 0], [x * half, 3.0, 0], 0.03, 0.025, '#2A2A35', { ...MET, ink: 0.004 })); g.add(at(slab(0.3, 0.3, 0.04, 0.02, '#2A2A35', { ...MET, ink: 0.005 }), x * half, 0, 0)); }
      const y = x => top - sag * (1 - (x / half) ** 2), pts = [];
      for (let k = 0; k <= 16; k++) { const x = -half + k * s.span / 16; pts.push([x, y(x), 0]); }
      g.add(tube(pts, 0.004, '#141026', { mat: 'steel', ink: false }));
      for (let x = -half + 0.25; x < half - 0.1; x += 0.5) {
        g.add(rod([x, y(x) - 0.05, 0], [x, y(x), 0], 0.004, 0.004, '#141026', { mat: 'steel', ink: false }));
        g.add(at(cyl(0.011, 0.011, 0.02, '#141026', { mat: 'steel', ink: false }, 8), x, y(x) - 0.055, 0));
        g.add(at(ball(0.022, s.bulb, { unlit: true, ink: 0.003 }, 1, 1.25, 1), x, y(x) - 0.085, 0));
      }
      return g;
    },
  },
  planter: {
    label: 'planter', size: () => [1.0, 0.4, 1.0],
    spec: (r, L) => ({ box: H(r, L.brand, r => r.pick([L.brand, L.woodD, '#C9C2B0', '#141026', L.wood])), plant: H(r, 'shrub', r => r.pick(['shrub', 'grass', 'olive'])), seed: H(r, 2, r => r.int(1, 999)) }),
    make(s) {
      const g = new THREE.Group(), r = rng(s.seed);
      g.add(at(box(1.0, 0.42, 0.4, s.box, { ...PNT, ink: 0.008 }), 0, 0.23, 0));
      g.add(at(box(1.04, 0.03, 0.44, s.box, { ...PNT, ink: 0.004 }), 0, 0.455, 0));                                   // the lip
      for (const x of [-1, 1]) g.add(at(box(0.08, 0.02, 0.36, '#141026', { mat: 'steel', ink: false }), x * 0.4, 0.01, 0));           // feet
      g.add(at(box(0.96, 0.02, 0.36, '#4A2A1C', { ink: false, mat: 'cork', matScale: 2 }), 0, 0.445, 0));               // soil
      const greens = ['#2E9E5B', '#1B6B45', '#5FBF7A', '#3A8A4E'];
      if (s.plant === 'shrub') for (let i = 0; i < 14; i++) g.add(at(ball(r.range(0.12, 0.18), r.pick(greens), { mat: 'leaf', ink: 0.005 }, 1, r.range(0.8, 1), 1), r.range(-0.38, 0.38), 0.55 + r.range(0, 0.25), r.range(-0.1, 0.1)));
      if (s.plant === 'grass') for (let i = 0; i < 70; i++) { const h = r.range(0.35, 0.7), b = rod([r.range(-0.44, 0.44), 0.45, r.range(-0.14, 0.14)], [0, 0, 0], 0.008, 0.001, r.pick(greens), { ink: false, mat: 'leaf', seg: 4 }); const a = b.position.clone(); g.add(rod([a.x * 2, 0.45, a.z * 2], [a.x * 2 + r.jitter(0.15), 0.45 + h, a.z * 2 + r.jitter(0.1)], 0.009, 0.001, r.pick(greens), { ink: false, mat: 'leaf', seg: 4 })); }
      if (s.plant === 'olive') for (const x of [-0.28, 0.28]) {
        g.add(tube([[x, 0.44, 0], [x + 0.03, 0.7, 0.01], [x - 0.02, 0.95, 0]], 0.022, '#6B5A4A', { mat: 'wood', matAxis: 'y' }));
        for (let i = 0; i < 9; i++) g.add(at(ball(r.range(0.1, 0.15), r.pick(['#7FA07A', '#5F8A66', '#9AB892']), { mat: 'leaf', ink: 0.005 }, 1, 0.8, 1), x + r.jitter(0.16), 1.05 + r.jitter(0.12), r.jitter(0.12)));
      }
      return g;
    },
  },
  awning: {
    label: 'awning', wall: true, size: s => [s.W + 0.1, s.P + 0.05, 2.9],
    spec: (r, L) => ({ W: H(r, 3.2, r => r.pick([2.4, 3.0, 3.6, 4.2])), P: H(r, 1.5, r => r.range(1.2, 2.0)), a: H(r, L.brand, r => r.pick([L.brand, L.brand2])), b: H(r, L.cream, r => r.pick([L.cream, '#141026'])), drop: H(r, 0.45, r => r.range(0.35, 0.6)), name: H(r, true, r => r.chance(0.7)) }),
    make(s, L) {
      const g = new THREE.Group(), mount = 2.9, fy = mount - s.drop, P = s.P, len = Math.hypot(P, s.drop), ang = Math.atan2(s.drop, P);
      g.add(at(box(s.W + 0.1, 0.12, 0.1, '#2A2A35', { ...MET, ink: 0.006 }), 0, mount + 0.02, 0.05));               // the cassette on the wall
      const cloth = box(s.W, 0.008, len, '#ffffff', { ...FAB, ink: 0.006, map: stripeTex(s.a, s.b, Math.round(s.W / 0.25)) });
      cloth.position.set(0, (mount + fy) / 2, 0.1 + P / 2); cloth.rotation.x = ang; g.add(cloth);
      g.add(rod([-s.W / 2, fy, P + 0.1], [s.W / 2, fy, P + 0.1], 0.025, 0.025, '#2A2A35', { ...MET, ink: 0.004 }));   // front bar
      // scalloped valance, stripes on it and the café's name across the middle
      const sh = new THREE.Shape(), n = Math.round(s.W / 0.3), vw = s.W / n, vh = 0.22;
      sh.moveTo(-s.W / 2, 0); sh.lineTo(s.W / 2, 0); sh.lineTo(s.W / 2, -vh + 0.06);
      for (let k = n - 1; k >= 0; k--) sh.quadraticCurveTo(-s.W / 2 + (k + 0.5) * vw, -vh - 0.05, -s.W / 2 + k * vw, -vh + 0.06);
      sh.lineTo(-s.W / 2, 0);
      const vg = new THREE.ShapeGeometry(sh, 6), p = vg.attributes.position, uv = vg.attributes.uv;
      for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / s.W + 0.5, (p.getY(i) + vh) / vh);
      const val = sheet(vg, s.a, { ...FAB, ink: 0.005, map: stripeTex(s.a, s.b, Math.round(s.W / 0.25)) });
      val.position.set(0, fy - 0.02, P + 0.13); g.add(val);
      if (s.name) { const nm = flatPic(Math.min(s.W * 0.6, 1.8), 0.13, letterTex(L.name, s.b === '#141026' ? s.a : s.b, s.b === '#141026' ? '#FBF8E8' : s.a, 512, 64)); nm.position.set(0, fy - 0.1, P + 0.135); g.add(nm); }
      for (const x of [-1, 1]) {                                                                                     // folding arms
        const X = x * (s.W / 2 - 0.25), ex = [X, mount - s.drop * 0.3 - 0.25, P * 0.45 + 0.1];
        g.add(rod([X, mount - 0.15, 0.08], ex, 0.016, 0.016, '#C9CCD6', { ...MET, ink: 0.003 }));
        g.add(rod(ex, [X, fy - 0.01, P + 0.08], 0.016, 0.016, '#C9CCD6', { ...MET, ink: 0.003 }));
        g.add(at(ball(0.025, '#2A2A35', { mat: 'steel', ink: 0.003 }), ...ex));
        g.add(at(box(0.1, 0.14, 0.06, '#2A2A35', { ...MET, ink: 0.004 }), X, mount - 0.15, 0.03));
      }
      return g;
    },
  },
  'blade-sign': {
    label: 'hanging sign', wall: true, size: () => [0.1, 0.85, 3.1],
    spec: (r, L) => ({ ground: H(r, L.brand, r => r.pick([L.brand, L.cream, '#141026'])), ink: H(r, L.brand2, r => r.pick([L.brand2, L.cream, L.brand])), shape: H(r, 'round', r => r.pick(['round', 'rect'])) }),
    make(s, L) {
      const g = new THREE.Group(), y = 3.0, ink = s.ink === s.ground ? L.cream : s.ink;
      g.add(at(box(0.12, 0.2, 0.03, '#141026', { ...MET, ink: 0.004 }), 0, y - 0.05, 0.015));                       // wall plate
      g.add(rod([0, y, 0.02], [0, y, 0.82], 0.012, 0.012, '#141026', { ...MET, ink: 0.003 }));                      // the arm
      g.add(tube([[0, y - 0.12, 0.03], [0, y - 0.05, 0.25], [0, y - 0.01, 0.5]], 0.008, '#141026', { mat: 'steel', ink: false }));   // its brace
      g.add(tube([[0, y, 0.82], [0, y + 0.05, 0.86], [0, y + 0.09, 0.82], [0, y + 0.05, 0.79]], 0.008, '#141026', { mat: 'steel', ink: false }));   // the curl
      for (const z of [0.2, 0.7]) g.add(rod([0, y - 0.13, z], [0, y, z], 0.003, 0.003, '#141026', { mat: 'steel', ink: false }));
      const tex = letterTex(L.name, s.ground, ink, 512, 512, 'sq');
      const board = s.shape === 'round' ? cyl(0.3, 0.3, 0.04, '#ffffff', { mat: 'wood', map: tex, ink: 0.006, own: true }, 32) : box(0.04, 0.5, 0.75, '#ffffff', { mat: 'wood', map: tex, ink: 0.006, own: true });
      if (s.shape === 'round') board.rotation.z = Math.PI / 2;
      board.position.set(0, y - 0.13 - (s.shape === 'round' ? 0.3 : 0.25), 0.45); g.add(board);
      if (s.shape === 'round') { board.rotation.y = 0; const face = (sd) => { const f = flatPic(0.5, 0.5, tex); f.position.set(sd * 0.021, board.position.y, 0.45); f.rotation.y = sd * Math.PI / 2; return f; }; g.add(face(1), face(-1)); }
      return g;
    },
  },
};

// a small printed label (the tip jar's)
function letterLabel(text, w, h) { return flatPic(w, h, letterTex(text, '#FBF8E8', '#141026', 128, 56)); }

// ---- sets: several assets placed together, so they're judged as a scene (and seeded together, one café's look)
export const CAFE_SETS = {
  'set-counter': {
    label: 'counter, machine, grinder, case, menu', wall: true, size: () => [3.0, 1.2, 2.25],
    make(r, L) {
      const g = new THREE.Group(), mk = (k, x, y, z, ry = 0) => { const a = CAFE[k], s = a.spec(r && r.child(k), L); g.add(at(a.make(s, L), x, y, z, ry)); return s; };
      const c = mk('counter', 0, 0, 0.75); const Lc = c.L;
      mk('espresso-machine', -Lc / 2 + 0.6, 1.05, 0.68, Math.PI);                                                 // faces the barista
      mk('grinder', -Lc / 2 + 1.12, 1.05, 0.62, Math.PI);
      mk('pastry-case', Lc / 2 - 1.15, 1.05, 0.78);
      mk('menu-board', 0.7, 0, 0.0);
      return g;
    },
  },
  'set-terrace': {
    label: 'terrace: table, chairs, umbrella, planter, lights', size: () => [5.2, 3.2, 3.0],
    make(r, L) {
      const g = new THREE.Group(), mk = (k, slot, x, y, z, ry = 0) => { const a = CAFE[k], s = a.spec(r && r.child(slot), L); g.add(at(a.make(s, L), x, y, z, ry)); return s; };
      const chair = r ? r.pick(['chair-bentwood', 'chair-steel', 'chair-wood']) : 'chair-steel';
      mk('table-bistro', 't1', -0.8, 0, 0.2); mk(chair, 'c1', -0.8, 0, 0.75, Math.PI); mk(chair, 'c1', -0.8, 0, -0.35, 0);
      mk('table-bistro', 't1', 1.2, 0, 0.4); mk(chair, 'c1', 1.75, 0, 0.4, -Math.PI / 2 - 0.2); mk(chair, 'c1', 0.65, 0, 0.45, Math.PI / 2 + 0.1);
      mk('umbrella', 'u', -0.8, 0, 0.2);
      mk('planter', 'p', 0.2, 0, -1.3); mk('a-frame', 'a', 2.4, 0, 1.2, -0.5);
      for (const [x, z] of [[-0.8, 0.2], [1.2, 0.4]]) { const cp = cup(L.cream); cp.position.set(x + 0.1, 0.735, z + 0.05); g.add(cp); }
      mk('string-lights', 's', 0.2, 0, -1.6);
      return g;
    },
  },
};
