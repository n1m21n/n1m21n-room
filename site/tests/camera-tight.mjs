// Plan 37 B4 (node half): the camera in tight places, on the spiral town's own chunks (see solid-walk.mjs for the set-up).
//   node tests/camera-tight.mjs        exit 1 on any failure
const ctx = new Proxy({}, { get: (t, k) => typeof k === 'string' && /^[a-z]/.test(k) ? (t[k] ??= function () { return { addColorStop() {}, width: 10, data: new Uint8ClampedArray(4) }; }) : undefined, set: () => true });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
globalThis.location = { search: '' };
let nan = 0; const _err = console.error; console.error = (...a) => String(a[0]).includes('NaN') ? nan++ : _err(...a);   // three's warning for NaN geometry
const THREE = await import('three');
const C = await import('../src/open/citygen.js');
const { makeTownWorld } = await import('../src/open/towngen.js');
const { makeSolids, BODY, bodyFree } = await import('../src/open/solids3d.js');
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
const { makeCamRig, CAM } = await import('../src/open/camrig.js');
// Plan 37 B4: tight places. 60 spots on the street within a metre or two of a wall; the lens is turned to look at it, so
// the wall is behind the lens' place. After 90 frames of the rig: the lens is in no solid, he is in sight (a ray from the
// lens to his head hits nothing), and the lens is farther from him than the distance under which main.js hides him
// (LENS_CLOSE 0.85): he stays in the picture, not hidden because the lens is squeezed.
const LENS_CLOSE = 0.85;
const feetAt = (x, z) => { const base = C.groundAt(world, x, z), h = S.down(x, z, base + BODY.STEP_UP, base - 0.3); return h && h.n[1] >= 0.7 ? Math.max(base, h.y) : base; };
const r = rng(world ^ 0xca3e4a), camera = new THREE.PerspectiveCamera(55, 16 / 9, 0.1, 500);
const rig = makeCamRig({ THREE, camera, S3: S, ground: (x, z) => C.groundAt(world, x, z), seaY: -1e9 });
const o = new THREE.Vector3(), d = new THREE.Vector3(), pv = new THREE.Vector3(), push = { x: 0, y: 0, z: 0 };
let spots = 0, lensIn = 0, hidden = 0, unseen = 0, tries = 0; const seen = []; let minD = 9;
while (spots < 60 && tries++ < 4000) {
  const c = chunks[tries % chunks.length], x = c.x0 + r.range(1, C.PX - 1), z = c.z0 + r.range(1, C.PZ - 1), f = feetAt(x, z);
  if (f - C.groundAt(world, x, z) > 0.3 || !bodyFree(S, x, z, f)) continue;
  // a wall within 1.4 m at head height in some direction: the lens looks along that way (so it sits behind him against it)
  let best = null;
  for (let a = 0; a < 16; a++) { const yw = a / 16 * Math.PI * 2; o.set(x, f + 1.4, z); d.set(-Math.sin(yw), 0, -Math.cos(yw)); const h = S.ray(o, d, 1.4); if (h && (!best || h.t < best.t)) best = { t: h.t, yw }; }
  if (!best) continue;
  spots++;
  const cam = { yaw: best.yw + Math.PI, pitch: CAM.street.pitch, dist: CAM.street.dist, want: CAM.street.dist, pitchWant: CAM.street.pitch, target: new THREE.Vector3(), drag: false, hold: Infinity };
  pv.set(x, f + 1.45, z); rig.cut(cam);
  for (let k = 0; k < 90; k++) rig.step(cam, 1 / 30, { pivot: pv, ctx: 'street', run: false });
  const p = camera.position, dh = Math.min(Math.hypot(p.x - x, p.z - z, p.y - (f + 1.0)), Math.hypot(p.x - x, p.z - z, p.y - (f + 1.5)));
  minD = Math.min(minD, dh);
  if (S.push(p, 0.1, push)) { lensIn++; if (seen.length < 8) seen.push(`lens inside a solid at ${x.toFixed(1)},${z.toFixed(1)} (wall ${best.t.toFixed(2)} m away)`); }
  o.copy(p); d.set(x - p.x, f + 1.5 - p.y, z - p.z); const L = d.length(); d.divideScalar(L);
  if (S.ray(o, d, L - 0.2)) { unseen++; if (seen.length < 8) seen.push(`no sight of his head at ${x.toFixed(1)},${z.toFixed(1)} (wall ${best.t.toFixed(2)} m away, lens ${L.toFixed(2)} m)`); }
  if (dh < LENS_CLOSE) { hidden++; if (seen.length < 8) seen.push(`he would be hidden (lens ${dh.toFixed(2)} m from him) at ${x.toFixed(1)},${z.toFixed(1)} (wall ${best.t.toFixed(2)} m away)`); }
}
out.push(`tight spots ${spots}: lens inside a solid ${lensIn}, no sight of his head ${unseen}, hidden for a close lens ${hidden}; closest lens ${minD.toFixed(2)} m`);
if (nan) fail(`${nan} meshes with NaN positions`);
if (spots < 60) fail(`only ${spots} tight spots found`);
if (lensIn) fail(`${lensIn} spots with the lens inside a solid`);
if (unseen) fail(`${unseen} spots where a solid stands between the lens and his head`);
if (hidden) fail(`${hidden} spots where the lens is so close that he would be hidden`);
console.log(out.join('\n') + (seen.length ? '\n  ' + seen.join('\n  ') : ''));
if (fails.length) { console.log(`\nFAIL ${fails.length}:\n  ` + fails.join('\n  ')); process.exit(1); }
console.log('PASS');
