// Lane: vehicles (plan 28 core). A bare four-way junction with no yield rules at all: every car is IDM down its own
// route plus the shared-space claim (src/open/agents/space.js), its driver shaped by a mind (agents/temper.js).
//   overlap  no two cars inside each other (true boxes)       flow    cars through per minute
//   stuck    longest a car stood wanting to go                temper  the rushed cross faster than the calm
import { makeSpace, depth } from '../../../src/open/agents/space.js';
import { driveKnobs } from '../../../src/open/agents/temper.js';
import { idm } from '../../../src/world/traffic.js';
import { rng } from '../../../src/world/seed.js';

export const uses = ['src/open/agents/space.js', 'src/open/agents/temper.js', 'src/world/traffic.js'];

const ARM = 70, EDGE = 8, OFF = 2, LEN = 4.2, WID = 1.8;
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];                       // heading into the middle from W, E, N, S
const left = ([x, z]) => [z, -x];
function route(a, b) {                                                 // arm a in, arm b out (b !== a)
  const u = DIRS[a], v = [-DIRS[b][0], -DIRS[b][1]], nu = left(u), nv = left(v), pts = [];
  const p0 = [-u[0] * ARM + nu[0] * OFF, -u[1] * ARM + nu[1] * OFF], e0 = [-u[0] * EDGE + nu[0] * OFF, -u[1] * EDGE + nu[1] * OFF];
  const e1 = [v[0] * EDGE + nv[0] * OFF, v[1] * EDGE + nv[1] * OFF], p1 = [v[0] * ARM + nv[0] * OFF, v[1] * ARM + nv[1] * OFF];
  const c0 = [e0[0] + u[0] * 6, e0[1] + u[1] * 6], c1 = [e1[0] - v[0] * 6, e1[1] - v[1] * 6];
  const line = (A, B) => { const n = Math.ceil(Math.hypot(B[0] - A[0], B[1] - A[1]) / 0.5); for (let i = 0; i < n; i++) pts.push([A[0] + (B[0] - A[0]) * i / n, A[1] + (B[1] - A[1]) * i / n]); };
  line(p0, e0);
  for (let i = 0; i < 40; i++) { const s = i / 40, q = 1 - s; pts.push([0, 1].map(k => q * q * q * e0[k] + 3 * q * q * s * c0[k] + 3 * q * s * s * c1[k] + s * s * s * e1[k])); }
  line(e1, p1); pts.push(p1);
  const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = cum[cum.length - 1], inEnd = ARM - EDGE, outStart = total - (ARM - EDGE);
  const at = d => {
    d = Math.min(total, Math.max(0, d)); let lo = 0, hi = cum.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= d) lo = m; else hi = m; }
    const A = pts[lo], B = pts[Math.min(hi, pts.length - 1)], L = Math.max(1e-6, cum[hi] - cum[lo]), t = Math.min(1, (d - cum[lo]) / L);
    const x = A[0] + (B[0] - A[0]) * t, z = A[1] + (B[1] - A[1]) * t, h = Math.atan2(B[0] - A[0], B[1] - A[1]);
    return { x, z, h, box: Math.abs(x) < EDGE + 0.5 && Math.abs(z) < EDGE + 0.5 };
  };
  return { a, b, at, total, inEnd, outStart };
}

