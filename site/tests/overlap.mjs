// Plan 10 C1/C4: nothing planned stands inside anything else. Over 40 city streets (the core chunks of ten world seeds)
// every building, piece of street furniture and parked vehicle is a box (vehicles turned as parked); any two that
// overlap by more than 5 cm are named with their position. Plans only, no browser: runs after every build.
//   node tests/overlap.mjs [--seeds a,b,c]
import { planChunk, citySolids, CORE } from '../src/open/citygen.js';
import { toSeed } from '../src/world/seed.js';
import { vehicleBox, laneZ, depth as depthOf } from '../src/world/footprint.js';
const depth = (a, b) => depthOf(a, b, TOL);
const si = process.argv.indexOf('--seeds');
const SEEDS = si > 0 ? process.argv[si + 1].split(',') : ['n1m21n', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
const TOL = 0.05;
const fromRect = (r, what) => ({ x: (r[0] + r[2]) / 2, z: (r[1] + r[3]) / 2, hx: (r[2] - r[0]) / 2, hz: (r[3] - r[1]) / 2, ry: 0, what });
let streets = 0; const hits = [];
for (const seed of SEEDS) {
  const W = toSeed(seed);
  for (let i = CORE.i[0]; i <= CORE.i[1]; i++) for (let j = CORE.j[0]; j <= CORE.j[1]; j++) {
    const p = planChunk(W, i, j); if (p.zone !== 'city' || !p.st || p.edge) continue; streets++;
    const sol = citySolids(p), boxes = [];
    // citySolids: lots first, then items, then retaining walls (the order it pushes them in)
    let k = 0;
    for (const lot of p.st.lots) boxes.push(fromRect(sol[k++], `building ${lot.side}${lot.i}`));
    for (const it of p.st.items) boxes.push(fromRect(sol[k++], it.id));
    for (; k < sol.length; k++) boxes.push(fromRect(sol[k], 'wall'));
    for (const v of p.vehicles || []) {
      boxes.push({ ...vehicleBox(v.plan, v.x, v.z, v.ry), what: 'parked ' + v.plan.kind });
    }
    // C2: a street with traffic keeps each direction's lane (as wide as a van, 2 m) clear of everything planned
    if (p.st.road >= 6) for (const dir of [-1, 1]) boxes.push({ x: p.x, z: p.z + laneZ(p.st, dir, false), hx: p.st.L / 2, hz: 1.0, ry: 0, what: 'lane ' + (dir > 0 ? 'east' : 'west') });
    for (let a = 0; a < boxes.length; a++) for (let b = a + 1; b < boxes.length; b++) {
      const A = boxes[a], B = boxes[b];
      if (A.what === 'wall' && B.what === 'wall') continue;
      if (A.what.startsWith('lane') && (B.what === 'wall' || B.what.startsWith('lane'))) continue;   // walls carry a raised road; lanes are apart by construction
      const d = depth(A, B); if (d > TOL) hits.push(`${seed} ${p.key} (${p.st.kind}): ${A.what} and ${B.what} overlap ${d.toFixed(2)} m at x ${((A.x + B.x) / 2).toFixed(1)} z ${((A.z + B.z) / 2).toFixed(1)}`);
    }
  }
}
const by = {}; for (const h of hits) { const k = h.replace(/^.*\): /, '').replace(/ overlap.*/, '').replace(/building [NS]\d+/g, 'building'); by[k] = (by[k] || 0) + 1; }
console.log(`overlap: ${streets} streets, ${hits.length} overlaps`);
if (hits.length) { console.log('by pair:', Object.entries(by).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(' | ')); for (const h of hits.slice(0, 30)) console.log('  ' + h); }
process.exit(hits.length ? 1 : 0);
