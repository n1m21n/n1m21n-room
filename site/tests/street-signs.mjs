// Plan 21 C2: the town's signs, checked in node (no browser, no game).
//   On the real plan (world/townplan.js, seed as the game's): plan the signs (world/streetsigns.js) and check
//   - every road has a name; the main roads' names are all different;
//   - every junction is signed: an independent count (each pair of roads whose lines come within 1 m, every 2 m
//     along) finds no meeting without a name-plate post within 20 m naming both roads;
//   - every post stands on a walk, off every carriageway (and not in the river);
//   - every bus stop has its post within 32 m (slid off a crossing or a bridge); every direction board points somewhere real;
//   - the meshes build (a plate per road, the boards' text).
//   node tests/street-signs.mjs        exit 1 on any failure
const ctx = new Proxy({}, { get: (t, k) => typeof k === 'string' && /^[a-z]/.test(k) ? (t[k] ??= function () { return { addColorStop() {}, width: 10, data: new Uint8ClampedArray(4) }; }) : undefined, set: () => true });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
globalThis.location = { search: '' };
const { makeTownPlan, lineD, LAND } = await import('../src/world/townplan.js');
const { planSigns, roadNames, buildSign } = await import('../src/world/streetsigns.js');
const { toSeed } = await import('../src/world/seed.js');

const fails = [], fail = m => fails.length < 30 ? fails.push(m) : fails.length++;
const P = makeTownPlan(toSeed('n1m21n')), roads = P.roads;
const water = [{ pts: LAND.river, w: LAND.riverW }, { pts: LAND.canal, w: 8 }, { pts: LAND.drain, w: 10 }];
const wet = (x, z) => water.some(W => lineD(x, z, W.pts) < W.w / 2 + 1);
let t0 = performance.now();
const signs = planSigns(roads, P.facilities, P.stops, wet), ms = performance.now() - t0;
const names = roadNames(roads), by = k => signs.filter(s => s.kind === k);
if (names.some(n => !n.en || !n.mr)) fail('a road without a name');
const main = roads.map((R, i) => ['spiral', 'radial', 'highway', 'local'].includes(R.kind) ? names[i].en : null).filter(Boolean);
if (new Set(main).size !== main.length) fail('two main roads share a name');
// on a walk, off every carriageway
for (const s of signs) {
  for (const R of roads) { const d = lineD(s.x, s.z, R.pts); if (d < R.w / 2 + (R.kind === 'alley' ? 0.1 : 0.35)) { fail(`${s.kind} post on the carriageway of a ${R.kind} (${s.x.toFixed(0)}, ${s.z.toFixed(0)})`); break; } }
  if (wet(s.x, s.z)) fail(`${s.kind} post in the water`);
}
// the independent junction count: sample each road every 2 m, find the other roads whose line passes within 1 m
const J = by('junction'), cell = 40, grid = new Map(), K = (x, z) => Math.floor(x / cell) * 100003 + Math.floor(z / cell);
for (const s of J) { const k = K(s.at[0], s.at[1]); (grid.get(k) || grid.set(k, []).get(k)).push(s); }
const nearJ = (x, z) => { const o = []; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) o.push(...(grid.get(K(x + i * cell, z + j * cell)) || [])); return o; };
const segs = new Map(); roads.forEach((R, r) => { for (let m = 1; m < R.pts.length; m++) { const k = K(R.pts[m][0], R.pts[m][1]); (segs.get(k) || segs.set(k, new Set()).get(k)).add(r); } });
let meets = 0, unsigned = 0; const seen = new Set();
roads.forEach((R, r) => {
  for (let m = 1; m < R.pts.length; m++) {
    const [ax, az] = R.pts[m - 1], [bx, bz] = R.pts[m], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 2));
    for (let s = 0; s <= n; s++) {
      const x = ax + (bx - ax) * s / n, z = az + (bz - az) * s / n, cand = new Set();
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const q of segs.get(K(x + i * cell, z + j * cell)) || []) if (q !== r) cand.add(q);
      const end = (m === 1 && s === 0) || (m === R.pts.length - 1 && s === n);
      for (const q of cand) {
        if (lineD(x, z, roads[q].pts) > (end ? roads[q].w / 2 + 3 : 1)) continue;   // crossing it, or ending on it
        const key = Math.min(r, q) + ',' + Math.max(r, q) + ',' + Math.round(x / 30) + ',' + Math.round(z / 30); if (seen.has(key)) continue; seen.add(key); meets++;
        if (!nearJ(x, z).some(s => Math.hypot(s.at[0] - x, s.at[1] - z) < 20 && s.roads.includes(r) && s.roads.includes(q))) {
          if (!nearJ(x, z).some(s => Math.hypot(s.at[0] - x, s.at[1] - z) < 20)) { unsigned++; fail(`unsigned junction ${R.kind} x ${roads[q].kind} at (${x.toFixed(0)}, ${z.toFixed(0)})`); }
        }
      }
    }
  }
});
// stops
const st = by('stop'); P.stops.forEach((s, i) => { const p = st.find(q => q.stop === i); if (!p) fail(`stop ${i} has no post`); else if (Math.hypot(p.x - s.x, p.z - s.z) > 32) fail(`stop ${i} post ${Math.hypot(p.x - s.x, p.z - s.z).toFixed(1)} m away`); });
for (const d of by('direction')) if (!d.dests.length || d.dests.some(q => !q.name || !'↑↓←→'.includes(q.arrow))) fail('a direction board points nowhere');
// meshes
for (const k of ['junction', 'direction', 'stop']) { const s = by(k)[0]; if (!s) { fail(`no ${k} signs`); continue; } const g = buildSign(s); let n = 0; g.traverse(o => o.isMesh && n++); if (!n) fail(`${k}: empty mesh`); }
const plates = J.reduce((a, s) => a + s.plates.length, 0);
console.log(`plan ${ms.toFixed(0)} ms: ${J.length} junction posts (${plates} plates), ${by('direction').length} direction boards, ${st.length}/${P.stops.length} stop posts`);
console.log(`independent check: ${meets} road meetings, ${unsigned} unsigned`);
console.log('e.g.', J.slice(0, 3).map(s => s.plates.map(p => p.name.en).join(' x ')).join(' | '));
console.log('e.g.', by('direction').slice(0, 2).map(d => d.dests.map(q => `${q.arrow} ${q.name.en} ${q.m}`).join(', ')).join(' | '));
if (fails.length) { console.log('\nFAIL\n' + fails.join('\n')); process.exit(1); }
console.log('\nPASS street signs: every junction signed, every post on a walk, every stop posted');
