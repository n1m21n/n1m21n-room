// Room pack P4's pieces (research/open-world/objects/pack-p4-order.md); merged into FURN like P1–P3.
// Every piece: built about its own origin, +z its front (the side you use it from), the floor at y = 0.
//   cell_bars        the lock-up's barred front, wall to wall less the gate (rooms_order leaves the gate open)
//   cell_platform    the cement platform inside: lie, sit
//   sentry_post      a stool, a lathi and the register shelf: work (staff only, "keep watch")
//   judge_bench      stands 0.95 m off the wall on its dais (rooms_order gives it gap): the judge behind (staff only)
//   scales_board     the scales of justice, hung over the bench
//   witness_box, dock   the front rail is the footprint; the sides and step run back from it, where you stand: watch
//   bar_table        a lawyers' table, chairs on its -z side (inside its pad): sit
//   court_bench      a gallery bench with a back: sit
//   rifle_rack, safe, ammo_boxes   the armoury's
//   charpai          a woven cot: lie
//   key_board        hooks of keys, hung
import * as THREE from 'three';
import { box, cyl, ball, at, flatPic, canvasTex } from '../parts.js';
import { FURN, STEEL, legs } from './furniture.js';
import { F, met, wood, paint, fab, TEAK, RED_CLOTH, files, steelChair } from './furniture_public.js';
import { stool } from './furniture_learning.js';

const IRON = '#1E1E22', OLIVE = ['#4A5A3A', '#3E4E34', '#55603E'], tube = { ink: false, mat: 'metal' };
const work = (x, z, face, h, label) => ({ kind: 'work', x, z, face, h, staffOnly: true, label });
const sits = (s, z, face, pitch, label) => { const n = Math.max(1, Math.floor(s.w / pitch)); return Array.from({ length: n }, (_, i) => ({ kind: 'sit', x: -s.w / 2 + s.w * (i + 0.5) / n, z, face, h: 0.45, label })); };

// the scales of justice, drawn once per size
let scalesTex = null;
const scales = () => scalesTex ??= canvasTex(256, 256, (c, w, h) => {
  c.fillStyle = '#2A1E16'; c.fillRect(0, 0, w, h); c.strokeStyle = '#E8C64A'; c.fillStyle = '#E8C64A'; c.lineWidth = 8;
  c.beginPath(); c.moveTo(128, 40); c.lineTo(128, 210); c.moveTo(60, 70); c.lineTo(196, 70); c.moveTo(90, 220); c.lineTo(166, 220); c.stroke();
  for (const x of [60, 196]) { c.beginPath(); c.moveTo(x, 70); c.lineTo(x - 30, 140); c.moveTo(x, 70); c.lineTo(x + 30, 140); c.stroke(); c.beginPath(); c.arc(x, 140, 32, 0, Math.PI); c.fill(); }
}, false);

