// Plan 21 B1: every kit A type has things to use inside, checked in node (no browser, no game).
//   For each of the kit A programmes (world/kits/public.js): plan the building, build every floor as the interiors
//   runtime does (floorInsideSteps), and read its use points the way towngen hands them to the baked floor
//   (floorUse): counters, windows, desks, beds, basins, seats. A type passes with at least three public uses (not staff
//   only) of at least two verbs, the entry floor holding at least one, every point inside the building's box, and every
//   queue id unique to its window.
//   node tests/kita-use.mjs        exit 1 on any failure
const ctx = new Proxy({}, { get: (t, k) => typeof k === 'string' && /^[a-z]/.test(k) ? (t[k] ??= function () { return { addColorStop() {}, width: 10, data: new Uint8ClampedArray(4) }; }) : undefined, set: () => true });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
globalThis.location = { search: '' };
const { planBuildingSteps, floorInsideSteps } = await import('../src/world/kits/buildings.js');
const { PUBLIC, publicSize } = await import('../src/world/kits/public.js');
const { floorUse } = await import('../src/open/towngen.js');
const { VERBS } = await import('../src/open/use.js');
const { toSeed, childSeed } = await import('../src/world/seed.js');

const run = gen => { let r; while (!(r = gen.next()).done); return r.value; };
const fails = [], fail = m => fails.length < 40 ? fails.push(m) : fails.length++;
const world = toSeed('n1m21n'), rows = [];
for (const name of Object.keys(PUBLIC)) {
  const { W, D } = publicSize(name, 40, 30), t0 = performance.now();
  let b; try { b = run(planBuildingSteps(childSeed(world, 'use:' + name), { kind: 'public', program: name, unitW: W, D })); } catch (e) { fail(`${name}: no plan (${e.message})`); continue; }
  const fac = { id: 'test:' + name, type: name, name }, all = [], perFloor = [];
  for (let k = 0; k < b.floors; k++) {
    const g = run(floorInsideSteps(b, k, { detail: false })), u = floorUse(g, fac);
    let sit = 0; g.traverse(o => { for (const q of o.userData?.use || []) if (q.kind === 'sit') sit++; });
    perFloor.push(u.length); all.push(...u.map(p => ({ ...p, k }))); all.push(...Array.from({ length: sit }, () => ({ kind: 'sit', k })));
    g.traverse(o => o.geometry?.dispose());
  }
  const ms = performance.now() - t0, pub = all.filter(p => !p.staffOnly), verbs = new Set(pub.map(p => p.kind)), by = {};
  for (const p of all) by[p.kind] = (by[p.kind] || 0) + 1;
  for (const p of all) if (p.kind !== 'sit' && !VERBS[p.kind]) fail(`${name}: unknown verb ${p.kind}`);
  for (const p of all) if (p.x != null && (p.x < b.x0 - 0.5 || p.x > b.x1 + 0.5 || p.z < b.z0 - 0.5 || p.z > b.z1 + 0.5)) { fail(`${name}: a ${p.kind} point at ${p.x.toFixed(1)},${p.z.toFixed(1)} outside the building`); break; }
  const qs = all.filter(p => p.queue).map(p => p.queue); if (new Set(qs).size !== qs.length) fail(`${name}: two windows share a queue id`);
  if (pub.length < 3 || verbs.size < 2) fail(`${name}: ${pub.length} public uses of ${verbs.size} verb(s) (${[...verbs].join(', ')}): wants 3 of 2`);
  if (!all.some(p => p.k === 0 && !p.staffOnly)) fail(`${name}: nothing to use on the entry floor`);
  rows.push(`${name.padEnd(26)} ${b.floors} fl ${String(all.length).padStart(3)} uses (${String(pub.length).padStart(3)} public)  ${Object.entries(by).map(([k, n]) => k + ' ' + n).join(', ')}  ${ms.toFixed(0)} ms`);
}
console.log(rows.join('\n'));
if (fails.length) { console.log(`\nFAIL ${fails.length}:\n  ` + fails.join('\n  ')); process.exit(1); }
console.log(`PASS: ${rows.length} kit A types`);
