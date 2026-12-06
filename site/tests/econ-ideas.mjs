// E2 emergent ideas & institutions gate (M7, plan 08 §7, §8d, §12): node tests/econ-ideas.mjs [--seeds=10]
// M7: at least one agent-invented rule/norm with cost/sanction spreads to > 30% of living workers for >= 3 years, in >= 7/10 seeds.
import { makeTown, stepYear } from '../src/social/town.js';
import { attachEcon, econYear } from '../src/social/econ/econ.js';
import { NOW_YEAR, START_YEAR } from '../src/social/kit.js';

const argv = k => process.argv.find(a => a.startsWith(`--${k}=`))?.split('=')[1];
const N = +(argv('seeds') ?? 10);
const SEEDS = Array.from({ length: N }, (_, i) => `econ-${i + 1}`);

let passCount = 0;
for (const seed of SEEDS) {
  const t0 = performance.now();
  const T = makeTown({ seed, until: START_YEAR }), E = attachEcon(T);
  while (T.year < NOW_YEAR) { stepYear(T); econYear(E, T); }
  const ms = (performance.now() - t0) | 0;
  const winners = E.ideas.filter(x => x.years30 >= 3 && x.sanctionLvl >= 1);
  const ok = winners.length > 0;
  if (ok) passCount++;
  const top = E.ideas.filter(x => x.peak > 1).sort((a, b) => b.peak - a.peak).slice(0, 3)
    .map(x => `${x.name || x.subject}(${x.kind}, peak=${x.peak}, y30=${x.years30})`).join(', ');
  console.log(`${seed.padEnd(8)} ${String(ms).padStart(4)} ms  totalIdeas=${E.ideas.length}  M7=${ok ? 'PASS' : 'FAIL'}  top: ${top || '-'}`);
}

const need = Math.ceil(N * 7 / 10);
console.log(`\nM7 emergent institutions: ${passCount}/${N} (need >= ${need}) -> ${passCount >= need ? 'PASS' : 'FAIL'}`);
if (passCount < need) process.exitCode = 1;