export const FURN_ORDER = {
  // ------------------------------------------------------------------ lock-up
  cell_bars: {
    size: { w: [2.4, 5.0], d: 0.12, h: [2.4, 2.6] }, place: 'run', clear: 0, tall: true,
    make(r, s, c) {
      const g = new THREE.Group(), n = Math.max(2, Math.round(s.w / 0.12));
      for (let i = 0; i <= n; i++) g.add(at(cyl(0.012, 0.012, s.h, IRON, tube, 5), -s.w / 2 + s.w * i / n, s.h / 2, 0));
      for (const y of [0.08, 1.1, s.h - 0.05]) g.add(at(box(s.w, 0.05, 0.06, IRON, met('x')), 0, y, 0));
      // the gate, swung open flat against the bars on the corridor side, at the gap's end
      const fl = s.flap || 1, gx = fl * (s.w / 2 - 0.45), gate = new THREE.Group();
      for (let i = 0; i <= 7; i++) gate.add(at(cyl(0.011, 0.011, 2.1, IRON, tube, 5), -0.43 + i * 0.123, 1.07, 0));
      for (const y of [0.1, 1.05, 2.1]) gate.add(at(box(0.9, 0.05, 0.05, IRON, met('x')), 0, y, 0));
      gate.add(at(box(0.12, 0.16, 0.06, '#5A5A60', met()), fl * 0.38, 1.05, 0.05));                               // the padlock, hanging open
      gate.position.set(gx, 0, 0.09); g.add(gate);
      return g;
    },
  },
  cell_platform: {
    size: { w: [1.8, 2.2], d: [0.8, 0.9], h: 0.45 }, place: 'wall', clear: 0.6,
    use: s => [{ kind: 'lie', x: 0, z: 0.1, face: 0, label: 'lie down' }, { kind: 'sit', x: s.w / 2 - 0.3, z: s.d / 2 - 0.1, face: 0, h: s.h, label: 'sit' }],
    make(r, s, c) {
      const g = new THREE.Group();
      g.add(at(box(s.w, s.h, s.d, '#9A948A', { ...F, mat: 'stone' }), 0, s.h / 2, 0));
      if (r.chance(0.7)) g.add(at(box(s.w * 0.6, 0.015, s.d * 0.8, r.pick(['#C8402E', '#3E6A9A', '#6A5A3A']), fab), r.jitter(0.2), s.h + 0.008, 0));   // the durrie
      if (r.chance(0.6)) g.add(at(cyl(0.12, 0.09, 0.26, '#A0583A', { ...F, mat: 'stone' }, 10), s.w / 2 + 0.25, 0.13, s.d / 2 - 0.2));   // the clay pot
      return g;
    },
  },
  sentry_post: {
    size: { w: [0.6, 0.7], d: [0.5, 0.55], h: 1.2 }, place: 'wall', clear: 0.8,
    use: s => [work(0, 0.1, 0, 0.5, 'keep watch')],
    make(r, s, c) {
      const g = new THREE.Group(), st = stool(STEEL, 0.48); st.position.set(0, 0, 0.1); g.add(st);
      g.add(at(box(0.5, 0.03, 0.22, r.pick(TEAK), wood()), 0, 1.15, -s.d / 2 + 0.11));                             // the register shelf
      g.add(at(box(0.32, 0.04, 0.2, '#3A5A7A', { ...F, mat: 'paper' }), 0, 1.185, -s.d / 2 + 0.11));
      { const l = at(cyl(0.015, 0.015, 1.5, '#8C6A3A', wood('y'), 6), s.w / 2 - 0.05, 0.74, -s.d / 2 + 0.06); l.rotation.z = 0.12; g.add(l); }   // the lathi
      return g;
    },
  },
  // ------------------------------------------------------------------ courtroom
  judge_bench: {
    size: { w: [2.6, 3.6], d: [0.7, 0.8], h: 1.1 }, place: 'wall', clear: 1.0, gap: 0.95,
    use: s => [work(0, -s.d / 2 - 0.45, 0, 1.0, 'hear the case')],
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick(TEAK), cloth = r.pick(RED_CLOTH), gap = 0.95;
      g.add(at(box(s.w + 0.6, 0.3, s.d + gap, col, wood()), 0, 0.15, -gap / 2));                                     // the dais (stepped onto at its ends)
      g.add(at(box(s.w, s.h - 0.3, 0.05, col, wood()), 0, 0.3 + (s.h - 0.3) / 2, s.d / 2 - 0.025));                   // the front panel
      for (const x of [-1, 1]) g.add(at(box(0.05, s.h - 0.3, s.d, col, wood()), x * (s.w / 2 - 0.025), 0.3 + (s.h - 0.3) / 2, 0));
      g.add(at(box(s.w + 0.04, 0.04, s.d + 0.04, cloth, fab), 0, s.h, 0));                                         // the red cloth top
      files(g, -s.w / 4, s.h + 0.02, 0, r.child('f'), r.int(2, 5), 0.34, 0.25);
      g.add(at(cyl(0.025, 0.03, 0.08, '#C9A43A', met(), 8), s.w / 4, s.h + 0.06, 0.1));                             // the gavel's block
      // the high-backed chair behind
      const ch = new THREE.Group(), cc = r.pick(['#5A1E1E', '#2F3A2A', '#3A2A22']);
      ch.add(at(box(0.6, 0.1, 0.55, cc, fab), 0, 0.5, 0)); ch.add(at(box(0.62, 1.1, 0.08, cc, fab), 0, 0.95, -0.25));
      legs(ch, 0.55, 0.5, 0.45, col, r, 'post'); ch.position.set(0, 0.3, -s.d / 2 - 0.45); g.add(ch);
      return g;
    },
  },
  scales_board: {
    size: { w: [0.6, 0.8], d: 0.03, h: [0.6, 0.8] }, place: 'hang', at: [2.3, 2.6], hangCentre: true,
    make(r, s, c) { const g = new THREE.Group(), p = flatPic(s.w, s.h, scales()); p.position.z = 0.016; g.add(p); g.add(at(box(s.w + 0.06, s.h + 0.06, 0.02, '#6A4A2E', wood()), 0, 0, 0)); return g; },
  },
  witness_box: {
    size: { w: [0.9, 1.0], d: 0.12, h: 1.1 }, place: 'free', clear: 0,
    use: s => [{ kind: 'watch', x: 0, z: -0.45, face: 0, h: 1.1, label: 'give evidence' }],
    make(r, s, c) { return railBox(r, s, 0.85, false); },
  },
  dock: {
    size: { w: [1.2, 1.6], d: 0.12, h: 1.15 }, place: 'free', clear: 0,
    use: s => [{ kind: 'watch', x: 0, z: -0.45, face: 0, h: 1.1, label: 'stand trial' }],
    make(r, s, c) { return railBox(r, s, 1.0, true); },
  },
  bar_table: {
    size: { w: [1.8, 2.4], d: [0.75, 0.8], h: 0.76 }, place: 'free', clear: 0, pad: 0.45,
    use: s => sits(s, -s.d / 2 - 0.3, 0, 0.75, 'argue the case'),
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick(TEAK);
      g.add(at(box(s.w, 0.04, s.d, col, wood()), 0, s.h - 0.02, 0)); legs(g, s.w, s.d, s.h - 0.04, col, r, 'post');
      g.add(at(box(s.w - 0.1, 0.005, s.d - 0.1, '#2F4A3A', fab), 0, s.h + 0.003, 0));                               // the green baize
      files(g, 0, s.h, 0, r.child('f'), r.int(2, 6), s.w * 0.4, 0.25);
      for (const u of sits(s, -s.d / 2 - 0.3, 0, 0.75)) { const ch = steelChair(r.child('c' + u.x.toFixed(1)), { w: 0.46, d: 0.46, h: 0.9 }, r.pick(TEAK), false); ch.position.set(u.x, 0, u.z - 0.02); g.add(ch); }
      return g;
    },
  },
  court_bench: {
    size: { w: [2.0, 3.2], d: 0.5, h: 0.85 }, place: 'free', clear: 0,
    use: s => sits(s, 0.05, 0, 0.55, 'sit'),
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick(TEAK);
      g.add(at(box(s.w, 0.05, 0.4, col, wood()), 0, 0.44, 0.03));
      g.add(at(box(s.w, 0.35, 0.04, col, wood()), 0, 0.68, -s.d / 2 + 0.03));
      for (const x of [-1, 0, 1]) g.add(at(box(0.05, 0.85, 0.42, col, wood()), x * (s.w / 2 - 0.05), 0.425, 0));
      return g;
    },
  },
  // ------------------------------------------------------------------ armoury and guard room
  rifle_rack: {
    size: { w: [0.9, 1.4], d: [0.32, 0.38], h: [1.5, 1.7] }, place: 'wall', clear: 0.8, tall: true,
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick(['#4A5A3A', '#5A5A60', ...TEAK]), m = col.startsWith('#8') || col.startsWith('#7') || col.startsWith('#A') ? wood() : met();
      g.add(at(box(s.w, 0.12, s.d, col, m), 0, 0.06, 0)); g.add(at(box(s.w, 0.06, 0.12, col, m), 0, 1.1, -s.d / 2 + 0.08));
      for (const x of [-1, 1]) g.add(at(box(0.04, s.h, s.d, col, m), x * (s.w / 2 - 0.02), s.h / 2, 0));
      const n = Math.floor((s.w - 0.1) / 0.12), full = r.int(Math.ceil(n / 2), n);
      for (let i = 0; i < full; i++) {
        const x = -s.w / 2 + 0.1 + i * 0.12;
        g.add(at(box(0.05, 0.42, 0.11, '#6A4A2E', wood('y')), x, 0.33, 0.02));                                     // the butt
        g.add(at(cyl(0.012, 0.012, 0.75, IRON, tube, 5), x, 0.9, -0.06));                                           // the barrel
      }
      g.add(at(box(s.w, 0.015, 0.015, STEEL, tube), 0, 1.2, -0.02));                                                // the chain
      return g;
    },
  },
  safe: {
    size: { w: [0.6, 0.9], d: [0.55, 0.65], h: [0.9, 1.4] }, place: 'wall', clear: 0.8, tall: true,
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick(['#3E5A44', '#4A4A50', '#5A3A2E']);
      g.add(at(box(s.w, s.h - 0.08, s.d, col, met()), 0, (s.h - 0.08) / 2 + 0.08, 0)); g.add(at(box(s.w - 0.1, 0.08, s.d - 0.1, IRON, met()), 0, 0.04, 0));
      g.add(at(box(s.w - 0.08, s.h - 0.2, 0.02, col, met('x')), 0, s.h / 2 + 0.04, s.d / 2 + 0.01));
      { const dial = at(cyl(0.06, 0.06, 0.03, '#C9A43A', met(), 12), 0.05, s.h * 0.62, s.d / 2 + 0.03); dial.rotation.x = Math.PI / 2; g.add(dial); }
      g.add(at(box(0.04, 0.2, 0.04, '#C9A43A', met()), s.w / 2 - 0.12, s.h * 0.5, s.d / 2 + 0.04));
      return g;
    },
  },
  ammo_boxes: {
    size: { w: [0.8, 1.2], d: [0.4, 0.45], h: [0.5, 0.8] }, place: 'wall', clear: 0.6,
    make(r, s, c) {
      const g = new THREE.Group(); let y = 0;
      while (y + 0.2 <= s.h) { const bw = r.range(0.35, 0.5); for (let x = -s.w / 2; x + bw <= s.w / 2 + 0.01; x += bw + 0.02) g.add(at(box(bw, 0.2, s.d - 0.04, r.pick(OLIVE), met('x')), x + bw / 2, y + 0.1, r.jitter(0.02))); y += 0.21; }
      return g;
    },
  },
  charpai: {
    size: { w: [0.9, 1.0], d: [1.9, 2.0], h: 0.45 }, place: 'wall', clear: 0.6,
    use: s => [{ kind: 'lie', x: 0, z: s.d / 2 - 0.35, face: 0, label: 'lie down' }],
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick(['#8C5A3C', '#6A4A2E', '#A0683F']);
      for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(at(cyl(0.035, 0.03, s.h, col, wood('y'), 8), x * (s.w / 2 - 0.04), s.h / 2, z * (s.d / 2 - 0.04)));
      for (const x of [-1, 1]) g.add(at(box(0.06, 0.06, s.d, col, wood('z')), x * (s.w / 2 - 0.04), s.h - 0.03, 0));
      for (const z of [-1, 1]) g.add(at(box(s.w, 0.06, 0.06, col, wood()), 0, s.h - 0.03, z * (s.d / 2 - 0.04)));
      g.add(at(box(s.w - 0.1, 0.02, s.d - 0.1, '#C9B27A', { ...fab, ink: 0.004 }), 0, s.h - 0.02, 0));               // the woven jute
      if (r.chance(0.6)) g.add(at(box(s.w * 0.7, 0.05, 0.5, r.pick(['#8E3A3A', '#3A5A7A', '#5E8C6A']), fab), 0, s.h + 0.02, s.d / 4));   // a folded blanket
      return g;
    },
  },
  key_board: {
    size: { w: [0.6, 0.9], d: 0.03, h: [0.5, 0.7] }, place: 'hang', at: [1.4, 1.7], hangCentre: true,
    make(r, s, c) {
      const g = new THREE.Group();
      g.add(at(box(s.w, s.h, s.d, r.pick(TEAK), wood()), 0, 0, 0));
      const rows = 3, cols = Math.floor(s.w / 0.16);
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) if (r.chance(0.7)) g.add(at(box(0.03, 0.08, 0.01, r.pick(['#C9A43A', '#B9BEC4', '#C9A43A']), met()), -s.w / 2 + 0.08 + i * 0.16, s.h / 2 - 0.15 - j * (s.h - 0.15) / rows, s.d / 2 + 0.01));
      return g;
    },
  },
};

