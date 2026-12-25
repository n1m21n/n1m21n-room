// Drawn against solid (plan 37 F1): does everything he can see at body height stop him?
//   solid-walk.mjs tests him against the boxes that exist; it can't see a drawn thing that has no box. This one samples the
//   drawn triangles between 0.5 and 1.7 m over the ground and stands him in each: if a body fits there, he walks through it.
//   Leaves, cloth and other things marked walk-through (phys 'none') are counted apart, with their sizes, so a wall or a
//   counter carrying that mark by mistake shows up.
//   node tests/solid-drawn.mjs [--chunks=6] [--types=library,hospital] [--max=2]     exit 1 over --max % unmarked see-through
const ctx = new Proxy({}, { get: (t, k) => typeof k === 'string' && /^[a-z]/.test(k) ? (t[k] ??= function () { return { addColorStop() {}, width: 10, data: new Uint8ClampedArray(4) }; }) : undefined, set: () => true });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
globalThis.location = { search: '' };
const w0 = console.warn; console.warn = m => { if (!String(m).includes('serialize Texture')) w0(m); };
const thruNames = globalThis.__thruNames = new Map();
const THREE = await import('three');
const C = await import('../src/open/citygen.js');
const { makeTownWorld, publicInsideSteps } = await import('../src/open/towngen.js');
const { makeSolids, BODY, bodyFree } = await import('../src/open/solids3d.js');
const { bakeSteps } = await import('../src/world/parts.js');
const { planBuildingSteps, buildBuilding } = await import('../src/world/kits/buildings.js');
const { PUBLIC, PUBLIC_TYPES, publicSize } = await import('../src/world/kits/public.js');
const { toSeed, rng } = await import('../src/world/seed.js');
const arg = (k, d) => process.argv.find(a => a.startsWith(`--${k}=`))?.split('=')[1] ?? d;
const run = gen => { let r; while (!(r = gen.next()).done); return r.value; };
const NCH = +arg('chunks', 6), TYPES = arg('types', PUBLIC_TYPES.join(',')).split(',').filter(Boolean), MAX = +arg('max', 2), DENS = 6, r = rng(0x501d);

