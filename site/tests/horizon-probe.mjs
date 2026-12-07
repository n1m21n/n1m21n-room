// Plan 21 A3: the horizon layer, checked in node (no browser, no game).
//   build    horizonData from the spiral town: how long, tiles (= draw calls at most), vertices, every lot in the massing
//   faces    every quad and triangle faces out (walls away from their block, roofs and ground up, tree faces away from
//            the trunk), so back-face culling never eats a wall
//   hills    flat within 60 m of the town (the town's chunks stay level), no slope over 1 in 3, how high they get
//   seams    at every edge between a town chunk and a country / jungle one, the hills add under 0.3 m
//   views    from the town edge, a rooftop and the beach: the hills are seen (not hidden by nearer ground) on most
//            bearings inland, and how much horizon lies inside the 1.5 km far plane
//   mask     a built chunk's cell dissolves out over HZ.fadeIn and comes back at once when the chunk goes
//   three    the meshes build with real three (no GPU): one material, a mesh a tile
//   node tests/horizon-probe.mjs        exit 1 on any failure
const ctx = new Proxy({}, { get: (t, k) => typeof k === 'string' && /^[a-z]/.test(k) ? (t[k] ??= function () { return { addColorStop() {}, width: 10, data: new Uint8ClampedArray(4) }; }) : undefined, set: () => true });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
globalThis.location = { search: '' };
const C = await import('../src/open/citygen.js');
const { makeTownWorld } = await import('../src/open/towngen.js');
const { toSeed } = await import('../src/world/seed.js');
const { horizonData, makeMask, makeHorizon, HZ } = await import('../src/world/horizon.js');

const fails = [], fail = m => fails.length < 30 ? fails.push(m) : fails.length++;
const world = toSeed('n1m21n'), T = makeTownWorld(world, { PX: C.PX, PZ: C.PZ, beachZ0: C.BEACH_Z0, farMat: c => c });
C.setTownWorld(T);
const height = (x, z, zn) => zn === 'town' ? T.ground(x, z) : zn === 'jungle' ? C.jungleHeight(x, z) : zn === 'country' ? C.countryHeight(x, z) : C.beachHeight(z);
const opt = { PX: C.PX, PZ: C.PZ, zoneOf: C.zoneOf, height, shoreZ: C.SHORE_Z, seaY: C.SEA_Y, world };

// 1. build
let t0 = performance.now(); T.hill(0, -2000); const tField = performance.now() - t0;
t0 = performance.now(); const D = horizonData(T, opt), ms = performance.now() - t0;
const S = D.stats; console.log(`build ${ms.toFixed(0)} ms (+ hill field ${tField.toFixed(0)} ms): ${S.tiles} tiles, ${S.verts} vertices, ${S.tris} triangles; ${S.lots} lots, ${S.facilities} facility blocks, ${S.sheds} sheds, ${S.trees} tree masses, ${S.ground} ground vertices`);
const lotsWanted = T.plan.lots.filter(L => L.floors).length;
if (S.lots !== lotsWanted) fail(`${S.lots} lots in the massing, the plan has ${lotsWanted}`);
if (S.tiles > 30) fail(`${S.tiles} tiles: over the 30 draw call budget`);
if (S.verts > 700000) fail(`${S.verts} vertices: over the 700k budget`);
if (ms > 1500) fail(`build takes ${ms.toFixed(0)} ms in node`);
const DL = horizonData(T, { ...opt, low: true }).stats; console.log(`low tier: ${DL.verts} vertices, ${DL.trees} tree masses`);

