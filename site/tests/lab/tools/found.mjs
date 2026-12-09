// Plan 32: run the town for the game's seed and keep what its agents founded, for the world to build
// (src/world/founded.js, read by towngen). Re-run after any change to the agents or the plan:
//   node tests/lab/tools/found.mjs [seed ...]      (default: the game's own seed, n1m21n)
//   node tests/lab/tools/found.mjs --check         exit 1 if the kept list is not what the agents found now
import { writeFileSync } from 'node:fs';
import { makeTown, stepYear } from '../../../src/social/town.js';
import { attachEcon, econYear } from '../../../src/social/econ/econ.js';
import { makeTownPlan } from '../../../src/world/townplan.js';
import { attachSpatial } from '../../../src/social/econ/spatial.js';
import { attachCityServices, stepCityServices } from '../../../src/social/econ/city_services.js';
import { foundYear } from '../../../src/open/agents/found.js';
import { meetRounds } from '../../../src/open/agents/meet.js';
import { NOW_YEAR, START_YEAR } from '../../../src/social/kit.js';
import { toSeed } from '../../../src/world/seed.js';
import { FOUNDED } from '../../../src/world/founded.js';

const check = process.argv.includes('--check'), names = process.argv.slice(2).filter(a => a !== '--check');
const out = { ...FOUNDED };
for (const name of names.length ? names : ['n1m21n']) {
  const world = toSeed(name), plan = makeTownPlan(world), T = makeTown({ seed: name, until: START_YEAR }), E = attachEcon(T);
  attachSpatial(E, T, plan); attachCityServices(E, plan);
  while (T.year < NOW_YEAR) { stepYear(T); econYear(E, T); stepCityServices(E, T); foundYear(E, T, plan); }
  meetRounds(E, T, plan);   // the meeting grounds are tried by living with them (meet.js)
  out[world] = plan.founded.map(({ use, lot, ward, year, close }) => close ? { close: true, lot, year } : { use, lot, ward, year });
  const now = plan.lots.filter(L => L.founded), by = {}; for (const L of now) by[L.use] = (by[L.use] || 0) + 1;
  console.log(`${name} (${world}): ${plan.founded.length} foundings and closings; standing now: ${JSON.stringify(by)}`);
}
if (check) { const same = JSON.stringify(out) === JSON.stringify(FOUNDED); console.log(same ? 'founded list is current' : 'STALE: run node tests/lab/tools/found.mjs'); process.exit(same ? 0 : 1); }
writeFileSync(new URL('../../../src/world/founded.js', import.meta.url), `// What the agents founded, per world seed (written by tests/lab/tools/found.mjs; do not edit by hand)
export const FOUNDED = ${JSON.stringify(out)};
`);
