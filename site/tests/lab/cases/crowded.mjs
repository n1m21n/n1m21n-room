// Lane: agents (plan 31 T4, the crowded shape). No rush-hour table: commuters who must be at work at the same hour
// pick when to leave by what they expect it to cost and learn each slot's delay from their own trips (crowded.js).
// A single-lane bottleneck at saturation flow, as many commuters as it serves in an hour.
//   theory  the rush they settle on matches Vickrey's equilibrium: peak/mean departure rate ~ alpha / (alpha - beta)
//   span    the rush lasts about N / capacity
//   spread  felt delay twice as costly -> peak/mean falls (plan 31 M6), no table touched
//   free    a road with room for all: nobody queues, so nobody spreads out (the spread is the crowd's doing)
import { commute, vickrey, SCHED } from '../../../src/open/agents/crowded.js';
import { SAT } from '../watch.mjs';

export const uses = ['src/open/agents/laws.js', 'src/open/agents/crowded.js'];

const N = 1800, people = () => Array.from({ length: N }, (_, i) => ({ want: 9, free: 0.25, traits: { O: (i * 37 % 100) / 100, N: (i * 53 % 100) / 100 } }));

export const cases = [{
  id: 'crowded', lane: 'agents', row: 'P31-T4', what: 'rush hours spread because leaving with everyone costs delay',
  async run() {
    const base = commute(people(), { capacity: SAT, days: 300 }), w2 = { ...SCHED, alpha: 2 * SCHED.alpha };
    const harsh = commute(people(), { capacity: SAT, days: 300, weights: w2 });
    const free = commute(people(), { capacity: SAT * 100, days: 120 });
    const th = vickrey(SCHED, N, SAT), off = Math.abs(base.peakOverMean / th.peakOverMean - 1);
    return [
      { name: 'theory', value: base.peakOverMean, bar: th.peakOverMean, unit: '', ok: off <= 0.15, note: `Vickrey ${th.peakOverMean.toFixed(2)}, off ${(off * 100).toFixed(0)}%` },
      { name: 'span', value: base.span, bar: th.span, unit: ' h', ok: Math.abs(base.span / th.span - 1) <= 0.2, note: `mean delay ${(base.meanDelay * 60).toFixed(1)} min` },
      { name: 'spread', value: harsh.peakOverMean, bar: base.peakOverMean * 0.85, unit: '', ok: harsh.peakOverMean <= base.peakOverMean * 0.85, note: `alpha x2: ${base.peakOverMean.toFixed(2)} -> ${harsh.peakOverMean.toFixed(2)} (Vickrey ${vickrey(w2).peakOverMean.toFixed(2)})` },
      { name: 'free', value: free.meanDelay * 60, bar: 1, unit: ' min', ok: free.meanDelay * 60 < 1, note: `peak/mean ${free.peakOverMean.toFixed(2)}` },
    ];
  },
}];
