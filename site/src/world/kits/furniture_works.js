// Room pack P7's pieces (research/open-world/objects/pack-p7-works.md); merged into FURN like P1–P6.
// Every piece: built about its own origin, +z its front (the side you use it from), the floor at y = 0.
//   service_pit     a pit in the bay floor, its yellow edge and steps: work beside it (staff only, "go under")
//   vehicle         a truck, fire engine or bus by seed: a cab, a body, wheels; parked, nobody uses it
//   mech_bench      the workshop's bench with a vice, for the mechanics (staff only)
//   tyre_stack      tyres stacked against a wall
//   oil_drums       steel drums, one on its side
//   control_panel   a wall of grey panels, lamps, meters and switches: work (staff only, "watch the panel")
//   control_desk    a desk with telephones and a log book: work (staff only, "take a call")
//   pump_set        a motor and pump on a plinth, the pipes going down: work (staff only, "check the pump")
//   pipe_run        pipes along a wall with valves, hung
//   gauge_board     a board of pressure gauges, hung
//   switchgear      tall steel cabinets with handles: work (staff only, "throw the switch")
//   exchange_rack   a tall frame of relays and jumper wires: work on both faces (staff only, "patch a line")
//   tea_stall       a platform's tea counter with a kettle and glasses: buy (queue, "buy tea"), work behind it
//   station_clock   a big round clock, hung
//   timetable       the trains' board, hung
//   weigh_display   the weighbridge's red-digit readout, hung
import * as THREE from 'three';
import { box, cyl, ball, torus, at, flatPic } from '../parts.js';
import { FURN, STEEL } from './furniture.js';
import { F, met, wood, paint, TEAK, boardTex, files } from './furniture_public.js';
import './furniture_learning.js';                      // the workbench the mechanics' bench is drawn from

const work = (x, z, face, h, label) => ({ kind: 'work', x, z, face, h, staffOnly: true, label });
const GREY = ['#8A9096', '#7A8A8A', '#9AA0A0', '#6E7E86'], TYRE = '#1E1E22';
const plas = { ...F, mat: 'plastic' };
const LAMP = ['#E83A2A', '#3EC84A', '#F0C030', '#F4EFE0'];
const RELAY = ['#C9C2B0', '#B8B4A8', '#A8AEB0', '#D8D0BC'];   // relay covers: pale enamel and bakelite greys

// a wheel: tyre and hub, its axle along x
const wheel = (g, x, y, z, r0, w) => { const t = at(cyl(r0, r0, w, TYRE, { ...F, mat: 'plastic' }, 14), x, y, z); t.rotation.z = Math.PI / 2; g.add(t); const h = at(cyl(r0 * 0.5, r0 * 0.5, w + 0.02, '#9AA0A0', met(), 10), x, y, z); h.rotation.z = Math.PI / 2; g.add(h); };
// a dial: a white face with a needle, facing +z
const dial = (g, x, y, z, rr, rim = '#3A3A40') => { const d = at(cyl(rr, rr, 0.04, rim, met(), 14), x, y, z + 0.02); d.rotation.x = Math.PI / 2; g.add(d); const f = at(cyl(rr * 0.85, rr * 0.85, 0.01, '#FBF8E8', { ...F, mat: 'paper' }, 14), x, y, z + 0.045); f.rotation.x = Math.PI / 2; g.add(f); { const o = at(box(0.008, rr * 0.75, 0.005, '#C8302A', { ...F, mat: 'paint' }), x + rr * 0.15, y + rr * 0.2, z + 0.052); o.rotation.z = -0.7; g.add(o); } };

