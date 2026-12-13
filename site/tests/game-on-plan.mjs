// START_HERE step 6: the game's people live on the plan. The game's own town (makeTown on the game seed, the TOWN of
// open/main.js) is put on the plan the way main.js does it (open/agents/game.js gameOnPlan, from world/households.js),
// with no economy run in the test. Then:
//   homes    every household of the town lives on a plan lot (the file is the census run's choice: found.mjs --check)
//   walk     one agent's day goes home -> a founded grocer -> home, every leg on the plan (home = their lot)
//   noon     a founded grocer has agents inside at noon; the occupancy the game mounts counts the same agents
//   keeper   every open founded grocer and clinic has a keeper of the town (an agent selling there, or its founder)
//   shut     a shop the town's sellers keep is shut on the days they all rest, with nobody inside (step 8)
//   render   the busiest founded grocer with a kit building at noon: its agents and its keeper inside, to a PNG
//   node tests/game-on-plan.mjs [seed] [--out dir]     exit 1 on any failure
const ctx = new Proxy({}, { get: (t, k) => typeof k === 'string' && /^[a-z]/.test(k) ? (t[k] ??= function () { return { addColorStop() {}, width: 10, data: new Uint8ClampedArray(4) }; }) : undefined, set: () => true });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
globalThis.location = { search: '' };
const fs = await import('node:fs');
const THREE = await import('three');
const { childSeed, rng } = await import('../src/world/seed.js');
const { lotBuilding, lotShop, lotShopFit, lotShopDoor, lotShopInsideSteps } = await import('../src/open/towngen.js');
const { buildBuilding } = await import('../src/world/kits/buildings.js');
const { bake } = await import('../src/world/parts.js');
const { solids, hit, render } = await import('./_inside-lib.mjs');
const { makeTown, isHere } = await import('../src/social/town.js');
const { makeTownPlan } = await import('../src/world/townplan.js');
const { FOUNDED } = await import('../src/world/founded.js');
const { HOUSEHOLDS } = await import('../src/world/households.js');
const { toSeed } = await import('../src/world/seed.js');
const { gameOnPlan, agentsIn, keeperOf, keptBy } = await import('../src/open/agents/game.js');
const { homeOf } = await import('../src/open/agents/reach.js');
const { dayOf } = await import('../src/social/day.js');
const { insideAt, crowdAt } = await import('../src/open/agents/visits.js');
const { makeOccupancy } = await import('../src/world/occupancy.js');
const { stateAt, simMinOf } = await import('../src/world/hours.js');

const args = process.argv.slice(2), oi = args.indexOf('--out'), OUT = oi >= 0 ? args[oi + 1] : '../build-cache/review/plan32';
const seed = args.find((a, i) => !a.startsWith('--') && i !== oi + 1) || 'n1m21n', world = toSeed(seed), fails = [];
const T = makeTown({ seed }), plan = makeTownPlan(world, { founded: FOUNDED[world >>> 0] });
if (!gameOnPlan(T, plan, world)) { console.log(`no households file for ${seed}: run node tests/lab/tools/found.mjs ${seed}`); process.exit(1); }
const lived = [...T.hh.values()].filter(h => [...h.members].some(i => isHere(T.people[i])));
const onLot = lived.filter(h => homeOf(T, T.people[[...h.members][0]]));
console.log(`town ${seed}: ${T.people.length} people, ${lived.length} lived-in households, ${onLot.length} on a plan lot`);
if (onLot.length !== lived.length) fails.push(`${lived.length - onLot.length} households not on a plan lot`);

// one agent's day: home (their lot) -> buying at a founded grocer -> home
const DAYS = [100, 101, 102, 103, 104, 105, 106];
let walk = null;
for (const day of DAYS) { for (const p of T.people) {
  if (!isHere(p)) continue;
  const segs = dayOf(T, p, day), b = segs.findIndex(s => s.act === 'buying' && s.chunk?.lot);
  if (b < 0) continue;
  const home = homeOf(T, p), before = segs.slice(0, b).filter(s => s.where === 'home'), after = segs.slice(b + 1).filter(s => s.where === 'home');
  if (before.length && after.length) { walk = { p, day, segs, b, home }; break; }
} if (walk) break; }
if (!walk) fails.push('no agent goes home -> shop -> home in a week');
else {
  const { p, day, segs, b, home } = walk, shop = segs[b].chunk.lot;
  console.log(`\nagent ${p.id} (${p.occ || 'no trade'}, ${T.year - p.born}), day ${day}: home lot (${home.x.toFixed(0)}, ${home.z.toFixed(0)}) ward ${T._plan.E.H.get(p.hh).lot.ward}`);
  for (const s of segs) console.log(`  ${s.t0.toFixed(2).padStart(5)}-${s.t1.toFixed(2).padStart(5)}  ${s.act.padEnd(16)} ${s.chunk?.lot ? `${s.chunk.lot.use} lot (${s.chunk.x.toFixed(0)}, ${s.chunk.z.toFixed(0)})` : s.chunk === home ? 'their lot' : s.chunk ? 'other' : '-'}`);
  if (!(shop.use === 'grocer' && shop.founded)) fails.push(`the shop visited is ${shop.use}, not a founded grocer`);
  for (const s of segs) if (s.where === 'home' && s.chunk !== home) { fails.push(`a home leg of agent ${p.id} is not on their lot`); break; }
  const metres = Math.hypot(shop.x - home.x, shop.z - home.z);
  console.log(`  shop ${metres.toFixed(0)} m from home (straight line)`);
}

