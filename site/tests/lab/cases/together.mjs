// Lane: agents (plan 31 T2, the together shape). Days off are not written anywhere: workers choose each morning, and
// lining up comes only from wanting to be free when their friends are. Measured over the 5th year of a real town.
//   hours   a worker with no friends to line up with works the calibrated ~48 h (ILOSTAT, India)
//   calm    no pull to be together -> no shared days (sync = day-to-day spread of rest / chance spread, ~1)
//   shared  the normal town grows shared days off (sync well above chance)                       plan 31 M4
//   week    the shared days repeat on a cycle of 6-9 days, with no 7 written anywhere              plan 31 M5
import { makeTown } from '../../../src/social/town.js';
import { restDays } from '../../../src/open/agents/together.js';

export const uses = ['src/open/agents/laws.js', 'src/open/agents/together.js', 'src/social/graph.js'];

const lastYear = R => [...R.share].slice(-365);
function sync(R) {
  const s = lastYear(R), m = s.reduce((a, b) => a + b, 0) / s.length, v = s.reduce((a, b) => a + (b - m) ** 2, 0) / s.length;
  return v / Math.max(1e-9, m * (1 - m) / R.workers);
}
function cycle(R) {                                                    // the strongest repeat between 2 and 32 days
  const s = lastYear(R), m = s.reduce((a, b) => a + b, 0) / s.length, v = s.reduce((a, b) => a + (b - m) ** 2, 0);
  let best = [0, -1];
  for (let L = 2; L <= 32; L++) { let c = 0; for (let i = 0; i + L < s.length; i++) c += (s[i] - m) * (s[i + L] - m); if (c / v > best[1]) best = [L, c / v]; }
  return best;
}

export const cases = [{
  id: 'together', lane: 'agents', row: 'P31-T2', what: 'days off line up only because agents want to be free together',
  async run() {
    const T = makeTown({}), calm = restDays(T, { social: 0 }), town = restDays(T);
    const [lag, r] = cycle(town);
    return [
      { name: 'hours', value: calm.hoursPerWeek, bar: 48, unit: ' h', ok: Math.abs(calm.hoursPerWeek - 48) <= 4, note: 'lone worker vs ILOSTAT' },
      { name: 'calm', value: sync(calm), bar: 1.5, unit: '', ok: sync(calm) < 1.5, note: 'no pull, no shared days' },
      { name: 'shared', value: sync(town), bar: 3, unit: '', ok: sync(town) >= 3, note: `rest share ${(lastYear(town).reduce((a, b) => a + b, 0) / 365).toFixed(2)}` },
      { name: 'week', value: r, bar: 0.3, unit: '', ok: lag >= 6 && lag <= 9 && r >= 0.3, note: `strongest repeat ${lag} d` },
    ];
  },
}];
