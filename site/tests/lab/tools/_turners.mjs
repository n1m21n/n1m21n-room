// diagnostic (plan 31 T4): what the stuck head turners at a junction wait on
import { roadSpots } from '../world.mjs';
import { watch } from '../watch.mjs';
const k = +(process.argv[2] || 3), at = roadSpots(4)[k - 1], tally = {};
const r = watch(at, { secs: 360, every: 5, load: 2.7, onWindow: ({ B, life }) => {
  for (const b of B) { const c = b.c, mv = c.next; if (!b.T || b.v > 0.3 || !mv || mv.straight) continue;
    if (Math.hypot(b.x - at[0], b.z - at[1]) > 40) continue;
    const red = (b.T.stops || []).some(q => q.dir === c.dir && life.red(q) && Math.abs(q.s - c.x) < 12);
    const key = `${red ? 'red' : 'green'} ${c.why?.k} must=${!!mv.must} round=${!!mv.round} past=${(c.x - mv.a) * c.dir >= 0} held>${mv.held > (c.passS ?? 6) ? 'pat' : 'no'}`;
    tally[key] = (tally[key] || 0) + 1; } } });
console.log(Object.entries(tally).sort((a, b) => b[1] - a[1]).slice(0, 12));
console.log('turns', r.life.stats.turns, 'gaveUp', r.life.stats.gaveUp, 'arrived', r.life.stats.arrived, 'turnShare', r.turnShare.toFixed(2));
