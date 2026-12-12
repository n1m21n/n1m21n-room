// Plan 21 B5 (node half): he can't walk through the town, checked in node (no browser, no game).
//   The browser suites (tests/physics.mjs, the stairs runs) drive the real game; this is their wall fuzz (P3) on the spiral
//   town's own chunks, headless. Six of the busiest chunks are built at full detail as main.js streams them (towngen build,
//   the parked vehicles baked as bakeParked does) and put in the collision world (solids3d.js); then 400 walks from free
//   spots at walk and run speed with frame spikes (to 0.12 s), moved as main.js walkStep moves him (15 cm sub-steps, each
//   pushed out by solids3d.js bodyPush; a sub-step that leaves him in something is not taken).
//   pass: no NaN geometry; every parked vehicle has boxes; no step ends with him inside a wall; no step carries him through one (a ray
//   at chest height from where he was to where he ends hits nothing).
//   node tests/solid-walk.mjs        exit 1 on any failure
const ctx = new Proxy({}, { get: (t, k) => typeof k === 'string' && /^[a-z]/.test(k) ? (t[k] ??= function () { return { addColorStop() {}, width: 10, data: new Uint8ClampedArray(4) }; }) : undefined, set: () => true });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
globalThis.location = { search: '' };
let nan = 0; const _err = console.error; console.error = (...a) => String(a[0]).includes('NaN') ? nan++ : _err(...a);   // three's warning for NaN geometry
const THREE = await import('three');
const C = await import('../src/open/citygen.js');
const { makeTownWorld } = await import('../src/open/towngen.js');
const { makeSolids, BODY, bodyPush, bodyFree, headroom } = await import('../src/open/solids3d.js');
const { bake } = await import('../src/world/parts.js');
const { buildVehicle } = await import('../src/world/kits/vehicles.js');
const { toSeed, rng } = await import('../src/world/seed.js');

const fails = [], fail = m => fails.length < 30 ? fails.push(m) : fails.length++, out = [];
const world = toSeed('n1m21n'), T = makeTownWorld(world, { PX: C.PX, PZ: C.PZ, beachZ0: C.BEACH_Z0, farMat: c => c });
C.setTownWorld(T);
const S = makeSolids(), { STEP_UP } = BODY;
const busy = [...T.index.entries()].map(([k, e]) => [k, e.roads.length + e.lots.length + 3 * e.fac.length]).sort((a, b) => b[1] - a[1]).slice(0, 6);
const chunks = [];
for (const [k] of busy) {
  const [i, j] = k.split(',').map(Number), p = C.planChunk(world, i, j), t0 = performance.now(), it = T.build(p, 'full'); let r; while (!(r = it.next()).done);
  const g = r.value; g.position.set(p.x, 0, p.z); g.updateMatrixWorld(true); S.add(k, g);
  const vs = T.parked(i, j), pg = new THREE.Group(); let bare = 0;
  for (const v of vs) { const live = buildVehicle(v.plan); live.g.position.set(v.x, v.y + C.groundAt(world, v.x, v.z), v.z); live.g.rotation.y = v.ry; pg.add(live.g); }
  if (vs.length) { const pb = bake(pg); pb.updateMatrixWorld(true); let nb = 0; pb.traverse(o => { nb += (o.boxes?.length || 0) / 13; }); if (nb < vs.length) bare = vs.length - nb; S.add(k + ':parked', pb); }
  if (bare > 0) fail(`chunk ${k}: ${vs.length} parked, only ${vs.length - bare} with boxes`);
  chunks.push({ k, x0: p.x - C.PX / 2, z0: p.z - C.PZ / 2, parked: vs.length });
  out.push(`chunk ${k}: built ${Math.round(performance.now() - t0)} ms, ${vs.length} parked`);
}
out.push(`solids: ${S.count()} boxes in ${chunks.length} chunks`);

const feetAt = (x, z, from) => { const base = C.groundAt(world, x, z), h = S.down(x, z, from + STEP_UP, base - 0.3); return h && h.n[1] >= 0.7 ? Math.max(base, h.y) : base; };
const stuck = (x, z, f) => !bodyFree(S, x, z, f);
const r = rng(world ^ 0x5011d);
let walks = 0, steps = 0, inside = 0, through = 0; const o = new THREE.Vector3(), d = new THREE.Vector3(), seen = [];
for (let w = 0; w < 400; w++) {
  const c = chunks[w % chunks.length]; let p = null, f = 0;
  for (let tries = 0; tries < 40 && !p; tries++) { const x = c.x0 + r.range(1, C.PX - 1), z = c.z0 + r.range(1, C.PZ - 1); f = feetAt(x, z, C.groundAt(world, x, z)); if (f - C.groundAt(world, x, z) < 0.3 && !stuck(x, z, f)) p = { x, z }; }   // on the ground, not on a roof
  if (!p) continue; walks++;
  let yaw = r.range(0, Math.PI * 2);
  for (let s = 0; s < 120; s++) {
    const dt = r.chance(0.05) ? r.range(0.06, 0.12) : 1 / 30, v = r.chance(0.5) ? 4.6 : 1.6;
    if (r.chance(0.04)) yaw += r.range(-1.5, 1.5);
    const f0 = f, dist = v * dt, n = Math.max(1, Math.ceil(dist / 0.15)), q = { x: p.x, z: p.z };
    for (let k = 0, lx = q.x, lz = q.z; k < n; k++) {             // main.js walkStep: sub-steps, each pushed, a stuck one not taken
      q.x += Math.sin(yaw) * dist / n; q.z += Math.cos(yaw) * dist / n;
      if (bodyPush(S, q, f0) && bodyFree(S, lx, lz, f0)) { q.x = lx; q.z = lz; break; }
      lx = q.x; lz = q.z;
    }
    const nf = feetAt(q.x, q.z, f0); if (nf - f0 > STEP_UP) { yaw += Math.PI * 0.7; continue; }   // a rise too tall to take: he turns
    if (!headroom(S, q.x, q.z, f0, nf)) { yaw += Math.PI * 0.7; continue; }   // main.js: no room for his head on the rise
    if (nf < f0 - 0.05) bodyPush(S, q, nf);                          // he stepped or fell down: the next frame pushes at his new feet
    f = nf; steps++;
    if (stuck(q.x, q.z, f)) { inside++; if (seen.length < 6) seen.push(`inside at ${q.x.toFixed(1)},${q.z.toFixed(1)} (chunk ${c.k})`); }
    const len = Math.hypot(q.x - p.x, q.z - p.z);
    if (len > 1e-3) { o.set(p.x, f0 + 1.3, p.z); d.set((q.x - p.x) / len, 0, (q.z - p.z) / len); const h = S.ray(o, d, len);
      if (h && h.t < len - 0.02) { through++; if (seen.length < 6) seen.push(`through a wall ${p.x.toFixed(1)},${p.z.toFixed(1)} -> ${q.x.toFixed(1)},${q.z.toFixed(1)} (chunk ${c.k})`); } }
    p = q;
  }
}
out.push(`walks ${walks}, steps ${steps}: ended inside ${inside}, went through ${through}`);
if (nan) fail(`${nan} meshes with NaN positions (a NaN box is a hole in the world)`);
if (walks < 300) fail(`only ${walks} free starts`);
if (inside) fail(`${inside} steps ended inside a solid`);
if (through) fail(`${through} steps went through a wall`);
console.log(out.join('\n') + (seen.length ? '\n  ' + seen.join('\n  ') : ''));
if (fails.length) { console.log(`\nFAIL ${fails.length}:\n  ` + fails.join('\n  ')); process.exit(1); }
console.log('PASS');
