// Room pack P1, public (research/open-world/objects/pack-p1-public.md): the furniture of the town's offices and counters.
// Same contract as furniture.js (size ranges, place, clear, tall, use, make); importing this file adds the pieces to FURN.
// Sizes and their references are in the card, section 1 and 16:
//   counter_grille   the long counter across a counter hall: 0.9 m top (a seated caller reaches it), a screen to 2.1 m with a pass slot per window
//   queue_rail       steel posts and rails, 0.95 m, between the lanes in front of the windows
//   token_board      TOKEN / COUNTER, hung above the counter on the staff side
//   office_desk      a clerk's table, 1.2-1.5 x 0.75, files tied in red cloth, the clerk's chair behind
//   officer_desk     the officer's table: glass top, a call bell, a high-back chair with a white towel
//   steel_chair      a visitor's chair, tubular steel
//   almirah          the steel cupboard, 0.91 x 0.48 x 1.98
//   records_rack     slotted-angle racks of files and red cloth bundles (bastas)
//   store_rack       the same rack with cartons and tins
//   bench_steel      a three-seat perforated steel bench
//   water_cooler     a steel water cooler with two taps
//   wc_stall         a WC compartment, 0.9 x 1.5, partitions to 2.0
//   notice_board     a soft board of pinned notices (read)
//   phone_booth      a street phone in a glass booth, 0.9-1.0 square, 2.2-2.35 high, a door left a little open (call)
//   cartons, sacks   a store's stacks
import * as THREE from 'three';
import { box, cyl, ball, at, flatPic, canvasTex } from '../parts.js';
import { PAL } from '../../textures.js';
import { FURN, STEEL, almirah, legs, handle } from './furniture.js';
import { glass } from '../assets/kit.js';

// a typed sheet pinned up: one picture per paper colour, shared by every notice board
const PAPERS = new Map();
function paperTex(pc) {
  if (!PAPERS.has(pc)) PAPERS.set(pc, canvasTex(64, 80, (x2, w, h) => { x2.fillStyle = pc; x2.fillRect(0, 0, w, h); x2.fillStyle = '#333'; for (let k = 0; k < 9; k++) x2.fillRect(6, 8 + k * 7, w - 12 - (k % 3) * 9, 2); }, false));
  return PAPERS.get(pc);
}

// the clerk's stool behind a counter window: its top (m), high enough to work at the 0.9 m counter top seated
const CLERK_STOOL = 0.74;
export const F = { ink: 0.006 }, W = { ink: 0.008 };
export const met = (axis = 'y') => ({ ...F, mat: 'metal', matAxis: axis }), wood = (axis = 'x') => ({ ...W, mat: 'wood', matAxis: axis });
export const paint = (axis = 'y') => ({ ...W, mat: 'paint', matAxis: axis }), paper = { ink: 0.003, mat: 'paper' }, fab = { ...W, mat: 'fabric' };
export const RED_CLOTH = ['#B3262E', '#C8402E', '#9E2A2B'], FILE = ['#E8D9A8', '#D9C48E', '#F0E6C4', '#C9B27A', '#B9C6D9'];
export const TEAK = ['#8C5A3C', '#7A4A2E', '#A0683F'], LAMINATE = ['#C9BFA6', '#D8CDB0', '#B8B09A'];

// how many windows a counter of this length carries (plan and build agree on it)
export const windowsOf = w => Math.max(2, Math.min(5, Math.floor(w / 1.7)));
export const windowX = (w, i) => -w / 2 + w * (i + 0.5) / windowsOf(w);    // windows over the whole run; the staff gap is beside it