// sample g's drawn faces; feet(x, z, y) gives the floor under a point, or null where nobody stands
function measure(g, S, feet) {
  const res = { solid: 0, through: 0, marked: 0, spots: new Map(), low: 0 }, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), p = new THREE.Vector3(), ab = new THREE.Vector3(), ac = new THREE.Vector3(), cr = new THREE.Vector3();
  g.updateMatrixWorld(true);
  g.traverse(o => {
    if (!o.isMesh || o.layers.mask !== 1 && o.name !== 'car panes') return;
    const P = o.geometry.attributes.position, I = o.geometry.index, n = I ? I.count : P.count, inst = o.isInstancedMesh ? o.count : 1, im = new THREE.Matrix4();
    let mk = false; for (let q = o; q; q = q.parent) if (q.userData.phys === 'none') mk = true;
    for (let k = 0; k < inst; k++) {
      if (o.isInstancedMesh) o.getMatrixAt(k, im).premultiply(o.matrixWorld); else im.copy(o.matrixWorld);
      for (let t = 0; t < n; t += 3) {
        const v = (q, w) => q.fromBufferAttribute(P, I ? I.getX(t + w) : t + w).applyMatrix4(im); v(a, 0); v(b, 1); v(c, 2);
        ab.subVectors(b, a); ac.subVectors(c, a); const area = cr.crossVectors(ab, ac).length() / 2, want = area * DENS; let m = Math.floor(want) + (r.chance(want % 1) ? 1 : 0);
        for (m = Math.min(m, 400); m > 0; m--) {
          let u = r.range(0, 1), w = r.range(0, 1); if (u + w > 1) { u = 1 - u; w = 1 - w; }
          p.copy(a).addScaledVector(ab, u).addScaledVector(ac, w);
          const f = feet(p.x, p.z, p.y); if (f == null || p.y < f + 0.5 || p.y > f + 1.7) continue;
          if (!bodyFree(S, p.x, p.z, f)) { res.solid++; continue; }
          if (mk) { res.marked++; continue; }
          res.through++; const col = o.geometry.attributes.aCol, i0 = I ? I.getX(t) : t;
          const key = `${o.name || o.parent?.name || '?'}|${o.isInstancedMesh ? 'inst' : 'mesh'}|${col ? '#' + new THREE.Color(col.getX(i0), col.getY(i0), col.getZ(i0)).getHexString() : o.material.name || o.material.type}`, s = res.spots.get(key) || { n: 0, at: [p.x, p.y - f, p.z].map(x => +x.toFixed(1)) };
          s.n++; res.spots.set(key, s);
        }
      }
    }
  });
  return res;
}
// the other way round, invisible walls: from free spots he walks 8 ways; where a box stops him, is anything drawn within reach?
function phantom(g, S, feet, box, tries = 4000) {
  const near = new Set(), CELL = 0.25, k3 = (x, y, z) => `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`, P3 = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], q = new THREE.Vector3(); let blocked = 0, none = 0; const at = [];
  g.updateMatrixWorld(true);
  const lows = []; g.traverse(o => { if (!o.isMesh || o.layers.mask !== 1 && o.name !== 'car panes') return; const P = o.geometry.attributes.position, I = o.geometry.index, n = I ? I.count : P.count, inst = o.isInstancedMesh ? o.count : 1, im = new THREE.Matrix4();
    for (let k = 0; k < inst; k++) { if (o.isInstancedMesh) o.getMatrixAt(k, im).premultiply(o.matrixWorld); else im.copy(o.matrixWorld);
      for (let t = 0; t < n; t += 3) { for (let w = 0; w < 3; w++) P3[w].fromBufferAttribute(P, I ? I.getX(t + w) : t + w).applyMatrix4(im);
        const lo = Math.min(P3[0].y, P3[1].y, P3[2].y), hi = Math.max(P3[0].y, P3[1].y, P3[2].y), f = feet(P3[0].x, P3[0].z, lo) ?? 0; if (hi < f + 0.4 || lo > f + 1.8) continue;
        const L = Math.max(P3[0].distanceTo(P3[1]), P3[1].distanceTo(P3[2]), P3[2].distanceTo(P3[0])), m = Math.min(200, Math.ceil(L / 0.2) + 1);
        for (let i = 0; i <= m; i++) for (let j = 0; j <= m - i; j++) { q.set(0, 0, 0).addScaledVector(P3[0], 1 - (i + j) / m).addScaledVector(P3[1], i / m).addScaledVector(P3[2], j / m); if (q.y > f + 0.35 && q.y < f + 1.85) near.add(k3(q.x, 0, q.z)); } } } });
  // trees are drawn by the plant instancer (world/plantinst.js), not as meshes in the group: a tree's trunk is drawn at its foot
  g.traverse(o => { for (const q of o.userData.plants || []) { const w3 = o.localToWorld(new THREE.Vector3(q.x, 0, q.z)), wx = w3.x, wz = w3.z; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) near.add(k3(wx + i * CELL, 0, wz + j * CELL)); } });
  const drawn = (x, z) => { for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) if (near.has(k3(x + i * CELL, 0, z + j * CELL))) return true; return false; };
  for (let t = 0; t < tries; t++) { let x = r.range(box[0], box[2]), z = r.range(box[1], box[3]), f = feet(x, z, 0); if (f == null || !bodyFree(S, x, z, f)) continue;
    const a = r.range(0, 6.283); for (let d = 0; d < 6; d += 0.1) { x += Math.sin(a) * 0.1; z += Math.cos(a) * 0.1; if (x < box[0] || x > box[2] || z < box[1] || z > box[3]) break; const nf = feet(x, z, f); if (nf == null) break; f = nf; if (!bodyFree(S, x, z, f)) { blocked++; if (!drawn(x, z)) { none++; if (at.length < 3) at.push([x, z].map(v => +v.toFixed(1)).join(',')); } break; } } }
  return { blocked, none, at };
}
const PH = { street: [0, 0], inside: [0, 0] }, phOut = (w, name, h) => { PH[w][0] += h.blocked; PH[w][1] += h.none; if (h.none) console.log(`        ${name}: ${h.none} of ${h.blocked} stops have nothing drawn within 0.75 m, e.g. ${h.at.join('  ')}`); };
const pct = (x, y) => (100 * x / Math.max(1, y)).toFixed(1), tot = {}, top = new Map();
const add = (where, name, q) => { const T = tot[where] ??= { solid: 0, through: 0, marked: 0 }, n = q.solid + q.through + q.marked; for (const k of ['solid', 'through', 'marked']) T[k] += q[k];
  for (const [k, s] of q.spots) { const e = top.get(where + ' ' + k) || { n: 0, at: s.at, in: name }; e.n += s.n; top.set(where + ' ' + k, e); }
  console.log(`${where.padEnd(7)} ${name.padEnd(16)} stops him ${pct(q.solid, n).padStart(5)} %   walks through ${pct(q.through, n).padStart(5)} %   marked walk-through ${pct(q.marked, n).padStart(5)} %   (${n})`); };

