// START_HERE steps 4-5: customers and patients are agents. The people inside a founded grocer or clinic at an hour are
// the agents whose own day has them there then (open/agents/visits.js); occupancy.js keeps no rate of its own for them.
//   grocer  over a week: busiest in its open hours (when its buyers are free: the agents' own days), empty at 3 am;
//           everyone inside chose to go out that day (together.js)
//   clinic  over a week: only in its sittings, empty at 3 am; everyone inside is ill that day and chose care, or is on a
//           dog bite's dose day (clinic.js bittenOn)
//   both    nobody is inside a shut place (hours.js); occupancy counts = the agents inside
//   render  the busiest grocer at noon and the busiest clinic in a sitting, keeper and agents inside, to PNGs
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
const { sickOn, seesDoctorOn, townSick, bittenOn } = await import('../src/open/agents/clinic.js');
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
const fails = [], DAYS = [100, 101, 102, 103, 104, 105, 106], world = toSeed(seed);
const KINDS = {
  grocer: { why: (id, day) => chose(id, day), whyNot: 'did not choose to go out that day', busyAt: null, label: 'agents buying' },
  clinic: { why: (id, day) => sickOn(T, id, day) === true && seesDoctorOn(T, id, day) === true || bittenOn(T, id, day) === true, whyNot: 'were not ill and choosing care, nor on a bite dose, that day', busyAt: null, label: 'patients (agents ill that day who chose care)' },
};
const S0 = townSick(T);
// step 9: the clinic is paid by the visit, at the fee that keeps it open over the visits it gets (settled with the share who come)
if (!(S0.fee > 0 && isFinite(S0.fee))) fails.push(`clinic fee ${S0.fee}: not priced`);
if (Math.abs(S0.paid - S0.fee * S0.visits) > 1e-6 * S0.paid + 1e-6 && S0.visits) console.log(`fees paid vary by clinic: ${S0.paid.toFixed(0)} over ${S0.visits} visits`);
console.log(`town ${seed}: ${T.people.length} people · this year ${S0.episodes} illnesses, ${S0.visits} chose to see a doctor (fee ${S0.fee.toFixed(0)} a visit, uptake ${S0.uptake.toFixed(2)})`);
const occ = makeOccupancy({ plan, agentsIn: (f, t) => insideAt(T, f.src, Math.floor(t / 1440), (t % 1440) / 60).length });
const bar = (byHour) => [...byHour].map((n, h) => `${String(h).padStart(2, '0')}:00 ${n.toFixed(2).padStart(6)} ${'#'.repeat(Math.round(n / Math.max(1e-9, ...byHour) * 40))}`).join('\n');
const run = it => { let r; while (!(r = it.next()).done); return r.value; };
for (const [use, K] of Object.entries(KINDS)) {
  const lots = plan.lots.filter(L => L.use === use), byHour = new Float64Array(24);
  let visits = 0, notChosen = 0, shut = 0, alarm = 0;
  for (const day of DAYS) {
    for (const [lot, vs] of visitsOn(T, day)) {
      if (lot.use !== use) continue;
      for (const v of vs) {
        visits++; if (!K.why(v.id, day)) notChosen++;
        const f = { type: use, x: lot.x, z: lot.z };
        for (let h = Math.ceil(v.t0 * 4) / 4; h < v.t1; h += 0.25) { const st = stateAt(f, simMinOf(T.year, day, h)); if (st.open) continue; if (st.event) alarm++; else shut++; break; }   // an event (a seeded fire alarm, events.js) is not its keepers' choice: counted apart
      }
    }
    for (let h = 0; h < 24; h++) for (const L of lots) byHour[h] += insideAt(T, L, day, h).length / DAYS.length;
  }
  const busyAt = K.busyAt ?? byHour.indexOf(Math.max(...byHour));
  let occN = 0, agN = 0;
  for (const D of DAYS) for (const f of occ.facs) if (f.type === use && BY_AGENTS.has(f.type)) { occN += occ.counts(f, D * 1440 + busyAt * 60).visitors; agN += insideAt(T, f.src, D, busyAt).length; }
  console.log(`\n${use}: ${lots.length} on the plan, ${visits} visits in ${DAYS.length} days; inside all of them, mean over the week, by hour:`);
  console.log(bar(byHour));
  const busy = byHour[busyAt], night = byHour[3], mean = byHour.reduce((a, b) => a + b, 0) / 24;
  if (!lots.length) fails.push(`no ${use} on the plan`);
  if (!visits) fails.push(`no ${use} visits in a week`);
  const openAtBusy = lots.some(L => DAYS.some(D => stateAt({ type: use, x: L.x, z: L.z }, simMinOf(T.year, D, busyAt + 0.5)).open));
  if (!openAtBusy) fails.push(`${use}: its busiest hour ${busyAt}:00 is outside its opening hours`);
  if (!(busy > mean)) fails.push(`${use}: ${busyAt}:00 is not busy: ${busy.toFixed(2)} inside vs a mean hour ${mean.toFixed(2)}`);
  if (night !== 0) fails.push(`${use}: ${night.toFixed(2)} inside at 3 am`);
  if (notChosen) fails.push(`${use}: ${notChosen} visits by agents who ${K.whyNot}`);
  if (shut) fails.push(`${use}: ${shut} visits while it is shut`);
  if (alarm) console.log(`${use}: ${alarm} visits overlap a seeded event that shut it (events.js; agents do not see events yet)`);
  if (occN !== agN) fails.push(`${use}: occupancy says ${occN} inside at ${busyAt}:00 over the week, the agents ${agN}`);
  console.log(`${use}: ${busyAt}:00 ${busy.toFixed(2)} · 3 am ${night} · mean hour ${mean.toFixed(2)} · occupancy ${occN} = agents ${agN} · not chosen ${notChosen} · while shut ${shut}`);

  // the render: the one with a kit building and the most people inside at the busy hour on any day of the week
  let best = null;
  for (const L of lots) for (const D of DAYS) {
    const n = insideAt(T, L, D, busyAt).length; if (!n || (best && n <= best.n)) continue;
    const s = childSeed(world, `lot${Math.round(L.x)},${Math.round(L.z)}`), b = lotBuilding(L, s), sh = b && lotShop(L, b, s);
    if (sh) best = { L, b, sh, n, D };
  }
  if (!best) { fails.push(`no ${use} with a kit building and people inside at ${busyAt}:00 to render`); continue; }
  const { L, b, sh, n, D } = best;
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
  const file = `${OUT}/founded-${use}-${String(busyAt).padStart(2, '0')}00.png`;
  render(g, file, `"${sh.plan.name}", a founded ${use}, day ${D} at ${busyAt}:00: ${n} ${K.label} (blue, ${put.length} drawn), keeper (red)`,
    use === 'clinic' ? { from: [dr.x, 1.7, b.z1 - 0.2], to: [(sh.x0 + sh.x1) / 2, 0.8, b.z0 + 1.5] }
      : { from: [dr.x, 1.7, b.z1 - 0.2], to: [F.counter.x * 0.6 + dr.x * 0.4, 0.9, F.counter.z - 0.8] });
  console.log('wrote', file);
}
if (fails.length) { console.log('FAIL', fails); process.exit(1); }
console.log('PASS: the people inside a founded grocer or clinic are the agents who chose to go there; busy in its hours, empty at 3 am');
