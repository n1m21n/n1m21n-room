// The lab's traffic probe (plan 30 step 0): the traffic round a junction, every few seconds: how many, how fast, what
// stands at the head of each stopped queue, wait-loops in full; at the end each lane and each stop line's discharge.
// The measuring is tests/lab/watch.mjs, the same as the traffic case's.
//   node tests/lab/probe.mjs [spot 1-4] [seconds] [every]
import { roadSpots } from './world.mjs';
import { watch, SAT } from './watch.mjs';

const [k = 1, SECS = 180, EVERY = 15] = process.argv.slice(2).map(Number);
const at = roadSpots(4)[k - 1];
console.log(`probe: traffic round junction ${k} (${at.map(Math.round).join(', ')}), ${SECS} s`);
let S0 = null;
const r = watch(at, { secs: SECS, every: EVERY, onWindow: ({ t, B, heads, loops, life, hero, speed }) => {
  S0 ||= { ...life.stats }; const st = life.stats, d = key => (st[key] || 0) - (S0[key] || 0);
  const near = B.filter(b => Math.hypot(b.x - hero.x, b.z - hero.z) < 80), stopped = near.filter(b => b.v <= 0.3).length;
  console.log(`${String(t).padStart(4)} s  near ${String(near.length).padStart(2)} · v ${speed.toFixed(1)} · stopped ${String(stopped).padStart(2)} | all ${B.length} turning ${life.turning.length} | heads ${Object.entries(heads).sort((a, b) => b[1] - a[1]).map(([w, n]) => `${w} ${n}`).join(', ')} | turns ${d('turns')} uturns ${d('uturns')} seam ${d('seam')} made ${d('spawned')}`);
  for (const l of [...new Set(loops)].slice(0, 3)) console.log('      loop: ' + l);
} });
const lanes = {};
for (const b of r.life.bodies(0, 0, 1e5)) if (b.T) ((lanes[b.T.k] ||= { T: b.T, L: {} }).L[b.c.lane] ||= []).push(b.v);
for (const { T, L } of Object.values(lanes)) console.log(`  road ${T.k} ${T.R.kind} w ${T.R.w} span ${Math.round(T.hi - T.lo)} m want ${T.want}: ` + Object.entries(L).map(([l, v]) => `${l} ${v.length} veh ${(v.reduce((a, x) => a + x, 0) / v.length).toFixed(1)} m/s`).join(' · '));
for (const [key, L] of r.lines) if (L.green > 5) console.log(`  stop ${key}: ${L.veh} veh ${L.pcu.toFixed(1)} PCU over ${L.green.toFixed(0)} s queued green = ${(L.pcu / L.green * 3600).toFixed(0)} PCU/h`);
console.log(`discharge ${r.discharge?.toFixed(0) ?? '-'} PCU/h/lane (saturation ~${SAT}) · speed ${r.speed.map(v => v.toFixed(1)).join(' ')} · overlap ${r.worst.toFixed(2)} · stuck ${r.longest} s · heads ${Object.entries(r.heads).sort((a, b) => b[1] - a[1]).map(([w, n]) => `${w} ${n}`).join(', ')} · loops ${r.loops.length}`);
