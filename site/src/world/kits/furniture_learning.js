// Room pack P2, learning (research/open-world/objects/pack-p2-learning.md): the furniture of the town's schools,
// labs, workshops, library and creche. Same contract as furniture.js; importing this file adds the pieces to FURN.
// Sizes and their references are in the card, sections 1 and 16:
//   desk_bench     a two-seat desk with its bench fixed behind it: top 0.7 m (toward -z, the board), bench 0.42 m
//   blackboard     2.4-3.6 x 1.2, chalk on it, a chalk ledge; read
//   teacher_table  the teacher's table and chair (the teacher sits at -z, facing the class at +z)
//   staff_table    a long table with chairs both sides (pad: the chairs are inside its footprint)
//   lab_bench      a black-topped island bench, a sink at one end, gas taps, a reagent shelf, stools both sides
//   demo_table     the lab's front table with a sink; the teacher works at -z
//   glass_cupboard a glass-fronted cupboard of jars and flasks
//   workbench      a heavy bench with 1-2 vices and tools
//   lathe, drill_press  the workshop's machines
//   tool_board     a pegboard of tools, hung
//   reading_table  a library table, chairs both sides (pad), papers and magazines
//   paper_stand    a slanted newspaper stand: read
//   issue_desk     the librarian's desk; the librarian's place is inside its footprint, behind it
//   book_stack     a double-sided library stack, 0.5 deep, 2.0 high: read on both faces
//   cot            an infant's cot; watch
//   toy_shelf, small_chair, low_table, play_mat, chart
import * as THREE from 'three';
import { box, cyl, ball, at, flatPic, canvasTex } from '../parts.js';
import { PAL } from '../../textures.js';
import { FURN, STEEL, legs } from './furniture.js';
import { F, met, wood, paint, paper, fab, TEAK, LAMINATE, FILE, boardTex, files, steelChair } from './furniture_public.js';

const BOOK = ['#7A2E2E', '#2E4A6A', '#3A5A3A', '#8C6A3A', '#5A3A5A', '#9E8A5A', '#2F3A44', '#A0683F', '#6A2A1E'];
const BRIGHT = ['#E0483A', '#F2B134', '#3E8ED0', '#4CAF6A', '#E86A9A', '#8E5AC8'];
const glass = { mat: 'glass', ink: false };

// chalk on a board: a lesson in a few lines (cached per text)
const BOARD = new Map();
function chalkTex(lines, bg) {
  const k = lines.join('|') + bg; if (BOARD.has(k)) return BOARD.get(k);
  const w = 512, h = 192, t = canvasTex(w, h, g => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,0.08)'; for (let i = 0; i < 40; i++) g.fillRect((i * 97) % w, (i * 53) % h, 60, 8);   // old wiping
    g.fillStyle = '#F4F1E6'; g.textBaseline = 'top';
    lines.forEach((s, i) => { g.font = `${i ? 24 : 30}px sans-serif`; g.fillText(s, 24, 18 + i * 40); });
  }, false);
  BOARD.set(k, t); return t;
}
const LESSONS = [
  ['Date: 7-12', 'Ch. 4  Photosynthesis', 'CO2 + H2O  ->  glucose + O2', 'H.W.  Q 1-5'],
  ['गणित', '(a + b)² = a² + 2ab + b²', '12 x 12 = 144', 'Ex. 3.2'],
  ['English  -  Lesson 6', 'The Necklace', 'Answer in 50 words', 'Silence!'],
  ['History', '1857  The First War', 'of Independence', 'Map work: p. 41'],
  ['Hindi  व्याकरण', 'संज्ञा  सर्वनाम  क्रिया', 'H.W. पाठ 5'],
  ['Physics', 'v = u + at', 's = ut + ½at²', 'Lab on Friday'],
];
// a chart: a title band and a grid of coloured squares (the alphabet, a map, the body)
const CHARTS = new Map();
function chartTex(title, seed) {
  const k = title + seed; if (CHARTS.has(k)) return CHARTS.get(k);
  const w = 192, h = 256, t = canvasTex(w, h, g => {
    g.fillStyle = '#FBF8E8'; g.fillRect(0, 0, w, h); g.fillStyle = BRIGHT[seed % BRIGHT.length]; g.fillRect(0, 0, w, 44);
    g.fillStyle = '#FFFFFF'; g.font = 'bold 22px sans-serif'; g.textAlign = 'center'; g.fillText(title, w / 2, 30);
    for (let i = 0; i < 12; i++) { g.fillStyle = BRIGHT[(i + seed) % BRIGHT.length]; g.fillRect(14 + (i % 3) * 58, 58 + Math.floor(i / 3) * 48, 48, 38); }
  }, false);
  CHARTS.set(k, t); return t;
}
// a run of books on a shelf from x0 to x1 at height y, depth z (a few blocks, not a mesh a book)
function books(g, r, x0, x1, y, z, deep, hmax = 0.3, run = [0.12, 0.34]) {
  let x = x0 + 0.01;
  while (x < x1 - 0.06) {
    const w = Math.min(x1 - x - 0.01, r.range(...run)), h = r.range(hmax * 0.65, hmax);
    if (r.chance(0.12)) { x += w * 0.5; continue; }                                   // a gap where books are out
    g.add(at(box(w, h, deep * r.range(0.8, 0.95), r.pick(BOOK), { ...F, mat: 'paper' }), x + w / 2, y + h / 2, z));
    x += w + 0.005;
  }
}
// a plain wooden chair (school / library)
function woodChair(r, col) {
  const g = new THREE.Group();
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(at(box(0.035, z < 0 ? 0.86 : 0.44, 0.035, col, wood('y')), x * 0.19, z < 0 ? 0.43 : 0.22, z * 0.19));
  g.add(at(box(0.42, 0.03, 0.42, col, wood()), 0, 0.45, 0));
  g.add(at(box(0.4, 0.12, 0.02, col, wood()), 0, 0.76, -0.19));
  return g;
}
// a stool (lab / workshop)
function stool(col, h = 0.62) {
  const g = new THREE.Group();
  g.add(at(cyl(0.16, 0.16, 0.035, col, { ...F, mat: 'wood' }, 12), 0, h, 0));
  for (const a of [0.6, 2.2, 3.8, 5.4]) g.add(at(cyl(0.012, 0.016, h, STEEL, { ink: false, mat: 'metal' }, 5), Math.cos(a) * 0.11, h / 2, Math.sin(a) * 0.11));
  return g;
}
// chairs both sides of a table (pad = the chair depth past the top), n a side
function chairsRound(g, r, s, mk) {
  const n = Math.max(1, Math.floor(s.w / 0.62)), pos = [];
  for (const side of [-1, 1]) for (let i = 0; i < n; i++) {
    const x = -s.w / 2 + s.w * (i + 0.5) / n, ch = mk(r.child('c' + side + i));
    ch.rotation.y = side > 0 ? Math.PI : 0; ch.position.set(x + r.jitter(0.04), 0, side * (s.d / 2 + 0.16 + r.range(0, 0.08))); g.add(ch);
    pos.push([x, side]);
  }
  return pos;
}
const seatsRound = (s, extra = {}) => {
  const n = Math.max(1, Math.floor(s.w / 0.62)), out = [];
  for (const side of [-1, 1]) for (let i = 0; i < n; i++) out.push({ kind: 'sit', x: -s.w / 2 + s.w * (i + 0.5) / n, z: side * (s.d / 2 + 0.25), face: side > 0 ? Math.PI : 0, h: 0.45, ...extra });
  return out;
};

