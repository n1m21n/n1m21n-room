// START_HERE step 15: homes you can walk into, and food that is real stock all the way from shop shelf to larder. Node only.
//   homes    every home lot with a kit building has a street door, rooms that stream in behind it (towngen.js
//            homeInsideSteps), a larder in a ground-floor kitchen, and a clear walk from the street through the door to it
//   shelf    the game's town on the plan (game.js gameOnPlan): its founded grocers have a shelf each open morning
//            (together.js shelfOn), and a grocer's till sells off that shelf, refusing once it is bare (till.js FEES.grocer)
//   larder   the households living on the home lots have a larder by day from their own shopping (together.js larderOn)
//   render   one home's kitchen, from its street door, software-rasterised to a PNG
//   node tests/homes-food.mjs [--out dir] [--max n]      exit 1 on any failure
import fs from 'node:fs';
const ctx = new Proxy({}, { get: (t, k) => typeof k === 'string' && /^[a-z]/.test(k) ? (t[k] ??= function () { return { addColorStop() {}, width: 10, data: new Uint8ClampedArray(4) }; }) : undefined, set: () => true });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
globalThis.location = { search: '' };
const THREE = await import('three');
const { makeTownPlan } = await import('../src/world/townplan.js');
const { FOUNDED } = await import('../src/world/founded.js');
const { toSeed, childSeed } = await import('../src/world/seed.js');
const { lotBuilding, homeInsideSteps, lotSiteId } = await import('../src/open/towngen.js');
const { buildBuilding, streetDoors } = await import('../src/world/kits/buildings.js');
const { bake, BOX_N } = await import('../src/world/parts.js');
const { solids, walk, render } = await import('./_inside-lib.mjs');
const { makeTown, isHere } = await import('../src/social/town.js');
const { gameOnPlan, keptBy, householdsAt } = await import('../src/open/agents/game.js');
const { shelfOn, larderOn } = await import('../src/open/agents/together.js');
const { makeTill } = await import('../src/open/till.js');

const args = process.argv.slice(2), oi = args.indexOf('--out'), OUT = oi >= 0 ? args[oi + 1] : '../build-cache/review/plan32';
const mi = args.indexOf('--max'), MAX = mi >= 0 ? +args[mi + 1] : Infinity;
fs.mkdirSync(OUT, { recursive: true });
const run = it => { let r; while (!(r = it.next()).done); return r.value; };
const fails = [];

// ---- homes
const seed = 'n1m21n', world = toSeed(seed), P = makeTownPlan(world, { founded: FOUNDED[world >>> 0] });
let homes = 0, plain = 0, upstairs = 0, pick = null;
const t0 = Date.now();
for (const L of P.lots) {
  if (homes >= MAX) break;
  if (L.open || L.use === 'site' || !L.floors || L.group || L.founded) continue;
  const b = lotBuilding(L, childSeed(world, `lot${Math.round(L.x)},${Math.round(L.z)}`));
  if (!b) { plain++; continue; }
  const doors = streetDoors(b); if (!doors.length) { fails.push(`home at ${Math.round(L.x)},${Math.round(L.z)}: no street door`); continue; }
  homes++;
  const id = lotSiteId(L), ib = run(homeInsideSteps(b, 0, id)), lar = (ib.userData.use || []).filter(u => u.larder === id);
  const at = `${b.kind} at ${Math.round(L.x)},${Math.round(L.z)}`;
  if (!((ib.boxes?.length || 0) / BOX_N)) fails.push(`${at}: the inside built nothing`);
  if (!lar.length) {                                            // the kitchen may be on a floor above (a house's rooms run up the stair)
    let up = false; for (let f = 1; f < b.floors && !up; f++) up = (run(homeInsideSteps(b, f, id)).userData.use || []).some(u => u.larder === id);
    if (up) upstairs++; else fails.push(`${at}: no kitchen larder on any floor`);
    continue;
  }
  const shell = bake(buildBuilding(b, { interiors: 'none', bake: false, hollow: true })), S = solids([shell, ib]);
  const reach = lar.some(u => doors.some(([dx, , dz]) => !walk(S, b.x0 - 1, b.x1 + 1, b.z0 - 0.5, b.z1 + 1.6, [dx, dz + 1.2], [u.x, u.z])));
  if (!reach) fails.push(`${at}: no clear walk from a street door to the larder`);
  if ((!pick || pick.b.kind !== 'house' && b.kind === 'house') && reach) pick = { L, b, ib, shell, u: lar[0], door: doors[0] };
}
console.log(`homes: ${homes} walk-in home lots (${upstairs} with the kitchen upstairs), ${plain} plain blocks with no kit building · ${((Date.now() - t0) / 1000).toFixed(1)} s`);
if (!homes) fails.push('no home lots');

