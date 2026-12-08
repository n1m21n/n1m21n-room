// Plan 21 A1: the road builder, checked in node (no browser, no game). Builds every 6 m piece of every road in the
// spiral town as data (world/kits/roads.js) and checks, per road class:
//   lanes   inside the carriageway, clear of the median kerb and of each other (a 1.8 m car), clear of a parked car
//   median  on every divided road's pieces away from junctions, nowhere else; never in a lane
//   paint   never on the median, never in a junction; each junction approach of a marked class has a zebra and a stop line
//   cost    parts per 6 m piece by class, and the parts in the busiest 120 m chunk (a stand-in for draw cost: they bake
//           into a few meshes, so this is vertices, not calls)
//   node tests/road-check.mjs          exit 1 on any failure
import { makeTownPlan, lineD } from '../src/world/townplan.js';
import { toSeed, rng, childSeed } from '../src/world/seed.js';
import { medianW, lanes, parkedCar, MARK, SURFACE } from '../src/world/roadspec.js';
import { roadPiece, junctionFlags } from '../src/world/kits/roads.js';

const PIECE = 6, CAR = 1.8, P = makeTownPlan(toSeed('n1m21n')), fails = [];
const fail = m => { if (fails.length < 40) fails.push(m); else fails.length++; };

// 1. the lane table, per class
const classes = new Map(); for (const R of P.roads) classes.set(R.kind + ':' + R.w, R);
for (const [name, R] of classes) {
  if (R.kind === 'alley') continue;                                     // no cars in a alley
  const m = medianW(R) / 2, L = lanes(R), hw = R.w / 2;
  if (L[0] - CAR / 2 < m + (m ? 0.2 : 0.1)) fail(`${name}: inner lane ${L[0]} touches the median / centre line`);
  if (L.at(-1) + CAR / 2 > hw - 0.3) fail(`${name}: outer lane ${L.at(-1)} runs into the gutter`);
  for (let k = 1; k < L.length; k++) if (L[k] - L[k - 1] < CAR + 0.6) fail(`${name}: lanes ${L[k - 1]} and ${L[k]} too close`);
  if (R.w >= 14 && L.at(-1) + CAR / 2 > parkedCar(R) - CAR / 2) fail(`${name}: a parked car at ${parkedCar(R)} is in the outer lane`);
  if (['spiral', 'radial', 'highway'].includes(R.kind) && R.w >= 14 && !m) fail(`${name}: should be divided`);
}

// 2. every piece of every road
const grid = new Map(), G = 60, gk = (x, z) => Math.floor(x / G) + ',' + Math.floor(z / G);
P.roads.forEach((R, k) => { for (const [x, z] of R.pts) { const key = gk(x, z); (grid.get(key) || grid.set(key, new Set()).get(key)).add(k); } });
const others = k => (x, z) => { const out = new Set(); const i0 = Math.floor(x / G), j0 = Math.floor(z / G);
  for (let i = i0 - 2; i <= i0 + 2; i++) for (let j = j0 - 2; j <= j0 + 2; j++) for (const q of grid.get(i + ',' + j) || []) if (q !== k) out.add(q);
  return [...out].map(q => P.roads[q]); };
// long straight roads (radials, the highway) have few points: index them along their length too
P.roads.forEach((R, k) => { for (let m = 1; m < R.pts.length; m++) { const [ax, az] = R.pts[m - 1], [bx, bz] = R.pts[m], n = Math.ceil(Math.hypot(bx - ax, bz - az) / 20);
  for (let s = 0; s <= n; s++) { const key = gk(ax + (bx - ax) * s / n, az + (bz - az) * s / n); (grid.get(key) || grid.set(key, new Set()).get(key)).add(k); } } });