const TOKEN_TEX = new Map(), TOKEN_FACES = 12;                    // token_board: its shared faces
// a short text board (canvas, cached per text)
const BOARDS = new Map();
export function boardTex(lines, bg = '#1F3A5A', fg = '#FBF8E8', w = 256, h = 96) {
  const k = lines.join('|') + bg + fg + w + h; if (BOARDS.has(k)) return BOARDS.get(k);
  const t = canvasTex(w, h, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = fg; g.lineWidth = 4; g.strokeRect(5, 5, w - 10, h - 10);
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    lines.forEach((s, i) => { g.font = `bold ${Math.floor(h * (lines.length > 1 ? 0.3 : 0.55))}px sans-serif`; g.fillText(s, w / 2, h * (i + 0.5) / lines.length + 2); });
  }, false);
  BOARDS.set(k, t); return t;
}
// a stack of files tied with red cloth, or loose cardboard files
export function files(g, x, y, z, r, n = r.int(3, 8), wide = 0.34, deep = 0.25) {
  let yy = y;
  for (let i = 0; i < n; i++) { const t = r.range(0.015, 0.04); g.add(at(box(wide + r.jitter(0.02), t, deep + r.jitter(0.02), r.pick(FILE), paper), x + r.jitter(0.015), yy + t / 2, z + r.jitter(0.015), r.jitter(0.08))); yy += t; }
  if (r.chance(0.6)) g.add(at(box(0.02, yy - y + 0.004, deep + 0.03, r.pick(RED_CLOTH), fab), x, (y + yy) / 2, z));   // the red tape round it
  return yy;
}
// a bundle of papers wrapped in red cloth (a basta)
export const basta = (r, w, h, d) => box(w, h, d, r.pick(RED_CLOTH), { ...fab, ink: 0.004 });
// a slotted-angle rack: four angle posts, n shelves; fill(level, y) adds what sits on each
export function angleRack(g, s, n, fill) {
  const post = '#7E8A86';
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(at(box(0.035, s.h, 0.035, post, met()), x * (s.w / 2 - 0.018), s.h / 2, z * (s.d / 2 - 0.018)));
  for (let i = 0; i < n; i++) {
    const y = 0.08 + i * (s.h - 0.12) / (n - 1);
    g.add(at(box(s.w, 0.02, s.d, '#8F9A96', met('x')), 0, y, 0));
    if (i < n - 1) fill(i, y + 0.01);
  }
}
// tubular steel chair: a seat, a back, two bent tube frames
export function steelChair(r, s, col, cushion) {
  const g = new THREE.Group(), tube = { ink: false, mat: 'metal' }, frame = r.pick(['#3A3A40', STEEL, '#1E1E22']);
  for (const x of [-1, 1]) {
    g.add(at(cyl(0.011, 0.011, 0.45, frame, tube, 6), x * (s.w / 2 - 0.03), 0.225, s.d / 2 - 0.05));
    g.add(at(cyl(0.011, 0.011, s.h, frame, tube, 6), x * (s.w / 2 - 0.03), s.h / 2, -s.d / 2 + 0.04));
    g.add(at(box(0.02, 0.02, s.d - 0.08, frame, tube), x * (s.w / 2 - 0.03), 0.44, 0));
  }
  g.add(at(box(s.w - 0.02, 0.04, s.d - 0.04, col, cushion ? fab : met('x')), 0, 0.47, 0));
  g.add(at(box(s.w - 0.04, 0.26, 0.03, col, cushion ? fab : met('x')), 0, s.h - 0.17, -s.d / 2 + 0.04));
  return g;
}

