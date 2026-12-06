// Spatial coupling simulation: spiral town (50k) <-> economy + emergent norms + ward mood projection
import { makeTown, stepYear } from '../src/social/town.js';
import { attachEcon, econYear, massCheck } from '../src/social/econ/econ.js';
import { makeTownPlan } from '../src/world/townplan.js';
import { attachSpatial, projectWards } from '../src/social/econ/spatial.js';
import { NOW_YEAR, START_YEAR } from '../src/social/kit.js';

const t0 = performance.now();
const plan = makeTownPlan('econ-1');
const tPlan = performance.now() - t0;

const t1 = performance.now();
const T = makeTown({ seed: 'econ-1', until: START_YEAR });
const E = attachEcon(T);
attachSpatial(E, T, plan);
while (T.year < NOW_YEAR) { stepYear(T); econYear(E, T); }
const tSim = performance.now() - t1;

const mass = massCheck(E);
const wards = projectWards(E, plan);
const last = E.rows.at(-1);

console.log(`Spiral plan: ${Math.round(plan.people)} people, ${plan.wards.length} wards, ${plan.lots.length} lots (${tPlan | 0} ms)`);
console.log(`Coupled 60y sim: ${tSim | 0} ms | mass diff=${mass.diff} | deals=${last.deals} | gini=${last.gini.toFixed(2)} | ideas=${last.ideas.active}`);
console.log('\nWard breakdown (sampled across spiral core -> outer turns):');
console.log('Ward | PlanPop | SimHH | Hunger | Houses | GrainP | BrickP | KiranaM | Valence | Stress | TopNorm');
for (const w of wards) {
  if (w.simHH === 0) continue;
  console.log(
    `${String(w.ward).padStart(4)} | ${String(w.planPop).padStart(7)} | ${String(w.simHH).padStart(5)} | ${w.hunger.toFixed(3).padStart(6)} | ${w.houseShare.toFixed(2).padStart(6)} | ${w.grainPrice.toFixed(2).padStart(6)} | ${w.brickPrice.toFixed(2).padStart(6)} | ${String(w.avgKiranaM).padStart(7)} | ${w.valence.toFixed(2).padStart(7)} | ${w.stress.toFixed(2).padStart(6)} | ${w.topNorm}`
  );
}
if (mass.diff !== 0) process.exitCode = 1;