function run(seed, SECS = 180, DT = 1 / 20) {
  const r = rng(seed), space = makeSpace(), cars = [], next = DIRS.map(() => r.range(0, 4));
  let id = 0, arrived = 0, done = 0, worst = 0, longest = 0; const trips = { calm: [], rush: [] };
  const leg = c => c.d + LEN / 2 < c.R.inEnd ? 'in' + c.R.a : c.d - LEN / 2 > c.R.outStart ? 'out' + c.R.b : 'J' + c.id;
  for (let t = 0; t < SECS; t += DT) {
    for (let a = 0; a < 4; a++) if ((next[a] -= DT) <= 0) {           // a car arrives at each arm every 6-12 s
      next[a] = r.range(6, 12); arrived++;
      const b = r.chance(0.6) ? (a ^ 1) : r.pick([0, 1, 2, 3].filter(k => k !== a && k !== (a ^ 1)));
      const R = route(a, b); if (cars.some(c => c.R.a === a && c.d < LEN + 6)) continue;
      const person = { traits: { A: r.range(0, 1), C: r.range(0, 1) }, mood: { arousal: r.range(0, 1), stress: r.range(0, 1), valence: r.range(0, 1) } };
      const K = driveKnobs({ v0: r.range(8.5, 13), T: r.range(1, 1.8), a: r.range(1, 1.6), b: r.range(1.5, 2.2), s0: r.range(1.5, 2.5) }, person, { late: r.range(0, 1) });
      cars.push({ id: 'c' + id++, R, d: 0, v: K.d.v0 * 0.6, K, wait: 0, still: 0, born: t });
    }
    const G = cars.map(c => ({ c, g: leg(c) }));
    const room = space.tick(cars.map(c => ({ id: c.id, x: 0, z: 0, v: c.v, want: c.K.d.v0, acc: c.K.d.a, hl: LEN / 2, hw: WID / 2, at: d => c.R.at(c.d + d), group: G.find(g => g.c === c).g, push: c.K.push, margin: c.K.margin })), DT);
    for (const c of cars) {
      const g = leg(c); let gap = 1e9, dv = 0;
      for (const o of cars) {                                         // the car ahead on the same leg: plain IDM
        if (o === c || leg(o) !== g) continue; const s = (o.d - c.d);
        if (o.R !== c.R && g.startsWith('out')) { const s2 = (o.d - o.R.outStart) - (c.d - c.R.outStart); if (s2 > 0 && s2 - LEN < gap) { gap = s2 - LEN; dv = c.v - o.v; } continue; }
        if (s > 0 && s - LEN < gap) { gap = s - LEN; dv = c.v - o.v; }
      }
      const rm = room.get(c.id); if (rm < gap) { gap = Math.max(0.1, rm); dv = c.v; }
      c.acc = Math.max(-9, idm(c.K.d, c.v, gap, dv));
    }
    for (const c of cars) {
      if (leg(c).startsWith('out') && c.d - c.R.outStart > 20) (c.K.rush > 0.55 ? trips.rush : c.K.rush < 0.4 ? trips.calm : []).push(c.v);
      c.v = Math.max(0, c.v + c.acc * DT); const room1 = room.get(c.id);
      c.d += Math.min(c.v * DT, room1 === Infinity ? Infinity : room1);
      if (c.v < 0.2) { c.still += DT; c.wait += DT; longest = Math.max(longest, c.still); } else { c.still = 0; c.wait = Math.max(0, c.wait - DT); }
    }
    for (let i = cars.length - 1; i >= 0; i--) if (cars[i].d >= cars[i].R.total - 0.1) { const c = cars[i]; done++;  cars.splice(i, 1); }
    const B = cars.map(c => { const p = c.R.at(c.d); return { x: p.x, z: p.z, h: p.h, hl: LEN / 2, hw: WID / 2 }; });
    for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) worst = Math.max(worst, depth(B[i], B[j]));
  }
  const avg = a => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
  return { worst, perMin: done / (SECS / 60), share: done / Math.max(1, arrived - cars.length * 0), longest, rush: avg(trips.rush), calm: avg(trips.calm), nr: trips.rush.length, nc: trips.calm.length, left: cars.length };
}

export { run };
export const cases = [11, 22, 33].map((seed, k) => ({
  id: `space@${k + 1}`, lane: 'vehicles', row: 'B4', what: `four-way junction, shared space only (seed ${seed})`,
  run() {
    const r = run(seed);
    return [
      { name: 'overlap', value: r.worst, bar: 0.05, unit: 'm', ok: r.worst <= 0.05 },
      { name: 'flow', value: r.share, bar: 0.8, unit: '×', ok: r.share >= 0.8, note: `${r.perMin.toFixed(1)}/min through, ${r.left} still on` },
      { name: 'stuck', value: r.longest, bar: 30, unit: 's', ok: r.longest <= 30 },
      { name: 'temper', value: r.calm ? r.rush / r.calm : 0, bar: 1.05, unit: '×', ok: r.rush >= 1.05 * r.calm, note: `open-road speed rushed ${r.rush.toFixed(1)} calm ${r.calm.toFixed(1)} m/s` },
    ];
  },
}));
