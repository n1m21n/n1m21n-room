// Full city infrastructure & epidemic shock test (Plan 15 §3, §10): node tests/city-services.mjs
import { makeTown, stepYear } from '../src/social/town.js';
import { attachEcon, econYear, massCheck } from '../src/social/econ/econ.js';
import { makeTownPlan } from '../src/world/townplan.js';
import { attachSpatial } from '../src/social/econ/spatial.js';
import { attachCityServices, stepCityServices, FACILITY_AUDIT } from '../src/social/econ/city_services.js';
import { NOW_YEAR, START_YEAR } from '../src/social/kit.js';

function run(shock = {}) {
  const plan = makeTownPlan('econ-1');
  const T = makeTown({ seed: 'econ-1', until: START_YEAR });
  const E = attachEcon(T, { shock });
  attachSpatial(E, T, plan);
  attachCityServices(E, plan);
  let epiRow = null;
  while (T.year < NOW_YEAR) {
    stepYear(T);
    econYear(E, T);
    const svc = stepCityServices(E, T);
    if (T.year === 2001) epiRow = { ...svc, deals: E.rows.at(-1).deals, hunger: E.rows.at(-1).hunger };
  }
  return { E, mass: massCheck(E), epiRow, wards: E.services.wards };
}

const base = run({});
const epi = run({ epidemic: 2000 });

console.log('Facility audit gaps:', FACILITY_AUDIT.gapsToWatch);
console.log(`Baseline (2001): disease=${base.epiRow.meanDisease}, deals=${base.epiRow.deals}, hunger=${base.epiRow.hunger.toFixed(3)}, lastRites=${base.epiRow.totLastRites}`);
console.log(`Epidemic (2001): disease=${epi.epiRow.meanDisease}, deals=${epi.epiRow.deals}, hunger=${epi.epiRow.hunger.toFixed(3)}, lastRites=${epi.epiRow.totLastRites}`);
console.log(`Mass diff: base=${base.mass.diff}, epi=${epi.mass.diff}`);
console.log('\nSample ward service coverage & epidemic impact (2026):');
for (const w of epi.wards.slice(0, 6)) {
  console.log(`  Ward ${w.ward}: pop=${w.pop} healthCov=${w.healthCov.toFixed(2)} eduCov=${w.eduCov.toFixed(2)} sanCov=${w.sanitationCov.toFixed(2)} disease=${w.disease.toFixed(3)} sick=${w.sickLoad}`);
}
if (base.mass.diff !== 0 || epi.mass.diff !== 0 || epi.epiRow.meanDisease <= base.epiRow.meanDisease) process.exitCode = 1;
