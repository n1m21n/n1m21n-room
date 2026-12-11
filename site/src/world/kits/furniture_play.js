// Room pack P8's pieces (research/open-world/objects/pack-p8-play.md); merged into FURN like P1–P7.
// Every piece: built about its own origin, +z its front (the side you use it from), the floor at y = 0.
//   court_lines     a badminton / volleyball court painted on the floor (flat)
//   net_posts       two posts and the net across the court
//   basket_hoop     a backboard and ring on a wall bracket, hung
//   scoreboard      a board of white numbers on black, hung
//   weight_bench    a padded bench under a bar on its rack: work ("lift"), open to all
//   dumbbell_rack   a two-tier rack of dumbbells
//   gym_mirror      a long mirror, hung
//   exercise_mat    a rubber mat on the floor (flat): work ("stretch"), open to all
//   pool_basin      the pool: blue water inside a white coping, two ladders; nobody walks on it
//   lifeguard_chair a tall chair on legs: work (staff only, "keep watch")
//   locker_bank     a row of steel lockers
//   changing_bench  a slatted bench with a coat rail over it: sit
//   seat_row        a row of folding seats; its h is the riser under it (0 on a flat floor): sit at every seat
//   stage_block     the stage: a raised platform with a front skirt, wing curtains: work (staff only, "perform")
//   house_drape     a house curtain in folds beside the screen, hung
//   house_lamp      a low wall light along the hall's sides, hung
//   cinema_screen   a white screen in a black frame, hung
//   projector       a projector on its pedestal, the lamp house and two reels: work (staff only, "run the reel")
//   reel_rack       a rack of film cans
//   kiosk_counter   a ticket or snack counter with a grille: buy (queue), work behind it
//   plant_bench     a slatted bench of potted plants: work (staff only, "tend the plants")
//   music_stand     a band's music stand with a chair: sit ("play")
import * as THREE from 'three';
import { box, cyl, ball, torus, at, flatPic } from '../parts.js';
import { FURN, STEEL } from './furniture.js';
import { F, met, wood, paint, fab, TEAK, boardTex } from './furniture_public.js';

const work = (x, z, face, h, label, staffOnly = true) => ({ kind: 'work', x, z, face, h, staffOnly, label });
const plas = { ...F, mat: 'plastic' }, flatPaint = { ink: false, mat: 'paint' };

