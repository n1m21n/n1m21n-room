// Plan 37 E1: the first errand is near and open, checked in node.
//   node tests/first-errand.mjs        exit 1 on any failure
const ctx = new Proxy({}, { get: (t, k) => typeof k === 'string' && /^[a-z]/.test(k) ? (t[k] ??= function () { return { addColorStop() {}, width: 10, data: new Uint8ClampedArray(4) }; }) : undefined, set: () => true });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
globalThis.location = { search: '' };
const C = await import('../src/open/citygen.js');
const { makeTownWorld } = await import('../src/open/towngen.js');
const { makeTown, pay, insideMoney, outsideNet } = await import('../src/social/town.js');
const { makeUseWorld } = await import('../src/open/useworld.js');
const { makeErrands, ERRANDS } = await import('../src/open/errands.js');
const { FEES } = await import('../src/open/till.js');
const { setUseYear } = await import('../src/open/use.js');
const { toSeed } = await import('../src/world/seed.js');
// Plan 37 E1: the first errand is near and open. 50 fresh starts (different seeds and spots among the town's places);
// each one's first offer must name a place that is open now and under 200 m, wherever the town has one.
const { realState } = await import('../src/open/use.js');
const fails = [], fail = m => fails.push(m);
const world = toSeed('n1m21n'), W = makeTownWorld(world, { PX: C.PX, PZ: C.PZ, beachZ0: C.BEACH_Z0, farMat: c => c }); C.setTownWorld(W);
const places = [...new Map([...W.index.values()].flatMap(e => e.fac.map(q => q.whole || q)).map(f => [f, { name: f.name, x: f.x, z: f.z, id: f.id }])).values()];
const T = makeTown({ seed: 'n1m21n' }); setUseYear(T.year || 1990);
const wallet = { get: () => 80, set() {} }, satchel = { have: () => 0, add() {}, remove: () => true };
const hours = [7, 9, 11, 13, 15, 17, 19, 21];
let farOk = 0, ok = 0, far = 0, shut = 0, none = 0; const seen = [];
for (let i = 0; i < 50; i++) {
  const h = hours[i % hours.length], t = (i % 7) * 1440 + h * 60;
  const p = places[(i * 7919) % places.length], pos = { x: p.x + ((i * 37) % 60) - 30, z: p.z + ((i * 53) % 60) - 30 };
  const E = makeErrands({ T, places: () => places, wallet, satchel, say() {}, simMin: () => t, seed: 1000 + i });
  const e = E.offer(pos); if (!e) { none++; continue; }
  const w = E.way(pos);
  if (!w) { none++; seen.push(`start ${i}: errand ${e.id} has no way`); continue; }
  if (!w.open) { shut++; seen.push(`start ${i} (hour ${h}): ${e.id} at ${w.place.name} is shut`); continue; }
  const nearOpen = ERRANDS.some(q => places.some(f => f.name === q.steps[0][0] && Math.hypot(f.x - pos.x, f.z - pos.z) < 200 && realState({ type: f.name, name: f.name, id: f.id }, t).open !== false));
  if (w.dist >= 200 && nearOpen) { far++; seen.push(`start ${i} (hour ${h}): ${e.id} is ${Math.round(w.dist)} m away at ${w.place.name}, but an open one is near`); continue; }
  if (w.dist >= 200) farOk++;
  ok++;
}
console.log(`50 fresh starts: ${ok} near and open, ${far} too far, ${shut} shut, ${none} none (${farOk} of the near ones: nothing is open within 200 m of the spot at that hour)`);
if (seen.length) console.log('  ' + seen.slice(0, 10).join('\n  '));
if (ok < 50) fail(`${50 - ok} starts without a near, open first errand`);
if (fails.length) { console.log(`\nFAIL ${fails.length}:\n  ` + fails.join('\n  ')); process.exit(1); }
console.log('PASS');
