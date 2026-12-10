// 35 physical: the built counterparts of the passing systems, checked in node (no browser). Exit 1 on failure.
//   aframe   each founded grocer's board is an A-frame on the ground: two chalk faces with the same lines, four legs,
//            feet on the ground, about a metre tall, its faces leaning apart (priceboard.js AFRAME)
//   node tests/physical-props.mjs
const ctx = new Proxy({}, { get: (t, k) => typeof k === 'string' && /^[a-z]/.test(k) ? (t[k] ??= function () { return { addColorStop() {}, width: 10, data: new Uint8ClampedArray(4) }; }) : undefined, set: () => true });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
globalThis.location = { search: '' };
const THREE = await import('three');
const { makeTownPlan } = await import('../src/world/townplan.js');
const { FOUNDED, BOOTHS } = await import('../src/world/founded.js');
const { toSeed } = await import('../src/world/seed.js');
const { makeTown } = await import('../src/social/town.js');
const { gameOnPlan } = await import('../src/open/agents/game.js');
const { priceBoard, AFRAME } = await import('../src/world/priceboard.js');
const fails = [], seed = 'n1m21n', world = toSeed(seed);
const P = makeTownPlan(world, { founded: FOUNDED[world >>> 0] }); P.booths = BOOTHS[world >>> 0] || [];
const T = makeTown({ seed }); if (!gameOnPlan(T, P, world)) { console.log('no households file'); process.exit(1); }
const lots = P.lots.filter(L => L.founded && L.use === 'grocer' && L.era <= T.year);
let n = 0, bad = 0, ex = null;
for (const L of lots.slice(0, 20)) {
  const g = priceBoard(T, L); if (!g) { bad++; continue; } n++;
  g.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(g), faces = g.children.filter(o => o.userData.sign), legs = g.children.filter(o => o.geometry?.parameters?.height > 0.9);
  const ok = faces.length === 2 && faces[0].userData.sign === faces[1].userData.sign && legs.length === 4 && Math.abs(bb.min.y) < 0.03 && bb.max.y > 0.9 && bb.max.y < 1.1 && bb.max.z - bb.min.z > 0.3;
  if (!ok) bad++; ex ??= { faces: faces.length, legs: legs.length, h: bb.max.y.toFixed(2), foot: (bb.max.z - bb.min.z).toFixed(2), base: bb.min.y.toFixed(3) };
}
console.log(`aframe   ${n} of ${lots.length} grocers' boards built (first 20): ${bad} wrong; e.g. ${JSON.stringify(ex)}`);
if (!n || bad) fails.push('an A-frame board is wrong');
console.log(fails.length ? `FAIL\n  ${fails.join('\n  ')}` : 'PASS physical props');
process.exit(fails.length ? 1 : 0);
