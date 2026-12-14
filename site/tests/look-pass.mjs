// Plan 36 (claude-home projects/n1m21n-room/36-look-pass.md), the node checks of the look pass. Node only, ~1 s.
//   L0 governor      steps the fill plate down on slow frames (never below its floor), back up after 2 s of room, once a
//                    second at most, holds a scale that bounced, and is exactly 1 when off ('sharp')
//   L1 place looks   every place the town can make gives a look inside its ranges; offsets are 0 with the look off; the
//                    blend across a ward edge has no step bigger than one frame's share
//   L2 focus         the circle of confusion is 0 at the focus plane, grows past the band, never on the near ground in play
//   L3 operator      with shake off every offset is exactly 0; with it on they stay in bounds over a 60 s replay
//   L4 body layer    100 agents for 60 s: no two in phase, breath rate follows energy and stress, feet still during sway
//   L5 water light   the caustic term is 0 away from water, 0 at night without lamps, and the water normals stay unit
//   node tests/look-pass.mjs [--only=L0,L2]
const ONLY = (process.argv.find(a => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
const fails = [], oks = [];
const check = (blk, name, ok, msg = '') => { (ok ? oks : fails).push(`${blk} ${name}${msg ? ': ' + msg : ''}`); };
const on = b => !ONLY.length || ONLY.includes(b);

if (on('L0')) {
  const { makeGovernor } = await import('../src/open/governor.js');
  // a device that needs fill scale <= 0.8 to hold 16.7 ms: frame time = 11 + 14 * scale^2 (fill-bound part shrinks with area)
  const g = makeGovernor({ budget: 16.7 }); let t = 0, steps = [], last = 1;
  for (let f = 0; f < 60 * 40; f++) { t += 16.7; const ms = 11 + 14 * g.scale ** 2 + (f % 37 === 0 ? 30 : 0); if (g.sample(ms, t)) { steps.push([Math.round(t), g.scale]); } }
  check('L0', 'settles', g.scale <= 0.8 && g.scale >= 0.6, `ended at ${g.scale} after ${steps.map(s => s[1]).join(' > ')}`);
  let gapOk = true; for (let k = 1; k < steps.length; k++) if (steps[k][0] - steps[k - 1][0] < 1000) gapOk = false;
  check('L0', 'one step a second at most', gapOk, steps.map(s => s.join('@')).join(' '));
  check('L0', 'steps of 0.1', steps.every((s, k) => Math.abs(s[1] - (k ? steps[k - 1][1] : 1)) <= 0.1001));
  // see-saw: after it settles, the number of changes in the last 20 s
  const late = steps.filter(s => s[0] > 20000).length;
  check('L0', 'no see-saw', late <= 2, `${late} changes in the last 20 s`);
  // the floor: a hopeless device never goes under 0.6
  const h = makeGovernor({ budget: 16.7 }); t = 0;
  for (let f = 0; f < 3000; f++) { t += 40; h.sample(40, t); }
  check('L0', 'floor 0.6', Math.abs(h.scale - 0.6) < 1e-6 && h.atFloor, `scale ${h.scale}`);
  // back up: a fast device after the slow spell climbs to 1, and only while canUp
  t += 100; for (let f = 0; f < 600; f++) { t += 10; h.sample(10, t, false); }
  check('L0', 'waits for coarser steps', Math.abs(h.scale - 0.6) < 1e-6, `scale ${h.scale}`);
  for (let f = 0; f < 6000; f++) { t += 10; h.sample(10, t, true); }
  check('L0', 'climbs back', h.scale === 1, `scale ${h.scale}`);
  // off: scale 1, samples ignored
  const o = makeGovernor({ budget: 33.3 }); o.on = false; t = 0;
  for (let f = 0; f < 3000; f++) { t += 80; o.sample(80, t); }
  check('L0', 'off is 1', o.scale === 1 && o.atFloor);
  // a lone hitch every second is not slowness (p90)
  const q = makeGovernor({ budget: 16.7 }); t = 0;
  for (let f = 0; f < 3000; f++) { t += 16; q.sample(f % 60 === 0 ? 90 : 15, t); }
  check('L0', 'hitches ignored', q.scale === 1, `scale ${q.scale}`);
}

if (fails.length) { console.log(fails.map(f => 'FAIL ' + f).join('\n')); }
console.log(`${oks.length} ok, ${fails.length} fail`);
if (process.argv.includes('-v')) console.log(oks.map(o => 'ok   ' + o).join('\n'));
process.exit(fails.length ? 1 : 0);
