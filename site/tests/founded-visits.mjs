// START_HERE step 4: customers are agents. The people inside a founded grocer at an hour are the agents whose own day
// has them buying there then (open/agents/visits.js); occupancy.js keeps no grocer row of its own.
//   check   over a week: busy at noon, empty at 3 am; everyone inside chose to go out that day (together.js); nobody is
//           inside a shut shop (hours.js); occupancy counts = the agents inside
//   render  the busiest grocer at noon with its keeper and the agents inside, software-rasterised to a PNG
//   node tests/founded-visits.mjs [seed] [--out dir]      exit 1 on any failure
const ctx = new Proxy({}, { get: (t, k) => typeof k === 'string' && /^[a-z]/.test(k) ? (t[k] ??= function () { return { addColorStop() {}, width: 10, data: new Uint8ClampedArray(4) }; }) : undefined, set: () => true });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
globalThis.location = { search: '' };
const fs = await import('node:fs');
const THREE = await import('three');
const { makeTown, stepYear } = await import('../src/social/town.js');
const { attachEcon, econYear } = await import('../src/social/econ/econ.js');
const { makeTownPlan } = await import('../src/world/townplan.js');
const { attachSpatial } = await import('../src/social/econ/spatial.js');
const { attachCityServices, stepCityServices } = await import('../src/social/econ/city_services.js');
const { foundYear } = await import('../src/open/agents/found.js');
const { NOW_YEAR, START_YEAR } = await import('../src/social/kit.js');
const { onPlan } = await import('../src/open/agents/reach.js');
const { meetRounds } = await import('../src/open/agents/meet.js');
const { outOn } = await import('../src/open/agents/together.js');
const { visitsOn, insideAt } = await import('../src/open/agents/visits.js');
const { makeOccupancy, BY_AGENTS } = await import('../src/world/occupancy.js');
const { stateAt, simMinOf } = await import('../src/world/hours.js');
const { toSeed, childSeed, rng } = await import('../src/world/seed.js');
const { lotBuilding, lotShop, lotShopFit, lotShopDoor, lotShopInsideSteps } = await import('../src/open/towngen.js');
const { buildBuilding } = await import('../src/world/kits/buildings.js');
const { bake } = await import('../src/world/parts.js');
const { solids, hit, render } = await import('./_inside-lib.mjs');
const args = process.argv.slice(2), oi = args.indexOf('--out'), OUT = oi >= 0 ? args[oi + 1] : '../build-cache/review/plan32';
const seed = args.find((a, i) => !a.startsWith('--') && i !== oi + 1) || 'econ-1';
fs.mkdirSync(OUT, { recursive: true });

// the census town (tests/lab/tools/wants.mjs): the sim's years to now, the agents' shops founded, their people on the plan
const plan = makeTownPlan(seed), T = makeTown({ seed, until: START_YEAR }), E = attachEcon(T);
attachSpatial(E, T, plan); attachCityServices(E, plan);
while (T.year < NOW_YEAR) { stepYear(T); econYear(E, T); stepCityServices(E, T); foundYear(E, T, plan); }
meetRounds(E, T, plan); onPlan(T, E, plan);
// someone chose this trip: they chose to go out that day, or they are a child (no choice of their own) whose household
// had a grown-up who did
const chose = (id, day) => { const o = outOn(T, id, day); if (o !== null) return o; const p = T.people[id], h = T.hh.get(p.hh);
  return !!h && [...h.members].some(m => m !== id && outOn(T, m, day) === true && T.year - T.people[m].born >= 15); };