export const FURN_WORKS = {
  // ------------------------------------------------------------------ garage bay
  service_pit: {
    size: { w: [0.9, 1.1], d: [4.0, 5.0], h: 0.04 }, place: 'free', clear: 0,
    use: s => [work(s.w / 2 + 0.35, 0, -Math.PI / 2, 0.4, 'go under')],
    make(r, s, c) {
      const g = new THREE.Group(), y = '#E8C030';
      g.add(at(box(s.w - 0.1, 0.02, s.d - 0.1, '#1E1E20', { ink: false, mat: 'concrete' }), 0, 0.005, 0));               // the dark of the pit
      for (const x of [-1, 1]) g.add(at(box(0.08, 0.04, s.d, y, paint('z')), x * (s.w / 2 - 0.04), 0.02, 0));          // the yellow kerbs
      for (const z of [-1, 1]) g.add(at(box(s.w, 0.04, 0.08, y, paint()), 0, 0.02, z * (s.d / 2 - 0.04)));
      for (let i = 0; i < 4; i++) g.add(at(box(s.w - 0.2, 0.01, 0.06, '#5A5A5A', met()), 0, 0.012, s.d / 2 - 0.25 - i * 0.18));   // the steps going down
      return g;
    },
  },
  vehicle: {
    size: { w: [2.2, 2.5], d: [5.5, 7.0], h: [2.7, 3.2] }, place: 'free', clear: 0,
    make(r, s, c) {
      const g = new THREE.Group(), kind = r.pick(['truck', 'fire', 'bus']);
      const col = kind === 'fire' ? '#C8302A' : kind === 'bus' ? r.pick(['#2E6AB0', '#C8402E', '#3E8A4A']) : r.pick(['#E0A030', '#3E6A4A', '#2E4A6A']);
      const cab = kind === 'bus' ? 0 : 1.8, wr = 0.48, by = wr + 0.25, glass = { ...F, mat: 'glass' };
      if (kind === 'bus') {
        g.add(at(box(s.w, s.h - by, s.d, col, met('z')), 0, by + (s.h - by) / 2, 0));
        g.add(at(box(s.w + 0.01, 0.7, s.d - 1.0, '#BFD8E0', glass), 0, s.h - 0.75, -0.2));                                 // the windows down its sides
        g.add(at(box(s.w - 0.3, 0.9, 0.02, '#BFD8E0', glass), 0, s.h - 0.85, s.d / 2 + 0.005));
        g.add(at(box(s.w + 0.02, 0.12, s.d + 0.02, '#F4EFE0', paint('z')), 0, s.h - 1.25, 0));
      } else {
        g.add(at(box(s.w, s.h - 0.4 - by, cab, col, met('z')), 0, by + (s.h - 0.4 - by) / 2, s.d / 2 - cab / 2));        // the cab
        g.add(at(box(s.w - 0.3, 0.7, 0.02, '#BFD8E0', glass), 0, s.h - 1.0, s.d / 2 + 0.005));
        const body = kind === 'fire' ? '#C8302A' : r.pick(['#8A6A44', '#5E7C6A', '#7A7A72']);
        g.add(at(box(s.w, s.h - by, s.d - cab - 0.1, body, met('z')), 0, by + (s.h - by) / 2, -s.d / 2 + (s.d - cab - 0.1) / 2));
        if (kind === 'fire') { const l = at(box(0.5, 0.12, s.d - 0.8, '#C9CDD2', met('z')), 0, s.h + 0.06, -0.3); g.add(l); for (let i = 0; i < 10; i++) g.add(at(box(0.5, 0.03, 0.03, '#9AA0A0', met()), 0, s.h + 0.13, -s.d / 2 + 0.6 + i * (s.d - 1.4) / 9)); g.add(at(box(0.8, 0.12, 0.2, '#3A6AE0', plas), 0, s.h - 0.33, s.d / 2 - 0.3)); }   // the ladder; the lamp bar
      }
      g.add(at(box(s.w + 0.04, 0.25, 0.15, '#3A3A40', met()), 0, by - 0.05, s.d / 2 + 0.05));                              // the bumper
      for (const x of [-1, 1]) { for (const z of [s.d / 2 - 1.0, -s.d / 2 + 1.1, ...(s.d > 6.2 ? [-s.d / 2 + 2.2] : [])]) wheel(g, x * (s.w / 2 - 0.15), wr, z, wr, 0.3); g.add(at(box(0.25, 0.2, 0.05, '#F4EFE0', plas), x * (s.w / 2 - 0.3), by + 0.25, s.d / 2 + 0.01)); }   // wheels; headlamps
      return g;
    },
  },
  tyre_stack: {
    size: { w: [0.8, 1.6], d: [0.8, 0.9], h: [0.8, 1.2] }, place: 'wall', clear: 0.4,
    make(r, s, c) {
      const g = new THREE.Group(), n = Math.max(1, Math.round(s.w / 0.85)), m = Math.max(2, Math.round(s.h / 0.25));
      for (let i = 0; i < n; i++) for (let j = 0; j < m - (i % 2); j++) { const o = at(torus(0.3, 0.11, TYRE, { ...F, mat: 'plastic' }), -s.w / 2 + s.w * (i + 0.5) / n + r.jitter(0.03), 0.11 + j * 0.23, r.jitter(0.03)); o.rotation.x = Math.PI / 2; g.add(o); }
      return g;
    },
  },
  oil_drums: {
    size: { w: [1.2, 1.8], d: [0.6, 0.7], h: 0.9 }, place: 'wall', clear: 0.4,
    make(r, s, c) {
      const g = new THREE.Group(), n = Math.max(2, Math.round(s.w / 0.62));
      for (let i = 0; i < n; i++) { const col = r.pick(['#2E4A6A', '#C8302A', '#3E6A4A', '#5A5A5A']), x = -s.w / 2 + s.w * (i + 0.5) / n; g.add(at(cyl(0.29, 0.29, 0.88, col, met(), 14), x, 0.44, 0)); for (const y of [0.3, 0.6]) g.add(at(cyl(0.3, 0.3, 0.03, col, met(), 14), x, y, 0)); }
      return g;
    },
  },
  // ------------------------------------------------------------------ control room
  control_panel: {
    size: { w: [2.4, 4.4], d: 0.6, h: [1.9, 2.2] }, place: 'wall', clear: 1.0, tall: true,
    use: s => { const n = Math.max(1, Math.floor(s.w / 1.2)); return Array.from({ length: n }, (_, i) => work(-s.w / 2 + s.w * (i + 0.5) / n, s.d / 2 + 0.35, Math.PI, 1.3, 'watch the panel')); },
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick(GREY), n = Math.max(2, Math.round(s.w / 0.8));
      for (let i = 0; i < n; i++) {
        const x = -s.w / 2 + s.w * (i + 0.5) / n, pw = s.w / n - 0.02;
        g.add(at(box(pw, s.h, s.d - 0.2, col, met()), x, s.h / 2, -0.1));
        const desk = at(box(pw, 0.05, 0.4, col, met('x')), x, 0.95, s.d / 2 - 0.2); desk.rotation.x = 0.25; g.add(desk);      // the sloped desk front
        for (let k = 0; k < 2; k++) dial(g, x - pw / 4 + k * pw / 2, s.h - 0.35, s.d / 2 - 0.2 - 0.04, 0.09);
        for (let k = 0; k < 6; k++) g.add(at(ball(0.022, r.pick(LAMP), { ink: false, unlit: true }), x - pw / 2 + 0.1 + (k % 3) * (pw - 0.2) / 2, 1.25 + Math.floor(k / 3) * 0.14, s.d / 2 - 0.2 - 0.01));
        for (let k = 0; k < 3; k++) g.add(at(box(0.05, 0.04, 0.08, '#2A2A2E', met()), x - pw / 3 + k * pw / 3, 1.0, s.d / 2 - 0.15));   // switches
      }
      return g;
    },
  },
  control_desk: {
    size: { w: [1.4, 2.0], d: [0.75, 0.8], h: 0.76 }, place: 'wall', clear: 0.9,
    use: s => [work(-s.w / 4, s.d / 2 + 0.35, Math.PI, s.h, 'take a call'), ...(s.w > 1.7 ? [work(s.w / 4, s.d / 2 + 0.35, Math.PI, s.h, 'write the log')] : [])],
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick(TEAK);
      g.add(at(box(s.w, 0.04, s.d, col, wood()), 0, s.h - 0.02, 0));
      for (const x of [-1, 1]) g.add(at(box(0.45, s.h - 0.04, s.d - 0.05, col, wood()), x * (s.w / 2 - 0.225), (s.h - 0.04) / 2, 0));
      for (let i = 0; i < r.int(2, 3); i++) { const x = -s.w / 2 + 0.25 + i * 0.32, ph = r.pick(['#1E1E22', '#C8302A', '#F4EFE0']); g.add(at(box(0.22, 0.08, 0.2, ph, plas), x, s.h + 0.04, -s.d / 2 + 0.2)); g.add(at(box(0.22, 0.05, 0.06, ph, plas), x, s.h + 0.11, -s.d / 2 + 0.2)); }   // the phones
      files(g, s.w / 4, s.h, 0.05, r.child('log'), 2, 0.34, 0.25);
      return g;
    },
  },
  // ------------------------------------------------------------------ plant room
  pump_set: {
    size: { w: [1.6, 2.2], d: [0.8, 1.0], h: 1.1 }, place: 'free', clear: 0,
    use: s => [work(0, s.d / 2 + 0.35, Math.PI, 0.9, 'check the pump')],
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick(['#2E6AB0', '#3E6A4A', '#4A5A6A', '#C8402E']);
      g.add(at(box(s.w, 0.25, s.d, '#9A948A', { ...F, mat: 'concrete' }), 0, 0.125, 0));                                  // the plinth
      const m = at(cyl(0.25, 0.25, s.w * 0.45, col, met('y'), 14), -s.w / 4, 0.55, 0); m.rotation.z = Math.PI / 2; g.add(m);   // the motor
      { const o = at(cyl(0.3, 0.3, 0.3, col, met(), 14), s.w / 5, 0.55, 0); o.rotation.x = Math.PI / 2; g.add(o); }                            // the pump casing
      g.add(at(cyl(0.09, 0.09, s.h - 0.55, '#5A5A60', met(), 10), s.w / 5, 0.55 + (s.h - 0.55) / 2, 0));                   // the riser
      { const o = at(cyl(0.09, 0.09, s.w / 2, '#5A5A60', met(), 10), s.w / 2 - s.w / 8, 0.55, 0); o.rotation.z = Math.PI / 2; g.add(o); }
      dial(g, s.w / 5, s.h - 0.25, 0.1, 0.07);
      return g;
    },
  },
  pipe_run: {
    size: { w: [2.4, 4.0], d: 0.04, h: 0.6 }, place: 'hang', at: [2.2, 2.6], clear: 0,
    make(r, s, c) {
      const g = new THREE.Group(), cols = r.shuffle(['#2E6AB0', '#3E8A4A', '#C8402E', '#9AA0A0']);
      for (let i = 0; i < 2; i++) {
        const y = 0.15 + i * 0.3, p = at(cyl(0.07, 0.07, s.w, cols[i], met('y'), 10), 0, y, 0.12); p.rotation.z = Math.PI / 2; g.add(p);
        for (let k = 0; k < 2; k++) { const x = -s.w / 2 + s.w * (k + 1) / 3 + i * 0.3; { const o = at(cyl(0.1, 0.1, 0.12, cols[i], met(), 10), x, y, 0.12); o.rotation.z = Math.PI / 2; g.add(o); } g.add(at(torus(0.09, 0.015, '#C8302A', met()), x, y + 0.2, 0.12)); g.add(at(cyl(0.01, 0.01, 0.1, '#3A3A3A', met(), 4), x, y + 0.12, 0.12)); }   // valves and their wheels
        for (const x of [-1, 1]) g.add(at(box(0.04, 0.2, 0.14, '#3A3A3A', met()), x * (s.w / 2 - 0.2), y, 0.06));             // brackets
      }
      return g;
    },
  },
  gauge_board: {
    size: { w: [0.8, 1.2], d: 0.04, h: [0.5, 0.6] }, place: 'hang', at: [1.4, 1.6], clear: 0,
    make(r, s, c) {
      const g = new THREE.Group(), n = Math.max(2, Math.round(s.w / 0.35));
      g.add(at(box(s.w, s.h, 0.04, r.pick(GREY), met()), 0, s.h / 2, 0.02));
      for (let i = 0; i < n; i++) dial(g, -s.w / 2 + s.w * (i + 0.5) / n, s.h / 2, 0.02, 0.11);
      return g;
    },
  },
  switchgear: {
    size: { w: [1.6, 3.0], d: [0.7, 0.8], h: [2.0, 2.3] }, place: 'wall', clear: 1.2, tall: true,
    use: s => [work(0, s.d / 2 + 0.4, Math.PI, 1.4, 'throw the switch')],
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick(GREY), n = Math.max(2, Math.round(s.w / 0.6));
      for (let i = 0; i < n; i++) {
        const x = -s.w / 2 + s.w * (i + 0.5) / n, pw = s.w / n - 0.02;
        g.add(at(box(pw, s.h, s.d, col, met()), x, s.h / 2, 0));
        g.add(at(box(0.04, 0.3, 0.06, '#2A2A2E', met()), x + pw / 3, 1.2, s.d / 2 + 0.03));                                  // the handle
        g.add(at(box(pw * 0.6, 0.14, 0.01, '#F0C030', paint()), x, s.h - 0.3, s.d / 2 + 0.006));                             // the danger plate
        g.add(at(ball(0.02, r.pick(LAMP), { ink: false, unlit: true }), x - pw / 4, s.h - 0.55, s.d / 2 + 0.01));
      }
      return g;
    },
  },
  exchange_rack: {
    size: { w: [1.8, 2.6], d: 0.5, h: [2.2, 2.5] }, place: 'free', clear: 0, tall: true,
    use: s => [work(0, s.d / 2 + 0.35, Math.PI, 1.3, 'patch a line'), work(0, -s.d / 2 - 0.35, 0, 1.3, 'patch a line')],
    make(r, s, c) {
      // an exchange frame is full, not a shelf: a steel back plate both faces share, rows of pale relay covers on rails,
      // a lamp at a row's end, jumper wires looping between rows, and the cable ladder along the top. (The old rows of
      // dark bars over a see-through frame read as an empty bookcase.)
      const g = new THREE.Group(), col = r.pick(GREY), n = Math.max(3, Math.round(s.h / 0.3)), iw = s.w - 0.16;
      for (const x of [-1, 1]) g.add(at(box(0.08, s.h, s.d, col, met()), x * (s.w / 2 - 0.04), s.h / 2, 0));
      g.add(at(box(s.w, 0.08, s.d, col, met('x')), 0, s.h - 0.04, 0));
      g.add(at(box(iw, s.h - 0.16, 0.04, '#4A4E54', met()), 0, s.h / 2, 0));                                               // the back plate
      const cover = r.pick(RELAY);
      for (let i = 0; i < n - 1; i++) for (const z of [-1, 1]) {
        const y = 0.2 + i * (s.h - 0.4) / (n - 1), zf = z * (s.d / 2 - 0.1);
        g.add(at(box(iw, 0.025, 0.16, col, met('x')), 0, y, zf));                                                           // the rail
        if (r.chance(0.92)) g.add(at(box(iw - 0.04, 0.17, 0.12, r.chance(0.85) ? cover : r.pick(RELAY), { ...F, mat: 'plastic' }), 0, y + 0.1, zf));   // a row of relay covers
        if (r.chance(0.3)) g.add(at(ball(0.018, r.pick(LAMP), { ink: false, unlit: true }), z * (iw / 2 - 0.06), y + 0.1, z * (s.d / 2 - 0.03)));
        if (r.chance(0.5)) g.add(at(box(iw - 0.3, 0.008, 0.008, r.pick(['#C8302A', '#F4EFE0', '#2E6AB0', '#F0C030']), plas), 0, y + 0.2, z * (s.d / 2 - 0.02)));   // a jumper wire
      }
      g.add(at(box(s.w + 0.1, 0.04, 0.34, '#6A6E72', met('x')), 0, s.h + 0.06, 0));                                       // the cable ladder
      for (let k = 0; k < 3; k++) g.add(at(box(s.w * 0.8, 0.05, 0.05, r.pick(['#2A2A2E', '#3A4A6A', '#5A3A2A']), plas), 0, s.h + 0.11, -0.1 + k * 0.1));   // the cable bundles on it
      return g;
    },
  },
  // ------------------------------------------------------------------ platform
  tea_stall: {
    size: { w: [1.6, 2.2], d: [0.8, 1.0], h: 1.0 }, place: 'wall', gap: 0.85, clear: 1.0,
    use: s => [{ kind: 'buy', x: 0, z: s.d / 2 + 0.35, face: Math.PI, h: s.h, queue: 't1', window: 1, label: 'buy tea' }, work(0, -s.d / 2 - 0.35, 0, s.h, 'pour the tea')],
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick(['#3E6A4A', '#2E4A6A', ...TEAK]);
      g.add(at(box(s.w, s.h, s.d, col, wood()), 0, s.h / 2, 0));
      g.add(at(box(s.w + 0.04, 0.03, s.d + 0.04, STEEL, met('x')), 0, s.h + 0.015, 0));
      g.add(at(cyl(0.12, 0.14, 0.04, '#2A2A2E', met(), 12), -s.w / 4, s.h + 0.05, -0.1));                                  // the stove
      g.add(at(cyl(0.1, 0.12, 0.2, '#9AA0A0', met(), 12), -s.w / 4, s.h + 0.17, -0.1));                                    // the kettle
      for (let i = 0; i < 6; i++) g.add(at(cyl(0.03, 0.025, 0.08, '#DCECEC', { ...F, mat: 'glass' }, 8), s.w / 8 + (i % 3) * 0.08, s.h + 0.04, 0.05 + Math.floor(i / 3) * 0.08));   // the glasses
      for (let i = 0; i < 3; i++) g.add(at(box(0.18, 0.22, 0.1, r.pick(['#E0A030', '#C8302A', '#3E8A4A', '#2E6AB0']), plas), s.w / 2 - 0.15 - i * 0.2, s.h + 0.11, -s.d / 2 + 0.1));   // biscuit jars, packets
      return g;
    },
  },
  station_clock: {
    size: { w: 0.7, d: 0.04, h: 0.7 }, place: 'hang', at: [2.4, 2.7], clear: 0,
    make(r, s, c) {
      const g = new THREE.Group();
      g.add(at(box(0.08, 0.08, 0.45, '#3A3A3A', met('z')), 0, s.h + 0.04, 0.22));
      const cl = new THREE.Group(); cl.position.set(0, s.h / 2, 0.45); cl.rotation.y = Math.PI / 2; g.add(cl);           // two faces, along the platform
      dial(cl, 0, 0, 0, 0.33, '#2A2A2E'); const b = new THREE.Group(); b.rotation.y = Math.PI; dial(b, 0, 0, 0, 0.33, '#2A2A2E'); cl.add(b);
      return g;
    },
  },
  timetable: {
    size: { w: [1.4, 2.0], d: 0.04, h: [0.9, 1.2] }, place: 'hang', at: [1.6, 1.8], clear: 0,
    make(r, s, c) {
      const g = new THREE.Group(), lines = ['TRAINS', ...r.shuffle(['12  PASS  06:40', '24  EXP   09:15', '31  MAIL  13:05', '47  PASS  17:30', '52  EXP   21:50']).slice(0, 4).sort()];
      const pic = flatPic(s.w, s.h, boardTex(lines, '#F4EFE0', '#1F2A3A', 256, 192)); pic.position.set(0, s.h / 2, 0.025); g.add(pic);
      g.add(at(box(s.w + 0.06, s.h + 0.06, 0.02, '#F0C030', paint()), 0, s.h / 2, 0.01));
      return g;
    },
  },
  // ------------------------------------------------------------------ weighbridge
  weigh_display: {
    size: { w: [0.8, 1.0], d: 0.04, h: [0.3, 0.36] }, place: 'hang', at: [1.6, 1.8], clear: 0,
    make(r, s, c) {
      const g = new THREE.Group(), kg = String(r.int(8, 38) * 500).padStart(6, ' ');
      g.add(at(box(s.w, s.h, 0.1, '#2A2A2E', met()), 0, s.h / 2, 0.05));
      const pic = flatPic(s.w - 0.08, s.h - 0.1, boardTex([kg + ' KG'], '#140808', '#FF4030', 256, 64)); pic.position.set(0, s.h / 2, 0.105); g.add(pic);
      return g;
    },
  },
};
// the mechanics' bench: the workshop's bench, for staff only
FURN_WORKS.mech_bench = { ...FURN.workbench, use: s => FURN.workbench.use(s).map(u => ({ ...u, staffOnly: true, label: 'fix a part' })) };
Object.assign(FURN, FURN_WORKS);
