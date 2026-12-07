// Seeded surface finishes: floors and walls as small seamless canvas tiles drawn in the riso way (flat fills, ink
// joints, a little hand wobble). A finish = { tex, tile } where tile is the real size in metres one texture covers.
// Same (kind, colours, seed) -> same cached texture.
import { canvasTex } from './parts.js';
import { rng } from './seed.js';
import { PAL } from '../textures.js';

const CACHE = new Map();
const S = 256;                                  // texture px (one tile)
const shade = (hex, k) => {                     // k < 0 darker toward deep indigo, > 0 lighter
  const n = parseInt(hex.slice(1), 16), c = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  const to = k < 0 ? [20, 11, 82] : [255, 255, 255], a = Math.abs(k);
  return `rgb(${c.map((v, i) => Math.round(v + (to[i] - v) * a)).join(',')})`;
};
const ink = (g, w, a = 1) => { g.strokeStyle = `rgba(11,11,11,${a})`; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; };
function wob(g, x0, y0, x1, y1, r, amp = 1.2) {           // a hand-drawn straight line
  g.beginPath(); g.moveTo(x0 + r.jitter(amp), y0 + r.jitter(amp));
  const n = 4;
  for (let i = 1; i <= n; i++) g.lineTo(x0 + (x1 - x0) * i / n + r.jitter(amp), y0 + (y1 - y0) * i / n + r.jitter(amp));
  g.stroke();
}

