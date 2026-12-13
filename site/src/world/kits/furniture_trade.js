// Room pack P5's pieces (research/open-world/objects/pack-p5-trade.md); merged into FURN like P1–P4.
// Every piece: built about its own origin, +z its front (the side you use it from), the floor at y = 0.
//   stall_counter    the seller's low counter with a tarazu, wall to wall less a gap: buy in front (queue), work behind
//   goods_plinth     stepped tiers of heaps and baskets on the back wall
//   sack_stack       jute sacks on a pallet, stacked
//   crate_stack      wooden or plastic crates against a wall
//   platform_scale   the green weighing platform and its dial column: work (staff only, "weigh")
//   cold_rack        a steel rack of plastic crates: work (staff only, "take a crate")
//   cooling_unit     the cold room's evaporator, hung high
//   produce_heap     onions, potatoes or chillies heaped on jute: watch round it ("bid")
//   auction_stand    the auctioneer's low platform and lectern: work (staff only)
//   reception_desk   the hotel counter (rooms give it gap for the clerk): buy (queue, "take a room"), work behind
//   cash_counter     the restaurant's till counter: buy (queue, "pay"), work behind
//   key_rack         pigeonholes of keys, hung
//   luggage_rack     a folding rack with a suitcase
//   cafe_table       a steel-topped table for four, chairs on its two long sides (inside its pad): sit
//   menu_board       the board of dishes, hung
import * as THREE from 'three';
import { box, cyl, ball, at, flatPic } from '../parts.js';
import { FURN, STEEL } from './furniture.js';
import { F, met, wood, paint, fab, TEAK, boardTex, steelChair, files } from './furniture_public.js';

const work = (x, z, face, h, label) => ({ kind: 'work', x, z, face, h, staffOnly: true, label });
const JUTE = ['#C9A86A', '#B8955A', '#D4B67A'], SACK = ['#E8D9A8', '#D9C48E', '#C9B27A', '#F0E6C4'];
const PRODUCE = { onion: ['#B4485A', '#C0606A', '#9E3A4E'], potato: ['#C8A26A', '#B8915A', '#D4B07A'], chilli: ['#C8302A', '#B3262E', '#D84A3A'],
  tomato: ['#D8402E', '#C83A2A', '#E05A3A'], coconut: ['#7A5A3A', '#8C6A44', '#6A4A2E'], gourd: ['#6A9A3A', '#5A8A34', '#7AAA44'] };
const CRATE = ['#2E6AB0', '#C8402E', '#3E8A4A', '#E0A030'];
const stone = { ...F, mat: 'stone' }, plas = { ...F, mat: 'plastic' };

// a heap: a few big lumps for the mass, a scatter on top for the grain
function heap(g, r, cx, cz, w, d, h, cols, y0 = 0) {
  g.add(at(ball(0.5, cols[0], { ...F, mat: 'fabric' }, w, h * 2, d), cx, y0, cz));
  for (let i = 0; i < Math.round(6 + w * d * 6); i++) {
    const a = r.range(0, Math.PI * 2), k = Math.sqrt(r.f()) * 0.42, x = Math.cos(a) * k * w, z = Math.sin(a) * k * d, y = y0 + h * Math.sqrt(Math.max(0, 1 - (2 * k) ** 2));
    g.add(at(ball(r.range(0.035, 0.05), r.pick(cols), { ink: 0.002, mat: 'fabric' }), cx + x, y, cz + z));
  }
}
// a tarazu: the brass beam balance hung from a post
function tarazu(g, x, y, z) {
  const brass = '#C8A040', bm = { ...F, mat: 'metal' };
  g.add(at(cyl(0.01, 0.01, 0.45, '#3A3A3A', bm, 5), x, y + 0.225, z));
  g.add(at(box(0.36, 0.015, 0.015, brass, bm), x, y + 0.42, z));
  for (const s of [-1, 1]) g.add(at(cyl(0.08, 0.06, 0.02, brass, bm, 10), x + s * 0.17, y + 0.2, z));
}
// a counter (stall, reception, till): the body, a top, its uses on both sides
const counterUse = (label, sell, q) => s => {
  const n = s.w > 2.6 ? 2 : 1, out = [];
  for (let i = 0; i < n; i++) {
    const x = -s.w / 2 + s.w * (i + 0.5) / n;
    out.push({ kind: 'buy', x, z: s.d / 2 + 0.35, face: Math.PI, h: s.h, queue: `${q}${i + 1}`, window: i + 1, label });
    out.push(work(x, -s.d / 2 - 0.35, 0, s.h, sell));
  }
  return out;
};

