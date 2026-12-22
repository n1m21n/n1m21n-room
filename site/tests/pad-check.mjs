// Plan 21 A5: the facility pads, checked in node (no browser, no game, no GPU).
//   bare     every pad rasterised at 2 m: ground counts as used under a part, a tree or the core (each with PAD.apron
//            round it) and in the strip outside the compound wall; the biggest empty disk left must be at most PAD.bare m
//   inside   every part stands inside its pad and off its core (walls excepted)
//   chunks   every part's centre falls in a chunk that lists the pad, so some chunk builds it, and only one does
//   cost     the chunks with the most pad in them, built at full and far detail: triangles, meshes, build time
//   node tests/pad-check.mjs        exit 1 on any failure
const ctx = new Proxy({}, { get: (t, k) => typeof k === 'string' && /^[a-z]/.test(k) ? (t[k] ??= function () { return { addColorStop() {}, width: 10, data: new Uint8ClampedArray(4) }; }) : undefined, set: () => true });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
globalThis.location = { search: '' };
const C = await import('../src/open/citygen.js');
const { makeTownWorld } = await import('../src/open/towngen.js');
const { toSeed } = await import('../src/world/seed.js');
const { PAD, footprint } = await import('../src/world/kits/pads.js');

const fails = [], fail = m => fails.length < 30 ? fails.push(m) : fails.length++;
const world = toSeed('n1m21n'), T = makeTownWorld(world, { PX: C.PX, PZ: C.PZ, beachZ0: C.BEACH_Z0, farMat: c => c });
C.setTownWorld(T);
const pieces = new Set(); for (const e of T.index.values()) for (const f of e.fac) pieces.add(f);

// 1-3. every pad
const G = 2, rows = [];
let nPads = 0, nParts = 0, nTrees = 0, outside = 0, onCore = 0, orphan = 0, worstD = 0, t0 = performance.now();
for (const f of pieces) {
  const P = T.padOf(f); if (!P) continue; nPads++; nParts += P.parts.length; nTrees += P.plants.length;
  const hw = f.w / 2, hd = f.d / 2, nu = Math.ceil(f.w / G), nv = Math.ceil(f.d / G), used = new Uint8Array(nu * nv);
  const mark = (u0, v0, u1, v1) => { const a0 = Math.max(0, Math.floor((u0 + hw) / G)), a1 = Math.min(nu - 1, Math.floor((u1 + hw) / G)), b0 = Math.max(0, Math.floor((v0 + hd) / G)), b1 = Math.min(nv - 1, Math.floor((v1 + hd) / G));
    for (let a = a0; a <= a1; a++) for (let b = b0; b <= b1; b++) used[a * nv + b] = 1; };
  const A = PAD.apron, m = PAD.inset;
  mark(-hw, -hd, hw, -hd + m); mark(-hw, hd - m, hw, hd); mark(-hw, -hd, -hw + m, hd); mark(hw - m, -hd, hw, hd);   // the wall's strip
  mark(P.core[0] - A, P.core[1] - A, P.core[2] + A, P.core[3] + A);
  for (const b of P.bays || []) { const L = b.kind === 'bus' ? 9 : 4.2, hu = (b.along ? L : 2) / 2, hv = (b.along ? 2 : L) / 2; mark(b.u - hu - A, b.v - hv - A, b.u + hu + A, b.v + hv + A); }   // a vehicle waiting in its bay covers ground too
  for (const q of P.parts) {
    const [u0, v0, u1, v1] = footprint(q); mark(u0 - A, v0 - A, u1 + A, v1 + A);
    if (u0 < -hw - 0.1 || u1 > hw + 0.1 || v0 < -hd - 0.1 || v1 > hd + 0.1) { outside++; if (outside < 4) fail(`${f.name} at ${f.x | 0},${f.z | 0}: a ${q.t} outside the pad`); }
    if (!q.wall && u0 < P.core[2] - 0.05 && P.core[0] + 0.05 < u1 && v0 < P.core[3] - 0.05 && P.core[1] + 0.05 < v1) { onCore++; if (onCore < 4) fail(`${f.name} at ${f.x | 0},${f.z | 0}: a ${q.t} on the core`); }
    const [wx, wz] = T.toWorld(f, q.u, q.v), e = T.index.get(T.ci(wx) + ',' + T.cj(wz));
    if (!e || !e.fac.includes(f)) { orphan++; if (orphan < 4) fail(`${f.name}: a ${q.t} in chunk ${T.ci(wx)},${T.cj(wz)}, which does not list the pad (never built)`); }
  }
  for (const t of P.plants) mark(t.u - A - 1.5, t.v - A - 1.5, t.u + A + 1.5, t.v + A + 1.5);
  // chamfer distance (in cells) from every empty cell to the nearest used one or the pad's edge
  const D = new Float32Array(nu * nv); for (let k = 0; k < D.length; k++) D[k] = used[k] ? 0 : 1e9;
  const at = (a, b) => a < 0 || b < 0 || a >= nu || b >= nv ? 0 : D[a * nv + b], R2 = Math.SQRT2;
  for (let a = 0; a < nu; a++) for (let b = 0; b < nv; b++) { const k = a * nv + b; if (!D[k]) continue; D[k] = Math.min(D[k], at(a - 1, b) + 1, at(a, b - 1) + 1, at(a - 1, b - 1) + R2, at(a + 1, b - 1) + R2); }
  for (let a = nu - 1; a >= 0; a--) for (let b = nv - 1; b >= 0; b--) { const k = a * nv + b; if (!D[k]) continue; D[k] = Math.min(D[k], at(a + 1, b) + 1, at(a, b + 1) + 1, at(a + 1, b + 1) + R2, at(a - 1, b + 1) + R2); }
  let best = 0; for (const d of D) best = Math.max(best, d);
  const diam = 2 * best * G; worstD = Math.max(worstD, diam);
  rows.push({ f, P, diam, area: f.w * f.d });
  if (diam > PAD.bare) fail(`${f.name} at ${f.x | 0},${f.z | 0} (${f.w | 0} x ${f.d | 0} m): a bare patch ${diam.toFixed(0)} m across`);
}
const ms = performance.now() - t0;
console.log(`${pieces.size} facility pieces, ${nPads} pads (parks, fields and the town hall left as they are): ${nParts} parts, ${nTrees} trees, ${ms.toFixed(0)} ms to plan all`);
console.log(`  biggest bare patch ${worstD.toFixed(0)} m across (limit ${PAD.bare}); ${outside} parts outside their pad, ${onCore} on a core, ${orphan} in a chunk that never builds them`);
rows.sort((a, b) => b.area - a.area);
for (const r of rows.slice(0, 8)) { const k = {}; for (const c of r.P.cells) k[c.kind] = (k[c.kind] || 0) + 1;
  console.log(`  ${r.f.name.padEnd(26)} ${String(r.f.w | 0).padStart(4)} x ${String(r.f.d | 0).padEnd(4)} ${String(r.P.parts.length).padStart(4)} parts, ${String(r.P.plants.length).padStart(3)} trees, bare ${r.diam.toFixed(0).padStart(2)} m  ${Object.entries(k).map(([a, b]) => a + ' ' + b).join(', ')}`); }