export const FURN_PLAY = {
  // ------------------------------------------------------------------ sports hall
  court_lines: {
    size: { w: [6.1, 6.1], d: [13.4, 13.4], h: 0.01 }, place: 'free', clear: 0, flat: true,
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick(['#F4EFE0', '#F0C030']), t = 0.05;
      g.add(at(box(s.w + 0.6, 0.004, s.d + 0.6, r.pick(['#3E6A4A', '#7A4A2E', '#2E4A6A']), flatPaint), 0, 0.002, 0));   // the court's paint
      const line = (w, d, x, z) => g.add(at(box(w, 0.006, d, col, flatPaint), x, 0.005, z));
      for (const x of [-1, 1]) line(t, s.d, x * (s.w / 2 - t / 2), 0);
      for (const x of [-1, 1]) line(t, s.d, x * (s.w / 2 - 0.46), 0);         // the singles lines
      for (const z of [-1, 1]) { line(s.w, t, 0, z * (s.d / 2 - t / 2)); line(s.w, t, 0, z * (s.d / 2 - 0.76)); line(s.w, t, 0, z * 1.98); line(t, s.d / 2 - 1.98, 0, z * (1.98 + (s.d / 2 - 1.98) / 2)); }
      return g;
    },
  },
  net_posts: {
    size: { w: [6.6, 6.6], d: 0.2, h: 1.55 }, place: 'free', clear: 0,
    make(r, s, c) {
      const g = new THREE.Group();
      for (const x of [-1, 1]) { g.add(at(cyl(0.035, 0.035, s.h, '#3A6A4A', met()), x * s.w / 2, s.h / 2, 0)); g.add(at(cyl(0.16, 0.18, 0.06, '#3A3A3A', met()), x * s.w / 2, 0.03, 0)); }
      for (let k = 0; k < 6; k++) g.add(at(box(s.w, 0.008, 0.008, '#2A2A2A', { ink: false, mat: 'fabric' }), 0, s.h - 0.06 - k * 0.14, 0));   // the mesh, as strands
      for (let x = -s.w / 2 + 0.3; x < s.w / 2; x += 0.3) g.add(at(box(0.006, 0.72, 0.006, '#2A2A2A', { ink: false, mat: 'fabric' }), x, s.h - 0.42, 0));
      g.add(at(box(s.w, 0.05, 0.015, '#F4EFE0', fab), 0, s.h - 0.03, 0));
      return g;
    },
  },
  basket_hoop: {
    size: { w: 1.8, d: 1.2, h: 1.05 }, place: 'hang', at: [2.55, 2.6], clear: 0,
    make(r, s, c) {
      const g = new THREE.Group();
      g.add(at(box(0.1, 0.1, 0.9, '#3A3A3A', met('z')), 0, 0.3, 0.45));
      g.add(at(box(s.w, s.h, 0.04, '#F4EFE0', paint()), 0, s.h / 2, 0.9));
      g.add(at(box(0.6, 0.45, 0.042, '#C8302A', { ink: false, mat: 'plastic' }), 0, 0.33, 0.9));
      { const o = at(torus(0.23, 0.012, '#E06A2A', met()), 0, 0.3, 1.15); o.rotation.x = Math.PI / 2; g.add(o); }
      return g;
    },
  },
  scoreboard: {
    size: { w: [1.8, 2.6], d: 0.08, h: [0.9, 1.2] }, place: 'hang', at: [2.6, 3.0], clear: 0,
    make(r, s, c) {
      const g = new THREE.Group(), a = r.int(0, 21), b = r.int(0, 21);
      g.add(at(box(s.w, s.h, s.d, '#1E2A22', paint()), 0, s.h / 2, s.d / 2));
      const pic = flatPic(s.w * 0.9, s.h * 0.8, boardTex(['HOME   GUEST', `${a}  :  ${b}`], '#1E2A22', '#FBF8E8', 256, 128)); pic.position.set(0, s.h / 2, s.d + 0.005); g.add(pic);
      return g;
    },
  },
  // ------------------------------------------------------------------ gym
  weight_bench: {
    size: { w: [1.4, 1.6], d: [1.2, 1.4], h: 1.3 }, place: 'free', clear: 0,
    use: s => [work(0, -s.d / 2 - 0.3, 0, 0.45, 'lift', false)],
    make(r, s, c) {
      const g = new THREE.Group(), pad = r.pick(['#1E1E22', '#8A2A2A', '#2E3A5A']);
      g.add(at(box(0.3, 0.1, s.d * 0.85, pad, fab), 0, 0.45, -0.05));
      for (const z of [-1, 1]) g.add(at(box(0.06, 0.4, 0.06, STEEL, met()), 0, 0.2, z * s.d * 0.35));
      for (const x of [-1, 1]) g.add(at(box(0.06, s.h, 0.06, STEEL, met()), x * 0.55, s.h / 2, s.d * 0.32));
      { const o = at(cyl(0.015, 0.015, s.w, '#C8C8C8', met()), 0, s.h - 0.15, s.d * 0.32); o.rotation.z = Math.PI / 2; g.add(o); }
      for (const x of [-1, 1]) { const o = at(cyl(0.2, 0.2, 0.06, '#1E1E22', plas, 14), x * (s.w / 2 - 0.08), s.h - 0.15, s.d * 0.32); o.rotation.z = Math.PI / 2; g.add(o); }
      return g;
    },
  },
  dumbbell_rack: {
    size: { w: [1.2, 2.0], d: 0.5, h: 0.85 }, place: 'wall', clear: 0.8,
    make(r, s, c) {
      const g = new THREE.Group(), n = Math.max(3, Math.floor(s.w / 0.3));
      for (const [y, z] of [[0.45, -0.08], [0.8, 0.08]]) {
        g.add(at(box(s.w, 0.03, 0.2, STEEL, met('x')), 0, y, z));
        for (let i = 0; i < n; i++) { const x = -s.w / 2 + s.w * (i + 0.5) / n, rr = 0.05 + i * 0.006; for (const dz of [-0.09, 0.09]) { const o = at(cyl(rr, rr, 0.05, '#2A2A2E', met()), x, y + rr, z + dz); o.rotation.x = Math.PI / 2; g.add(o); } }
      }
      for (const x of [-1, 1]) g.add(at(box(0.05, 0.85, 0.4, STEEL, met()), x * s.w / 2, 0.42, 0));
      return g;
    },
  },
  gym_mirror: {
    size: { w: [2.4, 4.0], d: 0.04, h: 1.6 }, place: 'hang', at: [0.4, 0.5], clear: 0,
    make(r, s, c) {
      const g = new THREE.Group();
      g.add(at(box(s.w, s.h, 0.02, '#CFE0E6', { ink: false, mat: 'glass' }), 0, s.h / 2, 0.02));
      g.add(at(box(s.w + 0.06, 0.04, 0.04, '#9AA0A0', met('x')), 0, 0, 0.02)); g.add(at(box(s.w + 0.06, 0.04, 0.04, '#9AA0A0', met('x')), 0, s.h, 0.02));
      return g;
    },
  },
  exercise_mat: {
    size: { w: [0.6, 0.6], d: [1.8, 1.8], h: 0.01 }, place: 'free', clear: 0, flat: true,
    use: s => [work(0, 0, 0, 0.05, 'stretch', false)],
    make(r, s, c) { const g = new THREE.Group(); g.add(at(box(s.w, 0.012, s.d, r.pick(['#2E4A6A', '#6A2E4A', '#3E6A4A']), { ...plas, ink: 0.003 }), 0, 0.006, 0)); return g; },
  },
  // ------------------------------------------------------------------ pool
  pool_basin: {
    size: { w: [7, 10], d: [14, 20], h: 0.3 }, place: 'free', clear: 0,
    make(r, s, c) {
      const g = new THREE.Group(), lanes = Math.max(3, Math.floor(s.w / 2));
      g.add(at(box(s.w + 0.6, 0.3, s.d + 0.6, '#F4F4EE', { ...F, mat: 'paving' }), 0, 0.15, 0));            // the coping
      g.add(at(box(s.w, 0.02, s.d, '#4AA6C8', { ink: false, mat: 'water' }), 0, 0.305, 0));               // the water
      for (let i = 1; i < lanes; i++) g.add(at(box(0.04, 0.02, s.d - 0.4, i % 2 ? '#F0C030' : '#C8302A', plas), -s.w / 2 + s.w * i / lanes, 0.32, 0));
      for (const x of [-1, 1]) for (const dx of [-0.25, 0.25]) { const o = at(torus(0.25, 0.025, '#C8C8C8', met(), Math.PI), x * (s.w / 2 - 1.0) + dx, 0.32, s.d / 2 + 0.3); o.rotation.y = Math.PI / 2; g.add(o); }   // the ladders' rails
      return g;
    },
  },
  lifeguard_chair: {
    size: { w: 0.8, d: 0.9, h: 2.0 }, place: 'free', clear: 0,
    use: s => [work(0, s.d / 2 + 0.3, Math.PI, 1.0, 'keep watch')],
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick(['#F4EFE0', '#C8302A']);
      for (const x of [-1, 1]) for (const z of [-1, 1]) g.add(at(box(0.06, 1.5, 0.06, col, paint()), x * 0.35, 0.75, z * 0.38));
      for (let i = 1; i < 5; i++) g.add(at(box(0.7, 0.04, 0.06, col, paint('x')), 0, i * 0.3, 0.38));
      g.add(at(box(0.7, 0.06, 0.6, col, paint('x')), 0, 1.5, -0.05)); g.add(at(box(0.7, 0.5, 0.05, col, paint('x')), 0, 1.78, -0.35));
      return g;
    },
  },
  // ------------------------------------------------------------------ changing room
  locker_bank: {
    size: { w: [1.8, 3.2], d: 0.5, h: 1.9 }, place: 'wall', clear: 0.9, tall: true,
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick(['#6E8A9A', '#8A9A6E', '#9A8A6E']), n = Math.max(3, Math.round(s.w / 0.4));
      g.add(at(box(s.w, s.h, s.d, col, met()), 0, s.h / 2, 0));
      for (let i = 0; i < n; i++) { const x = -s.w / 2 + s.w * (i + 0.5) / n; g.add(at(box(0.01, s.h - 0.1, 0.01, '#3A3A3A', { ...F, mat: 'steel' }), x + s.w / n / 2, s.h / 2, s.d / 2 + 0.005)); for (const y of [s.h * 0.85, s.h * 0.35]) g.add(at(box(0.18, 0.04, 0.01, '#2A2A2A', { ...F, mat: 'steel' }), x, y, s.d / 2 + 0.006)); g.add(at(box(0.03, 0.08, 0.02, '#C8C8C8', met()), x + 0.1, s.h * 0.55, s.d / 2 + 0.01)); }
      return g;
    },
  },
  changing_bench: {
    size: { w: [1.6, 2.6], d: 0.45, h: 1.7 }, place: 'free', clear: 0,
    use: s => { const n = Math.max(2, Math.floor(s.w / 0.6)); return Array.from({ length: n }, (_, i) => ({ kind: 'sit', x: -s.w / 2 + s.w * (i + 0.5) / n, z: 0.25, face: 0, h: 0.45 })); },
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick(TEAK);
      for (let i = 0; i < 3; i++) g.add(at(box(s.w, 0.03, 0.12, col, wood()), 0, 0.45, -0.15 + i * 0.15));
      for (const x of [-1, 1]) { g.add(at(box(0.05, 0.45, 0.4, STEEL, met()), x * (s.w / 2 - 0.1), 0.22, 0)); g.add(at(box(0.04, s.h, 0.04, STEEL, met()), x * (s.w / 2 - 0.1), s.h / 2, -0.2)); }
      { const o = at(cyl(0.015, 0.015, s.w - 0.2, STEEL, met()), 0, s.h - 0.05, -0.2); o.rotation.z = Math.PI / 2; g.add(o); }
      for (let x = -s.w / 2 + 0.3; x < s.w / 2 - 0.2; x += 0.3) g.add(at(box(0.02, 0.08, 0.02, STEEL, met()), x, s.h - 0.1, -0.2));
      return g;
    },
  },
  // ------------------------------------------------------------------ auditorium
  seat_row: {   // the footprint is the seats alone (0.55 deep); the riser runs on 0.5 m in front of them under the feet
    size: { w: [3, 9], d: 0.55, h: 0 }, place: 'free', clear: 0,
    use: s => { const n = Math.max(2, Math.floor(s.w / 0.55)); return Array.from({ length: n }, (_, i) => ({ kind: 'sit', x: -s.w / 2 + s.w * (i + 0.5) / n, y: s.h, z: 0.4, face: 0, h: 0.45 })); },
    make(r, s, c) {
      const g = new THREE.Group(), n = Math.max(2, Math.floor(s.w / 0.55)), col = r.pick(['#9E2A2B', '#2E4A6A', '#3E6A4A']), y0 = s.h;
      if (y0 > 0.01) g.add(at(box(s.w + 0.02, y0, 1.05, '#6A5A4A', { ...F, mat: 'concrete' }), 0, y0 / 2, 0.25));   // the riser, seats and feet
      g.add(at(box(s.w, 0.05, 0.08, STEEL, met('x')), 0, y0 + 0.12, -0.12));
      for (let i = 0; i < n; i++) g.add(at(box(0.48, 0.08, 0.42, col, fab), -s.w / 2 + s.w * (i + 0.5) / n, y0 + 0.44, 0.02));   // the cushions
      g.add(at(box(s.w - 0.04, 0.5, 0.06, col, fab), 0, y0 + 0.72, -0.24));                                                            // one back down the row (cheap: the seats read by their cushions and arms)
      for (let i = 0; i <= n; i += 2) g.add(at(box(0.04, 0.6, 0.45, '#2A2A2A', met()), -s.w / 2 + s.w * i / n, y0 + 0.3, -0.03));
      return g;
    },
  },
  stage_block: {
    size: { w: [6, 14], d: [3, 5], h: 0.9 }, place: 'wall', clear: 1.5,
    use: s => [{ ...work(0, s.d / 2 - 0.22, 0, 1.0, 'perform'), y: s.h }],   // at the lip, facing the house
    make(r, s, c) {
      const g = new THREE.Group(), cl = r.pick(['#8A1E22', '#5A1E3A', '#2E2A5A']);
      g.add(at(box(s.w, s.h, s.d, r.pick(TEAK), wood('x')), 0, s.h / 2, 0));
      g.add(at(box(s.w, 0.06, 0.02, '#2A2A2A', { ...F, mat: 'steel' }), 0, s.h - 0.05, s.d / 2 + 0.01));
      for (const x of [-1, 1]) g.add(at(box(0.9, 3.4, 0.12, cl, { ...fab, ink: 0.004 }), x * (s.w / 2 - 0.45), s.h + 1.7, s.d / 2 - 0.2));   // the wing curtains
      g.add(at(box(s.w, 0.6, 0.12, cl, { ...fab, ink: 0.004 }), 0, s.h + 3.1, s.d / 2 - 0.2));                                            // the pelmet
      for (const x of [-1, 1]) for (let k = 0; k < 3; k++) g.add(at(box(0.3, 0.1, 0.15, '#4A4A4A', met()), x * (0.6 + k * 0.9), s.h + 0.05, s.d / 2 - 0.12));   // footlights along the lip
      return g;
    },
  },
  house_drape: {   // a house curtain hung in folds, beside the screen
    size: { w: [0.9, 1.3], d: 0.16, h: [3.8, 4.4] }, place: 'hang', at: [0.4, 0.6], clear: 0,
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick(['#8A1E22', '#5A1E3A', '#2E2A5A', '#1E4A44']), n = Math.round(s.w / 0.18);
      for (let i = 0; i < n; i++) g.add(at(box(s.w / n + 0.02, s.h, i % 2 ? 0.07 : 0.14, col, { ...fab, ink: 0.003 }), -s.w / 2 + s.w * (i + 0.5) / n, s.h / 2, i % 2 ? 0.04 : 0.08));
      g.add(at(box(s.w + 0.12, 0.2, 0.16, col, fab), 0, s.h, 0.08));                       // the pelmet
      g.add(at(box(s.w + 0.04, 0.08, 0.17, '#C9A24A', met()), 0, s.h * 0.34, 0.09));        // the tie-back
      return g;
    },
  },
  house_lamp: {    // a low house light on the side wall, left on through the show
    size: { w: 0.24, d: 0.14, h: 0.42 }, place: 'hang', at: [2.3, 2.6], clear: 0,
    make(r, s, c) {
      const g = new THREE.Group(), glow = r.pick(['#FFD58A', '#FFC470', '#FFE2B0']), lit = { ink: false, unlit: true };
      g.add(at(box(0.1, 0.3, 0.03, '#C9A24A', met()), 0, 0.16, 0.015));
      g.add(at(box(s.w, 0.16, 0.12, glow, lit), 0, 0.28, 0.08));
      g.add(at(box(s.w + 0.04, 0.03, 0.14, '#3A2E22', met()), 0, 0.37, 0.08));
      return g;
    },
  },
  cinema_screen: {
    size: { w: [5, 9], d: 0.1, h: [2.4, 3.6] }, place: 'hang', at: [1.6, 1.9], clear: 0,
    make(r, s, c) {
      const g = new THREE.Group();
      g.add(at(box(s.w + 0.4, s.h + 0.4, 0.06, '#121214', { ...F, mat: 'paint' }), 0, s.h / 2, 0.03));
      g.add(at(box(s.w, s.h, 0.02, '#F4F2EA', { ink: false, unlit: true }), 0, s.h / 2, 0.07));
      // the picture on it: a still of the film, its own sky, land, sun and two people
      const lit = { ink: false, unlit: true }, w = s.w - 0.3, h = s.h - 0.3, [sky, land, sun] = r.pick([['#7FB2D9', '#4F7A4A', '#F7E27A'], ['#E8946A', '#6A3A4A', '#F9D56E'], ['#2E3A6A', '#1E2A34', '#E9EEF4'], ['#B9D6C8', '#B08A4A', '#FBF3C4']]);
      g.add(at(box(w, h, 0.01, sky, lit), 0, s.h / 2, 0.085));
      g.add(at(box(w, h * 0.34, 0.01, land, lit), 0, 0.15 + h * 0.17, 0.095));
      g.add(at(box(h * 0.16, h * 0.16, 0.01, sun, lit), w * r.range(-0.35, 0.35), 0.15 + h * 0.78, 0.095));
      let x = w * r.range(-0.3, 0);
      for (let i = 0; i < 2; i++, x += w * r.range(0.14, 0.3)) {
        const tall = h * r.range(0.38, 0.55), cl = r.pick(['#C8553D', '#2E2A5A', '#8A1E22', '#1E4A3A']);
        g.add(at(box(tall * 0.3, tall, 0.01, cl, lit), x, 0.15 + h * 0.1 + tall / 2, 0.105));
        g.add(at(box(tall * 0.22, tall * 0.22, 0.01, '#8A5A3A', lit), x, 0.15 + h * 0.1 + tall * 1.12, 0.105));
      }
      return g;
    },
  },
  // ------------------------------------------------------------------ projection room
  projector: {
    size: { w: [0.7, 0.9], d: [1.3, 1.5], h: 1.6 }, place: 'wall', clear: 1.0,
    use: s => [work(0.55, 0, -Math.PI / 2, 1.2, 'run the reel')],
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick(['#4A5A4A', '#3A3A44', '#6A5A3A']);
      g.add(at(box(0.5, 0.9, 0.6, col, met()), 0, 0.45, 0));                                               // the pedestal
      g.add(at(box(0.4, 0.5, 0.9, col, met('z')), 0, 1.15, 0.05));                                           // the lamp house and mechanism
      { const o = at(cyl(0.07, 0.07, 0.3, '#1E1E22', met()), 0, 1.15, -s.d / 2 + 0.05); o.rotation.x = Math.PI / 2; g.add(o); }   // the lens, to the port in the wall behind
      for (const [y, z] of [[1.55, 0.25], [1.55, -0.25]]) { const o = at(cyl(0.3, 0.3, 0.05, '#9AA0A0', met()), 0, y, z); o.rotation.z = Math.PI / 2; g.add(o); }
      return g;
    },
  },
  reel_rack: {
    size: { w: [0.8, 1.4], d: 0.4, h: 1.6 }, place: 'wall', clear: 0.6, tall: true,
    make(r, s, c) {
      const g = new THREE.Group(), n = Math.max(2, Math.floor(s.w / 0.4));
      for (const x of [-1, 1]) g.add(at(box(0.03, s.h, s.d, STEEL, met()), x * s.w / 2, s.h / 2, 0));
      for (let k = 0; k < 4; k++) { const y = 0.1 + k * 0.45; g.add(at(box(s.w, 0.02, s.d, STEEL, met('x')), 0, y, 0)); for (let i = 0; i < n; i++) if (r.chance(0.8)) { const o = at(cyl(0.17, 0.17, 0.05, r.pick(['#9AA0A0', '#8A6A3A', '#5A6A7A']), met()), -s.w / 2 + s.w * (i + 0.5) / n, y + 0.19, 0); o.rotation.x = Math.PI / 2; g.add(o); } }
      return g;
    },
  },
  // ------------------------------------------------------------------ kiosk
  kiosk_counter: {
    size: { w: [1.4, 2.0], d: 0.6, h: 1.0 }, place: 'wall', gap: 0.85, clear: 1.0,
    use: s => [{ kind: 'buy', x: 0, z: s.d / 2 + 0.35, face: Math.PI, h: s.h, queue: 'k1', window: 1, label: 'buy a ticket' }, work(0, -s.d / 2 - 0.35, 0, s.h, 'sell')],
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick(['#3E6A4A', '#2E4A6A', ...TEAK]);
      g.add(at(box(s.w, s.h, s.d, col, wood('x')), 0, s.h / 2, 0));
      g.add(at(box(s.w + 0.04, 0.04, s.d + 0.04, '#C9BFA6', { ...F, mat: 'wood' }), 0, s.h + 0.02, 0));
      for (let x = -s.w / 2 + 0.05; x <= s.w / 2; x += 0.12) g.add(at(box(0.015, 0.9, 0.015, STEEL, met()), x, s.h + 0.47, s.d / 2 - 0.05));   // the grille
      g.add(at(box(s.w, 0.03, 0.04, STEEL, met('x')), 0, s.h + 0.93, s.d / 2 - 0.05));
      return g;
    },
  },
  // ------------------------------------------------------------------ glasshouse
  plant_bench: {
    size: { w: [2.0, 3.6], d: [0.8, 1.0], h: 0.8 }, place: 'free', clear: 0,
    use: s => [work(0, s.d / 2 + 0.35, Math.PI, 0.8, 'tend the plants'), work(0, -s.d / 2 - 0.35, 0, 0.8, 'tend the plants')],
    make(r, s, c) {
      const g = new THREE.Group(), n = Math.max(3, Math.floor(s.w / 0.35)), m = Math.max(2, Math.floor(s.d / 0.35));
      for (let k = 0; k < 4; k++) g.add(at(box(s.w, 0.03, s.d / 4 - 0.02, '#8A7A5A', wood('x')), 0, s.h, -s.d / 2 + s.d * (k + 0.5) / 4));
      for (const x of [-1, 1]) for (const z of [-1, 1]) g.add(at(box(0.05, s.h, 0.05, '#6A6A6A', met()), x * (s.w / 2 - 0.05), s.h / 2, z * (s.d / 2 - 0.05)));
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { if (r.chance(0.2)) continue; const x = -s.w / 2 + s.w * (i + 0.5) / n, z = -s.d / 2 + s.d * (j + 0.5) / m; g.add(at(cyl(0.09, 0.07, 0.14, '#B8603A', { ...F, mat: 'concrete' }, 8), x, s.h + 0.08, z)); g.add(at(ball(r.range(0.1, 0.17), r.pick(['#3E7A3A', '#5A8A3A', '#2E6A4A']), { ...F, mat: 'leaf' }, 1, r.range(0.8, 1.4), 1), x, s.h + 0.25, z)); }
      return g;
    },
  },
  // ------------------------------------------------------------------ bandstand
  music_stand: {
    size: { w: 0.7, d: 0.9, h: 1.2 }, place: 'free', clear: 0,
    use: s => [{ kind: 'sit', x: 0, z: -0.2, face: 0, h: 0.45, label: 'play' }],
    make(r, s, c) {
      const g = new THREE.Group();
      g.add(at(cyl(0.012, 0.012, 1.1, '#2A2A2A', met()), 0, 0.55, 0.3));
      { const o = at(box(0.5, 0.35, 0.02, '#2A2A2A', met('x')), 0, 1.15, 0.3); o.rotation.x = -0.35; g.add(o); }
      { const o = at(box(0.4, 0.28, 0.005, '#F4EFE0', { ink: 0.002, mat: 'paper' }), 0, 1.16, 0.29); o.rotation.x = -0.35; g.add(o); }
      g.add(at(box(0.42, 0.04, 0.4, '#3A3A40', met()), 0, 0.45, -0.25));
      for (const x of [-1, 1]) for (const z of [-1, 1]) g.add(at(box(0.025, 0.45, 0.025, STEEL, met()), x * 0.18, 0.22, -0.25 + z * 0.17));
      g.add(at(box(0.42, 0.4, 0.03, '#3A3A40', met()), 0, 0.7, -0.44));
      return g;
    },
  },
};
Object.assign(FURN, FURN_PLAY);
