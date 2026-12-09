// Room pack P3's pieces (research/open-world/objects/pack-p3-care.md); merged into FURN like P1 and P2.
// Every piece: built about its own origin, +z its front (the side you use it from), the floor at y = 0.
//   doctor_desk        stands 0.65 m off the wall (rooms_care gives it gap): the doctor behind, the patient's stool in front
//   exam_couch         long side to the wall: lie
//   folding_screen     three green cloth panels on steel frames
//   xray_viewer, eye_chart, cross_board   hung, about their centre
//   ward_bed           a hospital bed, head to the wall, with its locker and drip stand: lie, visit (watch)
//   pharm_counter      a glass-front counter across the room: buy (a queue a place), work behind (staff only)
//   medicine_rack      tall shelves of boxes and bottles
//   ot_table           the operating table and its lamp, padded for the team round it: lie, work (staff only)
//   instrument_trolley, anaesthesia_machine   work (staff only)
//   scrub_sink         a long steel sink with elbow taps: wash
//   path_counter       the sample lab's wall counter: microscope, centrifuge, tube racks: work (staff only)
//   collection_chair   a chair with an arm board: sit ("give a sample")
//   iron_cot           a hostel cot, head to the wall, a tin trunk at its foot: lie
//   mess_table         a long steel-topped table, a bench each side (inside its pad): sit
//   serving_counter    the mess's steel counter: buy ("take a plate", one line)
//   wash_trough        a row of taps over a trough: wash
//   cooking_range      a low black range with big degchis: work (staff only)
//   prep_table         the kitchen's table: work (staff only) both sides
import * as THREE from 'three';
import { box, cyl, ball, at, flatPic } from '../parts.js';
import { PAL } from '../../textures.js';
import { FURN, STEEL, legs } from './furniture.js';
import { F, met, wood, paint, fab, TEAK, LAMINATE, boardTex, files, steelChair } from './furniture_public.js';
import { stool, BRIGHT } from './furniture_learning.js';

const W0 = { ink: 0.008 };
const glass = { mat: 'glass', ink: false }, tube = { ink: false, mat: 'metal' };
const SHEET = ['#DCE6EA', '#C9D9E8', '#E8F0F0', '#F2EFE6'], CHECK = ['#5A7EA8', '#6F9A8C', '#8C6A9A'];
const ALU = '#C9CDD2', ENAMEL = ['#F4F4F0', '#E8EEF0', '#DCE8D2'];
const work = (x, z, face, h, label) => ({ kind: 'work', x, z, face, h, staffOnly: true, label });

// a hospital bed frame (white enamel): w across, l long (along z), the head at -z
function bedFrame(g, r, w, l, x0 = 0, z0 = 0) {
  const col = r.pick(ENAMEL), m = paint();
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(at(cyl(0.02, 0.02, 0.55, col, tube, 6), x0 + x * (w / 2 - 0.03), 0.275, z0 + z * (l / 2 - 0.03)));
  g.add(at(box(w, 0.05, l, col, m), x0, 0.5, z0));
  g.add(at(box(w - 0.06, 0.12, l - 0.08, r.pick(SHEET), fab), x0, 0.58, z0));                                     // mattress and sheet
  g.add(at(box(w - 0.1, 0.02, l * 0.45, r.pick(CHECK), fab), x0, 0.65, z0 + l * 0.2));                              // the folded blanket
  g.add(at(box(w * 0.6, 0.1, 0.32, '#FBF8E8', fab), x0, 0.69, z0 - l / 2 + 0.24));                                 // the pillow
  g.add(at(box(w, 0.5, 0.03, col, m), x0, 0.8, z0 - l / 2 + 0.015));                                                // head board
  g.add(at(box(w, 0.3, 0.03, col, m), x0, 0.7, z0 + l / 2 - 0.015));                                               // foot board
  return col;
}
function dripStand(g, x, z, h = 1.85) {
  g.add(at(cyl(0.14, 0.14, 0.02, STEEL, tube, 10), x, 0.03, z));
  g.add(at(cyl(0.01, 0.01, h, STEEL, tube, 6), x, h / 2, z));
  g.add(at(box(0.2, 0.01, 0.01, STEEL, tube), x, h, z));
  g.add(at(box(0.08, 0.14, 0.03, '#E8F0F4', glass), x + 0.08, h - 0.1, z));
}