// ---- the game's town on the plan: shelves and larders
const T = makeTown({ seed });
if (!gameOnPlan(T, P, world)) { console.log('no households file'); process.exit(1); }
const shops = [...keptBy(T).keys()].map(lotSiteId);
let openMornings = 0, shutMornings = 0, kgSum = 0, sold = 0;
for (const k of shops) for (let d = 0; d < 365; d++) { const v = shelfOn(T, k, d); if (v == null) shutMornings++; else { openMornings++; kgSum += v; } }
console.log(`shelves: ${shops.length} grocers the town's sellers keep; ${openMornings} open mornings, mean ${(kgSum / Math.max(1, openMornings)).toFixed(1)} kg on the shelf; ${shutMornings} shut`);
if (!openMornings) fails.push('no grocer ever had a shelf');
{ // the till: buy a week's food until the shelf is bare
  const k = shops.find(q => shelfOn(T, q, 190) != null), d = 190; let taken = 0, money = 1e6;
  const satchel = { n: 0, have: () => 0, add() { this.n++; }, remove() {}, total() { return this.n; } };
  const stock = { get: () => Math.max(0, shelfOn(T, k, d) - taken), take: kg => { taken += kg; } };
  const till = makeTill({ T: null, facility: { id: k, type: 'grocer' }, wallet: { get: () => money, set: v => { money = v; } }, satchel, stock });
  const week = till.goods.findIndex(g => g.id === 'week'), kg0 = stock.get();
  let r; while ((r = till.ring(week)).ok) sold++;
  console.log(`till at ${k} on day ${d}: ${kg0.toFixed(1)} kg on the shelf, sold ${sold} weeks' food (${sold * 5} kg), then: "${r.say}"`);
  if (!sold || r.why !== 'stock' || Math.abs(stock.get() - (kg0 - sold * 5)) > 1e-6 || stock.get() >= 5) fails.push('the till did not sell off the shelf down to bare');
}
let withLarder = 0, lived = 0, bare = 0; const homeKeys = new Set(P.lots.map(lotSiteId));
for (const k of homeKeys) for (const id of householdsAt(T, k)) { const h = T.hh.get(id); if (![...(h?.members || [])].some(i => isHere(T.people[i]))) continue; lived++; const L = larderOn(T, id, 190); if (L) { withLarder++; bare += L.kg < 0.3; } }
console.log(`larders: ${withLarder} of ${lived} lived-in households have one on day 190 (${bare} bare)`);
if (withLarder < lived * 0.9) fails.push(`only ${withLarder} of ${lived} households have a larder`);

// ---- render a kitchen
if (pick) {
  const g = new THREE.Group(); g.add(pick.ib);
  const mark = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 1.65, 12), new THREE.MeshBasicMaterial({ color: '#2E9E5B' }));
  mark.position.set(pick.u.x, 0.83, pick.u.z); g.add(mark);
  const file = `${OUT}/home-larder.png`;
  render(g, file, `Inside a home (${pick.b.kind}) at ${Math.round(pick.L.x)},${Math.round(pick.L.z)}, seen from its street door · green: where you stand to look in the larder`,
    { from: [pick.door[0], 1.6, pick.door[2] - 0.3], to: [pick.u.x, 0.9, pick.u.z] });
  console.log('wrote', file);
} else fails.push('no home to render');

if (fails.length) { console.log('FAIL', fails.length, fails.slice(0, 12)); process.exit(1); }
console.log('PASS: homes are walk-in with a larder, grocers sell off a real shelf, households have larders from their own shopping');
