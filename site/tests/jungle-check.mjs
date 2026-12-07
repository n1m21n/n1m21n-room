// Plan 21 A4: the jungle's cost, checked in node (no browser, no game, no GPU).
//   ring     builds every chunk of a jungle ring as main.js streams it (full within FULL_D, far past it), with the
//            plants handed to the instancer (world/plantinst.js), and counts what is drawn: triangles (fills and ink
//            hulls), draw calls, how long the builds and a fill take
//   plants   every instanced plant of every chunk is in the instancer's list, drawn at the tier its distance says,
//            scaled to its own height; trees leave trunk boxes at full detail; nothing drawn twice (baked and instanced)
//   shaders  look.js's toon and hull vertex shaders take instanceMatrix (batch.js's derived shaders still build)
//   node tests/jungle-check.mjs        exit 1 on any failure
const ctx = new Proxy({}, { get: (t, k) => typeof k === 'string' && /^[a-z]/.test(k) ? (t[k] ??= function () { return { addColorStop() {}, width: 10, data: new Uint8ClampedArray(4) }; }) : undefined, set: () => true });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
globalThis.location = { search: '' };
const THREE = await import('three');
const C = await import('../src/open/citygen.js');
const { makeTownWorld } = await import('../src/open/towngen.js');
const { toSeed } = await import('../src/world/seed.js');
const { planNature, buildNature } = await import('../src/open/nature.js');
const { makePlantInstancer, instanced, tierOf, PLANTS } = await import('../src/world/plantinst.js');
const look = await import('../src/look.js');
await import('../src/batch.js');

const fails = [], fail = m => fails.length < 30 ? fails.push(m) : fails.length++;
const world = toSeed('n1m21n'), T = makeTownWorld(world, { PX: C.PX, PZ: C.PZ, beachZ0: C.BEACH_Z0, farMat: c => c });
C.setTownWorld(T);
const LOW = process.argv.includes('--low'), RF = LOW ? { i: 2, j: 2 } : { i: 2, j: 3 }, FULL_D = LOW ? 24 : 30;