export const FURN_TRADE = {
  // ------------------------------------------------------------------ stall
  stall_counter: {
    size: { w: [1.6, 3.2], d: 0.6, h: 0.8 }, place: 'run', clear: 0.8,
    use: counterUse('buy', 'sell', 's'),
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick([...TEAK, '#6A7A5A', '#9A8A6A']);
      g.add(at(box(s.w, s.h - 0.04, s.d, col, wood()), 0, (s.h - 0.04) / 2, 0));
      g.add(at(box(s.w + 0.04, 0.04, s.d + 0.06, r.pick(JUTE), fab), 0, s.h - 0.02, 0));                            // the jute over the top
      const kinds = r.shuffle(Object.keys(PRODUCE)).slice(0, Math.max(1, Math.floor(s.w / 0.9)));
      kinds.forEach((k, i) => heap(g, r.child('h' + i), -s.w / 2 + s.w * (i + 0.5) / (kinds.length + 0.6), 0.05, 0.5, 0.36, 0.16, PRODUCE[k], s.h));
      tarazu(g, s.w / 2 - 0.3, s.h, -0.1);
      return g;
    },
  },
  goods_plinth: {
    size: { w: [1.6, 3.2], d: [0.6, 0.8], h: 1.0 }, place: 'wall', clear: 0.5,
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick(['#9A948A', '#A89A80', '#8A8478']), n = 3;
      for (let i = 0; i < n; i++) {
        const td = s.d * (n - i) / n, th = s.h * (i + 1) / n, z = -s.d / 2 + td / 2;
        g.add(at(box(s.w, th, td, col, stone), 0, th / 2, z));
        const front = -s.d / 2 + td - s.d / n / 2, ks = r.shuffle(Object.keys(PRODUCE)), k = Math.max(1, Math.floor(s.w / 0.6));
        for (let j = 0; j < k; j++) {
          const x = -s.w / 2 + s.w * (j + 0.5) / k, cols = PRODUCE[ks[(i + j) % ks.length]];
          if (r.chance(0.35)) { g.add(at(cyl(0.2, 0.15, 0.14, r.pick(JUTE), fab, 10), x, th + 0.07, front)); g.add(at(ball(0.17, cols[0], fab, 1, 0.5, 1), x, th + 0.14, front)); }   // a basket
          else heap(g, r.child('p' + i + j), x, front, s.w / k * 0.8, s.d / n * 0.7, 0.12, cols, th);
        }
      }
      return g;
    },
  },
  // ------------------------------------------------------------------ shed, auction floor
  sack_stack: {
    size: { w: [1.2, 2.0], d: [0.8, 1.2], h: [0.7, 1.4] }, place: 'free', clear: 0.6,
    make(r, s, c) {
      const g = new THREE.Group(), nx = Math.max(1, Math.round(s.w / 0.62)), nz = Math.max(1, Math.round(s.d / 0.4)), ny = Math.max(1, Math.round((s.h - 0.12) / 0.24));
      g.add(at(box(s.w, 0.12, s.d, '#8A6A44', wood()), 0, 0.06, 0));                                                   // the pallet
      const col = r.pick(SACK), tie = '#5A4430';
      let up = nx;                                                                                                          // sacks along the layer below
      for (let y = 0; y < ny && up > 0; y++, up -= r.chance(0.7) ? 1 : 0) {                                                 // each course is set in from the one under it
        const run = s.w / nx * up;
        for (let x = 0; x < up; x++) for (let z = 0; z < nz; z++) {
          if (y === ny - 1 && r.chance(0.3)) continue;                                                                        // the top course half-taken
          const sc = r.chance(0.85) ? col : r.pick(SACK), rx = s.w / nx * 0.52, px = -run / 2 + s.w / nx * (x + 0.5) + r.jitter(0.03);
          const py = 0.12 + 0.13 + y * 0.23, pz = -s.d / 2 + s.d * (z + 0.5) / nz + r.jitter(0.02), turn = r.jitter(0.12);
          g.add(at(ball(1, sc, { ink: 0.004, mat: 'fabric' }, rx, 0.14, s.d / nz * 0.52), px, py, pz, turn));                // a filled sack sags round
          g.add(at(box(0.05, 0.07, 0.09, tie, { ...F, mat: 'fabric' }), px + (x % 2 ? rx : -rx), py + 0.03, pz, turn));      // its tied mouth
        }
      }
      return g;
    },
  },
  crate_stack: {
    size: { w: [0.8, 1.4], d: [0.5, 0.6], h: [0.6, 1.5] }, place: 'wall', clear: 0.4,
    make(r, s, c) {
      const g = new THREE.Group(), plastic = r.chance(0.5), n = Math.max(1, Math.round(s.w / 0.6)), m = Math.max(1, Math.round(s.h / 0.3));
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
        if (j === m - 1 && r.chance(0.4)) continue;
        const col = plastic ? r.pick(CRATE) : r.pick(['#B8915A', '#A07A4A', '#C8A26A']);
        g.add(at(box(s.w / n - 0.03, 0.28, s.d - 0.02, col, plastic ? plas : wood()), -s.w / 2 + s.w * (i + 0.5) / n, 0.14 + j * 0.3, 0, r.jitter(0.05)));
      }
      return g;
    },
  },
  platform_scale: {
    size: { w: [0.8, 1.0], d: [0.9, 1.0], h: 1.2 }, place: 'wall', clear: 0.8,
    use: s => [work(s.w / 2 - 0.1, s.d / 2 + 0.3, Math.PI, 1.1, 'weigh')],
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick(['#3E6A4A', '#2E5A7A', '#4A5A3A']);
      g.add(at(box(s.w, 0.12, s.d - 0.25, col, met('x')), 0, 0.06, 0.125));                                              // the platform
      g.add(at(box(s.w - 0.1, 0.012, s.d - 0.35, '#5A5A60', met('x')), 0, 0.126, 0.125));
      g.add(at(box(0.16, s.h, 0.16, col, met()), 0, s.h / 2, -s.d / 2 + 0.1));                                          // the column
      const dial = at(cyl(0.16, 0.16, 0.06, '#FBF8E8', { ...F, mat: 'paper' }, 16), 0, s.h - 0.05, -s.d / 2 + 0.2); dial.rotation.x = Math.PI / 2; g.add(dial);   // the dial
      if (r.chance(0.6)) g.add(at(box(0.8, 0.28, 0.5, r.pick(SACK), { ...F, mat: 'fabric' }), 0, 0.26, 0.15, r.jitter(0.2)));   // a sack on it
      return g;
    },
  },
  produce_heap: {
    size: { w: [1.3, 2.0], d: [1.1, 1.6], h: [0.35, 0.6] }, place: 'free', clear: 0.7,
    use: s => [-1, 1].map(k => ({ kind: 'watch', x: r0(k * s.w / 5), z: k * (s.d / 2 + 0.3), face: k > 0 ? Math.PI : 0, h: 1.5, label: 'bid' })),
    make(r, s, c) {
      const g = new THREE.Group();
      g.add(at(box(s.w + 0.2, 0.01, s.d + 0.2, r.pick(JUTE), fab), 0, 0.005, 0, r.jitter(0.1)));                       // the jute under it
      heap(g, r, 0, 0, s.w * 0.85, s.d * 0.85, s.h, PRODUCE[r.pick(Object.keys(PRODUCE))], 0.01);
      return g;
    },
  },
  auction_stand: {
    size: { w: [1.4, 2.0], d: [1.0, 1.2], h: 1.45 }, place: 'wall', clear: 0.8,
    use: s => [work(0, s.d / 2 - 0.22, 0, 1.45, 'call the bids')],
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick(TEAK);
      g.add(at(box(s.w, 0.4, s.d, '#9A948A', stone), 0, 0.2, 0));                                                       // the platform
      g.add(at(box(0.7, 0.75, 0.4, col, wood()), 0, 0.4 + 0.375, -s.d / 2 + 0.3));                                     // the lectern
      files(g, 0, 1.15, -s.d / 2 + 0.3, r.child('ledger'), 1, 0.3, 0.22);
      return g;
    },
  },
  // ------------------------------------------------------------------ cold room
  cold_rack: {
    size: { w: [1.0, 1.8], d: 0.5, h: [1.8, 2.0] }, place: 'wall', clear: 0.8, tall: true,
    use: s => [work(0, s.d / 2 + 0.35, Math.PI, 1.1, 'take a crate')],
    make(r, s, c) {
      const g = new THREE.Group(), n = 4;
      for (const x of [-1, 1]) for (const z of [-1, 1]) g.add(at(box(0.035, s.h, 0.035, STEEL, met()), x * (s.w / 2 - 0.02), s.h / 2, z * (s.d / 2 - 0.02)));
      for (let i = 0; i < n; i++) {
        const y = 0.1 + i * (s.h - 0.2) / (n - 1);
        g.add(at(box(s.w, 0.02, s.d, STEEL, met('x')), 0, y, 0));
        if (i === n - 1) continue;
        const k = Math.max(1, Math.floor(s.w / 0.55)), col = r.pick(CRATE);
        for (let j = 0; j < k; j++) if (r.chance(0.8)) g.add(at(box(s.w / k - 0.05, 0.26, s.d - 0.06, col, plas), -s.w / 2 + s.w * (j + 0.5) / k, y + 0.14, 0));
      }
      return g;
    },
  },
  cooling_unit: {
    size: { w: [0.9, 1.3], d: 0.04, h: [0.45, 0.55] }, place: 'hang', at: [2.2, 2.4], clear: 0,
    make(r, s, c) {
      const g = new THREE.Group();
      g.add(at(box(s.w, s.h, 0.38, '#C9CDD2', met('x')), 0, s.h / 2, 0.19));
      for (const x of [-1, 1]) { const f = at(cyl(0.16, 0.16, 0.02, '#3A3A40', met(), 14), x * s.w / 4, s.h / 2, 0.39); f.rotation.x = Math.PI / 2; g.add(f); }   // the fan grilles
      g.add(at(cyl(0.015, 0.015, 0.6, '#C9CDD2', met(), 6), s.w / 2 - 0.1, -0.3, 0.1));                                // the drain pipe
      return g;
    },
  },
  // ------------------------------------------------------------------ hotel, restaurant
  reception_desk: {
    size: { w: [1.8, 2.6], d: 0.6, h: 1.05 }, place: 'wall', gap: 0.95, clear: 1.0,
    use: counterUse('take a room', 'the desk', 'r'),
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick(TEAK);
      g.add(at(box(s.w, s.h - 0.05, s.d, col, wood()), 0, (s.h - 0.05) / 2, 0));
      g.add(at(box(s.w + 0.06, 0.05, s.d + 0.08, r.pick(['#2A2420', '#E8E0D0', '#5A3A2A']), { ...F, mat: 'stone' }), 0, s.h - 0.025, 0.02));
      g.add(at(cyl(0.05, 0.06, 0.05, '#C8A040', { ...F, mat: 'metal' }, 10), s.w / 4, s.h + 0.025, 0.1));                // the bell
      files(g, -s.w / 4, s.h, 0, r.child('reg'), 1, 0.34, 0.25);                                                        // the register
      return g;
    },
  },
  // the front desk of a works, a yard or a ground: the same desk, where a caller asks, books or pays
  enquiry_desk: {
    size: { w: [1.2, 1.8], d: 0.55, h: 1.02 }, place: 'wall', gap: 0.85, clear: 0.9,
    use: counterUse('ask at the desk', 'the desk', 'e'),
    make(r, s, c) { return FURN_TRADE.reception_desk.make(r, s, c); },
  },
  cash_counter: {
    size: { w: [1.4, 2.0], d: 0.6, h: 0.95 }, place: 'wall', gap: 0.85, clear: 1.0,
    use: counterUse('pay', 'take the money', 'c'),
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick([...TEAK, '#5E7C6A']);
      g.add(at(box(s.w, s.h, s.d, col, wood()), 0, s.h / 2, 0));
      g.add(at(box(s.w + 0.04, 0.03, s.d + 0.04, STEEL, met('x')), 0, s.h + 0.015, 0));
      g.add(at(box(0.36, 0.12, 0.3, '#3A3A40', met()), s.w / 4, s.h + 0.09, -0.05));                                    // the till
      for (let i = 0; i < 3; i++) g.add(at(cyl(0.07, 0.07, 0.2, '#DCECEC', { ...F, mat: 'glass' }, 10), -s.w / 2 + 0.2 + i * 0.18, s.h + 0.13, 0.12));   // sweet jars
      return g;
    },
  },
  key_rack: {
    size: { w: [0.6, 1.0], d: 0.04, h: [0.5, 0.7] }, place: 'hang', at: [1.4, 1.6], clear: 0,
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick(TEAK), nx = Math.max(3, Math.round(s.w / 0.12)), ny = Math.max(3, Math.round(s.h / 0.14));
      g.add(at(box(s.w, s.h, 0.1, col, wood()), 0, s.h / 2, 0.05));
      for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
        const x = -s.w / 2 + s.w * (i + 0.5) / nx, y = s.h * (j + 0.5) / ny;
        g.add(at(box(s.w / nx - 0.012, s.h / ny - 0.012, 0.02, '#2A1E16', { ...F, mat: 'wood' }), x, y, 0.095));
        if (r.chance(0.6)) g.add(at(box(0.02, 0.05, 0.01, '#C8A040', { ...F, mat: 'metal' }), x, y - 0.01, 0.11));
      }
      return g;
    },
  },
  luggage_rack: {
    size: { w: [0.6, 0.9], d: 0.45, h: 0.5 }, place: 'wall', clear: 0.5,
    make(r, s, c) {
      const g = new THREE.Group(), col = r.pick(TEAK);
      for (const x of [-1, 1]) for (const z of [-1, 1]) g.add(at(box(0.03, s.h, 0.03, col, wood('y')), x * (s.w / 2 - 0.03), s.h / 2, z * (s.d / 2 - 0.03)));
      for (const z of [-1, 0, 1]) g.add(at(box(s.w, 0.015, 0.05, '#5A3A2A', fab), 0, s.h, z * (s.d / 2 - 0.08)));
      if (r.chance(0.7)) g.add(at(box(s.w - 0.1, 0.22, s.d - 0.08, r.pick(['#2A2A30', '#7A2A2A', '#2E4A6A', '#6A5A3A']), { ...F, mat: 'plastic' }), 0, s.h + 0.12, 0));   // a suitcase
      return g;
    },
  },
  cafe_table: {
    size: { w: [1.1, 1.3], d: [0.7, 0.8], h: 0.75 }, place: 'free', clear: 0.15, pad: 0.5,
    use: s => [-1, 1].flatMap(side => [-1, 1].map(k => ({ kind: 'sit', x: k * s.w / 4, z: side * s.d / 2 + side * 0.3, face: side > 0 ? Math.PI : 0, h: 0.45, label: 'sit' }))),
    make(r, s, c) {
      const g = new THREE.Group(), bd = s.d, top = r.pick([STEEL, '#C9BFA6', '#E8E0D0']);
      g.add(at(box(s.w, 0.03, bd, top, met('x')), 0, s.h - 0.015, 0));
      for (const x of [-1, 1]) for (const z of [-1, 1]) g.add(at(cyl(0.018, 0.018, s.h - 0.03, '#3A3A40', met(), 6), x * (s.w / 2 - 0.06), (s.h - 0.03) / 2, z * (bd / 2 - 0.06)));
      const ccol = r.pick(['#3A3A40', '#C8402E', '#2E6AB0', STEEL]);
      for (const side of [-1, 1]) for (const k of [-1, 1]) {
        const ch = steelChair(r.child('c' + side + k), { w: 0.42, d: 0.44, h: 0.85 }, ccol, false);
        ch.position.set(k * s.w / 4, 0, side * (bd / 2 + 0.25)); ch.rotation.y = side > 0 ? Math.PI : 0; g.add(ch);
      }
      return g;
    },
  },
  menu_board: {
    size: { w: [0.9, 1.3], d: 0.04, h: [0.6, 0.8] }, place: 'hang', at: [1.7, 1.9], clear: 0,
    make(r, s, c) {
      const g = new THREE.Group(), items = r.shuffle(['PLATE 60', 'TEA 10', 'DOSA 30', 'PURI BHAJI 25', 'LASSI 20', 'SAMOSA 8', 'RICE PLATE 40']).slice(0, 4);
      const pic = flatPic(s.w, s.h, boardTex(['MENU', ...items], r.pick(['#1F3A2A', '#2A2420', '#1F3A5A']), '#FBF8E8', 256, 256));
      pic.position.set(0, s.h / 2, 0.025); g.add(pic);
      g.add(at(box(s.w + 0.05, s.h + 0.05, 0.02, r.pick(TEAK), wood()), 0, s.h / 2, 0.01));
      return g;
    },
  },
  // ------------------------------------------------------------------ the slaughterhouse's cutting hall
  // the overhead rail: two steel posts, the rail between them at a reach over the head, S-hooks hung along it, and the
  // steel gutter on the floor under it that carries the wash water to the drain
  hook_rail: {
    size: { w: [2.4, 4.2], d: 0.45, h: [2.5, 2.8] }, place: 'free', clear: 0.5, tall: true,
    use: s => [work(0, s.d / 2 + 0.35, Math.PI, 1.6, 'move the hooks along')],
    make(r, s, c) {
      const g = new THREE.Group(), post = 0.07;
      for (const x of [-1, 1]) {
        g.add(at(box(post, s.h, post, STEEL, met()), x * (s.w / 2 - post / 2), s.h / 2, 0));
        g.add(at(box(0.3, 0.02, 0.3, STEEL, met('x')), x * (s.w / 2 - post / 2), 0.01, 0));                                 // its foot plate
      }
      g.add(at(box(s.w, 0.08, 0.06, STEEL, met('x')), 0, s.h - 0.04, 0));                                                    // the rail
      for (let x = -s.w / 2 + 0.3; x < s.w / 2 - 0.25; x += r.range(0.3, 0.45)) {
        const y = s.h - 0.08, l = r.range(0.22, 0.32);
        g.add(at(box(0.012, l, 0.012, '#8A9098', met()), x, y - l / 2, 0));                                                // the hook's shank
        g.add(at(box(0.012, 0.012, 0.07, '#8A9098', met('z')), x, y - l, 0.03));                                           // and its turn
        g.add(at(box(0.012, 0.05, 0.012, '#8A9098', met()), x, y - l + 0.025, 0.065));
      }
      g.add(at(box(s.w - 0.2, 0.03, 0.22, '#5A6068', met('x')), 0, 0.015, 0));                                               // the gutter
      g.add(at(box(s.w - 0.3, 0.005, 0.14, '#3E5A66', { ink: false, mat: 'glass' }), 0, 0.032, 0));                           // wet in it
      return g;
    },
  },
  // the cutting table: a steel top with a lip, a shelf under it, a wooden block, a scale pan and a tray of knives
  steel_table: {
    size: { w: [1.6, 2.2], d: [0.75, 0.9], h: 0.9 }, place: 'wall', clear: 0.8,
    use: s => [work(-s.w / 4, s.d / 2 + 0.3, Math.PI, 0.9, 'cut and weigh'), work(s.w / 4, s.d / 2 + 0.3, Math.PI, 0.9, 'cut and weigh')],
    make(r, s, c) {
      const g = new THREE.Group();
      for (const x of [-1, 1]) for (const z of [-1, 1]) g.add(at(box(0.04, s.h - 0.04, 0.04, STEEL, met()), x * (s.w / 2 - 0.05), (s.h - 0.04) / 2, z * (s.d / 2 - 0.05)));
      g.add(at(box(s.w, 0.04, s.d, STEEL, met('x')), 0, s.h - 0.02, 0));                                                     // the top
      for (const z of [-1, 1]) g.add(at(box(s.w, 0.04, 0.02, STEEL, met('x')), 0, s.h + 0.02, z * (s.d / 2 - 0.01)));        // its lip
      g.add(at(box(s.w - 0.1, 0.02, s.d - 0.1, STEEL, met('x')), 0, 0.22, 0));                                                 // the shelf
      const bk = r.pick([-1, 1]);
      g.add(at(cyl(0.22, 0.24, 0.16, r.pick(TEAK), wood('y'), 10), bk * s.w / 4, s.h + 0.08, 0));                               // the block
      g.add(at(box(0.36, 0.03, 0.26, '#B8BEC4', met('x')), -bk * s.w / 4, s.h + 0.015, -0.1));                                  // the tray
      for (let i = 0; i < 3; i++) g.add(at(box(0.22, 0.01, 0.025, '#D8DCE0', met('x')), -bk * s.w / 4, s.h + 0.035, -0.18 + i * 0.07));
      g.add(at(cyl(0.16, 0.16, 0.02, '#C8CCD0', met('x'), 12), -bk * s.w / 4, s.h + 0.01, 0.2));                                // the scale's pan
      for (let i = 0, n = Math.min(r.int(1, 3), Math.floor((s.w - 0.2) / 0.6)); i < n; i++) g.add(at(box(0.5, 0.18, 0.36, r.pick(CRATE), plas), -s.w / 2 + 0.35 + i * 0.6, 0.33, 0));   // crates on the shelf
      return g;
    },
  },
};
// the guest bed: the home bed, lain on from its foot (the head is on the wall, a nightstand at one side)
FURN_TRADE.guest_bed = { ...FURN.bed, size: { ...FURN.bed.size, w: [1.2, 1.6] }, use: s => [{ kind: 'lie', x: 0, z: s.d / 2 - 0.35, face: 0, label: 'lie down' }] };
function r0(v) { return Math.round(v * 100) / 100; }
Object.assign(FURN, FURN_TRADE);