const FLOOR = {
  planks(g, r, c) {                             // board width ~ tile/5, staggered butt joints
    const n = 5, bw = S / n;
    for (let i = 0; i < n; i++) {
      g.fillStyle = shade(c.a, r.range(-0.08, 0.08)); g.fillRect(i * bw, 0, bw, S);
      ink(g, 1, 0.18); for (let k = 0; k < 3; k++) { const x = i * bw + r.range(6, bw - 6); wob(g, x, 0, x + r.jitter(4), S, r, 2); }
      ink(g, 2.2, 0.85); wob(g, i * bw, 0, i * bw, S, r);
      const y = r.range(0.15, 0.85) * S; ink(g, 2, 0.8); wob(g, i * bw, y, (i + 1) * bw, y, r);
    }
  },
  tiles(g, r, c) {                              // square tiles, 4 per tile, ink grout
    const n = 4, tw = S / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { g.fillStyle = shade(c.a, r.range(-0.05, 0.06)); g.fillRect(i * tw, j * tw, tw, tw); }
    ink(g, 2.4, 0.8); for (let i = 0; i <= n; i++) { wob(g, i * tw, 0, i * tw, S, r, 0.8); wob(g, 0, i * tw, S, i * tw, r, 0.8); }
  },
  checker(g, r, c) {
    const n = 4, tw = S / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { g.fillStyle = (i + j) % 2 ? c.a : c.b; g.fillRect(i * tw, j * tw, tw, tw); }
    ink(g, 1.6, 0.6); for (let i = 0; i <= n; i++) { wob(g, i * tw, 0, i * tw, S, r, 0.6); wob(g, 0, i * tw, S, i * tw, r, 0.6); }
  },
  terrazzo(g, r, c) {                           // the Indian / mid-century chip floor
    g.fillStyle = c.a; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 260; i++) {
      g.fillStyle = r.pick([c.b, PAL.white, shade(c.a, -0.3), PAL.ink, c.b]);
      const x = r.f() * S, y = r.f() * S, s = r.range(2, 7);
      g.beginPath(); g.moveTo(x, y - s); g.lineTo(x + s, y + r.jitter(s)); g.lineTo(x - s * 0.7, y + s); g.fill();
    }
  },
  lino(g, r, c) {
    g.fillStyle = c.a; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 140; i++) { g.fillStyle = r.chance(0.5) ? shade(c.a, 0.25) : shade(c.a, -0.2); g.fillRect(r.f() * S, r.f() * S, 2, 2); }
  },
  carpet(g, r, c) {                             // flat-weave: stripes or a diamond lattice
    g.fillStyle = c.a; g.fillRect(0, 0, S, S);
    if (r.chance(0.5)) { g.fillStyle = c.b; for (let y = 0; y < S; y += 32) g.fillRect(0, y, S, 10); }
    else { ink(g, 3, 0.55); g.strokeStyle = c.b; for (let k = -S; k < 2 * S; k += 64) { wob(g, k, 0, k + S, S, r, 0.6); wob(g, k + S, 0, k, S, r, 0.6); } }
  },
  concrete(g, r, c) {
    g.fillStyle = c.a; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(20,11,82,${r.range(0.03, 0.08)})`; g.beginPath(); g.ellipse(r.f() * S, r.f() * S, r.range(8, 40), r.range(5, 20), r.f() * 3, 0, 7); g.fill(); }
    ink(g, 1.4, 0.5); wob(g, 0, S - 1, S, S - 1, r); wob(g, S - 1, 0, S - 1, S, r);
  },
};

const WALL = {
  tile(g, r, c) {                               // subway / square ceramic: bath and kitchen splash
    const metro = r.chance(0.6), rows = metro ? 8 : 5, cols = metro ? 4 : 5, th = S / rows, tw = S / cols;
    g.fillStyle = c.a; g.fillRect(0, 0, S, S);
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { g.fillStyle = shade(c.a, r.range(-0.04, 0.07)); g.fillRect(i * tw + (metro && j % 2 ? tw / 2 : 0), j * th, tw, th); }
    ink(g, 1.8, 0.7);
    for (let j = 0; j <= rows; j++) wob(g, 0, j * th, S, j * th, r, 0.5);
    for (let j = 0; j < rows; j++) for (let i = 0; i <= cols; i++) { const x = i * tw + (metro && j % 2 ? tw / 2 : 0); wob(g, x % (S + 1), j * th, x % (S + 1), (j + 1) * th, r, 0.4); }
  },
  stripe(g, r, c) {                             // wallpaper stripes
    g.fillStyle = c.a; g.fillRect(0, 0, S, S);
    const n = r.pick([4, 6, 8]), w = S / n;
    g.fillStyle = c.b; for (let i = 0; i < n; i += 2) g.fillRect(i * w + w * 0.2, 0, w * 0.6, S);
  },
  pattern(g, r, c) {                            // wallpaper motif: dots, leaves or little suns
    g.fillStyle = c.a; g.fillRect(0, 0, S, S);
    const kind = r.pick(['dots', 'leaf', 'sun']), n = 4, s = S / n;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = (i + (j % 2) * 0.5 + 0.25) * s, y = (j + 0.5) * s;
      g.fillStyle = c.b; ink(g, 1.6, 0.6);
      if (kind === 'dots') { g.beginPath(); g.arc(x, y, s * 0.12, 0, 7); g.fill(); }
      else if (kind === 'leaf') { g.beginPath(); g.ellipse(x, y, s * 0.22, s * 0.09, -0.6, 0, 7); g.fill(); g.stroke(); }
      else { g.beginPath(); g.arc(x, y, s * 0.1, 0, 7); g.fill(); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; wob(g, x + Math.cos(a) * s * 0.15, y + Math.sin(a) * s * 0.15, x + Math.cos(a) * s * 0.22, y + Math.sin(a) * s * 0.22, r, 0.3); } }
    }
  },
  brick(g, r, c) {                              // exposed brick (cafes, lofts, facades)
    const rows = 8, cols = 4, bh = S / rows, bw = S / cols;
    g.fillStyle = shade(c.a, 0.35); g.fillRect(0, 0, S, S);
    for (let j = 0; j < rows; j++) for (let i = -1; i <= cols; i++) {
      g.fillStyle = shade(c.a, r.range(-0.15, 0.1));
      g.fillRect(i * bw + (j % 2) * bw / 2 + 2, j * bh + 2, bw - 4, bh - 4);
    }
    ink(g, 1.2, 0.35); for (let j = 0; j <= rows; j++) wob(g, 0, j * bh, S, j * bh, r, 0.5);
  },
  board(g, r, c) {                              // board-marked concrete: 16 shuttering boards, tie holes on a 0.6 m grid
    g.fillStyle = c.a; g.fillRect(0, 0, S, S);
    const n = 16, bh = S / n;
    for (let j = 0; j < n; j++) { g.fillStyle = shade(c.a, r.range(-0.07, 0.05)); g.fillRect(0, j * bh, S, bh); }
    for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(20,11,82,${r.range(0.03, 0.07)})`; g.fillRect(r.f() * S, Math.floor(r.f() * n) * bh + r.range(1, bh - 2), r.range(20, 90), 1.2); }
    ink(g, 1, 0.22); for (let j = 0; j <= n; j++) wob(g, 0, j * bh, S, j * bh, r, 0.3);
    g.fillStyle = 'rgba(11,11,11,0.45)'; for (const y of [S / 8, S * 5 / 8]) for (const x of [S / 8, S * 3 / 8, S * 5 / 8, S * 7 / 8]) { g.beginPath(); g.arc(x, y, 2.4, 0, 7); g.fill(); }
  },
  panel(g, r, c) {                              // precast panel: speckled face, a deep joint on the tile edge
    g.fillStyle = c.a; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 260; i++) { g.fillStyle = r.chance(0.5) ? 'rgba(255,255,255,0.12)' : `rgba(20,11,82,${r.range(0.05, 0.12)})`; g.fillRect(r.f() * S, r.f() * S, 2, 2); }
    for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(20,11,82,0.05)'; g.fillRect(r.f() * S, 0, r.range(3, 10), S * r.range(0.3, 1)); }   // rain streaks
    ink(g, 3, 0.55); wob(g, 0, 1.5, S, 1.5, r, 0.3); wob(g, 1.5, 0, 1.5, S, r, 0.3);
  },
  plaster(g, r, c) {
    g.fillStyle = c.a; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 30; i++) { g.fillStyle = r.chance(0.5) ? 'rgba(255,255,255,0.10)' : 'rgba(20,11,82,0.05)'; g.beginPath(); g.ellipse(r.f() * S, r.f() * S, r.range(10, 50), r.range(6, 24), r.f() * 3, 0, 7); g.fill(); }
  },
};