export const FURN_CARE = {
  // ------------------------------------------------------------------ consult room
  doctor_desk: {
    size: { w: [1.2, 1.5], d: [0.7, 0.75], h: 0.76 }, place: 'wall', clear: 0.9, gap: 0.65,
    use: s => [work(0, -s.d / 2 - 0.3, 0, s.h, 'see patients'), { kind: 'sit', x: 0.15, z: s.d / 2 + 0.3, face: Math.PI, h: 0.5, label: 'see the doctor' }],
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick([...TEAK, ...LAMINATE]);
      g.add(at(box(s.w, 0.04, s.d, col, wood()), 0, s.h - 0.02, 0)); legs(g, s.w, s.d, s.h - 0.04, col, r, 'post');
      g.add(at(box(s.w - 0.1, 0.01, s.d - 0.1, '#DCE8E8', glass), 0, s.h + 0.005, 0));                               // the glass top
      g.add(at(box(0.3, 0.09, 0.14, '#3A3A40', met('x')), -s.w / 2 + 0.25, s.h + 0.045, -0.1));                      // the BP apparatus
      g.add(at(cyl(0.045, 0.045, 0.015, STEEL, tube, 10), 0.25, s.h + 0.01, 0.05));                                 // the stethoscope's chest piece
      g.add(at(box(0.16, 0.012, 0.22, '#FBF8E8', { ...F, mat: 'paper' }), 0, s.h + 0.01, 0.1));                      // the prescription pad
      files(g, s.w / 2 - 0.25, s.h, -0.12, r.child('f'), r.int(1, 3), 0.3, 0.22);
      const dc = steelChair(r.child('dc'), { w: 0.5, d: 0.5, h: 0.95 }, '#3A2A22', true); dc.position.set(0, 0, -s.d / 2 - 0.3); g.add(dc);
      const st = stool(STEEL, 0.48); st.position.set(0.15, 0, s.d / 2 + 0.3); g.add(st);
      return g;
    },
  },
  exam_couch: {
    size: { w: [1.8, 1.9], d: [0.6, 0.65], h: 0.75 }, place: 'wall', clear: 0.7,
    use: s => [{ kind: 'lie', x: 0, z: 0, face: 0, label: 'lie down' }],
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick(ENAMEL);
      for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(at(box(0.04, s.h - 0.08, 0.04, col, paint()), x * (s.w / 2 - 0.03), (s.h - 0.08) / 2, z * (s.d / 2 - 0.03)));
      g.add(at(box(s.w, 0.1, s.d, r.pick(['#2F4A3A', '#3A2E2A', '#2A3A4A']), fab), 0, s.h - 0.05, 0));                 // rexine top
      g.add(at(box(s.w * 0.55, 0.004, s.d - 0.06, '#FBF8E8', { ink: false, mat: 'paper' }), 0.15, s.h + 0.002, 0));   // the paper sheet
      { const head = at(box(0.5, 0.06, s.d, '#2F4A3A', fab), -s.w / 2 + 0.25, s.h + 0.12, 0); head.rotation.z = -0.35; g.add(head); }
      const step = at(box(0.4, 0.2, 0.3, col, met('x')), 0, 0.1, s.d / 2 + 0.15); g.add(step);
      return g;
    },
  },
  folding_screen: {
    size: { w: [1.2, 1.6], d: 0.4, h: [1.65, 1.8] }, place: 'free', clear: 0,
    make(r, s, c) {
      const g = new THREE.Group(), cloth = r.pick(['#5E8C6A', '#7FA88A', '#9EB8C8']), pw = s.w / 3;
      [-1, 0, 1].forEach(i => {
        const p = new THREE.Group(), z = i === 0 ? 0.1 : -0.1;
        for (const x of [-1, 1]) p.add(at(cyl(0.01, 0.01, s.h, STEEL, tube, 5), x * pw / 2, s.h / 2, 0));
        p.add(at(box(pw - 0.04, s.h - 0.35, 0.01, cloth, { ...fab, ink: 0.003 }), 0, s.h / 2 + 0.1, 0));
        p.position.set(i * pw * 0.95, 0, z); p.rotation.y = i * 0.35; g.add(p);
      });
      return g;
    },
  },
  xray_viewer: {
    size: { w: [0.45, 0.9], d: 0.08, h: 0.48 }, place: 'hang', at: [1.3, 1.5], hangCentre: true,
    make(r, s, c) {
      const g = new THREE.Group();
      g.add(at(box(s.w, s.h, s.d, '#E8E8E4', met('x')), 0, 0, 0));
      g.add(at(box(s.w - 0.06, s.h - 0.08, 0.005, '#EEF4FA', { ink: false, mat: 'glass', glow: 0.4 }), 0, 0, s.d / 2));
      if (r.chance(0.7)) g.add(at(box(0.3, 0.38, 0.004, '#2A3038', { ink: false, mat: 'paper' }), -s.w / 4 + 0.05, 0, s.d / 2 + 0.004));   // a film clipped up
      return g;
    },
  },
  eye_chart: {
    size: { w: [0.4, 0.5], d: 0.01, h: [0.6, 0.75] }, place: 'hang', at: [1.3, 1.5], hangCentre: true,
    make(r, s, c) {
      const g = new THREE.Group(), p = flatPic(s.w, s.h, boardTex(['E', 'F P', 'T O Z', 'L P E D', 'P E C F D'], '#FBF8E8', '#1E1E22', 160, 240)); p.position.z = 0.006; g.add(p);
      return g;
    },
  },
  cross_board: {
    size: { w: [0.5, 0.6], d: 0.04, h: [0.5, 0.6] }, place: 'hang', at: [2.0, 2.3], hangCentre: true,
    make(r, s, c) {
      const g = new THREE.Group(), gr = '#2E8C4A';
      g.add(at(box(s.w, s.h, s.d, '#FBF8E8', met('x')), 0, 0, 0));
      g.add(at(box(s.w * 0.7, s.h * 0.24, 0.01, gr, { ink: false, mat: 'paint', glow: 0.3 }), 0, 0, s.d / 2));
      g.add(at(box(s.w * 0.24, s.h * 0.7, 0.01, gr, { ink: false, mat: 'paint', glow: 0.3 }), 0, 0, s.d / 2 + 0.002));
      return g;
    },
  },
  // ------------------------------------------------------------------ ward
  ward_bed: {
    // the bed at -x, the locker at +x by its head, the curtain beyond the locker; the head (-z) to the wall
    size: { w: [1.55, 1.65], d: [1.95, 2.05], h: 0.6 }, place: 'wall', clear: 1.0,
    use: s => [{ kind: 'lie', x: -s.w / 2 + 0.35, z: 0.05, face: 0, label: 'lie down' }, { kind: 'watch', x: -s.w / 2 + 0.35, z: s.d / 2 + 0.4, face: Math.PI, h: 0.7, label: 'visit' }],
    make(r, s, c) {
      const g = new THREE.Group(), bx = -s.w / 2 + 0.5;
      bedFrame(g, r, 0.92, s.d - 0.02, bx, 0);
      const lx = bx + 0.46 + 0.26;
      g.add(at(box(0.42, 0.78, 0.4, r.pick(['#C9CDD2', '#DCE8D2', '#E8E0CC']), met()), lx, 0.39, -s.d / 2 + 0.25));   // the steel locker
      g.add(at(cyl(0.04, 0.035, 0.12, '#E8EEF0', glass, 8), lx - 0.08, 0.84, -s.d / 2 + 0.25));                   // a glass of water
      if (r.chance(0.6)) g.add(at(box(0.14, 0.06, 0.1, r.pick(BRIGHT), { ...F, mat: 'plastic' }), lx + 0.1, 0.81, -s.d / 2 + 0.2));   // a lunchbox
      if (r.chance(0.7)) dripStand(g, bx - 0.4 + 0.02, -s.d / 2 + 0.55);
      if (r.chance(0.55)) {                                                                                         // the curtain, half drawn
        const cx = s.w / 2 - 0.04, cl = r.pick(['#9EB8C8', '#C8D8B0', '#E8D0C8']);
        g.add(at(box(0.02, 0.02, s.d, STEEL, tube), cx, 2.1, 0));
        g.add(at(box(0.015, 1.7, s.d * r.range(0.4, 0.8), cl, { ...fab, ink: 0.003 }), cx, 1.22, -s.d * 0.15));
      }
      return g;
    },
  },
  // ------------------------------------------------------------------ pharmacy
  pharm_counter: {
    size: { w: [2.4, 6.0], d: 0.6, h: 1.0 }, place: 'run', clear: 1.0,
    use: s => {
      const n = s.w > 3.2 ? 2 : 1, out = [];
      for (let i = 0; i < n; i++) {
        const x = -s.w / 2 + s.w * (i + 0.5) / n;
        out.push({ kind: 'buy', x, z: s.d / 2 + 0.35, face: Math.PI, h: s.h, queue: `p${i + 1}`, window: i + 1, label: 'buy medicine' });
        out.push(work(x, -s.d / 2 - 0.35, 0, s.h, 'give the medicine'));
      }
      return out;
    },
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick([...TEAK, '#5E7C6A']);
      g.add(at(box(s.w, 0.25, s.d, col, wood()), 0, 0.125, 0));                                                    // plinth
      g.add(at(box(s.w, s.h - 0.29, s.d - 0.04, '#DCECEC', glass), 0, 0.25 + (s.h - 0.29) / 2, 0));               // the glass front
      for (let i = 0; i <= Math.round(s.w / 0.8); i++) g.add(at(box(0.03, s.h - 0.25, s.d, col, wood()), -s.w / 2 + 0.015 + (s.w - 0.03) * i / Math.round(s.w / 0.8), 0.25 + (s.h - 0.25) / 2, 0));
      for (let i = 0; i < Math.floor(s.w / 0.4); i++) g.add(at(box(0.2, 0.08, 0.14, r.pick(['#FBF8E8', '#E8D9A8', '#C9E0D8', '#F2D7D9']), { ...F, mat: 'paper' }), -s.w / 2 + 0.2 + i * 0.4, 0.62, r.jitter(0.1)));   // boxes on the glass shelf
      g.add(at(box(s.w + 0.04, 0.04, s.d + 0.04, col, wood()), 0, s.h - 0.02, 0));
      files(g, -s.w / 2 + 0.4, s.h, -0.05, r.child('rx'), r.int(1, 3), 0.28, 0.2);                                  // prescriptions
      return g;
    },
  },
  medicine_rack: {
    size: { w: [0.9, 1.2], d: [0.32, 0.38], h: [1.9, 2.1] }, place: 'wall', clear: 0.6, tall: true,
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick([STEEL, '#C9CDD2', ...TEAK]), m = col === STEEL || col === '#C9CDD2' ? met() : wood('y');
      for (const x of [-1, 1]) g.add(at(box(0.03, s.h, s.d, col, m), x * (s.w / 2 - 0.015), s.h / 2, 0));
      g.add(at(box(s.w, s.h, 0.02, col, m), 0, s.h / 2, -s.d / 2 + 0.01));
      for (let k = 0; k < 6; k++) {
        const y = 0.1 + k * (s.h - 0.15) / 6; g.add(at(box(s.w, 0.02, s.d, col, m), 0, y, 0));
        let x = -s.w / 2 + 0.05;
        while (x < s.w / 2 - 0.12) {
          const w = r.range(0.12, 0.3), h = r.range(0.08, 0.2);
          g.add(at(box(Math.min(w, s.w / 2 - 0.05 - x), h, s.d * 0.7, r.pick(['#FBF8E8', '#E8D9A8', '#C9E0D8', '#F2D7D9', '#B9C6D9', '#8C5A3C']), { ...F, mat: 'paper' }), x + Math.min(w, s.w / 2 - 0.05 - x) / 2, y + 0.01 + h / 2, 0.02));
          x += w + 0.02;
        }
      }
      return g;
    },
  },
  // ------------------------------------------------------------------ operating theatre
  ot_table: {
    // body w (bw) 2.0 long; the room plan pads it 1.0 a side lengthwise, pad 0.95 across: the team's room round it
    size: { w: [1.95, 2.05], d: [0.5, 0.55], h: 0.85 }, place: 'free', clear: 0, pad: 0.95,
    use: s => [{ kind: 'lie', x: 0, z: 0, face: 0, label: 'lie down' },
      work(0.2, s.d / 2 + 0.4, Math.PI, s.h, 'operate'), work(-0.2, -s.d / 2 - 0.4, 0, s.h, 'assist'), work(-s.w / 2 - 0.45, 0, Math.PI / 2, s.h, 'give the anaesthetic')],
    make(r, s, c) {
      const g = new THREE.Group(), drape = r.pick(['#3E7A5A', '#4A8A8A', '#5A8AA8']);
      g.add(at(box(0.5, 0.06, 0.4, '#3A3A40', met('x')), 0, 0.03, 0));
      g.add(at(cyl(0.09, 0.09, s.h - 0.12, STEEL, tube, 10), 0, (s.h - 0.12) / 2 + 0.06, 0));
      g.add(at(box(s.w, 0.08, s.d, '#2A2E34', met('x')), 0, s.h - 0.04, 0));
      g.add(at(box(s.w + 0.1, 0.02, s.d + 0.3, drape, { ...fab, ink: 0.003 }), 0, s.h + 0.01, 0));                  // the drape
      g.add(at(box(0.3, 0.08, 0.28, '#FBF8E8', fab), -s.w / 2 + 0.2, s.h + 0.06, 0));                               // the head rest
      // the lamp: a pole at the foot, an arm over the table, a round head
      const px = s.w / 2 + 0.35, ph = 2.25;
      g.add(at(cyl(0.18, 0.18, 0.03, '#3A3A40', tube, 12), px, 0.015, -s.d / 2 - 0.3));
      g.add(at(cyl(0.025, 0.025, ph, ALU, tube, 6), px, ph / 2, -s.d / 2 - 0.3));
      { const arm = at(box(0.9, 0.04, 0.04, ALU, tube), px - 0.45, ph, -s.d / 2 - 0.15); arm.rotation.y = -0.3; g.add(arm); }
      g.add(at(cyl(0.3, 0.22, 0.14, '#E8EEF0', met()), px - 0.85, ph - 0.12, 0));
      g.add(at(cyl(0.2, 0.2, 0.01, '#FFF8E0', { ink: false, mat: 'glass', glow: 0.8 }), px - 0.85, ph - 0.19, 0));
      return g;
    },
  },
  instrument_trolley: {
    size: { w: [0.8, 0.95], d: [0.45, 0.5], h: 0.9 }, place: 'free', clear: 0,
    use: s => [work(0, -s.d / 2 - 0.3, 0, s.h, 'lay out the instruments')],
    make(r, s, c) {
      const g = new THREE.Group();
      for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { g.add(at(cyl(0.012, 0.012, s.h, STEEL, tube, 5), x * (s.w / 2 - 0.02), s.h / 2, z * (s.d / 2 - 0.02))); g.add(at(ball(0.03, '#3A3A40', tube), x * (s.w / 2 - 0.02), 0.03, z * (s.d / 2 - 0.02))); }
      for (const y of [0.3, s.h]) g.add(at(box(s.w, 0.02, s.d, STEEL, met('x')), 0, y, 0));
      g.add(at(box(s.w - 0.1, 0.005, s.d - 0.1, r.pick(['#3E7A5A', '#4A8A8A']), fab), 0, s.h + 0.012, 0));
      for (let i = 0; i < 6; i++) g.add(at(box(0.015, 0.008, 0.16, STEEL, tube), -s.w / 2 + 0.15 + i * 0.1, s.h + 0.02, r.jitter(0.05)));   // the instruments
      g.add(at(cyl(0.1, 0.08, 0.05, STEEL, tube, 12), s.w / 2 - 0.15, s.h + 0.035, 0));                                // the kidney dish
      return g;
    },
  },
  anaesthesia_machine: {
    size: { w: [0.6, 0.7], d: [0.55, 0.6], h: [1.35, 1.5] }, place: 'free', clear: 0,
    use: s => [work(0, s.d / 2 + 0.3, Math.PI, 1.2, 'watch the patient')],
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick(['#DCE6EA', '#E8E0CC', '#C9D9E8']);
      g.add(at(box(s.w, 0.85, s.d, col, met()), 0, 0.425 + 0.08, 0));
      for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(at(ball(0.035, '#3A3A40', tube), x * (s.w / 2 - 0.05), 0.04, z * (s.d / 2 - 0.05)));
      g.add(at(box(s.w * 0.8, 0.3, 0.2, '#2A2E34', met('x')), 0, s.h - 0.2, -0.1));                                  // the monitor
      g.add(at(box(s.w * 0.6, 0.18, 0.005, '#3AC87A', { ink: false, mat: 'glass', glow: 0.9 }), 0, s.h - 0.2, 0.002));
      for (const [x, cc] of [[-0.2, '#2E8C4A'], [0, '#1E1E22'], [0.2, '#E8EEF0']]) g.add(at(cyl(0.05, 0.05, 0.6, cc, met(), 10), x, 0.35, -s.d / 2 - 0.06));   // gas cylinders
      return g;
    },
  },
  scrub_sink: {
    size: { w: [1.2, 1.6], d: [0.55, 0.6], h: 0.9 }, place: 'wall', clear: 0.9, spanH: 2.0,
    use: s => [-1, 1].map(k => ({ kind: 'wash', x: k * s.w / 4, z: s.d / 2 + 0.3, face: Math.PI, label: 'scrub up' })),
    make(r, s, c) {
      const g = new THREE.Group();
      g.add(at(box(s.w, 0.3, s.d, STEEL, met('x')), 0, s.h - 0.15, 0));
      for (const x of [-1, 1]) g.add(at(box(0.04, s.h - 0.3, 0.04, STEEL, tube), x * (s.w / 2 - 0.05), (s.h - 0.3) / 2, 0));
      for (const k of [-1, 1]) {
        g.add(at(cyl(0.012, 0.012, 0.35, STEEL, tube, 6), k * s.w / 4, s.h + 0.17, -s.d / 2 + 0.06));
        const lever = at(box(0.2, 0.015, 0.015, STEEL, tube), k * s.w / 4, s.h + 0.3, -s.d / 2 + 0.1); g.add(lever);   // elbow taps
      }
      return g;
    },
  },
  // ------------------------------------------------------------------ sample lab
  path_counter: {
    size: { w: [1.8, 2.6], d: [0.6, 0.65], h: 0.9 }, place: 'wall', clear: 0.9,
    use: s => { const n = s.w > 2.2 ? 2 : 1; return Array.from({ length: n }, (_, i) => work(-s.w / 2 + s.w * (i + 0.5) / n, s.d / 2 + 0.3, Math.PI, s.h, 'test the samples')); },
    make(r, s, c) {
      const g = new THREE.Group(), body = r.pick(['#E8E0CC', '#DCE6EA', ...TEAK]);
      g.add(at(box(s.w, s.h - 0.04, s.d - 0.05, body, body.startsWith('#8') || body.startsWith('#7') || body.startsWith('#A') ? wood() : paint('x')), 0, (s.h - 0.04) / 2, -0.025));
      g.add(at(box(s.w + 0.02, 0.04, s.d, '#2A2A30', { ...F, mat: 'stone' }), 0, s.h - 0.02, 0));
      // the microscope
      const mx = -s.w / 2 + 0.35;
      g.add(at(box(0.16, 0.03, 0.2, '#1E1E22', met()), mx, s.h + 0.015, 0)); g.add(at(box(0.04, 0.3, 0.05, '#1E1E22', met()), mx, s.h + 0.15, -0.07));
      { const t = at(cyl(0.025, 0.025, 0.2, '#E8EEF0', met(), 8), mx, s.h + 0.3, -0.02); t.rotation.x = 0.5; g.add(t); }
      // the centrifuge, tube racks
      g.add(at(cyl(0.15, 0.15, 0.22, '#E8EEF0', met(), 14), 0.1, s.h + 0.11, -0.05));
      for (let i = 0; i < 2; i++) {
        const rx = s.w / 2 - 0.5 + i * 0.25; g.add(at(box(0.2, 0.06, 0.08, '#3E8ED0', { ...F, mat: 'plastic' }), rx, s.h + 0.03, 0.12));
        for (let k = 0; k < 5; k++) g.add(at(cyl(0.008, 0.008, 0.1, r.pick(['#B3262E', '#F2B134', '#E8EEF0', '#7A2E2E']), glass, 5), rx - 0.08 + k * 0.04, s.h + 0.08, 0.12));
      }
      g.add(at(box(0.36, 0.02, 0.3, '#E8EEF0', { ...F, mat: 'glaze' }), s.w / 2 - 0.25, s.h + 0.002, -0.08));    // the small sink
      return g;
    },
  },
  collection_chair: {
    size: { w: [0.65, 0.75], d: [0.6, 0.7], h: 0.95 }, place: 'wall', clear: 0.8,
    use: s => [{ kind: 'sit', x: 0, z: 0.05, face: 0, h: 0.47, label: 'give a sample' }],
    make(r, s, c) {
      const g = steelChair(r.child('ch'), { w: 0.5, d: 0.5, h: s.h }, r.pick(['#2F4A3A', '#3A2A22', '#2A3A4A']), true);
      g.add(at(box(0.14, 0.04, 0.55, '#2F4A3A', fab), 0.3, 0.68, 0.05));                                         // the arm board
      g.add(at(cyl(0.012, 0.012, 0.66, STEEL, tube, 5), 0.3, 0.33, 0.05));
      return g;
    },
  },
  // ------------------------------------------------------------------ dormitory
  iron_cot: {
    // the cot (1.9) head to the wall at -z, the tin trunk under its foot end
    size: { w: [0.8, 0.9], d: [2.3, 2.4], h: 0.45 }, place: 'wall', clear: 0.6,
    use: s => [{ kind: 'lie', x: s.w / 2 - 0.33, z: -s.d / 2 + 0.95, face: 0, label: 'lie down' }],
    make(r, s, c) {
      const g = new THREE.Group(), iron = '#2A2A2E', l = 1.9, cz = -s.d / 2 + l / 2;
      for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(at(box(0.035, z < 0 ? 0.85 : 0.6, 0.035, iron, met()), x * (s.w / 2 - 0.02), (z < 0 ? 0.85 : 0.6) / 2, cz + z * (l / 2 - 0.02)));
      g.add(at(box(s.w, 0.04, l, iron, met('z')), 0, 0.4, cz));
      g.add(at(box(s.w - 0.06, 0.06, l - 0.06, r.pick(['#C8402E', '#3E6A9A', '#5E8C6A', '#C89A3A']), fab), 0, 0.45, cz));   // the striped floor rug
      g.add(at(box(s.w - 0.1, 0.04, 0.6, '#FBF8E8', fab), 0, 0.5, cz + 0.4));                                       // the folded sheet
      g.add(at(box(s.w * 0.6, 0.09, 0.3, r.pick(SHEET), fab), 0, 0.52, cz - l / 2 + 0.22));                          // the pillow
      for (const z of [-1, 1]) g.add(at(box(s.w, 0.03, 0.03, iron, met('x')), 0, z < 0 ? 0.83 : 0.58, cz + z * (l / 2 - 0.02)));
      const tc = r.pick(['#3A5A7A', '#7A2E2E', '#2F4A3A', '#5A5A60', '#8C6A3A']);
      g.add(at(box(0.72, 0.38, 0.42, tc, met('x')), 0, 0.19, s.d / 2 - 0.22));                                     // the trunk
      g.add(at(box(0.74, 0.03, 0.44, tc, met('x')), 0, 0.395, s.d / 2 - 0.22));
      g.add(at(box(0.06, 0.06, 0.01, '#C9A43A', met()), 0, 0.33, s.d / 2 - 0.005));                                // the lock
      return g;
    },
  },
  // ------------------------------------------------------------------ mess hall and kitchen
  mess_table: {
    size: { w: [2.4, 3.6], d: [0.75, 0.8], h: 0.76 }, place: 'free', clear: 0, pad: 0.45,
    use: s => { const n = Math.max(2, Math.floor(s.w / 0.6)), out = []; for (const side of [-1, 1]) for (let i = 0; i < n; i++) out.push({ kind: 'sit', x: -s.w / 2 + s.w * (i + 0.5) / n, z: side * (s.d / 2 + 0.22), face: side > 0 ? Math.PI : 0, h: 0.45, label: 'eat' }); return out; },
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick(TEAK);
      g.add(at(box(s.w, 0.04, s.d, col, wood()), 0, s.h - 0.03, 0)); g.add(at(box(s.w, 0.01, s.d, STEEL, met('x')), 0, s.h - 0.005, 0));
      legs(g, s.w, s.d, s.h - 0.05, col, r, 'post');
      for (const side of [-1, 1]) {
        const z = side * (s.d / 2 + 0.22);
        g.add(at(box(s.w, 0.04, 0.28, col, wood()), 0, 0.43, z));
        for (const x of [-1, 1]) g.add(at(box(0.05, 0.41, 0.24, col, wood()), x * (s.w / 2 - 0.15), 0.205, z));
      }
      for (let i = 0; i < r.int(0, Math.floor(s.w / 0.6)); i++) g.add(at(cyl(0.14, 0.13, 0.02, STEEL, met(), 14), -s.w / 2 + 0.3 + i * 0.6, s.h + 0.01, r.pick([-1, 1]) * s.d / 4));   // plates
      return g;
    },
  },
  serving_counter: {
    size: { w: [1.8, 2.8], d: [0.6, 0.65], h: 0.9 }, place: 'wall', clear: 1.2,
    use: s => [{ kind: 'buy', x: 0, z: s.d / 2 + 0.35, face: Math.PI, h: s.h, queue: 's1', label: 'take a plate' }],
    make(r, s, c) {
      const g = new THREE.Group();
      g.add(at(box(s.w, s.h - 0.03, s.d, '#8E857A', met('x')), 0, (s.h - 0.03) / 2, 0));
      g.add(at(box(s.w + 0.04, 0.03, s.d + 0.04, STEEL, met('x')), 0, s.h - 0.015, 0));
      for (let i = 0; i < Math.floor(s.w / 0.5); i++) g.add(at(cyl(0.2, 0.17, 0.26, ALU, met(), 14), -s.w / 2 + 0.3 + i * 0.5, s.h + 0.13, -0.08));   // the degchis
      g.add(at(cyl(0.15, 0.15, 0.12, STEEL, met(), 14), s.w / 2 - 0.2, s.h + 0.06, 0.15));                           // a stack of plates
      return g;
    },
  },
  wash_trough: {
    size: { w: [1.5, 2.4], d: [0.45, 0.5], h: 0.8 }, place: 'wall', clear: 0.9, spanH: 1.6,
    use: s => { const n = Math.max(2, Math.floor(s.w / 0.6)); return Array.from({ length: n }, (_, i) => ({ kind: 'wash', x: -s.w / 2 + s.w * (i + 0.5) / n, z: s.d / 2 + 0.3, face: Math.PI })); },
    make(r, s, c) {
      const g = new THREE.Group(), n = Math.max(2, Math.floor(s.w / 0.6)), col = r.pick(['#8E857A', '#C9BFA6', '#E8E0CC']);
      g.add(at(box(s.w, 0.25, s.d, col, { ...W0, mat: 'stone' }), 0, s.h - 0.125, 0));
      g.add(at(box(s.w - 0.08, 0.02, s.d - 0.1, '#6A6A60', { ink: false, mat: 'stone' }), 0, s.h + 0.002, 0));
      for (const x of [-1, 1]) g.add(at(box(0.12, s.h - 0.25, s.d - 0.05, col, { ...W0, mat: 'stone' }), x * (s.w / 2 - 0.1), (s.h - 0.25) / 2, 0));
      for (let i = 0; i < n; i++) { const x = -s.w / 2 + s.w * (i + 0.5) / n; g.add(at(cyl(0.012, 0.012, 0.16, STEEL, tube, 6), x, s.h + 0.3, -s.d / 2 + 0.04)); { const t = at(cyl(0.01, 0.01, 0.1, STEEL, tube, 6), x, s.h + 0.38, -s.d / 2 + 0.09); t.rotation.x = Math.PI / 2; g.add(t); } }
      return g;
    },
  },
  cooking_range: {
    size: { w: [1.8, 3.0], d: [0.75, 0.8], h: [0.6, 0.7] }, place: 'wall', clear: 1.0, spanH: 2.0,
    use: s => { const n = Math.max(1, Math.floor(s.w / 0.9)); return Array.from({ length: n }, (_, i) => work(-s.w / 2 + s.w * (i + 0.5) / n, s.d / 2 + 0.35, Math.PI, s.h, 'cook')); },
    make(r, s, c) {
      const g = new THREE.Group(), n = Math.max(1, Math.floor(s.w / 0.9));
      g.add(at(box(s.w, s.h, s.d, '#2A2A2E', { ...F, mat: 'stone' }), 0, s.h / 2, 0));
      g.add(at(box(s.w, 0.9, 0.02, '#3A3A3A', { ink: false, mat: 'paint' }), 0, s.h + 0.45, -s.d / 2 - 0.005));       // the soot on the wall
      for (let i = 0; i < n; i++) {
        const x = -s.w / 2 + s.w * (i + 0.5) / n, rad = r.range(0.24, 0.32), hh = r.range(0.3, 0.45);
        g.add(at(cyl(0.2, 0.2, 0.02, '#1E1E22', met(), 12), x, s.h + 0.01, 0));
        g.add(at(cyl(rad, rad * 0.85, hh, ALU, met(), 16), x, s.h + 0.02 + hh / 2, 0));                              // the degchi
        if (r.chance(0.6)) g.add(at(cyl(rad + 0.02, rad + 0.02, 0.02, ALU, met(), 16), x, s.h + 0.03 + hh, 0));     // its lid
      }
      return g;
    },
  },
  prep_table: {
    size: { w: [1.6, 2.2], d: [0.8, 0.9], h: 0.86 }, place: 'free', clear: 0,
    use: s => [work(-s.w / 4, s.d / 2 + 0.3, Math.PI, s.h, 'cut the vegetables'), work(s.w / 4, -s.d / 2 - 0.3, 0, s.h, 'knead the dough')],
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick(TEAK);
      g.add(at(box(s.w, 0.04, s.d, STEEL, met('x')), 0, s.h - 0.02, 0)); legs(g, s.w, s.d, s.h - 0.04, col, r, 'post');
      g.add(at(box(s.w - 0.1, 0.02, s.d - 0.1, col, wood()), 0, 0.15, 0));                                          // the low shelf
      for (let i = 0; i < r.int(3, 8); i++) g.add(at(ball(r.range(0.04, 0.07), r.pick(['#C8402E', '#E8C64A', '#4CAF6A', '#8E5A3A', '#E8E0CC']), { ...F, mat: 'plastic' }), r.jitter(s.w * 0.3), s.h + 0.05, r.jitter(s.d * 0.25)));   // vegetables
      g.add(at(cyl(0.3, 0.28, 0.08, ALU, met(), 16), s.w / 4, s.h + 0.04, 0));                                       // the parat
      return g;
    },
  },
};
Object.assign(FURN, FURN_CARE);