export const FURN_LEARNING = {
  // ------------------------------------------------------------------ classroom
  desk_bench: {
    size: { w: [1.05, 1.2], d: [0.75, 0.8], h: 0.72 }, place: 'free', clear: 0,
    // two pupils on the bench at +z, facing -z (the desk top, the board beyond)
    use: s => [-1, 1].map(k => ({ kind: 'sit', x: k * s.w / 4, z: s.d / 2 - 0.14, face: Math.PI, h: 0.42, label: 'sit at the desk' })),
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick([...TEAK, '#6A4A30', '#5A6A4A']), frame = r.pick(['#2F2F35', '#3A4A3A', col]);
      const tz = -s.d / 2 + 0.21;
      { const t = at(box(s.w, 0.03, 0.42, col, wood()), 0, s.h, tz); t.rotation.x = 0.08; g.add(t); }              // the sloped top
      g.add(at(box(s.w, 0.03, 0.12, col, wood()), 0, s.h + 0.01, -s.d / 2 + 0.03));                            // the pen ledge
      g.add(at(box(s.w - 0.06, 0.02, 0.34, col, wood()), 0, s.h - 0.16, tz));                                    // the book shelf under it
      g.add(at(box(s.w - 0.04, 0.16, 0.02, col, wood()), 0, s.h - 0.09, -s.d / 2 + 0.02));                      // the front panel
      g.add(at(box(s.w, 0.035, 0.26, col, wood()), 0, 0.42, s.d / 2 - 0.13));                                     // the bench
      for (const x of [-1, 1]) {
        g.add(at(box(0.04, s.h, 0.04, frame, frame === col ? wood('y') : met()), x * (s.w / 2 - 0.04), s.h / 2, tz));
        g.add(at(box(0.04, 0.42, 0.04, frame, frame === col ? wood('y') : met()), x * (s.w / 2 - 0.04), 0.21, s.d / 2 - 0.13));
        g.add(at(box(0.03, 0.03, s.d - 0.2, frame, met('z')), x * (s.w / 2 - 0.04), 0.1, 0));                 // the runner tying them
      }
      if (r.chance(0.6)) g.add(at(box(0.012, 0.001, 0.08, '#3A2A1E', { ink: false }), r.jitter(s.w * 0.3), s.h + 0.02, tz + r.jitter(0.1), r.jitter(1)));   // initials cut in the top
      if (r.chance(0.5)) g.add(at(box(0.2, 0.03, 0.26, r.pick(BRIGHT), paper), r.jitter(0.3), s.h + 0.025, tz, r.jitter(0.3)));   // a notebook
      if (r.chance(0.35)) g.add(at(box(0.3, 0.22, 0.1, r.pick(['#2E4A6A', '#7A2E2E', '#3A5A3A']), fab), r.jitter(0.3), 0.53, s.d / 2 - 0.12));   // a school bag left on the bench
      return g;
    },
  },
  blackboard: {
    size: { w: [2.4, 3.6], d: 0.05, h: 1.2 }, place: 'hang', at: [0.85, 1.0], spanH: 2.3, hangCentre: true,
    use: s => [{ kind: 'read', x: 0, z: s.d / 2 + 1.1, face: Math.PI, h: 1.4, label: 'read the blackboard' }],
    make(r, s, c) {
      const g = new THREE.Group(), bg = r.pick(['#1F2A24', '#22302A', '#1E1E22', '#2A3A30']), frame = r.pick(TEAK);
      g.add(at(box(s.w + 0.08, s.h + 0.08, 0.03, frame, wood()), 0, 0, -0.01));
      const pic = flatPic(s.w, s.h, chalkTex(r.pick(LESSONS), bg)); pic.position.set(0, 0, 0.012); g.add(pic);
      g.add(at(box(s.w, 0.03, 0.08, frame, wood()), 0, -s.h / 2 - 0.03, 0.04));                                 // the chalk ledge
      for (let i = 0; i < r.int(2, 5); i++) g.add(at(box(0.06, 0.012, 0.012, r.pick(['#FBF8E8', '#F2D7D9', '#FBF8E8', '#F4EFA1']), { ink: false, mat: 'paper' }), r.jitter(s.w * 0.4), -s.h / 2 - 0.008, 0.05, r.jitter(1)));
      g.add(at(box(0.12, 0.05, 0.05, '#5A4A3A', fab), s.w / 2 - 0.2, -s.h / 2 - 0.0, 0.05));                    // the duster
      return g;
    },
  },
  teacher_table: {
    size: { w: [1.1, 1.4], d: [0.6, 0.7], h: 0.76 }, place: 'free', clear: 0,
    use: s => [{ kind: 'work', x: 0, z: -s.d / 2 - 0.35, face: 0, h: s.h, staffOnly: true, label: 'teach' }],
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick(TEAK);
      g.add(at(box(s.w, 0.04, s.d, col, wood()), 0, s.h - 0.02, 0)); legs(g, s.w, s.d, s.h - 0.04, col, r);
      g.add(at(box(s.w - 0.1, 0.4, 0.02, col, wood()), 0, s.h - 0.24, s.d / 2 - 0.03));                          // the front panel, to the class
      files(g, -s.w / 2 + 0.25, s.h, 0, r.child('reg'), r.int(2, 5), 0.3, 0.22);                                   // the registers
      g.add(at(box(0.14, 0.06, 0.08, '#E8E0CC', { ...F, mat: 'paper' }), s.w / 2 - 0.2, s.h + 0.03, 0.1));        // the chalk box
      { const st = at(cyl(0.008, 0.008, 0.8, '#8C6A3A', wood('y'), 5), 0.1, s.h + 0.012, -0.1); st.rotation.z = Math.PI / 2; g.add(st); }   // the stick
      const ch = woodChair(r.child('ch'), col); ch.position.set(0, 0, -s.d / 2 - 0.3); g.add(ch);
      return g;
    },
  },
  // ------------------------------------------------------------------ staff room
  staff_table: {
    size: { w: [1.8, 3.0], d: [0.9, 1.0], h: 0.76 }, place: 'free', clear: 0, pad: 0.5,
    use: s => [...seatsRound(s), { kind: 'work', x: -s.w / 4, z: s.d / 2 + 0.25, face: Math.PI, h: s.h, staffOnly: true, label: 'mark the copies' }, { kind: 'work', x: s.w / 4, z: -s.d / 2 - 0.25, face: 0, h: s.h, staffOnly: true, label: 'mark the copies' }],
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick([...TEAK, ...LAMINATE]);
      g.add(at(box(s.w, 0.04, s.d, col, wood()), 0, s.h - 0.02, 0)); legs(g, s.w, s.d, s.h - 0.04, col, r);
      g.add(at(box(s.w - 0.2, 0.004, s.d - 0.2, r.pick(['#2F5A3A', '#3A3A5A', '#5A2A2A']), { ink: false, mat: 'fabric' }), 0, s.h + 0.002, 0));   // the baize
      const cc = r.pick([STEEL, '#4F7A9A', '#3A3A40']);
      chairsRound(g, r.child('chairs'), s, cr => steelChair(cr, { w: 0.46, d: 0.48, h: 0.86 }, cc, false));
      for (let i = 0; i < r.int(2, 5); i++) files(g, r.jitter(s.w * 0.4), s.h, r.jitter(s.d * 0.25), r.child('cp' + i), r.int(3, 9), 0.24, 0.32);   // piles of copies
      for (let i = 0; i < r.int(1, 4); i++) { const x = r.jitter(s.w * 0.4), z = r.jitter(s.d * 0.3); g.add(at(cyl(0.035, 0.03, 0.06, '#FBF8E8', { ...F, mat: 'plastic' }, 10), x, s.h + 0.03, z)); }   // tea cups
      return g;
    },
  },
  // ------------------------------------------------------------------ lab
  lab_bench: {
    size: { w: [2.4, 3.6], d: [0.75, 0.8], h: 0.9 }, place: 'free', clear: 0, pad: 0.45,
    // places along both sides (a pair of pupils each), the sink at the +x end
    use: s => {
      const n = Math.max(1, Math.floor((s.w - 0.6) / 0.9)), out = [];
      for (const side of [-1, 1]) for (let i = 0; i < n; i++) out.push({ kind: 'work', x: -s.w / 2 + (s.w - 0.6) * (i + 0.5) / n, z: side * (s.d / 2 + 0.3), face: side > 0 ? Math.PI : 0, h: s.h, label: 'do the experiment' });
      out.push({ kind: 'wash', x: s.w / 2 - 0.3, z: s.d / 2 + 0.3, face: Math.PI, h: s.h, label: 'wash the flasks' });
      return out;
    },
    make(r, s, c) {
      const g = new THREE.Group(), body = r.pick([...TEAK, '#5E7C6A', '#8E857A']), top = r.pick(['#1E1E22', '#2A2A30', '#2F3A44']);
      g.add(at(box(s.w, s.h - 0.04, s.d - 0.08, body, body === '#5E7C6A' ? paint('x') : wood()), 0, (s.h - 0.04) / 2, 0));
      g.add(at(box(s.w + 0.04, 0.04, s.d, top, { ...F, mat: 'stone' }), 0, s.h - 0.02, 0));
      for (let i = 0; i < Math.floor(s.w / 0.6); i++) for (const z of [-1, 1]) g.add(at(box(0.02, s.h * 0.6, 0.002, PAL.ink, { ink: false, mat: 'wood' }), -s.w / 2 + 0.6 * (i + 1), s.h * 0.45, z * (s.d / 2 - 0.039)));   // cupboard doors
      // the sink and its swan-neck tap
      const sx = s.w / 2 - 0.3;
      g.add(at(box(0.42, 0.02, 0.36, '#E8EEF0', { ...F, mat: 'glaze' }), sx, s.h + 0.002, 0));
      g.add(at(box(0.34, 0.01, 0.28, '#9FB0B8', { ink: false, mat: 'glaze' }), sx, s.h + 0.012, 0));
      g.add(at(cyl(0.012, 0.012, 0.32, STEEL, { ink: false, mat: 'metal' }, 6), sx, s.h + 0.16, -0.17));
      { const n = at(cyl(0.01, 0.01, 0.14, STEEL, { ink: false, mat: 'metal' }, 6), sx, s.h + 0.32, -0.11); n.rotation.x = Math.PI / 2; g.add(n); }
      // the reagent shelf down the middle, gas taps along it
      g.add(at(box(s.w - 0.8, 0.02, 0.2, body, wood()), -0.3, s.h + 0.42, 0));
      for (const x of [-1, 1]) g.add(at(box(0.03, 0.42, 0.03, STEEL, met()), -0.3 + x * (s.w / 2 - 0.45), s.h + 0.21, 0));
      for (let i = 0; i < Math.floor((s.w - 0.8) / 0.12); i++) if (r.chance(0.7)) {
        const x = -0.3 - (s.w - 0.8) / 2 + 0.06 + i * 0.12, h = r.range(0.1, 0.18);
        g.add(at(cyl(0.03, 0.03, h, r.pick(['#C9E0D8', '#8C5A3C', '#E8EEF0', '#3A6A9A', '#D9C48E']), r.chance(0.5) ? glass : { ...F, mat: 'glass' }, 8), x, s.h + 0.43 + h / 2, 0));
      }
      for (let i = 0; i < Math.floor(s.w / 0.9); i++) for (const z of [-1, 1]) g.add(at(box(0.04, 0.06, 0.04, '#C8A040', met()), -s.w / 2 + 0.45 + i * 0.9, s.h + 0.03, z * 0.14));   // gas taps
      for (let i = 0; i < r.int(1, 4); i++) { const x = r.jitter(s.w * 0.35), z = r.pick([-1, 1]) * r.range(0.2, 0.3); g.add(at(cyl(0.02, 0.05, 0.12, '#E8EEF0', glass, 8), x, s.h + 0.06, z)); }   // a flask
      // the stools, pushed in
      const sc = r.pick(TEAK), n = Math.max(1, Math.floor((s.w - 0.6) / 0.9));
      for (const side of [-1, 1]) for (let i = 0; i < n; i++) { const st = stool(sc); st.position.set(-s.w / 2 + (s.w - 0.6) * (i + 0.5) / n + r.jitter(0.08), 0, side * (s.d / 2 + 0.2 + r.range(0, 0.1))); g.add(st); }
      return g;
    },
  },
  demo_table: {
    size: { w: [1.8, 2.4], d: [0.75, 0.8], h: 0.9 }, place: 'free', clear: 0,
    use: s => [{ kind: 'work', x: -0.2, z: -s.d / 2 - 0.35, face: 0, h: s.h, staffOnly: true, label: 'show the experiment' }, { kind: 'wash', x: s.w / 2 - 0.3, z: -s.d / 2 - 0.35, face: 0, h: s.h }],
    make(r, s, c) {
      const g = new THREE.Group(), body = r.pick(TEAK), top = '#1E1E22';
      g.add(at(box(s.w, s.h - 0.04, s.d - 0.06, body, wood()), 0, (s.h - 0.04) / 2, 0));
      g.add(at(box(s.w + 0.04, 0.04, s.d, top, { ...F, mat: 'stone' }), 0, s.h - 0.02, 0));
      g.add(at(box(0.4, 0.02, 0.34, '#E8EEF0', { ...F, mat: 'glaze' }), s.w / 2 - 0.3, s.h + 0.002, 0));
      g.add(at(cyl(0.012, 0.012, 0.3, STEEL, { ink: false, mat: 'metal' }, 6), s.w / 2 - 0.3, s.h + 0.15, -0.16));
      // a retort stand and a burner
      g.add(at(box(0.16, 0.015, 0.1, PAL.ink, met()), -0.3, s.h + 0.008, 0)); g.add(at(cyl(0.006, 0.006, 0.5, STEEL, { ink: false, mat: 'metal' }, 5), -0.36, s.h + 0.25, 0));
      g.add(at(cyl(0.035, 0.045, 0.1, '#2A6A8A', glass, 10), -0.25, s.h + 0.3, 0));
      g.add(at(cyl(0.02, 0.03, 0.12, '#8C8C88', met(), 8), -0.25, s.h + 0.06, 0));
      return g;
    },
  },
  glass_cupboard: {
    size: { w: [0.9, 1.2], d: [0.38, 0.42], h: [1.8, 1.95] }, place: 'wall', clear: 0.6, tall: true,
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick([...TEAK, '#5E7C6A', '#C9CCD6']), sh = 4;
      const mat = col.startsWith('#C') ? met() : col === '#5E7C6A' ? paint() : wood('y');
      g.add(at(box(s.w, s.h, 0.02, col, mat), 0, s.h / 2, -s.d / 2 + 0.01));
      for (const x of [-1, 1]) g.add(at(box(0.03, s.h, s.d, col, mat), x * (s.w / 2 - 0.015), s.h / 2, 0));
      g.add(at(box(s.w, 0.03, s.d, col, mat), 0, s.h - 0.015, 0)); g.add(at(box(s.w, 0.1, s.d, col, mat), 0, 0.05, 0));
      for (let i = 0; i < sh; i++) {
        const y = 0.12 + i * (s.h - 0.2) / sh;
        g.add(at(box(s.w - 0.06, 0.012, s.d - 0.04, '#DCE6EA', glass), 0, y, 0));
        for (let x = -s.w / 2 + 0.1; x < s.w / 2 - 0.08; x += r.range(0.09, 0.16)) if (r.chance(0.7)) {
          const h = r.range(0.1, 0.24), jar = r.pick(['#C9E0D8', '#8C5A3C', '#E8EEF0', '#3A6A9A', '#D9C48E', '#7A9A3A']);
          g.add(at(cyl(0.035, 0.035, h, jar, r.chance(0.5) ? glass : { ...F, mat: 'glass' }, 8), x, y + h / 2 + 0.006, r.jitter(0.06)));
        }
      }
      g.add(at(box(s.w - 0.06, s.h - 0.16, 0.006, '#CFE3F7', glass), 0, s.h / 2 + 0.02, s.d / 2 - 0.01));        // the glass doors
      g.add(at(box(0.012, s.h - 0.16, 0.01, col, mat), 0, s.h / 2 + 0.02, s.d / 2 - 0.005));
      return g;
    },
  },
  // ------------------------------------------------------------------ workshop
  workbench: {
    size: { w: [1.8, 2.4], d: [0.75, 0.8], h: 0.85 }, place: 'wall', clear: 0.9,
    use: s => (s.w > 2.1 ? [-1, 1] : [0]).map(k => ({ kind: 'work', x: k * s.w / 4, z: s.d / 2 + 0.35, face: Math.PI, h: s.h, label: 'work at the vice' })),
    make(r, s, c) {
      const g = new THREE.Group(), top = r.pick(['#8C6A3A', '#7A5A3A', '#9E7A4A']), frame = r.pick(['#4F5A4F', '#3A3A40', '#5A6A7A']);
      g.add(at(box(s.w, 0.06, s.d, top, wood()), 0, s.h - 0.03, 0));
      for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(at(box(0.06, s.h - 0.06, 0.06, frame, met()), x * (s.w / 2 - 0.05), (s.h - 0.06) / 2, z * (s.d / 2 - 0.05)));
      g.add(at(box(s.w - 0.1, 0.03, s.d - 0.1, frame, met('x')), 0, 0.15, 0));                                  // the bottom shelf
      for (const k of (s.w > 2.1 ? [-1, 1] : [0])) {                                                              // the vices
        const x = k * s.w / 4;
        g.add(at(box(0.18, 0.12, 0.14, '#4A6A8A', met()), x, s.h + 0.06, s.d / 2 - 0.05));
        g.add(at(box(0.18, 0.1, 0.04, '#4A6A8A', met()), x, s.h + 0.05, s.d / 2 + 0.05));
        { const h = at(cyl(0.01, 0.01, 0.26, STEEL, { ink: false, mat: 'metal' }, 5), x, s.h + 0.05, s.d / 2 + 0.1); h.rotation.z = Math.PI / 2; g.add(h); }
      }
      for (let i = 0; i < r.int(2, 6); i++) g.add(at(box(r.range(0.12, 0.3), 0.025, 0.04, r.pick(['#5A5A60', '#C8402E', '#8C6A3A', STEEL]), met()), r.jitter(s.w * 0.4), s.h + 0.012, r.jitter(0.2), r.jitter(1.5)));   // tools lying about
      if (r.chance(0.6)) g.add(at(box(0.5, 0.002, 0.4, '#3A3A30', { ink: false, mat: 'concrete' }), r.jitter(0.4), s.h + 0.001, 0));   // the oil stain
      return g;
    },
  },
  lathe: {
    size: { w: [1.5, 1.9], d: [0.6, 0.65], h: 1.2 }, place: 'free', clear: 0.9,
    use: s => [{ kind: 'work', x: 0, z: s.d / 2 + 0.4, face: Math.PI, h: 1.05, label: 'turn the lathe' }],
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick(['#5E7C6A', '#4F6A7A', '#6A7A5E', '#7A7A70']);
      for (const x of [-1, 1]) g.add(at(box(0.36, 0.8, s.d - 0.1, col, paint()), x * (s.w / 2 - 0.2), 0.4, 0));    // the two cabinet legs
      g.add(at(box(s.w, 0.12, 0.3, col, paint('x')), 0, 0.86, 0));                                                // the bed
      g.add(at(box(0.42, 0.36, 0.38, col, paint()), -s.w / 2 + 0.22, 1.1, 0));                                    // the headstock
      g.add(at(box(0.2, 0.2, 0.2, col, paint()), s.w / 2 - 0.2, 1.02, 0));                                        // the tailstock
      { const ch = at(cyl(0.09, 0.09, 0.08, STEEL, met(), 14), -s.w / 2 + 0.47, 1.06, 0); ch.rotation.z = Math.PI / 2; g.add(ch); }   // the chuck
      { const w = at(cyl(0.02, 0.02, s.w * 0.5, '#C9CCD6', met(), 8), 0, 1.06, 0); w.rotation.z = Math.PI / 2; g.add(w); }   // the work
      g.add(at(box(0.24, 0.1, 0.24, col, paint()), 0, 0.97, 0.08));                                                // the carriage
      g.add(at(box(s.w * 0.8, 0.002, 0.7, '#2A2A24', { ink: false, mat: 'concrete' }), 0, 0.001, 0.4));                            // the oily floor
      return g;
    },
  },
  drill_press: {
    size: { w: [0.5, 0.55], d: [0.55, 0.6], h: [1.6, 1.75] }, place: 'free', clear: 0.8,
    use: s => [{ kind: 'work', x: 0, z: s.d / 2 + 0.35, face: Math.PI, h: 1.0, label: 'use the drill' }],
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick(['#5E7C6A', '#4F6A7A', '#8C3A2E']);
      g.add(at(box(s.w, 0.08, s.d, col, paint()), 0, 0.04, 0));
      g.add(at(cyl(0.04, 0.04, s.h - 0.1, STEEL, met(), 10), 0, s.h / 2, -s.d / 2 + 0.1));
      g.add(at(box(0.3, 0.03, 0.3, col, paint()), 0, 0.85, 0.05));
      g.add(at(box(0.24, 0.3, 0.44, col, paint()), 0, s.h - 0.25, -0.02));
      g.add(at(cyl(0.012, 0.008, 0.16, STEEL, met(), 6), 0, s.h - 0.48, 0.1));
      for (const a of [0, 2.1, 4.2]) { const h = at(cyl(0.008, 0.008, 0.22, PAL.ink, { ink: false, mat: 'metal' }, 4), 0.12, s.h - 0.3 + Math.sin(a) * 0.06, 0.02 + Math.cos(a) * 0.06); h.rotation.z = Math.PI / 2; g.add(h); }
      return g;
    },
  },
  tool_board: {
    size: { w: [1.0, 1.6], d: 0.03, h: [0.6, 0.9] }, place: 'hang', at: [1.15, 1.3], hangCentre: true,
    make(r, s, c) {
      const g = new THREE.Group();
      g.add(at(box(s.w, s.h, 0.02, r.pick(['#C9B27A', '#B8A07A', '#A9B59A']), wood()), 0, 0, 0));
      for (let x = -s.w / 2 + 0.12; x < s.w / 2 - 0.08; x += r.range(0.1, 0.2)) {
        const kind = r.int(0, 3), y = r.jitter(s.h * 0.3);
        if (kind === 0) g.add(at(box(0.03, r.range(0.18, 0.3), 0.02, r.pick(['#C8402E', '#3A5A8A', '#E8B030']), met()), x, y, 0.02));   // a screwdriver
        else if (kind === 1) g.add(at(box(0.05, 0.22, 0.015, STEEL, met()), x, y, 0.02));                                               // a spanner
        else if (kind === 2) { g.add(at(box(0.03, 0.24, 0.02, '#8C6A3A', wood('y')), x, y - 0.04, 0.02)); g.add(at(box(0.1, 0.04, 0.03, '#5A5A60', met()), x, y + 0.09, 0.025)); }   // a hammer
        else g.add(at(box(0.06, 0.18, 0.015, '#5A5A60', met()), x, y, 0.02));                                                             // pliers
      }
      return g;
    },
  },
  // ------------------------------------------------------------------ library
  reading_table: {
    size: { w: [1.8, 2.4], d: [0.9, 1.0], h: 0.76 }, place: 'free', clear: 0, pad: 0.5,
    use: s => seatsRound(s, { label: 'sit and read' }),
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick(TEAK);
      g.add(at(box(s.w, 0.05, s.d, col, wood()), 0, s.h - 0.025, 0)); legs(g, s.w, s.d, s.h - 0.05, col, r);
      chairsRound(g, r.child('chairs'), s, cr => woodChair(cr, col));
      for (let i = 0; i < r.int(1, 4); i++) g.add(at(box(r.range(0.3, 0.5), 0.01, r.range(0.25, 0.4), r.pick(['#E8E4D8', '#F0EDE4', '#DCD6C4']), paper), r.jitter(s.w * 0.35), s.h + 0.005, r.pick([-1, 1]) * s.d * 0.22, r.jitter(0.4)));   // papers left open
      for (let i = 0; i < r.int(0, 3); i++) g.add(at(box(0.16, 0.04, 0.22, r.pick(BOOK), { ...F, mat: 'paper' }), r.jitter(s.w * 0.4), s.h + 0.02, r.jitter(0.1), r.jitter(0.6)));
      return g;
    },
  },
  paper_stand: {
    size: { w: [1.0, 1.4], d: [0.45, 0.5], h: [1.1, 1.2] }, place: 'wall', clear: 0.8,
    use: s => (s.w > 1.2 ? [-1, 1] : [0]).map(k => ({ kind: 'read', x: k * s.w / 4, z: s.d / 2 + 0.35, face: Math.PI, h: 1.2, label: 'read the papers' })),
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick(TEAK);
      for (const x of [-1, 1]) g.add(at(box(0.04, s.h, s.d, col, wood('y')), x * (s.w / 2 - 0.02), s.h / 2, 0));
      for (const [y, t] of [[0.75, 0.5], [s.h - 0.12, 0.7]]) {
        const b = at(box(s.w - 0.04, 0.02, 0.4, col, wood()), 0, y, 0.02); b.rotation.x = t; g.add(b);
        for (let x = -s.w / 2 + 0.2; x < s.w / 2 - 0.1; x += 0.34) { const p = at(box(0.3, 0.008, 0.36, r.pick(['#E8E4D8', '#F0EDE4', '#DCD6C4']), paper), x, y + 0.02, 0.03); p.rotation.x = t; g.add(p); }
      }
      g.add(at(box(s.w - 0.04, 0.03, s.d, col, wood()), 0, 0.15, 0));
      return g;
    },
  },
  issue_desk: {
    // the desk stands 0.65 m off the wall (rooms_learning gives it gap and keeps the librarian's place reached);
    // the librarian sits in that gap, behind it, facing the room
    size: { w: [1.4, 1.8], d: [0.66, 0.72], h: 0.9 }, place: 'wall', clear: 0.9, gap: 0.65,
    use: s => [{ kind: 'work', x: 0, z: -s.d / 2 - 0.3, face: 0, h: s.h, staffOnly: true, label: 'issue the books' }],
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick(TEAK), dz = 0;
      g.add(at(box(s.w, s.h - 0.04, s.d - 0.04, col, wood()), 0, (s.h - 0.04) / 2, dz));
      g.add(at(box(s.w + 0.04, 0.04, s.d, col, wood()), 0, s.h - 0.02, dz));
      files(g, -s.w / 2 + 0.25, s.h, dz, r.child('reg'), r.int(2, 4), 0.32, 0.24);                                 // the issue register
      g.add(at(box(0.07, 0.04, 0.05, PAL.ink, { ...F, mat: 'wood' }), 0.1, s.h + 0.02, dz));                       // the date stamp
      g.add(at(box(0.36, 0.2, 0.3, r.pick(TEAK), wood()), s.w / 2 - 0.25, s.h + 0.1, dz));                         // the card drawers
      for (let i = 0; i < 4; i++) g.add(at(box(0.15, 0.08, 0.01, '#D9C48E', { ink: false, mat: 'wood' }), s.w / 2 - 0.33 + (i % 2) * 0.16, s.h + 0.05 + Math.floor(i / 2) * 0.1, dz + 0.155));
      books(g, r.child('ret'), -0.4, 0.4, s.h, dz - 0.15, 0.22, 0.24);                                             // the returns, waiting
      const ch = woodChair(r.child('ch'), col); ch.rotation.y = 0; ch.position.set(0, 0, -s.d / 2 - 0.3); g.add(ch);
      return g;
    },
  },
  book_stack: {
    size: { w: [1.8, 2.7], d: [0.5, 0.55], h: [1.95, 2.1] }, place: 'free', clear: 0, tall: true,
    use: s => [-1, 1].flatMap(side => [-1, 1].map(k => ({ kind: 'read', x: k * s.w / 4, z: side * (s.d / 2 + 0.35), face: side > 0 ? Math.PI : 0, h: 1.3, label: 'take down a book' }))),
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick([...TEAK, STEEL, '#5E7C6A']), mat = col === STEEL ? met() : col === '#5E7C6A' ? paint() : wood('y');
      const bays = Math.max(2, Math.round(s.w / 0.9)), sh = 6;
      for (let i = 0; i <= bays; i++) g.add(at(box(0.03, s.h, s.d, col, mat), -s.w / 2 + 0.015 + (s.w - 0.03) * i / bays, s.h / 2, 0));
      g.add(at(box(s.w, 0.02, s.d, col, mat), 0, s.h - 0.01, 0)); g.add(at(box(s.w - 0.02, s.h - 0.1, 0.015, col, mat), 0, s.h / 2, 0));   // the top, the spine
      for (let k = 0; k < sh; k++) {
        const y = 0.08 + k * (s.h - 0.12) / sh;
        g.add(at(box(s.w, 0.02, s.d, col, mat), 0, y, 0));
        for (const side of [-1, 1]) books(g, r.child('b' + k + side), -s.w / 2 + 0.03, s.w / 2 - 0.03, y + 0.01, side * s.d / 4, s.d / 2 - 0.03, Math.min(0.3, (s.h - 0.12) / sh - 0.04), [0.45, 0.95]);   // longer runs: a room holds 8 stacks (pillar 12)
      }
      const lab = flatPic(0.22, 0.08, boardTex([r.pick(['000-099', '100-199', '300-399', '500-599', '800-899', 'हिन्दी', 'FICTION', 'REF'])], '#FBF8E8', '#1F3A5A', 192, 64));
      lab.position.set(-s.w / 2 + 0.03, s.h - 0.1, 0); lab.rotation.y = -Math.PI / 2; g.add(lab);
      return g;
    },
  },
  silence_board: {
    size: { w: [0.6, 0.8], d: 0.03, h: [0.24, 0.3] }, place: 'hang', at: [2.0, 2.2], hangCentre: true,
    make(r, s, c) {
      const g = new THREE.Group(), p = flatPic(s.w, s.h, boardTex(['SILENCE', 'कृपया शांति रखें'], '#7A2E2E', '#FBF8E8', 256, 96)); p.position.set(0, 0, 0.012); g.add(p);
      g.add(at(box(s.w + 0.04, s.h + 0.04, 0.02, '#3B2A1E', wood()), 0, 0, 0));
      return g;
    },
  },
  // ------------------------------------------------------------------ creche
  cot: {
    size: { w: [1.2, 1.3], d: [0.62, 0.68], h: [0.85, 0.95] }, place: 'wall', clear: 0.6,
    // the long side along the wall, the open side to the room
    use: s => [{ kind: 'watch', x: 0, z: s.d / 2 + 0.35, face: Math.PI, h: 0.9, label: 'look in on the baby' }],
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick([PAL.white, '#E8C6A0', '#9EC8E0', '#F2D7D9', '#C8E0B0']), m = paint();
      for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(at(box(0.04, s.h, 0.04, col, m), x * (s.w / 2 - 0.02), s.h / 2, z * (s.d / 2 - 0.02)));
      g.add(at(box(s.w - 0.04, 0.1, s.d - 0.04, '#FBF8E8', fab), 0, 0.38, 0));                                       // the mattress
      g.add(at(box(s.w * 0.5, 0.04, s.d - 0.08, r.pick(BRIGHT), fab), 0.15, 0.44, 0));                               // the sheet
      for (const z of [-1, 1]) { g.add(at(box(s.w, 0.02, 0.02, col, m), 0, s.h - 0.02, z * (s.d / 2 - 0.02))); g.add(at(box(s.w, 0.02, 0.02, col, m), 0, 0.34, z * (s.d / 2 - 0.02))); }
      for (const x of [-1, 1]) g.add(at(box(0.02, s.h * 0.55, s.d, col, m), x * (s.w / 2 - 0.02), s.h * 0.62, 0));   // the head and foot boards
      for (const z of [-1, 1]) for (let i = 1; i < 12; i++) g.add(at(box(0.012, s.h - 0.38, 0.012, col, { ink: false, mat: 'paint' }), -s.w / 2 + s.w * i / 12, (s.h + 0.34) / 2, z * (s.d / 2 - 0.02)));   // the bars
      if (r.chance(0.6)) g.add(at(ball(0.07, r.pick(BRIGHT), { ...F, mat: 'plastic' }), -0.3, 0.5, r.jitter(0.1)));   // a soft toy
      return g;
    },
  },
  toy_shelf: {
    size: { w: [0.9, 1.4], d: [0.32, 0.38], h: [0.65, 0.75] }, place: 'wall', clear: 0.6,
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick(BRIGHT);
      g.add(at(box(s.w, 0.02, s.d, col, paint()), 0, s.h - 0.01, 0)); g.add(at(box(s.w, 0.02, s.d, col, paint()), 0, s.h / 2, 0)); g.add(at(box(s.w, 0.04, s.d, col, paint()), 0, 0.02, 0));
      for (const x of [-1, 1]) g.add(at(box(0.02, s.h, s.d, col, paint()), x * (s.w / 2 - 0.01), s.h / 2, 0));
      g.add(at(box(s.w, s.h, 0.01, col, paint()), 0, s.h / 2, -s.d / 2 + 0.005));
      for (const y of [0.04, s.h / 2 + 0.01, s.h]) for (let x = -s.w / 2 + 0.1; x < s.w / 2 - 0.06; x += r.range(0.12, 0.22)) if (r.chance(0.75)) {
        const k = r.int(0, 2), cc = r.pick(BRIGHT);
        if (k === 0) g.add(at(box(0.08, 0.08, 0.08, cc, { ...F, mat: 'wood' }), x, y + 0.04, r.jitter(0.06), r.jitter(0.5)));   // a block
        else if (k === 1) g.add(at(ball(0.05, cc, { ...F, mat: 'plastic' }), x, y + 0.05, r.jitter(0.06)));                     // a ball
        else g.add(at(box(0.14, 0.05, 0.08, cc, { ...F, mat: 'plastic' }), x, y + 0.025, r.jitter(0.05), r.jitter(0.6)));   // a toy car
      }
      return g;
    },
  },
  small_chair: {
    size: { w: 0.32, d: 0.32, h: 0.5 }, place: 'free', clear: 0,
    use: s => [{ kind: 'sit', x: 0, z: 0.04, face: 0, h: 0.28, label: 'sit on the little chair' }],
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick(BRIGHT), m = { ...F, mat: 'plastic' };
      g.add(at(box(s.w, 0.03, s.d, col, m), 0, 0.27, 0)); g.add(at(box(s.w, 0.2, 0.03, col, m), 0, 0.4, -s.d / 2 + 0.015));
      for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(at(box(0.03, 0.27, 0.03, col, m), x * (s.w / 2 - 0.02), 0.135, z * (s.d / 2 - 0.02)));
      return g;
    },
  },
  low_table: {
    size: { w: [0.8, 1.1], d: [0.55, 0.65], h: 0.45 }, place: 'free', clear: 0.5,
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick(BRIGHT);
      g.add(at(box(s.w, 0.03, s.d, col, paint()), 0, s.h - 0.015, 0)); legs(g, s.w, s.d, s.h - 0.03, col, r);
      for (let i = 0; i < r.int(1, 4); i++) g.add(at(box(0.08, 0.08, 0.08, r.pick(BRIGHT), { ...F, mat: 'wood' }), r.jitter(s.w * 0.35), s.h + 0.04, r.jitter(s.d * 0.3), r.jitter(0.6)));
      if (r.chance(0.6)) g.add(at(box(0.3, 0.008, 0.22, '#FBF8E8', paper), r.jitter(0.2), s.h + 0.004, r.jitter(0.1), r.jitter(0.4)));   // a drawing
      return g;
    },
  },
  play_mat: {
    size: { w: [1.4, 2.4], d: [1.0, 1.8], h: 0.01 }, place: 'free', flat: true,
    make(r, s, c) {
      const g = new THREE.Group(), n = Math.max(2, Math.round(s.w / 0.6)), m = Math.max(2, Math.round(s.d / 0.6));
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) g.add(at(box(s.w / n - 0.005, 0.012, s.d / m - 0.005, BRIGHT[(i + j * 2 + r.int(0, 5)) % BRIGHT.length], { ink: false, mat: 'fabric' }), -s.w / 2 + s.w * (i + 0.5) / n, 0.006, -s.d / 2 + s.d * (j + 0.5) / m));
      return g;
    },
  },
  chart: {
    size: { w: [0.5, 0.7], d: 0.01, h: [0.7, 0.9] }, place: 'hang', at: [1.3, 1.6], hangCentre: true,
    make(r, s, c) {
      const g = new THREE.Group(), t = r.pick(['A B C', 'क ख ग', 'INDIA', '1 2 3', 'FRUITS', 'BODY', 'PLANTS', 'SOLAR']);
      const p = flatPic(s.w, s.h, chartTex(t, r.int(0, 50))); p.position.set(0, 0, 0.006); g.add(p);
      return g;
    },
  },
};
Object.assign(FURN, FURN_LEARNING);

// shared with the later packs (P3 ...)
export { woodChair, stool, chairsRound, seatsRound, books, BRIGHT, chartTex };