export const FURN_PUBLIC = {
  // ------------------------------------------------------------------ counter hall
  counter_grille: {
    size: { w: [3.0, 11.0], d: 0.6, h: 0.9 }, place: 'run', clear: 1.0, tall: true,
    // each window: the public buys at the front (it is the head of a line), the clerk works behind it
    use: s => Array.from({ length: windowsOf(s.w) }, (_, i) => [
      { kind: 'buy', x: windowX(s.w, i), z: s.d / 2 + 0.35, face: Math.PI, h: s.h, queue: `w${i + 1}`, window: i + 1 },
      { kind: 'work', x: windowX(s.w, i), z: -s.d / 2 - 0.45, face: 0, h: s.h, seat: CLERK_STOOL, staffOnly: true, window: i + 1 },   // on the stool behind the window
    ]).flat(),
    make(r, s, c) {
      const g = new THREE.Group(), n = windowsOf(s.w), body = r.pick([...TEAK, ...LAMINATE, '#5E7C6A']), top = r.pick(['#3B3B3B', '#C9BFA6', ...TEAK, '#E8E0CC']);
      const fl = s.flap || -1, ex = fl * s.w / 2;                                        // the end by the staff gap
      g.add(at(box(s.w, s.h - 0.06, s.d - 0.06, body, body === '#5E7C6A' ? paint('x') : wood()), 0, (s.h - 0.06) / 2, 0));
      g.add(at(box(s.w, 0.1, 0.02, PAL.ink, { ink: false, mat: 'wood' }), 0, 0.05, s.d / 2 - 0.02));
      g.add(at(box(s.w, 0.04, s.d + 0.04, top, top.startsWith('#3') ? { ...F, mat: 'lino' } : wood()), 0, s.h - 0.02, 0));
      // the flap: a leaf hinged at the gap end, lifted up and leaning on its stop, so staff can pass
      { const h = new THREE.Group(); h.position.set(ex, s.h, 0);
        h.add(at(box(0.5, 0.03, s.d - 0.04, top, wood()), fl * 0.25, 0.015, 0)); h.rotation.z = fl * r.range(1.35, 1.5); g.add(h); }
      g.add(at(box(0.04, 0.04, s.d, '#8A8A86', met()), ex, s.h + 0.02, 0));               // the hinge rail
      // the screen: posts at each window edge, a glass or grille pane per window with a pass slot under it
      const screen = r.pick(['glass', 'grille', 'glass']), frame = r.pick(['#5A5048', '#2F3A44', STEEL]), y0 = s.h + 0.16, y1 = 2.1;
      const edges = Array.from({ length: n + 1 }, (_, i) => -s.w / 2 + s.w * i / n);
      for (const x of edges) g.add(at(box(0.05, y1 - s.h, 0.05, frame, met()), x, (s.h + y1) / 2, 0));
      g.add(at(box(s.w, 0.06, 0.06, frame, met('x')), 0, y1, 0));
      for (let i = 0; i < n; i++) {
        const x0 = edges[i] + 0.025, x1 = edges[i + 1] - 0.025, cx = (x0 + x1) / 2, pw = x1 - x0;
        g.add(at(box(pw, 0.03, 0.04, frame, met('x')), cx, y0, 0));                    // the rail over the pass slot
        if (screen === 'glass') g.add(at(glass(pw, y1 - y0 - 0.03, 0.008), cx, (y0 + y1) / 2, 0));   // see-through: the clerk is seen behind it
        else for (let k = 1; k * 0.1 < pw; k++) g.add(at(box(0.012, y1 - y0, 0.012, frame, { ink: false, mat: 'metal' }), x0 + k * 0.1, (y0 + y1) / 2, 0));
        const num = flatPic(0.32, 0.2, boardTex([String(i + 1)], '#1F3A5A')); num.position.set(cx, y1 + 0.16, 0.035); g.add(num);
        g.add(at(box(0.34, 0.22, 0.02, frame, met('x')), cx, y1 + 0.16, 0.02));
        // the clerk's side: a stool, a register, a stamp; the public's side: a worn patch where hands rest
        g.add(at(cyl(0.17, 0.17, 0.04, '#3A3A40', met(), 14), cx + r.jitter(0.1), CLERK_STOOL - 0.02, -s.d / 2 - 0.4));
        g.add(at(cyl(0.02, 0.02, CLERK_STOOL - 0.04, STEEL, { ink: false, mat: 'metal' }, 6), cx, (CLERK_STOOL - 0.04) / 2, -s.d / 2 - 0.4));
        files(g, cx - 0.25, s.h, -0.12, r.child('f' + i), r.int(1, 4), 0.3, 0.22);
        g.add(at(box(0.07, 0.04, 0.05, PAL.ink, { ...F, mat: 'wood' }), cx + 0.2, s.h + 0.02, -0.12));
        g.add(at(box(pw * 0.6, 0.002, 0.18, '#8A7A62', { ink: false, mat: 'lino' }), cx, s.h + 0.001, s.d / 2 - 0.1));
      }
      return g;
    },
  },
  queue_rail: {
    size: { w: 0.06, d: [2.0, 3.0], h: 0.95 }, place: 'free', clear: 0,
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick([STEEL, '#C9CCD6', '#4F5A60']), n = Math.max(2, Math.round(s.d / 1.0) + 1);
      for (let i = 0; i < n; i++) { const z = -s.d / 2 + s.d * i / (n - 1); g.add(at(cyl(0.025, 0.025, s.h, col, met(), 8), 0, s.h / 2, z)); g.add(at(cyl(0.12, 0.12, 0.02, col, met(), 14), 0, 0.01, z)); }
      for (const y of [s.h - 0.02, s.h * 0.55]) g.add(at(box(0.035, 0.035, s.d, col, met('z')), 0, y, 0));
      return g;
    },
  },
  token_board: {
    size: { w: [0.8, 1.1], d: 0.06, h: [0.42, 0.55] }, place: 'hang', at: [2.2, 2.45], clear: 0,
    make(r, s, c) {
      const g = new THREE.Group(), k = (r.int(10, 240) * 7 + r.int(1, 4)) % TOKEN_FACES;
      // a few faces shared by every board: a canvas and its text cost 5-20 ms each in a streamed build (kit A)
      let e = TOKEN_TEX.get(k);
      if (!e) {
        const tok = 10 + (k * 97) % 230, win = 1 + k % 4;
        e = { tok, win, tex: canvasTex(256, 128, (x, w, h) => {
          x.fillStyle = '#121212'; x.fillRect(0, 0, w, h); x.font = 'bold 22px sans-serif'; x.fillStyle = '#F4EFA1'; x.textBaseline = 'middle';
          x.fillText('TOKEN', 14, 32); x.fillText('COUNTER', 14, 92);
          x.font = 'bold 46px monospace'; x.fillStyle = '#FF3B2E'; x.textAlign = 'right'; x.fillText(String(tok).padStart(3, '0'), w - 14, 34); x.fillText(String(win), w - 14, 94);
        }, false) };
        TOKEN_TEX.set(k, e);
      }
      const { tok, win, tex } = e;
      g.add(at(box(s.w + 0.04, s.h + 0.04, s.d, '#2B2B2E', { ...F, mat: 'plastic' }), 0, s.h / 2, 0));
      const p = flatPic(s.w, s.h, tex); p.position.set(0, s.h / 2, s.d / 2 + 0.002); p.material.toneMapped = false; g.add(p);
      g.userData.token = { tok, win };
      return g;
    },
  },
  // ------------------------------------------------------------------ office
  office_desk: {
    size: { w: [1.2, 1.5], d: [0.75, 0.8], h: 0.76 }, place: 'free', clear: 0.8,
    use: s => [{ kind: 'work', x: 0, z: s.d / 2 + 0.3, face: Math.PI, h: s.h, staffOnly: true }],
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick([...TEAK, ...LAMINATE]);
      g.add(at(box(s.w, 0.04, s.d, col, wood()), 0, s.h - 0.02, 0)); legs(g, s.w, s.d, s.h - 0.04, col, r, 'post');
      g.add(at(box(0.42, s.h - 0.12, s.d - 0.06, col, wood('y')), s.w / 2 - 0.24, (s.h - 0.04) / 2, 0));        // the drawer pedestal
      for (let i = 0; i < 3; i++) g.add(at(handle(), s.w / 2 - 0.24, s.h - 0.16 - i * 0.2, s.d / 2 - 0.02));
      g.add(at(box(s.w * 0.55, 0.003, s.d * 0.55, '#2F5A3A', { ink: false, mat: 'fabric' }), -0.1, s.h + 0.002, 0.05));   // the green desk pad / glass
      const fr = r.child('files');
      for (let k = 0; k < r.int(1, 3); k++) files(g, -s.w / 2 + 0.22 + k * 0.38, s.h, -s.d / 2 + 0.17, fr.child(k));
      g.add(at(cyl(0.035, 0.03, 0.1, r.pick([PAL.ink, '#4F5A60', PAL.white]), { ...F, mat: 'plastic' }, 10), s.w / 2 - 0.15, s.h + 0.05, -s.d / 2 + 0.12));   // pen stand
      if (r.chance(0.5)) g.add(at(box(0.22, 0.06, 0.18, PAL.ink, { ...F, mat: 'plastic' }), s.w / 2 - 0.35, s.h + 0.03, -0.1));   // a phone
      if (r.chance(0.4)) g.add(at(cyl(0.04, 0.035, 0.09, PAL.white, { ...F, mat: 'glaze' }, 10), 0.1, s.h + 0.045, 0.15));   // a cup of tea
      const ch = steelChair(r.child('chair'), { w: 0.46, d: 0.48, h: 0.9 }, r.pick(['#5A3A2A', '#2F4A3A', '#3A3A50']), true);
      ch.rotation.y = Math.PI; ch.position.set(r.jitter(0.1), 0, s.d / 2 + 0.2 + r.range(0, 0.12)); g.add(ch);
      return g;
    },
  },
  officer_desk: {
    size: { w: [1.5, 1.8], d: [0.85, 0.95], h: 0.76 }, place: 'free', clear: 0.9,
    use: s => [
      { kind: 'work', x: 0, z: s.d / 2 + 0.35, face: Math.PI, h: s.h, staffOnly: true },
      { kind: 'ring', x: s.w / 2 - 0.25, z: -s.d / 2 - 0.35, face: 0, h: s.h, label: 'ring the call bell' },
    ],
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick(TEAK);
      g.add(at(box(s.w, 0.05, s.d, col, wood()), 0, s.h - 0.025, 0));
      for (const x of [-1, 1]) g.add(at(box(0.45, s.h - 0.05, s.d - 0.04, col, wood('y')), x * (s.w / 2 - 0.23), (s.h - 0.05) / 2, 0));   // two pedestals
      g.add(at(box(s.w - 0.9, s.h * 0.55, 0.02, col, wood()), 0, s.h * 0.55, -s.d / 2 + 0.04));             // the modesty panel
      g.add(at(box(s.w - 0.06, 0.008, s.d - 0.06, '#BFE0D8', { mat: 'glass', ink: false }), 0, s.h + 0.004, 0));   // the glass top
      g.add(at(box(s.w * 0.5, 0.002, s.d * 0.5, '#2F5A3A', { ink: false, mat: 'fabric' }), 0, s.h + 0.001, 0.05));
      // the call bell, the nameplate, files, the phone, a flag stand
      const bx = s.w / 2 - 0.25, bz = -s.d / 2 + 0.15;
      g.add(at(cyl(0.04, 0.045, 0.02, PAL.ink, met(), 14), bx, s.h + 0.018, bz)); g.add(at(ball(0.035, '#D8DCE6', met(), 1, 0.6, 1), bx, s.h + 0.03, bz));
      const np = flatPic(0.3, 0.07, boardTex(['OFFICER'], '#3B2A1E', '#F4EFA1', 256, 64)); np.position.set(0, s.h + 0.06, -s.d / 2 + 0.06); np.rotation.y = Math.PI; g.add(np);
      g.add(at(box(0.32, 0.08, 0.04, '#3B2A1E', wood()), 0, s.h + 0.04, -s.d / 2 + 0.07));
      files(g, -s.w / 2 + 0.25, s.h + 0.008, -0.05, r.child('files'), r.int(4, 10));
      g.add(at(box(0.22, 0.06, 0.18, r.pick([PAL.ink, PAL.white, '#8C1C1C']), { ...F, mat: 'plastic' }), s.w / 2 - 0.3, s.h + 0.04, 0.15));
      if (r.chance(0.5)) { g.add(at(cyl(0.004, 0.004, 0.3, '#C9CCD6', { ink: false }, 4), -0.35, s.h + 0.15, -0.25)); g.add(at(box(0.15, 0.1, 0.004, '#FF9933', { ink: false, mat: 'fabric' }), -0.28, s.h + 0.25, -0.25)); }
      // the high-back chair with the white towel over it
      const ch = new THREE.Group(), cc = r.pick(['#5A2A2A', '#2A2A3A', '#3A4A3A']);
      ch.add(at(box(0.56, 0.1, 0.54, cc, fab), 0, 0.48, 0)); ch.add(at(box(0.56, 0.8, 0.1, cc, fab), 0, 0.95, -0.24));
      for (const x of [-1, 1]) ch.add(at(box(0.06, 0.2, 0.46, cc, fab), x * 0.3, 0.62, 0));
      ch.add(at(cyl(0.03, 0.03, 0.4, PAL.ink, met(), 8), 0, 0.22, 0)); ch.add(at(cyl(0.3, 0.3, 0.03, PAL.ink, met(), 5), 0, 0.03, 0));
      ch.add(at(box(0.5, 0.55, 0.12, PAL.white, { ...fab, ink: 0.004 }), 0, 1.06, -0.24));                   // the towel
      ch.rotation.y = Math.PI; ch.position.set(0, 0, s.d / 2 + 0.3); g.add(ch);
      return g;
    },
  },
  steel_chair: {
    size: { w: 0.46, d: 0.48, h: [0.84, 0.9] }, place: 'free', clear: 0.3,
    use: () => [{ kind: 'sit', x: 0, z: 0.05, face: 0 }],
    make(r, s, c) { return steelChair(r, s, r.pick(['#5A3A2A', '#2F4A3A', '#3A3A50', '#7A2E2E']), r.chance(0.6)); },
  },
  almirah: {
    size: { w: [0.9, 0.92], d: [0.46, 0.5], h: [1.95, 1.98] }, place: 'wall', clear: 0.7, tall: true,
    make(r, s, c) {
      const g = almirah(r, s, c);
      if (r.chance(0.6)) files(g, r.jitter(0.15), Math.min(s.h, 1.95) + 0.03, 0, r.child('top'), r.int(4, 10), 0.36, 0.3);   // files stacked on top
      return g;
    },
  },
  records_rack: {
    size: { w: [0.9, 1.2], d: [0.38, 0.45], h: [2.0, 2.15] }, place: 'wall', clear: 0.75, tall: true,
    use: s => [{ kind: 'work', x: 0, z: s.d / 2 + 0.4, face: Math.PI, h: 1.2, staffOnly: true, label: 'look out a file' }],
    make(r, s, c) {
      const g = new THREE.Group();
      angleRack(g, s, 5, (i, y) => {
        let x = -s.w / 2 + 0.04;
        while (x < s.w / 2 - 0.12) {
          if (r.chance(0.12)) { x += r.range(0.08, 0.2); continue; }
          if (r.chance(0.45)) { const bw = r.range(0.25, 0.38), bh = r.range(0.14, 0.28); g.add(at(basta(r, bw, bh, s.d - 0.06), x + bw / 2, y + bh / 2, 0, r.jitter(0.06))); x += bw + 0.02; }
          else { const top = files(g, x + 0.17, y, 0, r, r.int(4, 12), 0.32, s.d - 0.08); x += 0.36; void top; }
        }
      });
      return g;
    },
  },
  store_rack: {
    size: { w: [0.9, 1.5], d: [0.4, 0.5], h: [1.8, 2.1] }, place: 'wall', clear: 0.7, tall: true,
    make(r, s, c) {
      const g = new THREE.Group();
      angleRack(g, s, 4, (i, y) => {
        let x = -s.w / 2 + 0.04;
        while (x < s.w / 2 - 0.15) {
          const k = r.pick(['carton', 'carton', 'tins', 'gap']), bw = r.range(0.22, 0.42);
          if (k === 'carton') { const bh = r.range(0.18, 0.36); g.add(at(box(bw, bh, s.d - 0.08, r.pick(['#C8A26A', '#B8915A', '#D9B57A']), { ...F, mat: 'paper' }), x + bw / 2, y + bh / 2, 0)); }
          if (k === 'tins') for (let j = 0; j < 3; j++) g.add(at(cyl(0.05, 0.05, 0.14, r.pick(['#C9CCD6', PAL.red, '#E8C66A']), met(), 10), x + 0.06 + j * 0.11, y + 0.07, 0));
          x += bw + 0.03;
        }
      });
      return g;
    },
  },
  // ------------------------------------------------------------------ waiting room
  bench_steel: {
    size: { w: [1.5, 1.8], d: 0.5, h: 0.8 }, place: 'wall', clear: 0.6,
    use: s => [-1, 0, 1].map(k => ({ kind: 'sit', x: k * s.w / 3, z: 0.05, face: 0 })),
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick([STEEL, '#4F7A9A', '#3A6A5A', '#C9CCD6']), frame = '#2F2F35';
      g.add(at(box(s.w, 0.03, s.d - 0.08, col, met('x')), 0, 0.44, 0.02));
      { const b = at(box(s.w, 0.32, 0.03, col, met('x')), 0, 0.64, -s.d / 2 + 0.06); b.rotation.x = -0.12; g.add(b); }
      for (const x of [-1, 0, 1]) { g.add(at(box(0.04, 0.44, 0.04, frame, met()), x * (s.w / 2 - 0.06), 0.22, 0.12)); g.add(at(box(0.04, 0.8, 0.04, frame, met()), x * (s.w / 2 - 0.06), 0.4, -s.d / 2 + 0.05)); }
      for (let k = 0; k < Math.floor(s.w / 0.06); k++) g.add(at(box(0.02, 0.002, s.d - 0.14, '#2A2A30', { ink: false, mat: 'steel' }), -s.w / 2 + 0.05 + k * 0.06, 0.456, 0.02));   // the perforation rows
      return g;
    },
  },
  // step 16: the street phone the agents put up where a ward's people call ahead and keep up with ties far off
  // step 16: a table radio (valve-era box set): a wooden case, a cloth speaker grille, a dial window, two knobs
  radio_set: {
    size: { w: [0.34, 0.42], d: [0.16, 0.2], h: [0.22, 0.27] }, place: 'free', clear: 0.2,
    use: s => [{ kind: 'radio', x: 0, z: s.d / 2 + 0.55, face: Math.PI, h: 0.7, label: 'turn on the radio', say: '' }],
    make(r, s, c) {
      const g = new THREE.Group(), wood = r.pick(['#6B3F22', '#7A4A2A', '#3E2A1C', '#8C5A33']), hw = s.w / 2, hd = s.d / 2;
      g.add(at(box(s.w, s.h, s.d, wood, { mat: 'wood', ink: 0.004 }), 0, s.h / 2, 0));
      g.add(at(box(s.w * 0.5, s.h * 0.62, 0.008, r.pick(['#D9C9A3', '#C8B48A', '#B9A57E']), { mat: 'fabric', ink: 0.002 }), -hw + s.w * 0.3, s.h * 0.5, hd + 0.004));   // the speaker cloth
      for (let k = 0; k < 4; k++) g.add(at(box(s.w * 0.5, 0.006, 0.006, wood, { ink: 0.001 }), -hw + s.w * 0.3, s.h * (0.28 + k * 0.15), hd + 0.01));   // the grille bars
      g.add(at(box(s.w * 0.3, s.h * 0.22, 0.008, '#E8DDB8', { ink: 0.002 }), hw - s.w * 0.2, s.h * 0.66, hd + 0.004));   // the dial window
      g.add(at(box(0.004, s.h * 0.18, 0.01, '#B3262E', {}), hw - s.w * 0.24, s.h * 0.66, hd + 0.01));                          // the needle
      for (const x of [-0.06, 0.06]) { const k = cyl(0.022, 0.022, 0.02, '#2A2420', { ink: 0.002 }); k.rotation.x = Math.PI / 2; g.add(at(k, hw - s.w * 0.2 + x, s.h * 0.26, hd + 0.01)); }
      for (const x of [-1, 1]) g.add(at(box(0.03, 0.02, s.d - 0.02, '#2A2420', {}), x * (hw - 0.04), 0.01, 0));            // the feet
      return g;
    },
  },
  phone_booth: {
    size: { w: [0.9, 1.0], d: [0.9, 1.0], h: [2.2, 2.35] }, place: 'free', clear: 1.0, tall: true,
    use: s => [{ kind: 'call', x: 0, z: -s.d / 2 + 0.42, face: Math.PI, h: 1.3, label: 'make a call', say: '' }],
    make(r, s, c) {
      const g = new THREE.Group(), frame = r.pick(['#B3262E', '#1F5A8A', '#2F6A4A', '#E2B33C']), m = paint('y'), hw = s.w / 2, hd = s.d / 2, top = s.h - 0.22;
      g.add(at(box(s.w + 0.08, 0.06, s.d + 0.08, '#8A8A86', { ink: 0.004, mat: 'concrete' }), 0, 0.03, 0));          // the plinth
      for (const x of [-1, 1]) for (const z of [-1, 1]) g.add(at(box(0.06, top, 0.06, frame, m), x * (hw - 0.03), 0.06 + top / 2, z * (hd - 0.03)));
      g.add(at(box(s.w, top - 0.1, 0.03, frame, m), 0, 0.06 + (top - 0.1) / 2, -hd + 0.03));                     // the back panel the phone hangs on
      for (const x of [-1, 1]) {                                                                                  // the sides: a kick panel, glass above
        g.add(at(box(0.03, 0.55, s.d - 0.1, frame, m), x * (hw - 0.03), 0.06 + 0.275, 0));
        g.add(at(box(0.01, top - 0.62, s.d - 0.1, '#CFE3F7', { mat: 'glass', ink: false }), x * (hw - 0.03), 0.06 + 0.55 + (top - 0.62) / 2, 0));
        for (let k = 1; k < 3; k++) g.add(at(box(0.04, 0.03, s.d - 0.1, frame, met('z')), x * (hw - 0.03), 0.06 + 0.55 + k * (top - 0.62) / 3, 0));
      }
      { const d = new THREE.Group(); d.position.set(-hw + 0.06, 0.06, hd - 0.03); d.rotation.y = -r.range(0.15, 0.6);   // the door, swung a little open
        const dw = s.w - 0.12; d.add(at(box(dw, 0.55, 0.03, frame, m), dw / 2, 0.275, 0)); d.add(at(box(dw - 0.08, top - 0.62, 0.01, '#CFE3F7', { mat: 'glass', ink: false }), dw / 2, 0.55 + (top - 0.62) / 2, 0));
        for (const x of [0.03, dw - 0.03]) d.add(at(box(0.05, top - 0.04, 0.04, frame, m), x, (top - 0.04) / 2, 0));
        d.add(at(box(dw, 0.05, 0.04, frame, m), dw / 2, top - 0.06, 0)); d.add(at(box(0.03, 0.3, 0.04, STEEL, met()), dw - 0.08, 1.0, 0.04)); g.add(d); }
      g.add(at(box(s.w + 0.16, 0.08, s.d + 0.16, frame, m), 0, 0.06 + top + 0.04, 0));                           // the roof
      for (const [z, ry] of [[hd + 0.081, 0], [-hd - 0.081, Math.PI]]) { const sg = flatPic(s.w - 0.1, 0.14, boardTex(['PHONE'], '#FBF8E8', frame, 256, 64)); sg.position.set(0, 0.06 + top + 0.16, z); sg.rotation.y = ry; g.add(sg); }
      g.add(at(box(s.w - 0.04, 0.16, 0.03, frame, m), 0, 0.06 + top + 0.16, hd + 0.06)); g.add(at(box(s.w - 0.04, 0.16, 0.03, frame, m), 0, 0.06 + top + 0.16, -hd - 0.06));
      // the phone on the back wall: its case, the handset on its hook, the keys, the coin slot; a shelf and a directory under it
      const z0 = -hd + 0.06, body = r.pick(['#2A2A2E', '#3A3A40', '#C9CCD6']);
      g.add(at(box(0.24, 0.36, 0.1, body, met()), 0, 1.35, z0 + 0.05));
      g.add(at(box(0.06, 0.22, 0.06, '#151518', { ...F, mat: 'plastic' }), -0.15, 1.38, z0 + 0.08));
      g.add(at(cyl(0.006, 0.006, 0.35, '#151518', { ink: false, mat: 'metal' }, 5), -0.15, 1.12, z0 + 0.1));        // the cord
      for (let i = 0; i < 12; i++) g.add(at(box(0.03, 0.025, 0.01, '#E8E0CC', { ink: false, mat: 'plastic' }), -0.04 + (i % 3) * 0.045, 1.42 - Math.floor(i / 3) * 0.04, z0 + 0.105));
      g.add(at(box(0.05, 0.012, 0.01, '#8A8A86', { ink: false, mat: 'metal' }), 0.08, 1.48, z0 + 0.105));
      g.add(at(box(0.5, 0.03, 0.22, frame, m), 0, 1.05, z0 + 0.11));
      g.add(at(box(0.2, 0.05, 0.15, r.pick(['#F0E6C4', '#E8D9A8']), paper), 0.1, 1.09, z0 + 0.12));
      return g;
    },
  },
  water_cooler: {
    size: { w: [0.55, 0.65], d: [0.55, 0.6], h: [1.3, 1.4] }, place: 'wall', clear: 0.7,
    use: s => [{ kind: 'wash', x: 0, z: s.d / 2 + 0.3, face: Math.PI, h: 0.95, label: 'drink some water', say: 'You drink a cup of water from the cooler.' }],
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick(['#C9CCD6', STEEL, '#DCE6EA']);
      g.add(at(box(s.w, s.h, s.d, col, met()), 0, s.h / 2, 0));
      g.add(at(box(s.w - 0.1, 0.25, 0.01, '#3A3A40', { ink: false, mat: 'metal' }), 0, 0.35, s.d / 2 + 0.003));   // the vent grille
      for (const x of [-0.12, 0.12]) g.add(at(box(0.04, 0.08, 0.06, '#E8C66A', met()), x, 0.95, s.d / 2 + 0.03));   // two brass taps
      g.add(at(box(s.w - 0.08, 0.03, 0.18, '#8A8FA0', met('x')), 0, 0.82, s.d / 2 + 0.08));                       // the drip tray
      g.add(at(cyl(0.035, 0.03, 0.09, '#C9CCD6', met(), 10), 0.12, 0.88, s.d / 2 + 0.08));                        // the chained steel cup
      const lab = flatPic(0.3, 0.1, boardTex(['DRINKING WATER'], '#1F5A8A', '#FBF8E8', 256, 84)); lab.position.set(0, 1.15, s.d / 2 + 0.004); g.add(lab);
      return g;
    },
  },
  notice_board: {
    size: { w: [0.9, 1.4], d: 0.04, h: [0.7, 0.9] }, place: 'hang', at: [1.25, 1.45], clear: 0,
    use: s => [{ kind: 'read', x: 0, z: 0.6, face: Math.PI, label: 'the notices' }],
    make(r, s, c) {
      const g = new THREE.Group(), frame = r.pick(TEAK);
      g.add(at(box(s.w + 0.06, s.h + 0.06, s.d, frame, wood()), 0, s.h / 2, 0));
      g.add(at(box(s.w, s.h, 0.01, r.pick(['#B98E5A', '#2F5A3A', '#A87A4A']), { ink: false, mat: 'fabric' }), 0, s.h / 2, s.d / 2 + 0.003));
      for (let i = 0; i < r.int(5, 11); i++) {
        const pw = r.range(0.14, 0.26), ph = r.range(0.18, 0.3), x = r.range(-s.w / 2 + pw / 2 + 0.02, s.w / 2 - pw / 2 - 0.02), y = r.range(ph / 2 + 0.03, s.h - ph / 2 - 0.03);
        const pc = r.pick([PAL.white, PAL.white, '#F4EFA1', '#FBD4D4', '#D4E8FB']);
        const p = flatPic(pw, ph, paperTex(pc)); p.position.set(x, y, s.d / 2 + 0.012 + i * 0.0006); p.rotation.z = r.jitter(0.05); g.add(p);
      }
      return g;
    },
  },
  // ------------------------------------------------------------------ toilet block
  wc_stall: {
    size: { w: [0.9, 1.0], d: [1.45, 1.6], h: 2.0 }, place: 'wall', clear: 0.9, tall: true,
    use: s => [{ kind: 'sit', x: 0, z: -s.d / 2 + 0.45, face: 0 }],
    make(r, s, c) {
      const g = new THREE.Group(), pc = r.pick(['#6F8494', '#5E8C6A', '#C9BFA6', '#8C6A4E']), m = paint('y');
      for (const x of [-1, 1]) g.add(at(box(0.04, s.h - 0.15, s.d, pc, m), x * (s.w / 2 - 0.02), (s.h - 0.15) / 2 + 0.15, 0));   // partitions, lifted off the floor
      g.add(at(box(s.w, 0.04, 0.04, pc, m), 0, s.h - 0.02, s.d / 2 - 0.02));
      const door = new THREE.Group(); door.position.set(-s.w / 2 + 0.05, 0, s.d / 2 - 0.02); door.rotation.y = -r.range(0.5, 1.2);
      door.add(at(box(s.w - 0.1, 1.75, 0.03, pc, m), (s.w - 0.1) / 2, 0.2 + 0.875, 0)); door.add(at(box(0.05, 0.03, 0.03, '#C9CCD6', met()), s.w - 0.2, 1.05, 0.03)); g.add(door);
      // the hardware that makes a board read as a door: hinges, a kick plate, the in-use dot over the handle
      for (const y of [0.45, 1.65]) door.add(at(box(0.03, 0.12, 0.045, '#C9CCD6', met()), 0.01, y, 0));
      door.add(at(box(s.w - 0.16, 0.16, 0.006, '#C9CCD6', met()), (s.w - 0.1) / 2, 0.32, 0.02));
      door.add(at(cyl(0.028, 0.028, 0.012, r.pick(['#3FAE6A', '#3FAE6A', PAL.red]), { ...F, mat: 'plastic' }, 12), s.w - 0.2, 1.18, 0.022).rotateX(Math.PI / 2));
      for (const x of [-1, 1]) g.add(at(box(0.05, s.h, 0.05, '#C9CCD6', met()), x * (s.w / 2 - 0.025), s.h / 2, s.d / 2 - 0.025));   // the posts it hangs between, down to the floor
      g.add(at(box(0.025, 0.03, 0.07, '#C9CCD6', met()), -(s.w / 2 - 0.07), 1.55, -0.2));   // a coat hook
      // a squat pan or a seat, a tap and a mug
      if (r.chance(0.6)) { g.add(at(box(0.45, 0.06, 0.65, PAL.white, { ...F, mat: 'glaze' }), 0, 0.03, -0.05)); g.add(at(box(0.25, 0.01, 0.4, '#CFE3F7', { ink: false, mat: 'glaze' }), 0, 0.062, -0.05)); for (const x of [-0.17, 0.17]) g.add(at(box(0.11, 0.02, 0.25, PAL.white, { ...F, mat: 'glaze' }), x, 0.07, 0.15)); }
      else { g.add(at(cyl(0.14, 0.12, 0.38, PAL.white, { ...F, mat: 'glaze' }, 16), 0, 0.19, -s.d / 2 + 0.4)); g.add(at(ball(0.2, PAL.white, { ...F, mat: 'glaze' }, 1, 0.3, 1.3), 0, 0.4, -s.d / 2 + 0.42)); g.add(at(box(0.38, 0.36, 0.17, PAL.white, { ...F, mat: 'glaze' }), 0, 0.6, -s.d / 2 + 0.09)); }
      g.add(at(box(0.03, 0.03, 0.1, '#C9CCD6', met('z')), s.w / 2 - 0.15, 0.6, -s.d / 2 + 0.05));
      g.add(at(cyl(0.06, 0.05, 0.12, r.pick([PAL.red, '#3FC1B0', '#2E3BDB']), { ...F, mat: 'plastic' }, 10), s.w / 2 - 0.15, 0.06, -s.d / 2 + 0.12));
      return g;
    },
  },
  // ------------------------------------------------------------------ store
  cartons: {
    size: { w: [0.5, 1.0], d: [0.4, 0.6], h: [0.4, 1.0] }, place: 'wall', clear: 0.3,
    make(r, s, c) {
      const g = new THREE.Group(); let y = 0;
      while (y < s.h - 0.15) { const bh = r.range(0.2, 0.35), bw = s.w * r.range(0.8, 1); g.add(at(box(bw, bh, s.d * r.range(0.85, 1), r.pick(['#C8A26A', '#B8915A', '#D9B57A']), { ...F, mat: 'paper' }), r.jitter(0.04), y + bh / 2, 0, r.jitter(0.08))); y += bh; }
      return g;
    },
  },
  sacks: {
    size: { w: [0.8, 1.1], d: [0.55, 0.7], h: [0.4, 0.7] }, place: 'wall', clear: 0.3,
    make(r, s, c) {
      const g = new THREE.Group(), n = Math.max(1, Math.round(s.h / 0.22));
      for (let i = 0; i < n; i++) for (const x of [-1, 1]) g.add(at(ball(0.3, r.pick(['#D9C48E', '#C9B27A', '#E8D9A8']), { ...F, mat: 'fabric' }, s.w / 2 / 0.6 * 0.95, 0.42, s.d / 0.6 * 0.9), x * s.w / 4, 0.12 + i * 0.22, 0));
      return g;
    },
  },
};
Object.assign(FURN, FURN_PUBLIC);
