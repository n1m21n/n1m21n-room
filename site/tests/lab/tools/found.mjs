// Plan 32: run the town for the game's seed and keep what its agents founded, for the world to build
// (src/world/founded.js, read by towngen), and which lot each of the town's households lives on with each ward's
// disease (src/world/households.js, read by the game to put its people on the plan: START_HERE step 6).
// Re-run after any change to the agents or the plan:
//   node tests/lab/tools/found.mjs [seed ...]      (default: the game's own seed, n1m21n)
//   node tests/lab/tools/found.mjs --check         exit 1 if the kept list is not what the agents found now
import { writeFileSync } from 'node:fs';
import { makeTown, stepYear } from '../../../src/social/town.js';
import { attachEcon, econYear } from '../../../src/social/econ/econ.js';
import { makeTownPlan } from '../../../src/world/townplan.js';
import { attachSpatial } from '../../../src/social/econ/spatial.js';
import { attachCityServices, stepCityServices } from '../../../src/social/econ/city_services.js';
import { foundYear } from '../../../src/open/agents/found.js';
import { meetRounds, boothRounds } from '../../../src/open/agents/meet.js';
import { NOW_YEAR, START_YEAR } from '../../../src/social/kit.js';
import { toSeed } from '../../../src/world/seed.js';
import { FOUNDED, BOOTHS } from '../../../src/world/founded.js';
import { HOUSEHOLDS } from '../../../src/world/households.js';

const check = process.argv.includes('--check'), names = process.argv.slice(2).filter(a => a !== '--check');
const out = { ...FOUNDED }, booths = { ...BOOTHS }, homes = { ...HOUSEHOLDS };
for (const name of names.length ? names : ['n1m21n']) {
  const world = toSeed(name), plan = makeTownPlan(world), T = makeTown({ seed: name, until: START_YEAR }), E = attachEcon(T);
  attachSpatial(E, T, plan); attachCityServices(E, plan);
  while (T.year < NOW_YEAR) { stepYear(T); econYear(E, T); stepCityServices(E, T); foundYear(E, T, plan); }
  meetRounds(E, T, plan);   // the meeting grounds are tried by living with them (meet.js)
  boothRounds(E, T, plan);  // and the street phones (step 16)
  booths[world] = plan.booths.map(({ x, z, lot, ward, year }) => ({ x, z, lot, ward, year }));
  out[world] = plan.founded.map(({ use, lot, ward, year, close, by }) => close ? { close: true, lot, year } : by ? { use, lot, ward, year, by } : { use, lot, ward, year });
  const idx = new Map(plan.lots.map((L, i) => [`${L.x},${L.z}`, i])), lots = {};
  for (const [id, H] of E.H) if (H.lot && T.hh.has(id)) lots[id] = idx.get(`${H.lot.x},${H.lot.z}`);
  homes[world] = { lots, wards: E.services.wards.map(w => [+w.disease.toFixed(5), w.pop]) };
  const now = plan.lots.filter(L => L.founded), by = {}; for (const L of now) by[L.use] = (by[L.use] || 0) + 1;
  console.log(`${name} (${world}): ${plan.founded.length} foundings and closings; standing now: ${JSON.stringify(by)}`);
}
if (check) { const same = JSON.stringify(out) === JSON.stringify(FOUNDED) && JSON.stringify(booths) === JSON.stringify(BOOTHS) && JSON.stringify(homes) === JSON.stringify(HOUSEHOLDS); console.log(same ? 'founded list is current' : 'STALE: run node tests/lab/tools/found.mjs'); process.exit(same ? 0 : 1); }
writeFileSync(new URL('../../../src/world/founded.js', import.meta.url), `// What the agents founded, per world seed (written by tests/lab/tools/found.mjs; do not edit by hand)
export const FOUNDED = ${JSON.stringify(out)};
// the street phones the wards put up and kept (meet.js boothRounds): plan coordinates
export const BOOTHS = ${JSON.stringify(booths)};
`);
writeFileSync(new URL('../../../src/world/households.js', import.meta.url), `// Which plan lot each household of the town lives on, and each ward's disease, per world seed (written by
// tests/lab/tools/found.mjs from the same run as founded.js; do not edit by hand). The game reads it (open/agents/game.js)
// so its people live on the plan without running the sixty years of the economy in the browser.
export const HOUSEHOLDS = ${JSON.stringify(homes)};
`);
