// Plan 37 A1 (node half): do a chunk's solids exist before its full-detail drawing does?
//   Builds each of the busiest town chunks at far detail and at full detail, puts each in a collision set, then walks 300 body
//   spots through the full set's building walls and asks whether the far set stops the same spots too.
//   pass: far-detail solids stop at least --min % (default 90) of the spots the full ones stop. exit 1 otherwise.
const ctx = new Proxy({}, { get: (t, k) => typeof k === 'string' && /^[a-z]/.test(k) ? (t[k] ??= function () { return { addColorStop() {}, width: 10, data: new Uint8ClampedArray(4) }; }) : undefined, set: () => true });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
globalThis.location = { search: '' };
const C = await import('../src/open/citygen.js');
const { makeTownWorld } = await import('../src/open/towngen.js');
const { makeSolids, BODY, bodyFree } = await import('../src/open/solids3d.js');
const { toSeed, rng } = await import('../src/world/seed.js');
const MIN = +(process.argv.find(a => a.startsWith('--min='))?.split('=')[1] ?? 90);
const world = toSeed('n1m21n'), T = makeTownWorld(world, { PX: C.PX, PZ: C.PZ, beachZ0: C.BEACH_Z0, farMat: c => c });
C.setTownWorld(T);
const busy = [...T.index.entries()].map(([k, e]) => [k, e.roads.length + e.lots.length + 3 * e.fac.length]).sort((a, b) => b[1] - a[1]).slice(0, 6);
const run = it => { let r; while (!(r = it.next()).done); return r.value; };
const r = rng(0xfa7), res = [];
let tot = 0, hit = 0, wn = 0, wh = 0;
for (const [k] of busy) {
  const [i, j] = k.split(',').map(Number), p = C.planChunk(world, i, j), S = { full: makeSolids(), far: makeSolids() }, ms = {};
  for (const lod of ['full', 'far']) { const t0 = performance.now(); const g = run(T.build(p, lod)); ms[lod] = Math.round(performance.now() - t0); g.position.set(p.x, 0, p.z); g.updateMatrixWorld(true); S[lod].add(k, g); }
  let n = 0, h = 0;
  for (let q = 0; q < 300; q++) {            // spots inside the full set's solids (a body does not fit there)
    const x = p.x + r.range(-C.PX / 2, C.PX / 2), z = p.z + r.range(-C.PZ / 2, C.PZ / 2), y = 0;
    if (bodyFree(S.full, x, z, y)) continue;
    n++; const farStops = !bodyFree(S.far, x, z, y); if (farStops) h++;
    // a wall: a box in the spot that is long (half 2.5 m or more) and tall (half 1 m or more); the rest is a post, a rail, a balcony slab, shop detail
    let wall = false; S.full.each(x - 0.3, -1e4, z - 0.3, x + 0.3, 1e4, z + 0.3, (b, o) => { const e = [b[o + 12], b[o + 13], b[o + 14]], hy = Math.abs(b[o + 4]) * e[0] + Math.abs(b[o + 7]) * e[1] + Math.abs(b[o + 10]) * e[2]; if (Math.max(e[0], e[2]) >= 2.5 && hy >= 1) wall = true; });
    if (wall) { wn++; if (farStops) wh++; }
  }
  res.push(`${k}: full ${S.full.count() ?? '?'} boxes ${ms.full} ms; far ${S.far.count() ?? '?'} boxes ${ms.far} ms; stopped ${h}/${n}`); tot += n; hit += h;
}
console.log(res.join('\n')); const pct = tot ? Math.round(1000 * hit / tot) / 10 : 100;
const wpct = wn ? Math.round(1000 * wh / wn) / 10 : 100;
console.log(`of those, where the full set has a wall (long, and at least 2 m tall): far solids stop ${wpct}% (${wh}/${wn}); the rest are posts, rails, balcony slabs and shop detail`);
console.log(`far solids stop ${pct}% of the spots full solids stop (${hit}/${tot})`);
process.exit(pct >= MIN && wpct >= 98 ? 0 : 1);
