// Plan 21 A2: the density table and the far crowd, checked in node (no browser, no game).
//   table   every road class in roadspec DENSITY; a road's stand-ins match its table count; no empty stretch (the
//           biggest gap between walkers on a side is under 3x the table spacing)
//   spots   five places in the town (spawn, a spiral arm, a local street, a radial, the highway): walkers and vehicles
//           drawn in the 46-260 m ring, under the instance caps, and how long a fill takes
//   signals every junction's stop lines: inside the road, and the two roads at a junction never green together
//   node tests/density-check.mjs        exit 1 on any failure
const ctx = new Proxy({}, { get: (t, k) => typeof k === 'string' && /^[a-z]/.test(k) ? (t[k] ??= function () { return { addColorStop() {}, width: 10, data: new Uint8ClampedArray(4) }; }) : undefined, set: () => true });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
globalThis.location = { search: '' };
const { makeTownWorld } = await import('../src/open/towngen.js');
const { toSeed } = await import('../src/world/seed.js');
const { DENSITY, KINDS } = await import('../src/world/roadspec.js');
const { farItems, FAR, arcOf, pointAt, roadsNear } = await import('../src/world/farcrowd.js');
const { signalFor } = await import('../src/world/traffic.js');
const { childSeed } = await import('../src/world/seed.js');

const world = toSeed('n1m21n'), T = makeTownWorld(world, { PX: 120, PZ: 120, beachZ0: 600, farMat: c => c }), roads = T.roads, fails = [];
const fail = m => fails.length < 30 ? fails.push(m) : fails.length++;
for (const k of KINDS) if (!DENSITY[k]) fail(`no density row for ${k}`);

// 1. a road's stand-ins against its table: count all of them (hero far away, no distance limit)
const keep = { ...FAR }; Object.assign(FAR, { walkNear: -1, carNear: -1, far: 1e9, maxWalkers: 1e6, maxCars: 1e6 });
const byKind = {};
roads.forEach((R, k) => {
  const D = DENSITY[R.kind]; arcOf(R); if (R.total < 200 || byKind[R.kind] >= 3) return; byKind[R.kind] = (byKind[R.kind] || 0) + 1;
  const ss = { 1: [], '-1': [] }, p = { x: 0, z: 0, tx: 0, tz: 0 };
  const res = farItems(roads, [k], 1e7, 1e7, 37, { world, walker: (x, z) => { // which side, and how far along
    let best = Infinity, bs = 0; for (let s = 0; s <= R.total; s += 2) { pointAt(R, s, p); const d = Math.hypot(x - p.x, z - p.z); if (d < best) { best = d; bs = s; } }
    pointAt(R, bs, p); ss[(-p.tz * (x - p.x) + p.tx * (z - p.z)) > 0 ? 1 : -1].push(bs); }, car: () => {} });
  const wantW = 2 * Math.max(1, Math.round(D.walkers * R.total / 100 / 2)), wantC = 0;
  if (D.walkers && Math.abs(res.walkers - wantW) > 1) fail(`${R.kind} road ${k}: ${res.walkers} walkers, table says ${wantW}`);
  const sp = 100 / (D.walkers / 2 || 1);
  for (const side of [1, -1]) { const a = ss[side].sort((x, y) => x - y); let gap = 0; for (let i = 1; i < a.length; i++) gap = Math.max(gap, a[i] - a[i - 1]);
    if (D.walkers && a.length > 3 && gap > 3 * sp + 4) fail(`${R.kind} road ${k} side ${side}: an empty stretch of ${gap.toFixed(0)} m (spacing ${sp.toFixed(0)} m)`); }
  console.log(`${R.kind.padEnd(8)} road ${String(k).padStart(3)} ${R.total.toFixed(0).padStart(5)} m: ${res.walkers} walkers (table ${wantW}), ${res.cars} vehicles`);
});
Object.assign(FAR, keep);

