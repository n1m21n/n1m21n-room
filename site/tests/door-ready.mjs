// Plan 37 A2 (node half): a door never opens onto a floor that is not built.
//   Grey buildings as tests/interiors.mjs; he runs (8 m/s, 60 frames a second) at each door from 70 m, 5 buildings.
//   pass: on every frame he is within 2 m of a door outside, its floor is built OR the doorway is blocked in the solids;
//   after the floor is built the block is gone. Reports how far from the door the floor was ready (m).
//   node tests/door-ready.mjs     exit 1 on a fail
const ctx = new Proxy({}, { get: (t, k) => k in t ? t[k] : /Gradient$|^createPattern$/.test(k) ? () => ({ addColorStop() {} }) : k === 'getImageData' ? (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }) : () => {}, set: (t, k, v) => (t[k] = v, true) });
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => ctx }) };
const THREE = await import('three');
const { box, at, due, bakeSteps } = await import('../src/world/parts.js');
const { makeSolids } = await import('../src/open/solids3d.js');
const { makeInteriors } = await import('../src/world/interiors.js');
const FH = 3.5;
function* greyFloor() {
  const g = new THREE.Group();
  g.add(at(box(20, 0.2, 14, '#9a9a9a'), 0, 0.1, 0));
  for (const [w, d, x, z] of [[20, 0.2, 0, -7], [20, 0.2, 0, 7], [0.2, 14, -10, 0], [0.2, 14, 10, 0]]) g.add(at(box(w, FH - 0.2, d, '#b0b0b0'), x, FH / 2, z));
  for (let i = 0; i < 24; i++) for (let j = 0; j < 14; j++) { if (due()) yield 'grey'; g.add(at(box(0.6, 0.75, 0.4, '#8a8a8a'), -9 + i * 0.78, 0.575, -6 + j * 0.85)); }
  return yield* bakeSteps(g);
}
const fails = [], rows = [];
for (let b = 0; b < 5; b++) {
  const scene = new THREE.Scene(), S = makeSolids(), sites = new Set(), rt = makeInteriors({ solids: S, scene, sites });
  const anchor = new THREE.Object3D(); anchor.position.set(0, 0, 0); anchor.rotation.y = b * 1.2; scene.add(anchor); anchor.updateMatrixWorld(true);
  const site = { id: 'g' + b, anchor, doors: [[0, 0, -7]], box: [-10, 0, -7, 10, FH, 7], floors: [{ y0: 0, y1: FH, steps: () => greyFloor() }], live: new Map(), seen: false }; sites.add(site);
  const door = new THREE.Vector3(0, 0, -7).applyMatrix4(anchor.matrixWorld), out = new THREE.Vector3(0, 0, -1).transformDirection(anchor.matrixWorld);   // out: away from the building
  const hero = new THREE.Vector3(); let readyAt = null, bad = 0, gated = 0;
  for (let f = 0; f < 4000; f++) {
    const d = b >= 3 ? 5 : Math.max(0, 70 - f * 8 / 60);   // buildings 3 and 4: arrives cold, 5 m from the door at frame 0
    hero.copy(door).addScaledVector(out, d);
    if (d < 2) { hero.copy(door).addScaledVector(out, 2); }          // he stops at the door when it is shut: hold at 2 m
    rt.tick(hero, hero);
    const live = site.live.size > 0, blocked = S.sets.has('int:gate:g' + b + ':0');
    if (live && readyAt == null) readyAt = Math.round(d * 10) / 10;
    if (d <= 2 && !live && !blocked) bad++;
    if (blocked) gated++;
    if (live && blocked) bad++;                                       // a built floor must open the door
    if (live && f > 0 && d <= 5) break;
  }
  rows.push(`building ${b}: floor ready at ${readyAt} m, door shut for ${gated} frames`);
  if (bad) fails.push(`building ${b}: ${bad} frames with a door open on an unbuilt floor, or shut on a built one`);
  if (readyAt == null) fails.push(`building ${b}: floor never built`);
}
console.log(rows.join('\n')); console.log(fails.length ? 'FAIL\n' + fails.join('\n') : 'PASS'); process.exit(fails.length ? 1 : 0);
