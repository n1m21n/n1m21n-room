// 35 physics, pillar 9 (Life): a place where someone was knocked down is driven carefully for a week, checked in node (no
// browser, no game). contact.js knocked() keeps the road the blow happened on; waryRoads() gives the roads with one in the
// last WARY.days; townlife.js hands that to traffic.js stepLane as `wary`, and the lane's drivers wish for WARY.slow of
// their speed there.
//   roads    a crash on road 1 marks road 1 (not road 0) for days 0-6 and not on day 7; a brush marks nothing
//   speed    a lone car on a marked road settles at WARY.slow of the speed it keeps on an unmarked one
//   node tests/physics-life.mjs        exit 1 on any failure
const { knocked, waryRoads, WARY } = await import('../src/open/contact.js');
const { stepLane, driverOf } = await import('../src/world/traffic.js');
const fails = [], fail = m => fails.push(m);
const T = { year: 0, people: [], _plan: { plan: { roads: [{ pts: [[0, 0], [400, 0]] }, { pts: [[0, 60], [400, 60]] }] } } };
const D = 40;
knocked(T, 'brush', D, { at: { x: 100, z: 0 } });
if (waryRoads(T, D).size) fail('a brush marked a road');
knocked(T, 'crash', D, { at: { x: 120, z: 58 } });
const by = d => [...waryRoads(T, d)].join(',') || '-';
const seen = [D, D + 3, D + 6, D + 7, D - 1].map(d => `day ${d - D}: ${by(d)}`);
console.log('roads marked  ' + seen.join(' · '));
if (by(D) !== '1' || by(D + 6) !== '1') fail('the crash road is not marked that week');
if (by(D + 7) !== '-' || by(D - 1) !== '-') fail('the mark outlives its week (or comes before the crash)');
const cruise = wary => {
  const d = driverOf(7, 'car'), c = { id: 1, x: 0, v: d.v0 * 0.5, d, len: 4.2, wid: 1.8, dir: 1, lane: '1:0', lat: 0 };
  for (let t = 0; t < 60; t += 0.1) { stepLane([c], 1, -1e4, 1e5, 0.1, { wary }); }
  return { v: c.v, v0: d.v0 };
};
const a = cruise(1), b = cruise(WARY.slow);
console.log(`speed  open road ${a.v.toFixed(2)} m/s (wish ${a.v0.toFixed(2)}) · past a fresh crash ${b.v.toFixed(2)} m/s (${(b.v / a.v).toFixed(2)} of it)`);
if (!(Math.abs(b.v / a.v - WARY.slow) < 0.03)) fail(`a marked road is not driven at ${WARY.slow} of the speed`);
console.log(fails.length ? `FAIL ${fails.length}:\n  ` + fails.join('\n  ') : `PASS physics life: a crash's road is driven at ${WARY.slow} of the speed for ${WARY.days} days`);
process.exit(fails.length ? 1 : 0);