const stats = {}, chunk = new Map();
let approaches = 0, zebras = 0, stops = 0, medianPieces = 0;
P.roads.forEach((R, k) => {
  if (!SURFACE[R.kind]) return;
  const cum = [0]; for (let m = 1; m < R.pts.length; m++) cum.push(cum[m - 1] + Math.hypot(R.pts[m][0] - R.pts[m - 1][0], R.pts[m][1] - R.pts[m - 1][1]));
  const total = cum.at(-1), N = Math.ceil(total / PIECE);
  const pt = s => { let m = 1; while (m < cum.length - 1 && cum[m] < s) m++; const t = (s - cum[m - 1]) / ((cum[m] - cum[m - 1]) || 1); return [R.pts[m - 1][0] + (R.pts[m][0] - R.pts[m - 1][0]) * t, R.pts[m - 1][1] + (R.pts[m][1] - R.pts[m - 1][1]) * t]; };
  const mids = Array.from({ length: N }, (_, n) => pt(Math.min(total, (n + 0.5) * PIECE)));
  const flags = junctionFlags(mids, others(k), lineD, [R.pts[0], R.pts.at(-1)]), m = medianW(R) / 2, hw = R.w / 2;
  const st = stats[R.kind] ||= { pieces: 0, parts: 0, median: 0, approach: 0 };
  for (let n = 0; n < N; n++) {
    const [ax, az] = pt(n * PIECE), [bx, bz] = pt(Math.min(total, (n + 1) * PIECE)), len = Math.hypot(bx - ax, bz - az); if (len < 0.2) continue;
    const F = flags[n], rp = roadPiece(R, { len, n, ...F, r: rng(childSeed(1, `road${k},${n}`)) });
    const parts = rp.ground.length + rp.solid.length + rp.plants.length + 2 * rp.lamps.length;
    st.pieces++; st.parts += parts; const ck = Math.round(mids[n][0] / 120) + ',' + Math.round(mids[n][1] / 120); chunk.set(ck, (chunk.get(ck) || 0) + parts);
    if (rp.solid.length) { st.median++; medianPieces++; if (!m) fail(`${R.kind}:${R.w} piece ${n}: a median on an undivided road`); if (F.inJ || F.nearJ) fail(`${R.kind} piece ${n}: a median in a junction`); }
    if (m && !F.inJ && !F.nearJ && !rp.solid.length) fail(`${R.kind}:${R.w} piece ${n}: no median`);
    for (const [u, v, l, wd, h, y, col, mat] of rp.ground) {
      if (Math.abs(v) + wd / 2 > hw + 0.01) fail(`${R.kind} piece ${n}: ground part outside the road (v ${v.toFixed(2)}, ${wd})`);
      if (mat === 'paint') {
        if (F.inJ) fail(`${R.kind} piece ${n}: paint inside a junction`);
        if (m && Math.abs(v) - wd / 2 < m - 0.01 && wd < 1) fail(`${R.kind} piece ${n}: paint on the median (v ${v.toFixed(2)})`);
      }
    }
    if (F.approach && !F.inJ && MARK[R.kind].junction) {
      approaches++; st.approach++;
      const z = rp.ground.filter(p => p[7] === 'paint' && p[2] === 3).length, s = rp.ground.filter(p => p[7] === 'paint' && Math.abs(p[2] - 0.3) < 1e-6).length;
      if (z) zebras++; if (s) stops++;
      if (!z || !s) fail(`${R.kind} piece ${n}: junction approach without zebra/stop line`);
      if (!rp.dropKerb) fail(`${R.kind} piece ${n}: approach without a dropped kerb`);
    }
  }
});
const busiest = Math.max(...chunk.values());
console.log('class          pieces  parts/piece  median  approaches');
for (const [k, s] of Object.entries(stats)) console.log(k.padEnd(14), String(s.pieces).padStart(6), (s.parts / s.pieces).toFixed(1).padStart(12), String(s.median).padStart(7), String(s.approach).padStart(11));
console.log(`lanes per class: ${[...classes].map(([n, R]) => `${n} [${lanes(R)}]${medianW(R) ? ' median ' + medianW(R) : ''}`).join(', ')}`);
console.log(`junction approaches ${approaches}: zebras ${zebras}, stop lines ${stops}; median pieces ${medianPieces}`);
console.log(`busiest 120 m chunk: ${busiest} road parts (~${busiest * 24} vertices baked)`);
if (busiest * 24 > 120000) fail(`busiest chunk ${busiest} parts: over the 120k vertex road budget`);
if (fails.length) { console.log(`\nFAIL ${fails.length}:\n  ` + fails.slice(0, 40).join('\n  ')); process.exit(1); }
console.log('PASS');
