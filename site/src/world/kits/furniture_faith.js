// Room pack P6's pieces (research/open-world/objects/pack-p6-faith.md); merged into FURN like P1–P5.
// Every piece: built about its own origin, +z its front (the side you use it from), the floor at y = 0.
//   shrine_plinth   a stepped stone plinth, a draped figure under a small canopy, lamps and flowers: pray in front, the
//                   priest's place at its side (staff only, "tend the lamp")
//   hanging_bell     a brass bell on a wall bracket, hung by the door
//   lamp_stand      a brass lamp tower on a round foot
//   prayer_mat      one mat, laid flat: pray on it facing the wall it was laid from
//   floor_rug       a white cotton sheet laid flat: pray (sat) on a grid across it
//   wall_niche          the arched niche on the focus wall
//   stepped_pulpit          the stepped pulpit beside it: work (staff only, "give the talk")
//   canopy_seat           a canopied platform with a covered book: pray in front, the reader behind it (staff only, "read")
//   altar           a cloth-covered table, candles and flowers: pray in front
//   wall_plaque     a plain board in a wooden frame, hung
//   lectern         a reading stand: work (staff only, "read the lesson")
//   pew             a wooden bench with a back: sit
//   wash_bench      a low run of taps over a drain with a stone step to sit on: wash
//   water_tank      a black plastic tank on a steel stand
//   floor_runner    a long jute strip laid flat for a row sitting to eat: sit
//   pyre_platform   a raised stone platform under an iron frame, logs laid on it: pray round it, work (staff only)
//   wood_stack      split logs stacked against a wall
//   wash_pen        a laundry pen: a sloped beating stone and a tank of water: work (staff only, "beat the clothes")
//   drying_line     two poles and a line of washing
//   cloth_bundles   bundles of washing tied in sheets
import * as THREE from 'three';
import { box, cyl, ball, torus, at } from '../parts.js';
import { FURN, STEEL } from './furniture.js';
import { F, met, wood, paint, fab, TEAK, files } from './furniture_public.js';
import './furniture_order.js';                         // the court bench the pew is drawn from

const work = (x, z, face, h, label) => ({ kind: 'work', x, z, face, h, staffOnly: true, label });
const pray = (x, z, face, label = 'pray') => ({ kind: 'pray', x, z, face, label });
const stone = { ...F, mat: 'stone' }, brass = '#C8A040', bm = { ...F, mat: 'metal' };
const STONE = ['#B8B0A2', '#A89E8E', '#C9C1B2', '#9A948A'];
const MARIGOLD = ['#F0A020', '#E88A1A', '#F4B830'], CLOTH = ['#B3262E', '#E0A030', '#F4EFE0', '#2E6AB0', '#3E8A4A', '#C8402E', '#7A3A8A'];

// a flame: a brass cup and a small warm bead
const diya = (g, x, y, z) => { g.add(at(cyl(0.04, 0.025, 0.03, brass, bm, 8), x, y + 0.015, z)); g.add(at(ball(0.015, '#FFD27A', { ink: false, unlit: true }, 1, 1.6, 1), x, y + 0.05, z)); };
// a garland of marigolds: a sagging run of beads
const garland = (g, x0, x1, y, z, sag, cols) => { const n = Math.max(4, Math.round((x1 - x0) / 0.05)); for (let i = 0; i <= n; i++) { const k = i / n; g.add(at(ball(0.025, cols[i % cols.length], { ink: 0.002, mat: 'fabric' }), x0 + (x1 - x0) * k, y - sag * 4 * k * (1 - k), z)); } };
// a heap of cloth: a squashed ball, its knot on top
const bundle = (g, x, y, z, s, col) => { g.add(at(ball(s, col, { ...fab, ink: 0.004 }, 1.1, 0.7, 1), x, y + s * 0.7, z)); g.add(at(ball(s * 0.3, col, fab), x, y + s * 1.35, z)); };