const grocers = plan.lots.filter(L => L.use === 'grocer');
const fails = [], byHour = new Float64Array(24), DAYS = [100, 101, 102, 103, 104, 105, 106];
let visits = 0, notChosen = 0, shut = 0;
for (const day of DAYS) {
  const V = visitsOn(T, day);
  for (const [lot, vs] of V) {
    if (lot.use !== 'grocer') continue;
    for (const v of vs) {
      visits++; if (!chose(v.id, day)) notChosen++;
      const f = { type: 'grocer', x: lot.x, z: lot.z };
      for (let h = Math.ceil(v.t0 * 4) / 4; h < v.t1; h += 0.25) if (!stateAt(f, simMinOf(T.year, day, h)).open) { shut++; break; }
    }
  }
  for (let h = 0; h < 24; h++) for (const L of grocers) byHour[h] += insideAt(T, L, day, h).length / DAYS.length;
}
// occupancy: the same count, through its hook
const occ = makeOccupancy({ plan, agentsIn: (f, t) => insideAt(T, f.src, Math.floor(t / 1440), (t % 1440) / 60).length });
let occN = 0, agN = 0;
for (const f of occ.facs) if (BY_AGENTS.has(f.type)) { occN += occ.counts(f, DAYS[0] * 1440 + 720).visitors; agN += insideAt(T, f.src, DAYS[0], 12).length; }
console.log(`town ${seed}: ${T.people.length} people, ${grocers.length} grocers on the plan, ${visits} buying visits in ${DAYS.length} days`);
console.log('inside all grocers, mean over the week, by hour:');
console.log([...byHour].map((n, h) => `${String(h).padStart(2, '0')}:00 ${n.toFixed(1).padStart(6)} ${'#'.repeat(Math.round(n / Math.max(...byHour) * 40))}`).join('\n'));
const noon = byHour[12], night = byHour[3], mean = byHour.reduce((a, b) => a + b, 0) / 24;
if (!grocers.length) fails.push('no grocer on the plan');
if (!(noon > mean)) fails.push(`noon is not busy: ${noon.toFixed(1)} inside vs a mean hour ${mean.toFixed(1)}`);
if (night !== 0) fails.push(`${night.toFixed(1)} inside at 3 am`);
if (notChosen) fails.push(`${notChosen} visits by agents who did not choose to go out that day`);
if (shut) fails.push(`${shut} visits while the shop is shut`);
if (occN !== agN) fails.push(`occupancy says ${occN} inside at noon, the agents ${agN}`);
console.log(`noon ${noon.toFixed(1)} · 3 am ${night} · mean hour ${mean.toFixed(1)} · occupancy at noon ${occN} = agents ${agN} · not chosen ${notChosen} · in a shut shop ${shut}`);

// the render: the busiest grocer at noon, with a kit building, its keeper and the agents inside on clear floor
const world = toSeed(seed);
let best = null;
for (const L of grocers) {
  const n = insideAt(T, L, DAYS[0], 12).length; if (!n || (best && n <= best.n)) continue;
  const s = childSeed(world, `lot${Math.round(L.x)},${Math.round(L.z)}`), b = lotBuilding(L, s), sh = b && lotShop(L, b, s);
  if (sh) best = { L, b, sh, n };
}
if (!best) fails.push('no grocer with a kit building and people inside at noon to render');
else {
  const { L, b, sh, n } = best, run = it => { let r; while (!(r = it.next()).done); return r.value; };
  const ib = run(lotShopInsideSteps(b, sh)), F = lotShopFit(b, sh), dr = lotShopDoor(b, sh);
  const S = solids([bake(buildBuilding(b, { interiors: 'none', bake: false, shopCols: [sh.ci], hollowCols: [sh.ci] })), ib]);
  const g = new THREE.Group(); g.add(ib);
  const fig = (x, z, col) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 1.65, 12), new THREE.MeshBasicMaterial({ color: col })); m.position.set(x, 0.83, z); g.add(m); };
  fig(F.keeper.x, F.keeper.z, '#C0392B');
  const r = rng(childSeed(world, `inside${L.x}`)), put = [];
  for (let k = 0; k < 400 && put.length < n; k++) {
    const x = r.range(sh.x0 + 0.4, sh.x1 - 0.4), z = r.range(b.z0 + 0.6, b.z1 - 0.4);
    if (!hit(S, x, z) && put.every(([a, c]) => Math.hypot(a - x, c - z) > 0.6)) put.push([x, z]);
  }
  for (const [x, z] of put) fig(x, z, '#2E3BDB');
  const file = `${OUT}/founded-grocer-noon.png`;
  render(g, file, `"${sh.plan.name}", a founded grocer, at noon: ${n} agents buying (blue, ${put.length} drawn), keeper (red)`,
    { from: [dr.x, 1.7, b.z1 - 0.2], to: [F.counter.x * 0.6 + dr.x * 0.4, 0.9, F.counter.z - 0.8] });
  console.log('wrote', file);
}
if (fails.length) { console.log('FAIL', fails); process.exit(1); }
console.log('PASS: the people inside a founded grocer are the agents who chose to go there: busy at noon, empty at 3 am');