// size in metres one texture covers
const TILE = { planks: 1.6, tiles: 1.2, checker: 1.2, terrazzo: 1.0, lino: 1.0, carpet: 1.2, concrete: 2.0, tile: 0.9, stripe: 1.0, pattern: 1.0, brick: 1.2, plaster: 1.5, board: 2.4, panel: 3.0 };

// the material each finish is, for relief, highlight and wear (Block M)
const FINISH_MAT = { planks: 'wood', tiles: 'glaze', checker: 'lino', terrazzo: 'stone', lino: 'lino', carpet: 'fabric', concrete: 'concrete', tile: 'paving', stripe: 'paper', pattern: 'paper', brick: 'brick', plaster: 'plaster', board: 'wood', panel: 'paint' };
export const FLOOR_KINDS = Object.keys(FLOOR), WALL_KINDS = Object.keys(WALL);
// plan 20 T1a: wear drawn into the tile itself, scattered (the tile repeats, so nothing here may be placed: placed wear
// is a decal, kits/detail.js). wear 1..7 picks one of seven variants of a finish (0: none), so a street of rooms costs at
// most eight textures per finish. Low contrast: the repeat must not show
export const WEAR_VARIANTS = 7;
function drawWear(g, r, kind) {
  const floor = !!FLOOR[kind], dk = a => `rgba(20,11,82,${a})`, brown = a => `rgba(70,46,24,${a})`;
  if (floor) {
    for (let i = 0; i < r.int(6, 12); i++) {                     // heel scuffs: short dark arcs
      g.strokeStyle = dk(r.range(0.06, 0.13)); g.lineWidth = r.range(1, 2.2); g.beginPath();
      const x = r.f() * S, y = r.f() * S, rr = r.range(6, 18), a0 = r.f() * 6.3; g.arc(x, y, rr, a0, a0 + r.range(0.4, 1.2)); g.stroke();
    }
    if (r.chance(0.5)) { g.fillStyle = brown(r.range(0.03, 0.06)); g.beginPath(); g.ellipse(r.f() * S, r.f() * S, r.range(5, 12), r.range(3, 8), r.f() * 3, 0, 7); g.fill(); }   // an old spill (small: the tile repeats)
    if ((kind === 'tiles' || kind === 'checker') && r.chance(0.6)) {   // one cracked tile
      const n = 4, tw = S / n, i = r.int(0, n - 1), j = r.int(0, n - 1); ink(g, 1.2, 0.45);
      wob(g, i * tw + r.range(4, tw / 2), j * tw + 2, i * tw + r.range(tw / 2, tw - 4), (j + 1) * tw - 2, r, 2.5);
    }
    if (kind === 'planks') { g.fillStyle = dk(0.35); for (let i = 0; i < 10; i++) { const x = (r.int(0, 4) + 0.5) * S / 5, y = r.f() * S; g.fillRect(x - 1, y, 2, 2); } }   // nail heads
    if (kind === 'terrazzo' || kind === 'concrete') for (let i = 0; i < 3; i++) { g.fillStyle = 'rgba(255,255,255,0.06)'; g.beginPath(); g.ellipse(r.f() * S, r.f() * S, r.range(20, 50), r.range(10, 26), r.f() * 3, 0, 7); g.fill(); }   // polished paths
  } else {
    for (let i = 0; i < r.int(2, 5); i++) { g.fillStyle = dk(0.45); g.beginPath(); g.arc(r.f() * S, r.f() * S, 1.3, 0, 7); g.fill(); }   // nail holes
    for (let i = 0; i < r.int(1, 3); i++) { g.fillStyle = 'rgba(255,255,255,0.14)'; const x = r.f() * S, y = r.f() * S; g.fillRect(x, y, r.range(6, 12), r.range(3, 6)); g.fillRect(x + r.range(30, 70), y + r.jitter(4), r.range(6, 12), r.range(3, 6)); }   // tape left behind
    if (r.chance(0.5)) { g.fillStyle = 'rgba(255,255,255,0.07)'; g.fillRect(r.f() * S * 0.6, r.f() * S * 0.6, r.range(40, 90), r.range(50, 110)); }   // a paler patch where something hung
    if (r.chance(0.5)) { g.strokeStyle = dk(0.18); g.lineWidth = 0.8; for (let k = 0; k < 3; k++) { const x = r.f() * S, y = r.f() * S; wob(g, x, y, x + r.range(10, 40), y + r.jitter(6), r, 0.8); } }   // pencil marks
  }
}
// plan 20 T10: the tablet tier (open/main.js sets it before the town is built; lab.html with &tier=low): the worn
// variants are drawn at half size (a clean finish stays as it is, it is shared with the outsides)
export const DETAIL_TIER = { low: false };
export function finish(kind, a, b = PAL.white, seed = 1, wear = 0) {
  wear = Math.max(0, Math.min(WEAR_VARIANTS, wear | 0));
  const half = wear && DETAIL_TIER.low, key = `${kind}|${a}|${b}|${seed}` + (wear ? `|w${wear}` : '') + (half ? '|h' : '');
  if (CACHE.has(key)) return CACHE.get(key);
  const draw = FLOOR[kind] || WALL[kind];
  if (!draw) throw new Error('unknown finish ' + kind);
  const r = rng(seed);
  const out = { kind, tex: canvasTex(half ? S / 2 : S, half ? S / 2 : S, g => { if (half) g.scale(0.5, 0.5); draw(g, r, { a, b }); if (wear) drawWear(g, rng(seed * 31 + wear * 7919), kind); }), tile: TILE[kind] };
  out.tex.userData.mat = FINISH_MAT[kind];                       // what a tiledBox wearing it is made of (world/materials.js)
  CACHE.set(key, out);
  return out;
}
