// Emergent Politics & Full-System Telemetry Runner: node tests/econ-politics.mjs
import { makeTown, stepYear } from '../src/social/town.js';
import { attachEcon, econYear, massCheck } from '../src/social/econ/econ.js';
import { makeTownPlan } from '../src/world/townplan.js';
import { attachSpatial } from '../src/social/econ/spatial.js';
import { attachCityServices, stepCityServices } from '../src/social/econ/city_services.js';
import { attachPolitics, stepPolitics } from '../src/social/econ/politics.js';
import { NOW_YEAR, START_YEAR } from '../src/social/kit.js';

function run(seed, shock = {}) {
  const plan = makeTownPlan(seed);
  const T = makeTown({ seed, until: START_YEAR });
  const E = attachEcon(T, { shock });
  attachSpatial(E, T, plan);
  attachCityServices(E, plan);
  attachPolitics(E);
  let lastPol = null;
  while (T.year < NOW_YEAR) {
    stepYear(T);
    econYear(E, T);
    stepCityServices(E, T);
    lastPol = stepPolitics(E, T);
  }
  return { E, mass: massCheck(E), pol: E.politics, lastPol, lastRow: E.rows.at(-1) };
}

for (const [label, shock] of [['baseline', {}], ['drought+epidemic(2000)', { drought: 2000, epidemic: 2000 }]]) {
  const r = run('econ-1', shock);
  console.log(`=== ${label} ===`);
  console.log(`mass diff=${r.mass.diff} | gini=${r.lastRow.gini.toFixed(3)} | hunger=${r.lastRow.hunger.toFixed(3)} | deals=${r.lastRow.deals}`);
  console.log(`politics: legitimacy=${r.lastPol.legitimacy} taxRate=${r.lastPol.taxRate} protests=${r.lastPol.protests} turnovers=${r.lastPol.turnovers}`);
  console.log('chronicle sample:', r.pol.chronicle.slice(0, 6));
  if (r.mass.diff !== 0) process.exitCode = 1;
}