if (NCH) {
  const world = toSeed('n1m21n'), T = makeTownWorld(world, { PX: C.PX, PZ: C.PZ, beachZ0: C.BEACH_Z0, farMat: c => c }); C.setTownWorld(T);
  const busy = [...T.index.entries()].map(([k, e]) => [k, e.roads.length + e.lots.length + 3 * e.fac.length]).sort((a, b) => b[1] - a[1]).slice(0, NCH);
  for (const [k] of busy) {
    const [i, j] = k.split(',').map(Number), p = C.planChunk(world, i, j), g = run(T.build(p, 'full')), S = makeSolids(); g.position.set(p.x, 0, p.z); g.updateMatrixWorld(true); S.add(k, g);
    add('street', k, measure(g, S, (x, z) => { const y = C.groundAt(world, x, z), h = S.down(x, z, y + BODY.STEP_UP, y - 0.3); return h && h.n[1] >= 0.7 ? Math.max(y, h.y) : y; }));
    phOut('street', k, phantom(g, S, (x, z) => { const y = C.groundAt(world, x, z), h = S.down(x, z, y + BODY.STEP_UP, y - 0.3); return h && h.n[1] >= 0.7 ? Math.max(y, h.y) : y; }, [p.x - C.PX / 2, p.z - C.PZ / 2, p.x + C.PX / 2, p.z + C.PZ / 2]));
  }
}
const streetNames = new Map(thruNames); thruNames.clear();
for (const type of TYPES) {
  if (!PUBLIC[type]) continue;
  const { W, D } = publicSize(type, 40, 30), b = run(planBuildingSteps(1007, { kind: 'public', program: type, unitW: W, D })), S = makeSolids(), all = new THREE.Group();
  const shell = run(bakeSteps(buildBuilding(b, { interiors: 'none', hollow: true, bake: false }))); all.add(shell); shell.updateMatrixWorld(true); S.add('shell', shell);
  for (let k = 0; k < b.floors; k++) { const g = run(publicInsideSteps(b, k, null)); all.add(g); g.updateMatrixWorld(true); S.add('f' + k, g); }
  add('inside', type, measure(all, S, (x, z, y) => { const h = S.down(x, z, Math.floor(y / b.FH) * b.FH + BODY.STEP_UP, Math.floor(y / b.FH) * b.FH - 0.4); return h && h.n[1] >= 0.7 ? h.y : null; }));
  phOut('inside', type, phantom(all, S, (x, z) => { const h = S.down(x, z, BODY.STEP_UP, -0.4); return h && h.n[1] >= 0.7 ? h.y : null; }, [b.x0, b.z0, b.x1, b.z1], 1500));
}
console.log('\nunmarked things he walks through, most first');
for (const [k, e] of [...top].sort((a, b) => b[1].n - a[1].n).slice(0, 14)) console.log(`  ${String(e.n).padStart(6)}  ${k}   e.g. ${e.in} at ${e.at}`);
for (const [w, m] of [['street', streetNames], ['inside', thruNames]]) { console.log(`\nmarked walk-through and big enough to stop a body, ${w}`);
  for (const [k, e] of [...m].sort((a, b) => b[1].n - a[1].n).slice(0, 14)) console.log(`  ${String(e.n).padStart(6)}  ${k}   up to ${e.size.map(x => x.toFixed(1)).join(' x ')} m`); }
let bad = 0; console.log('');
for (const [w, t] of Object.entries(tot)) { const s = 100 * t.through / (t.solid + t.through); if (s > MAX) bad = 1; console.log(`${w}: ${s.toFixed(1)} % of unmarked drawn surface at body height does not stop him (bar ${MAX} %)`); }
for (const [w, [n, x]] of Object.entries(PH)) console.log(`${w}: ${pct(x, n)} % of the ${n} times something stopped him, nothing was drawn there (an invisible wall)`);
process.exit(bad);
