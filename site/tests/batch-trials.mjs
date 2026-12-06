// Multi-seed batch trials across the full coupled stack:
// Spiral Town (48k) + Economy (E1/E2/E3) + City Services + Emergent Politics + Ward Moods
// Usage: node tests/batch-trials.mjs [--seeds=10]
import { makeTown, stepYear } from '../src/social/town.js';
import { attachEcon, econYear, massCheck } from '../src/social/econ/econ.js';
import { makeTownPlan } from '../src/world/townplan.js';
import { attachSpatial, projectWards } from '../src/social/econ/spatial.js';
import { attachCityServices, stepCityServices } from '../src/social/econ/city_services.js';
import { attachPolitics, stepPolitics } from '../src/social/econ/politics.js';
import { NOW_YEAR, START_YEAR } from '../src/social/kit.js';

const N = +(process.argv.find(a => a.startsWith('--seeds='))?.split('=')[1] ?? 10);
const SEEDS = Array.from({ length: N }, (_, i) => `trial-${i + 1}`);

// Cache town plans per seed so we measure pure simulation dynamics
const PLANS = new Map(SEEDS.map(s => [s, makeTownPlan(s)]));

function runTrial(seed, { shock = {}, regime = null } = {}) {
  const plan = PLANS.get(seed);
  const T = makeTown({ seed, until: START_YEAR });
  const E = attachEcon(T, { shock, regime });
  attachSpatial(E, T, plan);
  attachCityServices(E, plan);
  attachPolitics(E);

  let peakDisease = 0, peakGriev = 0;
  while (T.year < NOW_YEAR) {
    stepYear(T);
    econYear(E, T);
    const svc = stepCityServices(E, T);
    const pol = stepPolitics(E, T);
    if (svc && svc.meanDisease > peakDisease) peakDisease = svc.meanDisease;
    if (pol && pol.meanGriev > peakGriev) peakGriev = pol.meanGriev;
  }

  const last = E.rows.at(-1);
  const wards = projectWards(E, plan).filter(w => w.simHH > 0);
  const inner = wards.filter(w => w.ward <= 4);
  const outer = wards.filter(w => w.ward >= 10);
  const avg = (arr, k) => arr.length ? arr.reduce((s, x) => s + x[k], 0) / arr.length : 0;
  const topNorm = E.ideas?.filter(x => x.alive && x.holders > 0).sort((a, b) => b.holders - a.holders)[0];
  const m = massCheck(E);

  return {
    massOk: m.diff === 0,
    gini: last.gini,
    hunger: last.hunger,
    deals: last.deals,
    houses: last.houses,
    protests: E.politics.protests,
    turnovers: E.politics.turnovers,
    legitimacy: E.politics.legitimacy,
    taxRate: E.politics.taxRate,
    peakDisease,
    peakGriev,
    innerStress: avg(inner, 'stress'),
    outerStress: avg(outer, 'stress'),
    innerValence: avg(inner, 'valence'),
    outerValence: avg(outer, 'valence'),
    topNorm: topNorm ? (topNorm.name || topNorm.subject) : '-',
    m7Winners: E.ideas?.filter(x => x.years30 >= 3 && x.sanctionLvl >= 1).length || 0,
  };
}

const SCENARIOS = [
  ['baseline', {}],
  ['drought+epi(2000)', { shock: { drought: 2000, epidemic: 2000 } }],
  ['gift(R4)', { regime: 'R4' }],
  ['mutual_credit(R3b)', { regime: 'R3b' }],
];

const mean = (arr, k) => arr.reduce((s, x) => s + x[k], 0) / arr.length;
const t0 = performance.now();

console.log(`Running ${SEEDS.length} seeds x ${SCENARIOS.length} scenarios (${SEEDS.length * SCENARIOS.length} coupled 60y runs)...\n`);
for (const [label, opts] of SCENARIOS) {
  const rows = SEEDS.map(s => runTrial(s, opts));
  const massAll = rows.every(r => r.massOk);
  const m7Rate = rows.filter(r => r.m7Winners > 0).length;
  console.log(
    `${label.padEnd(20)} | mass=${massAll ? 'OK' : 'BAD'} | gini=${mean(rows, 'gini').toFixed(3)} | hunger=${mean(rows, 'hunger').toFixed(3)} | deals=${Math.round(mean(rows, 'deals'))} | protests=${mean(rows, 'protests').toFixed(1)} | turnovers=${mean(rows, 'turnovers').toFixed(1)} | legit=${mean(rows, 'legitimacy').toFixed(2)} | tax=${mean(rows, 'taxRate').toFixed(3)} | peakDis=${mean(rows, 'peakDisease').toFixed(3)} | inStress=${mean(rows, 'innerStress').toFixed(2)} vs outStress=${mean(rows, 'outerStress').toFixed(2)} | M7=${m7Rate}/${rows.length}`
  );
}
console.log(`\nTotal batch time: ${((performance.now() - t0) / 1000).toFixed(1)} s`);