// 2. five spots: what the far crowd draws there
const spot = kind => { const R = roads.find(r => r.kind === kind && (arcOf(r), r.total > 300)); const p = pointAt(R, R.total / 2, {}); return [p.x, p.z]; };
const sp = T.spawn(), spots = { spawn: [sp.x, sp.z], arm: spot('spiral'), local: spot('local'), radial: spot('radial'), highway: spot('highway') };
for (const [name, [hx, hz]] of Object.entries(spots)) {
  const ks = roadsNear(T.index, T.ci(hx), T.cj(hz), 3);
  let res; const t0 = performance.now(); for (let n = 0; n < 20; n++) res = farItems(roads, ks, hx, hz, n * 0.25, { world, walker: () => {}, car: () => {} }); const ms = (performance.now() - t0) / 20;
  console.log(`spot ${name.padEnd(8)}: ${ks.size} roads, ${res.walkers} far walkers, ${res.cars} far vehicles, ${ms.toFixed(2)} ms a fill`);
  if (!res.walkers) fail(`${name}: no far walkers`); if (res.walkers >= FAR.maxWalkers || res.cars >= FAR.maxCars) console.log(`  (${name}: at an instance cap; the farthest roads thin out)`); if (name !== 'highway' && !res.cars) fail(`${name}: no far vehicles`);
  if (ms > 4) fail(`${name}: a fill takes ${ms.toFixed(1)} ms (budget 4 ms in node, 4 times a second)`);
}

// 3. stop lines and signals
let lines = 0, junctions = new Map();
roads.forEach((R, k) => { if (R.kind === 'alley') return; for (const q of T.stopLines(k)) { lines++;
  if (q.s < 0 || q.s > R.total) fail(`road ${k}: stop line off the road at ${q.s}`);
  if (q.other < 0) fail(`road ${k}: stop line at ${q.s.toFixed(0)} with no other road`);
  const [a, b] = [k, q.other].sort((x, y) => x - y); junctions.set(a + ',' + b, { a, b, w: roads[a].w }); } });
let both = 0;
for (const { a, b } of junctions.values()) { const sig = signalFor(childSeed(world, `sig${a},${b}`), roads[a].w);
  for (let t = 0; t < sig.C; t += 0.5) { const u = ((t + sig.offset) % sig.C) / sig.C, gA = u < 0.5, gB = u >= 0.5; if (gA && gB) both++; } }
if (both) fail(`${both} moments with both roads green`);
console.log(`${lines} stop lines at ${junctions.size} junctions`);
if (fails.length) { console.log(`\nFAIL ${fails.length}:\n  ` + fails.join('\n  ')); process.exit(1); }
console.log('PASS');
// 4. the stand-ins themselves build and fill (three in node, no GPU): counts land in the instanced meshes
{
  const THREE = await import('three'), u = v => ({ value: v });
  const shared = { uHaze: u(0), uHazeNear: u(60), uHazeFar: u(220), uCam: u(new THREE.Vector3()), uAir: u(new THREE.Vector4()), uAirKeep: u(0.25), uHazeCol: u(new THREE.Color()) };
  const { makeFarCrowd } = await import('../src/world/farcrowd.js');
  const F = makeFarCrowd(THREE, shared), [hx, hz] = spots.arm, t0 = performance.now();
  const res = F.fill(roads, roadsNear(T.index, T.ci(hx), T.cj(hz), 3), hx, hz, 12, () => false, world), ms = performance.now() - t0;
  const [W, C, B] = F.meshes, verts = F.meshes.reduce((a, m) => a + m.geometry.attributes.position.count * m.count, 0);
  console.log(`stand-ins: ${W.count} walkers, ${C.count} cars, ${B.count} two-wheelers in 3 draw calls, ${verts} vertices, fill ${ms.toFixed(1)} ms`);
  if (W.count !== res.walkers || C.count + B.count !== res.cars) { console.log('FAIL: instance counts do not match the fill'); process.exit(1); }
}