export const FURN_FAITH = {
  // ------------------------------------------------------------------ sanctum, plinth hall
  shrine_plinth: {
    size: { w: [1.2, 1.8], d: [0.9, 1.2], h: [1.8, 2.2] }, place: 'wall', clear: 1.2,
    use: s => [pray(0, s.d / 2 + 0.55, Math.PI), work(s.w / 2 + 0.35, 0, -Math.PI / 2, 1.0, 'tend the lamp')],
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick(STONE), cloth = r.pick(CLOTH);
      for (let i = 0; i < 3; i++) g.add(at(box(s.w - i * 0.2, 0.18, s.d - i * 0.15, col, stone), 0, 0.09 + i * 0.18, -i * 0.075));   // three steps
      const y0 = 0.54, fz = -s.d / 2 + 0.35;
      g.add(at(cyl(0.2, 0.26, 0.5, cloth, fab, 12), 0, y0 + 0.25, fz));                                                  // the draped figure
      g.add(at(ball(0.16, r.pick(['#3A3A40', '#2A2420', '#B8915A']), stone, 1, 1.15, 1), 0, y0 + 0.62, fz));
      for (const x of [-1, 1]) g.add(at(box(0.08, s.h - y0, 0.08, col, stone), x * (s.w / 2 - 0.2), y0 + (s.h - y0) / 2, fz));   // the canopy's pillars
      g.add(at(box(s.w - 0.2, 0.12, 0.6, col, stone), 0, s.h - 0.06, fz));
      g.add(at(cyl(0.02, 0.18, 0.28, col, stone, 8), 0, s.h + 0.14, fz));                                                // its little spire
      garland(g, -s.w / 2 + 0.2, s.w / 2 - 0.2, s.h - 0.15, fz + 0.32, 0.25, MARIGOLD);
      for (const x of [-0.35, 0.35]) diya(g, x * s.w / 1.5, 0.54, s.d / 2 - 0.4);
      for (let i = 0; i < 6; i++) g.add(at(ball(0.04, r.pick(MARIGOLD), fab), r.range(-s.w / 2 + 0.15, s.w / 2 - 0.15), 0.2, s.d / 2 - r.range(0.05, 0.12)));   // flowers on the step
      return g;
    },
  },
  hanging_bell: {
    size: { w: 0.4, d: 0.04, h: 0.6 }, place: 'hang', at: [1.9, 2.1], clear: 0,
    make(r, s, c) {
      const g = new THREE.Group();
      g.add(at(box(0.06, 0.06, 0.45, '#3A3A3A', met('z')), 0, s.h, 0.22));                                                // the bracket
      g.add(at(cyl(0.008, 0.008, 0.2, '#3A3A3A', met(), 4), 0, s.h - 0.1, 0.42));                                          // the chain
      g.add(at(cyl(0.07, 0.15, 0.24, brass, bm, 14), 0, s.h - 0.32, 0.42));                                                // the bell
      g.add(at(ball(0.05, brass, bm), 0, s.h - 0.18, 0.42));
      return g;
    },
  },
  lamp_stand: {
    size: { w: 0.45, d: 0.45, h: [1.2, 1.6] }, place: 'wall', clear: 0.3,
    make(r, s, c) {
      const g = new THREE.Group();
      g.add(at(cyl(0.2, 0.22, 0.06, brass, bm, 14), 0, 0.03, 0));
      g.add(at(cyl(0.035, 0.05, s.h - 0.06, brass, bm, 10), 0, s.h / 2, 0));
      for (let i = 0; i < 3; i++) { const y = s.h * (0.45 + i * 0.25), rr = 0.17 - i * 0.04; g.add(at(cyl(rr, rr * 0.8, 0.03, brass, bm, 14), 0, y, 0)); for (let k = 0; k < 6 - i; k++) { const a = k / (6 - i) * Math.PI * 2; diya(g, Math.cos(a) * rr * 0.8, y + 0.015, Math.sin(a) * rr * 0.8); } }
      return g;
    },
  },
  // ------------------------------------------------------------------ prayer halls
  prayer_mat: {
    size: { w: 0.7, d: 1.15, h: 0.01 }, place: 'free', clear: 0, flat: true,
    use: s => [pray(0, 0.15, Math.PI)],
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick(['#7A2A2A', '#2E4A6A', '#3E6A4A', '#8A6A3A', '#5A3A5A']);
      g.add(at(box(s.w, 0.012, s.d, col, { ...fab, ink: 0.003 }), 0, 0.006, 0));
      g.add(at(box(s.w - 0.12, 0.014, s.d - 0.12, r.pick(['#C8A040', '#E8E0D0', '#B3262E']), { ink: false, mat: 'fabric' }), 0, 0.007, 0));
      g.add(at(box(s.w - 0.18, 0.016, s.d - 0.18, col, { ink: false, mat: 'fabric' }), 0, 0.008, 0));
      g.add(at(cyl(0.18, 0.18, 0.017, r.pick(['#C8A040', '#E8E0D0']), { ink: false, mat: 'fabric' }, 3), 0, 0.009, -s.d / 2 + 0.3));   // the arch at its head
      return g;
    },
  },
  floor_rug: {
    size: { w: [2.4, 5.0], d: [1.6, 3.0], h: 0.01 }, place: 'free', clear: 0, flat: true,
    use: s => { const nx = Math.max(1, Math.floor(s.w / 0.9)), nz = Math.max(1, Math.floor(s.d / 1.0)), out = [];
      for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) out.push(pray(-s.w / 2 + s.w * (i + 0.5) / nx, -s.d / 2 + s.d * (j + 0.5) / nz, Math.PI, 'sit and pray'));
      return out; },
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick(['#F4EFE0', '#E8E0D0', '#F0E6C4']), band = r.pick(['#2E6AB0', '#B3262E', '#3E8A4A']);
      g.add(at(box(s.w, 0.01, s.d, col, { ...fab, ink: 0.003 }), 0, 0.005, 0));
      for (const z of [-1, 1]) g.add(at(box(s.w, 0.012, 0.08, band, { ink: false, mat: 'fabric' }), 0, 0.006, z * (s.d / 2 - 0.12)));
      return g;
    },
  },
  wall_niche: {
    size: { w: [1.2, 1.6], d: 0.3, h: [2.4, 2.8] }, place: 'wall', clear: 1.0, tall: true,
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick(['#E8E0D0', '#C9C1B2', '#D8E4D8']), trim = r.pick(['#3E6A4A', '#2E4A6A', '#8A6A3A']);
      for (const x of [-1, 1]) g.add(at(box(0.22, s.h, s.d, col, paint()), x * (s.w / 2 - 0.11), s.h / 2, 0));           // the jambs
      g.add(at(box(s.w, 0.5, s.d, col, paint()), 0, s.h - 0.25, 0));
      g.add(at(box(s.w - 0.44, s.h - 0.5, 0.04, trim, paint()), 0, (s.h - 0.5) / 2, -s.d / 2 + 0.02));                    // the niche's back
      const arch = at(torus((s.w - 0.44) / 2, 0.05, trim, paint(), Math.PI), 0, s.h - 0.75, s.d / 2 - 0.02); g.add(arch);  // the arch
      g.add(at(box(s.w + 0.1, 0.08, s.d + 0.06, trim, paint()), 0, 0.04, 0));
      return g;
    },
  },
  stepped_pulpit: {
    size: { w: [0.8, 1.0], d: [1.4, 1.8], h: [1.6, 2.0] }, place: 'wall', clear: 0.8, tall: true,
    use: s => [work(0, s.d / 2 + 0.3, Math.PI, 0.6, 'give the talk')],
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick(TEAK), n = 4;
      for (let i = 0; i < n; i++) { const h = 0.2 * (n - i), z = s.d / 2 - (i + 0.5) * s.d / n / 1.5; g.add(at(box(s.w - 0.1, h, s.d / n / 1.5, col, wood()), 0, h / 2, z)); }   // the steps rising to the back
      for (const x of [-1, 1]) g.add(at(box(0.05, 0.9, s.d - 0.1, col, wood('z')), x * (s.w / 2 - 0.03), 0.95, 0));        // the rails
      g.add(at(box(s.w, s.h - 0.9, 0.3, col, wood()), 0, 0.9 + (s.h - 0.9) / 2, -s.d / 2 + 0.15));
      g.add(at(cyl(0.02, 0.2, 0.3, col, wood(), 8), 0, s.h + 0.15, -s.d / 2 + 0.15));
      return g;
    },
  },
  canopy_seat: {
    size: { w: [1.6, 2.2], d: [1.3, 1.6], h: [2.0, 2.3] }, place: 'wall', clear: 1.2,
    use: s => [pray(0, s.d / 2 + 0.55, Math.PI), work(s.w / 2 + 0.35, -0.1, -Math.PI / 2, 0.9, 'read')],
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick(['#E8E0D0', '#F4EFE0']), cloth = r.pick(['#B3262E', '#E0A030', '#2E4A6A', '#7A3A8A']), gold = '#D8B040';
      g.add(at(box(s.w, 0.45, s.d, col, stone), 0, 0.225, 0));                                                            // the platform
      g.add(at(box(s.w - 0.3, 0.3, s.d - 0.5, cloth, fab), 0, 0.6, -0.1));                                                // the manji under its rumala
      g.add(at(box(0.5, 0.1, 0.36, cloth, fab), 0, 0.8, -0.1));                                                           // the covered book
      for (const x of [-1, 1]) for (const z of [-1, 1]) g.add(at(cyl(0.03, 0.03, s.h - 0.45, gold, bm, 8), x * (s.w / 2 - 0.08), 0.45 + (s.h - 0.45) / 2, z * (s.d / 2 - 0.08)));
      g.add(at(box(s.w, 0.04, s.d, cloth, fab), 0, s.h, 0));                                                              // the chanani
      g.add(at(cyl(0.02, 0.3, 0.35, gold, bm, 10), 0, s.h + 0.18, 0));
      garland(g, -s.w / 2 + 0.08, s.w / 2 - 0.08, s.h - 0.05, s.d / 2 - 0.08, 0.2, MARIGOLD);
      return g;
    },
  },
  // ------------------------------------------------------------------ small hall
  altar: {
    size: { w: [1.6, 2.2], d: [0.7, 0.8], h: 0.95 }, place: 'wall', clear: 1.2,
    use: s => [pray(-s.w / 4, s.d / 2 + 0.5, Math.PI), pray(s.w / 4, s.d / 2 + 0.5, Math.PI)],
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick(TEAK), cloth = r.pick(['#F4EFE0', '#E8E0D0']), band = r.pick(['#B3262E', '#3E6A4A', '#7A3A8A', '#C8A040']);
      g.add(at(box(s.w, s.h - 0.03, s.d, col, wood()), 0, (s.h - 0.03) / 2, 0));
      g.add(at(box(s.w + 0.06, 0.03, s.d + 0.06, cloth, fab), 0, s.h - 0.015, 0));
      g.add(at(box(s.w + 0.07, 0.4, 0.01, cloth, fab), 0, s.h - 0.2, s.d / 2 + 0.035));                                  // the frontal
      g.add(at(box(0.3, 0.4, 0.012, band, fab), 0, s.h - 0.2, s.d / 2 + 0.04));
      for (const x of [-1, 1]) { g.add(at(cyl(0.05, 0.06, 0.25, brass, bm, 10), x * s.w * 0.35, s.h + 0.125, -0.1)); g.add(at(cyl(0.02, 0.02, 0.2, '#F4EFE0', { ...F, mat: 'paint' }, 8), x * s.w * 0.35, s.h + 0.35, -0.1)); g.add(at(ball(0.015, '#FFD27A', { ink: false, unlit: true }, 1, 1.6, 1), x * s.w * 0.35, s.h + 0.47, -0.1)); }
      g.add(at(cyl(0.08, 0.05, 0.16, brass, bm, 10), 0, s.h + 0.08, -0.15)); for (let i = 0; i < 5; i++) g.add(at(ball(0.045, r.pick(['#F4EFE0', '#E8C64A', '#C8402E']), fab), r.jitter(0.08), s.h + 0.2 + r.range(0, 0.06), -0.15 + r.jitter(0.06)));   // flowers
      return g;
    },
  },
  wall_plaque: {
    size: { w: [0.7, 1.0], d: 0.04, h: [1.1, 1.5] }, place: 'hang', at: [1.6, 1.9], clear: 0,
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick([...TEAK, '#E8E0D0']);
      g.add(at(box(s.w, s.h, 0.03, '#E8E0D0', paint()), 0, s.h / 2, 0.015));                 // the plain board
      for (const y of [0.04, s.h - 0.04]) g.add(at(box(s.w + 0.04, 0.08, 0.05, col, wood()), 0, y, 0.025));
      for (const x of [-s.w / 2, s.w / 2]) g.add(at(box(0.08, s.h, 0.05, col, wood('y')), x, s.h / 2, 0.025));
      return g;
    },
  },
  lectern: {
    size: { w: 0.6, d: 0.5, h: 1.15 }, place: 'free', clear: 0,
    use: s => [work(0, -s.d / 2 - 0.3, 0, 1.15, 'read the lesson')],
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick(TEAK);
      g.add(at(box(0.45, 0.06, 0.4, col, wood()), 0, 0.03, 0));
      g.add(at(box(0.12, s.h - 0.15, 0.12, col, wood('y')), 0, (s.h - 0.15) / 2, 0));
      const top = at(box(s.w, 0.04, 0.42, col, wood()), 0, s.h - 0.05, 0); top.rotation.x = -0.3; g.add(top);
      files(g, 0, s.h - 0.02, -0.02, r.child('book'), 1, 0.3, 0.22);
      return g;
    },
  },
  // ------------------------------------------------------------------ ablution
  wash_bench: {
    size: { w: [2.0, 3.6], d: 0.9, h: 0.9 }, place: 'wall', clear: 0.6, spanH: 1.4,
    use: s => { const n = Math.max(2, Math.floor(s.w / 0.7)); return Array.from({ length: n }, (_, i) => ({ kind: 'wash', x: -s.w / 2 + s.w * (i + 0.5) / n, z: s.d / 2 + 0.25, face: Math.PI, label: 'wash' })); },
    make(r, s, c) {
      const g = new THREE.Group(), n = Math.max(2, Math.floor(s.w / 0.7)), col = r.pick(['#E8E0D0', '#C9C1B2', '#D8E4E8']), tile = r.pick(['#5E8A9A', '#3E6A4A', '#8A9AB0']);
      g.add(at(box(s.w, 0.12, 0.35, '#6A6A60', stone), 0, 0.06, -s.d / 2 + 0.175));                                       // the drain channel
      g.add(at(box(s.w, 0.04, 0.25, '#3A4A50', { ink: false, mat: 'stone' }), 0, 0.12, -s.d / 2 + 0.175));
      g.add(at(box(s.w, 0.35, 0.35, col, stone), 0, 0.175, s.d / 2 - 0.175));                                             // the step to sit on
      g.add(at(box(s.w, 0.6, 0.02, tile, { ...F, mat: 'stone' }), 0, 0.5, -s.d / 2 + 0.01));                              // tiles up the wall
      for (let i = 0; i < n; i++) { const x = -s.w / 2 + s.w * (i + 0.5) / n; g.add(at(cyl(0.012, 0.012, 0.1, STEEL, met(), 6), x, 0.65, -s.d / 2 + 0.04)); const t = at(cyl(0.01, 0.01, 0.12, STEEL, met(), 6), x, 0.7, -s.d / 2 + 0.1); t.rotation.x = Math.PI / 2; g.add(t); }
      return g;
    },
  },
  water_tank: {
    size: { w: [0.9, 1.1], d: [0.9, 1.1], h: [1.8, 2.2] }, place: 'wall', clear: 0.3, tall: true,
    make(r, s, c) {
      const g = new THREE.Group(), rr = Math.min(s.w, s.d) / 2 - 0.05, ht = 0.9;
      for (const x of [-1, 1]) for (const z of [-1, 1]) g.add(at(box(0.04, s.h - ht, 0.04, '#3A3A40', met()), x * (s.w / 2 - 0.05), (s.h - ht) / 2, z * (s.d / 2 - 0.05)));
      g.add(at(box(s.w, 0.04, s.d, '#3A3A40', met('x')), 0, s.h - ht, 0));
      g.add(at(cyl(rr, rr, ht - 0.1, '#1E1E22', { ...F, mat: 'plastic' }, 16), 0, s.h - ht / 2 - 0.05, 0));
      g.add(at(cyl(rr * 0.4, rr * 0.4, 0.1, '#1E1E22', { ...F, mat: 'plastic' }, 12), 0, s.h - 0.05, 0));
      return g;
    },
  },
  // ------------------------------------------------------------------ shared kitchen
  floor_runner: {
    size: { w: [3.0, 6.0], d: 0.6, h: 0.01 }, place: 'free', clear: 0, flat: true,
    use: s => { const n = Math.max(2, Math.floor(s.w / 0.7)); return Array.from({ length: n }, (_, i) => ({ kind: 'sit', x: -s.w / 2 + s.w * (i + 0.5) / n, z: 0, face: 0, h: 0.05, label: 'sit and eat' })); },
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick(['#C9A86A', '#B8955A', '#D4B67A']);
      g.add(at(box(s.w, 0.012, s.d, col, { ...fab, ink: 0.003 }), 0, 0.006, 0));
      const n = Math.max(2, Math.floor(s.w / 0.7));
      for (let i = 0; i < n; i++) if (r.chance(0.6)) g.add(at(cyl(0.15, 0.13, 0.02, STEEL, met(), 14), -s.w / 2 + s.w * (i + 0.5) / n, 0.02, s.d / 2 + 0.2));   // a plate before each place
      return g;
    },
  },
  // ------------------------------------------------------------------ pyre shelter
  pyre_platform: {
    size: { w: [2.2, 2.8], d: [1.4, 1.8], h: [1.4, 1.7] }, place: 'free', clear: 0,
    use: s => [pray(-s.w / 4, s.d / 2 + 0.55, Math.PI), pray(s.w / 4, s.d / 2 + 0.55, Math.PI), work(0, -s.d / 2 - 0.4, 0, 0.9, 'tend')],
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick(STONE), iron = '#3A3A3A', ph = 0.45;
      g.add(at(box(s.w, ph, s.d, col, stone), 0, ph / 2, 0));
      g.add(at(box(s.w - 0.2, 0.02, s.d - 0.2, '#5A5A58', { ink: false, mat: 'stone' }), 0, ph + 0.01, 0));               // ash-darkened top
      for (const x of [-1, 1]) for (const z of [-1, 1]) g.add(at(box(0.05, s.h - ph, 0.05, iron, met()), x * (s.w / 2 - 0.25), ph + (s.h - ph) / 2, z * (s.d / 2 - 0.2)));   // the iron frame
      for (const z of [-1, 1]) g.add(at(box(s.w - 0.45, 0.05, 0.05, iron, met('x')), 0, s.h, z * (s.d / 2 - 0.2)));
      for (let i = 0; i < 4; i++) for (let k = 0; k < 5; k++) {                                                            // logs laid crosswise, in layers
        const lg = at(cyl(0.06, 0.06, (i % 2 ? s.d - 0.5 : s.w - 0.6), r.pick(['#7A5A3A', '#6A4A2E', '#8C6A44']), wood('y'), 6), 0, 0, 0);
        if (i % 2) { lg.rotation.x = Math.PI / 2; lg.position.set(-s.w / 2 + 0.45 + k * (s.w - 0.9) / 4, ph + 0.07 + i * 0.12, 0); }
        else { lg.rotation.z = Math.PI / 2; lg.position.set(0, ph + 0.07 + i * 0.12, -s.d / 2 + 0.3 + k * (s.d - 0.6) / 4); }
        g.add(lg);
      }
      return g;
    },
  },
  wood_stack: {
    size: { w: [1.2, 2.2], d: [0.6, 0.8], h: [0.8, 1.4] }, place: 'wall', clear: 0.5,
    make(r, s, c) {
      const g = new THREE.Group(), ny = Math.max(2, Math.round(s.h / 0.14)), nx = Math.max(3, Math.round(s.w / 0.14));
      g.add(at(box(s.w, s.h - 0.05, s.d - 0.05, '#6A4A2E', wood('z')), 0, (s.h - 0.05) / 2, 0));                          // the mass of the stack
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (r.chance(0.55)) { const e = at(cyl(0.06, 0.06, 0.02, r.pick(['#C8A26A', '#B8915A', '#D4B07A']), wood('y'), 6), -s.w / 2 + s.w * (i + 0.5) / nx, 0.07 + j * (s.h - 0.1) / ny, s.d / 2 - 0.02); e.rotation.x = Math.PI / 2; g.add(e); }   // the cut ends
      return g;
    },
  },
  // ------------------------------------------------------------------ washing pens
  wash_pen: {
    size: { w: [1.4, 1.8], d: [1.4, 1.8], h: 0.8 }, place: 'wall', clear: 0.6,
    use: s => [work(0, s.d / 2 + 0.3, Math.PI, 0.8, 'beat the clothes')],
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick(STONE), wall = r.pick(['#9A948A', '#A89A80']);
      for (const x of [-1, 1]) g.add(at(box(0.15, s.h, s.d, wall, stone), x * (s.w / 2 - 0.075), s.h / 2, 0));             // the pen's side walls
      g.add(at(box(s.w - 0.3, s.h * 0.7, 0.15, wall, stone), 0, s.h * 0.35, -s.d / 2 + 0.075));
      g.add(at(box(s.w - 0.3, 0.45, 0.55, '#4A6A7A', { ...F, mat: 'stone' }), 0, 0.225, -s.d / 2 + 0.425));                 // the tank of water
      g.add(at(box(s.w - 0.34, 0.02, 0.5, '#5E8A9A', { ink: false, mat: 'glass' }), 0, 0.44, -s.d / 2 + 0.425));
      const st = at(box(0.7, 0.12, 0.5, col, stone), 0, 0.42, s.d / 2 - 0.4); st.rotation.x = -0.35; g.add(st);            // the beating stone, sloped
      g.add(at(box(0.25, 0.3, 0.4, col, stone), 0, 0.15, s.d / 2 - 0.45));
      if (r.chance(0.7)) g.add(at(box(0.5, 0.05, 0.35, r.pick(CLOTH), fab), 0, 0.5, s.d / 2 - 0.42));                       // a wet sheet on it
      return g;
    },
  },
  drying_line: {
    size: { w: [2.6, 4.0], d: 0.3, h: 1.9 }, place: 'free', clear: 0.3,
    make(r, s, c) {
      const g = new THREE.Group();
      for (const x of [-1, 1]) g.add(at(cyl(0.035, 0.04, s.h, '#7A5A3A', wood('y'), 6), x * (s.w / 2 - 0.05), s.h / 2, 0));
      { const o = at(cyl(0.004, 0.004, s.w - 0.1, '#E8E0D0', { ...F, mat: 'fabric' }, 3), 0, s.h - 0.1, 0); o.rotation.z = Math.PI / 2; g.add(o); }
      for (let x = -s.w / 2 + 0.25; x < s.w / 2 - 0.3; x += r.range(0.45, 0.75)) {
        const w = r.range(0.35, 0.6), h = r.range(0.5, 1.0);
        g.add(at(box(w, h, 0.01, r.pick(CLOTH), { ...fab, ink: 0.003 }), x + w / 2, s.h - 0.1 - h / 2, r.jitter(0.02)));
      }
      return g;
    },
  },
  cloth_bundles: {
    size: { w: [1.0, 1.6], d: [0.6, 0.8], h: 0.6 }, place: 'wall', clear: 0.4,
    make(r, s, c) {
      const g = new THREE.Group(), n = Math.max(2, Math.round(s.w / 0.45));
      for (let i = 0; i < n; i++) bundle(g, -s.w / 2 + s.w * (i + 0.5) / n, 0, r.jitter(0.08), 0.22, r.pick(['#F4EFE0', '#E8E0D0', ...CLOTH]));
      for (let i = 0; i < n - 1; i++) if (r.chance(0.6)) bundle(g, -s.w / 2 + s.w * (i + 1) / n, 0.3, 0, 0.17, r.pick(CLOTH));
      return g;
    },
  },
};
// the pew: the court's gallery bench, in a small hall
FURN_FAITH.pew = { ...FURN.court_bench, size: { w: [2.0, 3.2], d: 0.55, h: 0.9 } };
Object.assign(FURN, FURN_FAITH);