// a box you stand in: the front rail (the footprint) and the sides and step running back from it to -back
function railBox(r, s, back, bars) {
  const g = new THREE.Group(), col = r.pick(TEAK);
  g.add(at(box(s.w, s.h, 0.06, col, wood()), 0, s.h / 2, 0));
  g.add(at(box(s.w + 0.06, 0.05, 0.12, col, wood()), 0, s.h, 0));
  for (const x of [-1, 1]) {
    g.add(at(box(0.05, s.h, back, col, wood('z')), x * (s.w / 2 - 0.025), s.h / 2, -back / 2));
    if (bars) for (let k = 1; k < 4; k++) g.add(at(cyl(0.01, 0.01, 0.35, col, tube, 5), x * (s.w / 2 - 0.025), s.h + 0.17, -back * k / 4));
  }
  g.add(at(box(s.w, 0.15, back, col, wood()), 0, 0.075, -back / 2));                                                // the step you stand on
  return g;
}
// the judge's law books: the shelf, with a place to stand and take one down
FURN_ORDER.law_shelf = { ...FURN.bookshelf, size: { w: [0.9, 1.4], d: [0.3, 0.35], h: [1.8, 2.1] },
  use: s => [{ kind: 'read', x: 0, z: s.d / 2 + 0.35, face: Math.PI, h: 1.4, label: 'take down a law book' }] };
Object.assign(FURN, FURN_ORDER);
