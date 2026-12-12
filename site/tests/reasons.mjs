// Plan 21 C5 (research/open-world/21-pillar-lift.md): every kit A type has a reason to go, checked in node.
//   For each type (world/kits/public.js PUBLIC): an errand that sends him there, a counter line, and at least one dated
//   event (events.js) in a sample fortnight that falls inside its open hours (hours.js stateAt), where the town's
//   arrivals (occupancy.js rate) climb at least 2x against the same moment with no event: the post office's 10:00 queue.
//   node tests/reasons.mjs        exit 1 on any failure
const { PUBLIC } = await import('../src/world/kits/public.js');
const { reasonsOf } = await import('../src/open/reasons.js');
const { stateAt, simMinOf } = await import('../src/world/hours.js');
const { eventsOn } = await import('../src/world/events.js');
const { makeOccupancy, BY_AGENTS } = await import('../src/world/occupancy.js');
const { makeTownPlan } = await import('../src/world/townplan.js');

const occ = makeOccupancy({ plan: makeTownPlan(1), seed: 1, stateAt }), fails = [], rows = [];
const YEAR = 1995, DOY0 = 63;                         // a fortnight from the 4th of March (the tax rush, a first Saturday)
for (const type of Object.keys(PUBLIC)) {
  const r = reasonsOf(type, occ.visitOf), f = occ.facs.find(q => q.type === type) || { id: 'x:' + type, type, name: type, x: 0, z: 0 };
  if (!r.errands.length) fails.push(`${type}: no errand sends him there`);
  if (!r.counter.length) fails.push(`${type}: no counter line`);
  let seen = 0, inOpen = 0, lift = Infinity, ex = '';
  for (let doy = DOY0; doy < DOY0 + 14; doy++) for (const e of eventsOn(f, YEAR, doy)) {
    if (e.kind === 'fire alarm') continue; seen++;
    const t = simMinOf(YEAR, doy, (e.t0 + Math.min(e.t1, 24)) / 2), s = stateAt(f, t);
    if (!s.open) continue; inOpen++;
    // the town's own goers fill an agents' place (BY_AGENTS): there is no table of arrivals for a rush to lift
    if (e.kind === 'rush' && !BY_AGENTS.has(type)) { const a = occ.rate(f, t, s), b = occ.rate(f, t, { ...s, event: null, events: [] }); lift = Math.min(lift, b > 0 ? a / b : 0); }
    ex ||= `${e.name} ${String(e.t0).padStart(4)}-${e.t1}`;
  }
  if (!inOpen) fails.push(`${type}: no event in open hours over a fortnight (${seen} seen)`);
  if (r.rush.length && lift < 2) fails.push(`${type}: a rush brings only ${lift.toFixed(2)}x the people`);
  rows.push(`${type.padEnd(22)} errands ${r.errands.join(',').padEnd(22)} counter ${String(r.counter.length).padStart(2)}  need ${String(r.need).padEnd(8)} events ${String(inOpen).padStart(2)} in a fortnight, e.g. ${ex}${isFinite(lift) ? `  (x${lift.toFixed(1)} people)` : ''}`);
}
// the plan's own example: the post office at 10:30 on a weekday has its queue
const po = occ.facs.find(q => q.type === 'post office') || { id: 'po', type: 'post office', name: 'post office' };
const s = stateAt(po, simMinOf(YEAR, DOY0 + 1, 10.5));
if (!s.events?.some(e => e.kind === 'rush')) fails.push('the post office has no queue at 10:30 on a weekday');
console.log(rows.join('\n'));
console.log(fails.length ? `\nFAIL ${fails.length}\n  ${fails.join('\n  ')}` : '\nPASS: every kit A type has an errand, a counter and a dated reason to go');
process.exit(fails.length ? 1 : 0);