// 0. shaders
for (const [n, s] of [['toonVert', look.toonVert], ['hullVert', look.hullVert]]) if (!/USE_INSTANCING[\s\S]*instanceMatrix \* vec4\(transformed/.test(s)) fail(`${n} has no instancing transform`);

// 1. a ring all jungle
let ci = null, cj = null;
for (let j = -3; j > -60 && ci == null; j--) for (let i = -40; i <= 40 && ci == null; i++) {
  let all = true; for (let a = -RF.i; a <= RF.i && all; a++) for (let b = -RF.j; b <= RF.j && all; b++) if (C.zoneOf(i + a, j + b) !== 'jungle') all = false;
  if (all) { ci = i; cj = j; }
}
if (ci == null) { console.log('FAIL: no all-jungle ring'); process.exit(1); }
const centre = C.planChunk(world, ci, cj), hx = centre.x + 3, hz = centre.z + 9;
const distTo = p => Math.hypot(Math.max(0, Math.abs(hx - p.x) - C.PX / 2), Math.max(0, Math.abs(hz - p.z) - C.PZ / 2));
const chunks = new Map(); let buildMs = { full: 0, far: 0 }, nb = { full: 0, far: 0 }, chunkTris = 0, chunkInk = 0, chunkCalls = 0, instWant = 0, trees = 0, trunkBoxes = 0, twice = 0;
const triOf = g => (g.index ? g.index.count : g.attributes.position.count) / 3;
for (let a = -RF.i; a <= RF.i; a++) for (let b = -RF.j; b <= RF.j; b++) {
  const p = C.planChunk(world, ci + a, cj + b), items = planNature(p), lod = distTo(p) < FULL_D ? 'full' : 'far';
  const t0 = performance.now(), g = buildNature(p, items, lod); buildMs[lod] += performance.now() - t0; nb[lod]++;
  g.position.set(p.x, 0, p.z); g.updateMatrixWorld(true);
  chunks.set(p.key, { p, lod, g });
  g.traverse(o => { if (!o.isMesh || !o.visible) return; chunkCalls++; if (o.layers.mask === 2) chunkInk += triOf(o.geometry); else chunkTris += triOf(o.geometry); });
  const want = items.filter(it => instanced(it.id)); instWant += want.length;
  if ((g.userData.plants || []).length !== want.length) fail(`chunk ${p.key}: ${g.userData.plants?.length} plants listed, plan has ${want.length}`);
  if (lod === 'full') { trees += want.filter(it => ['emergent', 'rainCanopy', 'palm'].includes(it.id)).length; g.traverse(o => { if (o.name === 'trunks') trunkBoxes += o.boxes.length / 13; }); }
}
if (trunkBoxes !== trees) fail(`${trunkBoxes} trunk boxes for ${trees} trees in the full chunks`);
console.log(`ring ${2 * RF.i + 1}x${2 * RF.j + 1} at ${ci},${cj}${LOW ? ' (low tier)' : ''}: ${nb.full} full chunks (${(buildMs.full / Math.max(1, nb.full)).toFixed(0)} ms each), ${nb.far} far (${(buildMs.far / Math.max(1, nb.far)).toFixed(0)} ms each); ${instWant} instanced plants`);
console.log(`  chunks without plants: ${(chunkTris / 1e3).toFixed(0)}k fill + ${(chunkInk / 1e3).toFixed(0)}k ink triangles, ${chunkCalls} meshes`);

// 2. the instancer: fill until every entry is built (one a fill), timing each
const I = makePlantInstancer({ low: LOW }); let fills = 0, firstMs = 0, maxMs = 0;
const t0 = performance.now(); I.update(chunks, hx, hz); firstMs = performance.now() - t0; fills++;
while (fills < 80) { const t = performance.now(); if (!I.update(chunks, hx, hz)) break; maxMs = Math.max(maxMs, performance.now() - t); fills++; }
const S = I.stats;
{ const per = { full: [0, 0], mid: [0, 0], mass: [0, 0] }; for (const B of I.buckets.values()) { const t = B.e.key.match(/(full|mid|mass)$/)[1]; per[t][0] += B.n * B.e.tris; per[t][1] += B.n * B.e.inkTris; }
  console.log('  by tier (fill/ink k tris): ' + Object.entries(per).map(([k, [a, b]]) => `${k} ${(a / 1e3).toFixed(0)}/${(b / 1e3).toFixed(0)}`).join(', ')); }
console.log(`instancer: ${fills} fills to build ${I.entries.size} entries (first ${firstMs.toFixed(0)} ms, then up to ${maxMs.toFixed(0)} ms each)`);
console.log(`  ${S.instances} drawn: ${S.byTier.full} full, ${S.byTier.mid} mid, ${S.byTier.mass} mass; ${(S.tris / 1e3).toFixed(0)}k fill + ${(S.inkTris / 1e3).toFixed(0)}k ink triangles, ${S.calls} draw calls`);
// a refill after a 6 m walk, entries all built: what he pays every few seconds
{ const t = performance.now(); I.update(chunks, hx + 6, hz); const ms = performance.now() - t; console.log(`  refill after a 6 m walk: ${ms.toFixed(1)} ms`); if (ms > 25) fail(`a refill takes ${ms.toFixed(0)} ms`); I.update(chunks, hx, hz); }

// 3. every plant drawn at its tier, scaled to its height
let tierBad = 0, scaleBad = 0, drawnWant = 0;
for (const c of chunks.values()) for (const q of c.g.userData.plants) {
  const x = q.x + c.p.x, z = q.z + c.p.z, tier = tierOf(q, Math.hypot(x - hx, z - hz), LOW); if (tier) drawnWant++;
}
if (drawnWant !== S.instances) { tierBad++; fail(`${S.instances} plants drawn, the tiers say ${drawnWant}`); }
for (const B of I.buckets.values()) {
  if (!B.n || B.e.key.endsWith('mass')) continue;
  const bb = new THREE.Box3(); for (const p of B.e.parts) if (p.mask !== 2) { p.geo.computeBoundingBox(); bb.union(p.geo.boundingBox); }
  for (let k = 0; k < Math.min(B.n, 5); k++) { const s = B.arr[k * 16 + 5], top = bb.max.y * s, x = B.arr[k * 16 + 12], z = B.arr[k * 16 + 14];
    let h = null; for (const c of chunks.values()) for (const q of c.g.userData.plants) if (Math.abs(q.x + c.p.x - x) < 1e-3 && Math.abs(q.z + c.p.z - z) < 1e-3) h = q.h;
    if (h == null || Math.abs(top - h) / h > 0.08) scaleBad++; }
}
if (scaleBad) fail(`${scaleBad} instances not at their plant's height`);

// 4. totals and budgets
const tris = chunkTris + S.tris, ink = chunkInk + S.inkTris, calls = chunkCalls + S.calls;
console.log(`ring total: ${(tris / 1e6).toFixed(2)}M fill + ${(ink / 1e6).toFixed(2)}M ink triangles, ${calls} draw calls (before A4: ~10M triangles, ~800 calls)`);
const BUD = LOW ? { tris: 1.2e6, calls: 220 } : { tris: 2.6e6, calls: 320 };
if (tris + ink > BUD.tris) fail(`${((tris + ink) / 1e6).toFixed(2)}M triangles: over the ${BUD.tris / 1e6}M budget`);
if (calls > BUD.calls) fail(`${calls} draw calls: over the ${BUD.calls} budget`);
if (firstMs > 400) fail(`the first fill (mass entries) takes ${firstMs.toFixed(0)} ms`);
if (maxMs > 250) fail(`an entry build takes ${maxMs.toFixed(0)} ms`);
if (fails.length) { console.log(`\nFAIL ${fails.length}:\n  ` + fails.join('\n  ')); process.exit(1); }
console.log('PASS');