// 4. cost: the chunks with the most pad parts, built as main.js streams them
const THREE = await import('three');
const perChunk = new Map();
for (const r of rows) for (const q of r.P.parts) { const [wx, wz] = T.toWorld(r.f, q.u, q.v), k = T.ci(wx) + ',' + T.cj(wz); perChunk.set(k, (perChunk.get(k) || 0) + 1); }
const top = [...perChunk].sort((a, b) => b[1] - a[1]).slice(0, 2);   // the most parts (graves, cars), and the biggest pads' middles (sheds, tanks)
for (const r of rows.slice(0, 3)) { const k = T.ci(r.f.x) + ',' + T.cj(r.f.z); if (!top.some(t => t[0] === k)) top.push([k, perChunk.get(k) || 0]); }
const tri = g => { let f = 0, ink = 0, n = 0; g.traverse(o => { if (!o.isMesh) return; n++; const c = (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); if (o.layers.mask === 2) ink += c; else f += c; }); return { f, ink, n }; };
for (const [k, n] of top) {
  const [i, j] = k.split(',').map(Number), p = C.planChunk(world, i, j), out = [];
  for (const lod of ['full', 'far']) {
    const t = performance.now(), it = T.build(p, lod); let r; while (!(r = it.next()).done);
    const g = r.value, el = performance.now() - t, s = tri(g), pl = g.userData.plants?.length || 0;
    out.push(`${lod} ${(el).toFixed(0)} ms, ${(s.f / 1e3).toFixed(1)}k + ${(s.ink / 1e3).toFixed(1)}k ink tris, ${s.n} meshes, ${pl} trees`);
    if (s.n > 120) fail(`chunk ${k} ${lod}: ${s.n} meshes`);
    if (s.f + s.ink > 900e3) fail(`chunk ${k} ${lod}: ${((s.f + s.ink) / 1e3).toFixed(0)}k triangles`);
  }
  console.log(`chunk ${k} (${n} pad parts): ${out.join('; ')}`);
}
if (fails.length) { console.log(`\nFAIL ${fails.length}:\n  ` + fails.join('\n  ')); process.exit(1); }
console.log('PASS');