// 2. faces out
let bad = 0, faces = 0;
for (const B of D.tiles.values()) {
  for (let t = 0; t < B.idx.length; t += 3) {
    const [a, b, c] = [B.idx[t], B.idx[t + 1], B.idx[t + 2]], P = k => [B.pos[k * 3], B.pos[k * 3 + 1], B.pos[k * 3 + 2]];
    const A = P(a), Bv = P(b), Cv = P(c), u = [Bv[0] - A[0], Bv[1] - A[1], Bv[2] - A[2]], v = [Cv[0] - A[0], Cv[1] - A[1], Cv[2] - A[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], given = [B.nor[a * 3], B.nor[a * 3 + 1], B.nor[a * 3 + 2]];
    if (Math.hypot(...n) < 1e-9) continue; faces++;
    if (n[0] * given[0] + n[1] * given[1] + n[2] * given[2] <= 0) bad++;
  }
}
// tree faces: the stored normal is the winding's own, so check those face away from the trunk on a sample
let treeBad = 0, treeN = 0;
for (const B of D.tiles.values()) for (let t = 0; t < B.idx.length && treeN < 20000; t += 3) {
  const a = B.idx[t]; if (B.info[a * 3 + 2] !== 3) continue; treeN++;
  // the trunk axis: the mass's top vertex is shared by the face; use the face centroid against the triangle's apex x/z
  const k = [a, B.idx[t + 1], B.idx[t + 2]], cx = k.reduce((s, q) => s + B.pos[q * 3], 0) / 3, cz = k.reduce((s, q) => s + B.pos[q * 3 + 2], 0) / 3;
  const ax = B.pos[B.idx[t + 1] * 3], az = B.pos[B.idx[t + 1] * 3 + 2], ay = B.pos[B.idx[t + 1] * 3 + 1], up = B.pos[a * 3 + 1] < ay;   // upper faces: apex (2nd vertex) is the top
  if (!up) continue; const nx = B.nor[a * 3], nz = B.nor[a * 3 + 2]; if (nx * (cx - ax) + nz * (cz - az) <= 0) treeBad++;
}
console.log(`faces: ${faces} checked, ${bad} wound against their normal; tree upper faces ${treeN}, ${treeBad} facing in`);
if (bad) fail(`${bad} faces wound against their normal (culled from the front)`);
if (treeBad) fail(`${treeBad} tree faces face the trunk`);

// 3. hills: flat near the town, gentle, and how high
let maxNear = 0, maxSlope = 0, top = 0, topAt = null;
for (const [k] of T.index) { const [i, j] = k.split(',').map(Number);
  for (const [dx, dz] of [[-0.5, 0], [0.5, 0], [0, -0.5], [0, 0.5], [-0.5, -0.5], [0.5, 0.5]]) { const x = (i + dx) * C.PX, z = (j + dz) * C.PZ; maxNear = Math.max(maxNear, T.hill(x, z)); } }
for (let z = HZ.ext.z[0] + T.dz; z < C.BEACH_Z0; z += 25) for (let x = HZ.ext.x[0]; x < HZ.ext.x[1]; x += 25) {
  const h = T.hill(x, z); if (h > top) { top = h; topAt = [x, z]; }
  maxSlope = Math.max(maxSlope, Math.abs(T.hill(x + 5, z) - h) / 5, Math.abs(T.hill(x, z + 5) - h) / 5);
}
console.log(`hills: up to ${top.toFixed(0)} m (at ${topAt.map(Math.round)}), steepest 1 in ${(1 / maxSlope).toFixed(1)}, ${maxNear.toFixed(2)} m at the town's chunk edges`);
if (maxNear > 0.3) fail(`the hills rise ${maxNear.toFixed(2)} m at a town chunk's edge`);
if (maxSlope > 1 / 3) fail(`a hill slope of 1 in ${(1 / maxSlope).toFixed(1)}`);
if (top < 50) fail(`the hills only reach ${top.toFixed(0)} m`);

// 4. views: the hills seen over nearer ground, and the horizon inside the far plane
const zoneAt = (x, z) => C.zoneOf(Math.round(x / C.PX), Math.round(z / C.PZ));
const gy = (x, z) => height(x, z, zoneAt(x, z));
const sp = T.spawn(), edge = (() => { let best = null; for (const L of T.plan.lots) { const r = Math.hypot(L.x, L.z); if (L.floors && (!best || r > best.r) && L.z < 0) best = { r, x: L.x, z: L.z + T.dz }; } return best; })();
const views = { 'town edge': [edge.x, edge.z, 1.7], rooftop: [sp.x, sp.z, 22], beach: [0, C.SHORE_Z - 8, 1.7] };
for (const [name, [ex, ez, eh]] of Object.entries(views)) {
  const ey = gy(ex, ez) + eh; let seen = 0, inland = 0;
  for (let b = 0; b < 72; b++) {
    const a = b / 72 * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a); if (dz > 0.2 && name === 'beach') continue;   // the beach: only inland bearings
    let best = -Infinity, hillSeen = false, anyHill = false;
    for (let d = 20; d <= 1500; d += 10) { const x = ex + dx * d, z = ez + dz * d, e = (gy(x, z) - ey) / d, h = T.hill(x, z);
      if (h > 20) { anyHill = true; if (e > best) hillSeen = true; } best = Math.max(best, e); }
    if (anyHill) { inland++; if (hillSeen) seen++; }
  }
  let near = 0; for (const B of D.tiles.values()) for (let k = 0; k < B.n; k += 7) if (Math.hypot(B.pos[k * 3] - ex, B.pos[k * 3 + 2] - ez) < 1500) near++;
  console.log(`view ${name.padEnd(9)}: hills within 1.5 km on ${inland} of 72 bearings, seen on ${seen}; ~${near * 7} horizon vertices inside the far plane`);
  if (name !== 'beach' && inland && seen < inland * 0.6) fail(`${name}: the hills are hidden on ${inland - seen} of ${inland} bearings`);
  if (name === 'beach' && !inland) console.log('  (beach: the hills are past 1.5 km; the town massing is the skyline)');
}

// 5. the mask
const M = makeMask(); M.sync([[1, 2]], 0.1); const v1 = M.value(1, 2); M.sync([[1, 2]], 1); const v2 = M.value(1, 2); M.sync([], 0.016); const v3 = M.value(1, 2);
console.log(`mask: ${v1.toFixed(2)} after 0.1 s, ${v2} after 1.1 s, ${v3} the frame the chunk goes`);
if (!(v1 > 0 && v1 < 0.3) || v2 !== 1 || v3 !== 0) fail('the mask does not dissolve in over the fade and drop at once');

// 6. three
{
  const THREE = await import('three'), u = v => ({ value: v });
  const shared = { uHaze: u(1), uHazeNear: u(240), uHazeFar: u(1500), uCam: u(new THREE.Vector3()), uAir: u(new THREE.Vector4()), uAirKeep: u(0.4), uAirY: u(0), uAirSun: u(new THREE.Color()), uHazeCol: u(new THREE.Color()), uSun: u(new THREE.Vector3(0, 1, 0)), uNight: u(0) };
  const H = makeHorizon(THREE, shared, D, { PX: C.PX, PZ: C.PZ }), mats = new Set(H.meshes.map(m => m.material));
  const chunks = new Map([['a', { p: { i: 0, j: -18 } }]]); H.sync(chunks, 0.2);
  console.log(`three: ${H.meshes.length} meshes, ${mats.size} material, mask texel ${H.mask.data[(-18 + 64) * 128 + 64]}`);
  if (mats.size !== 1 || H.meshes.length !== S.tiles) fail('meshes: one a tile, one material');
}
if (fails.length) { console.log(`\nFAIL ${fails.length}:\n  ` + fails.join('\n  ')); process.exit(1); }
console.log('PASS');
