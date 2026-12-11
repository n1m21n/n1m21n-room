// Buildings (Society): every kind of place on the plan says who runs it and what the town loses if it shuts.
//   node tests/standing.mjs
import { makeTownPlan } from '../src/world/townplan.js';
import { facilitiesOf } from '../src/world/occupancy.js';
import { standingOf } from '../src/social/standing.js';

const plan = makeTownPlan('n1m21n'), places = facilitiesOf(plan), types = [...new Set(places.map(f => f.type))];
let bad = 0;
for (const t of types) {
  const f = places.find(q => q.type === t), s = standingOf(plan, t, f.x, f.z);
  const ok = s && /runs it\. If it shut, /.test(s.line) && (s.next === Infinity ? s.line.includes('no other') : s.line.includes('further on'));
  if (!ok) bad++;
}
const one = standingOf(plan, 'post office', 0, 0, { keeper: 'a woman of 44' });
if (!one?.line.startsWith('A woman of 44 runs it.')) bad++;
console.log(one.line);
console.log(bad ? `FAIL: ${bad}` : `PASS: ${types.length} kinds of place`);
process.exit(bad ? 1 : 0);