// noon: agents inside founded grocers; the game's occupancy counts them
const occ = makeOccupancy({ plan, agentsIn: agentsIn(T) });
let noon = 0, busiest = null, occN = 0, agN = 0;
for (const day of DAYS) for (const L of plan.lots) {
  if (L.use !== 'grocer' || !L.founded) continue;
  const n = insideAt(T, L, day, 12).length; noon += n; if (!busiest || n > busiest.n) busiest = { L, n, day };
}
// the agents inside and the town's other homes that shop there as the sampled ones do (35 Markets r1: visits.js crowdAt)
for (const day of DAYS) for (const f of occ.facs) if (f.type === 'grocer') { occN += occ.counts(f, day * 1440 + 12 * 60).visitors; const c = crowdAt(T, f.src, day, 12); agN += c.sample.length + c.more; }
console.log(`\nnoon: ${noon} agent-visits inside founded grocers over ${DAYS.length} days; busiest has ${busiest?.n} on day ${busiest?.day}; occupancy counts ${occN}, agents and the homes they stand for ${agN}`);
if (!(noon > 0)) fails.push('no agents inside any founded grocer at noon');
if (occN !== agN) fails.push(`occupancy counts ${occN} at noon, the agents and the homes they stand for are ${agN}`);

// keepers: every open founded place has one of the town at its counter
let keepers = 0, by = { agent: 0, founder: 0 }, none = 0, oldest = 0;
for (const p of T.people) if (isHere(p) && p.occ && p.occ !== 'retired') oldest = Math.max(oldest, T.year - p.born);
for (const L of plan.lots) {
  if (!L.founded || L.open) continue;
  if (!stateAt({ type: L.use, x: L.x, z: L.z }, simMinOf(T.year, DAYS[0], 12)).open) continue;
  const k = keeperOf(T, L, DAYS[0], 12); if (!k) { if (!keptBy(T).has(L)) none++; continue; }
  keepers++; by[k.id != null ? 'agent' : 'founder']++;
  if (k.founder && T.year - k.founder.born > oldest) fails.push(`keeper of lot ${L.x.toFixed(0)},${L.z.toFixed(0)} is ${T.year - k.founder.born}, older than anyone at work (${oldest})`);
}
console.log(`keepers at noon: ${keepers} (${by.agent} agents selling there, ${by.founder} founders or their successors), ${none} open with nobody`);
if (none) fails.push(`${none} open founded places with no keeper`);
// shut: a shop the town's own sellers keep is open only in their hours (step 8); over the week, how many of its noons it
// was shut, and whether any agent was inside one while it was shut
let kNoons = 0, kShut = 0, inShut = 0; // shut = all its keepers rest that day (together.js shutOn)
for (const [L] of keptBy(T)) for (const D of DAYS) { kNoons++; if (!keeperOf(T, L, D, 12)) { kShut++; inShut += insideAt(T, L, D, 12).length; } }
console.log(`shops kept by the town's sellers: ${keptBy(T).size}; shut on ${kShut} of ${kNoons} noons; agents inside a shut one: ${inShut}`);
if (inShut) fails.push(`${inShut} agents inside a shop while its keepers rest`);
if (!kShut || kShut === kNoons) fails.push(`kept shops shut on ${kShut} of ${kNoons} noons: opening days do not follow the keepers`);
if (busiest) { const k = keeperOf(T, busiest.L, busiest.day, 12) || { founder: { born: T.year, fem: false } }; console.log(`busiest grocer's keeper: ${k.id != null ? `agent ${k.id}` : `founder, ${T.year - k.founder.born}, ${k.founder.fem ? 'woman' : 'man'}`}`); }

// the render: the founded grocer with a kit building and the most agents inside at noon on any day of the week
let best = null;
for (const L of plan.lots) if (L.use === 'grocer' && L.founded) for (const D of DAYS) {
  const n = insideAt(T, L, D, 12).length; if (!n || (best && n <= best.n)) continue;
  const sd = childSeed(world, `lot${Math.round(L.x)},${Math.round(L.z)}`), b = lotBuilding(L, sd), sh = b && lotShop(L, b, sd);
  if (sh) best = { L, b, sh, n, D };
}
if (!best) fails.push('no founded grocer with a kit building and agents inside at noon to render');
else {
  fs.mkdirSync(OUT, { recursive: true });
  const { L, b, sh, n, D } = best, run = it => { let r; while (!(r = it.next()).done); return r.value; };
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
  const k = keeperOf(T, L, D, 12), who = k.id != null ? `agent ${k.id}` : `founder, ${T.year - k.founder.born} ${k.founder.fem ? 'f' : 'm'}`;
  const ids = insideAt(T, L, D, 12).map(v => v.id).join(', ');
  const file = `${OUT}/game-grocer-noon.png`;
  render(g, file, `game town: "${sh.plan.name}" day ${D} 12:00 · agents ${ids} (blue) · keeper ${who} (red)`,
    { from: [dr.x, 1.7, b.z1 - 0.2], to: [F.counter.x * 0.6 + dr.x * 0.4, 0.9, F.counter.z - 0.8] });
  console.log('wrote', file);
}

console.log(fails.length ? `\nFAIL\n  ${fails.join('\n  ')}` : '\nPASS');
process.exit(fails.length ? 1 : 0);
