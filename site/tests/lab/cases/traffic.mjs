// Lane: vehicles and traffic (plan 30 step 0). Real traffic round four junctions near the spawn, 3 minutes each at full
// speed in node, measured by tests/lab/watch.mjs, at two loads. The load is the lab's input, never a game rule: how many
// drive at an hour is the agents' choice (plan 30 step 3, congestion is felt), so the machinery must hold at any load.
//   traffic@k  the density table's own load (radial: 10.5 a direction, 5.3 a lane on two lanes, 10.5 on one: over the
//              ~4.5 a lane of critical density): over-full, so queues build. Gates: nothing overlaps, nothing deadlocks,
//              nobody stuck for good
//   light@k    every lane at most 0.6 of critical (2.7 vehicles a 100 m): the machinery must then move like real
//              traffic. Gates: as above, plus discharge and flow. Six minutes: a two-turner standoff at junction 3 only
//              came after minute three
//   overlap    no two vehicles inside each other (true boxes, no margin)
//   loops      no wait-loop: no stopped vehicle waits, through the cars it waits on, on itself (a deadlock; the stuck
//              bar alone missed one that held 10 cars at junction 4, plan 30)
//   stuck      light: nobody stands over 60 s (a signal cycle is at most 90 s, its red under 60). Over-full: over 150 s
//              (a whole cycle and the next red: in a queue longer than one green clears, that is a wait, not a fault)
//   discharge  through queues clear on green at ≥ 0.6 of saturation flow (1080 of ~1800 PCU/h/lane): the machinery
//              moves cars like real traffic. Saturation flow is a through-movement figure ([lit] HCM 2010 ch. 18: turns
//              take their own adjustment factors), so green with a turner waiting at the head is left out; the total and
//              the share of green held by turners are in the note (how often agents turn is theirs, plan 30 step 2)
//   flow       once the windows have filled (the first minute), the last minute moves at least 0.6 of the second:
//              traffic does not seize up
// Draws (step 14): light@k runs on DRAWS rolls of the traffic's own dice (the same town: who drives where, and the
// signals' offsets), and each gate reports its worst draw. One roll passing proved little: B14 failed on draws the
// game's own roll never met. The density-table load stays on the game's roll (a soak, three minutes)
import { roadSpots } from '../world.mjs';
import { watch, SAT } from '../watch.mjs';

export const uses = ['src/open/townlife.js', 'src/world/traffic.js', 'src/world/roadspec.js', 'src/open/towngen.js', 'src/world/kits/vehicles.js', 'src/open/agents/space.js', 'src/open/agents/temper.js'];

const CRIT = 4.5;                                                          // vehicles per 100 m of lane at capacity (~1800 PCU/h at ~40 km/h)
const DRAWS = 6;                                                           // rolls a light case runs (the game's own is draw 0)
const LOADS = [{ tag: 'traffic', load: null, stuck: 150, moves: false, secs: 180, draws: 1 }, { tag: 'light', load: 0.6 * CRIT, stuck: 60, moves: true, secs: 360, draws: DRAWS }];

export const cases = LOADS.flatMap(L => roadSpots(4).map((at, k) => ({
  id: `${L.tag}@${k + 1}`, lane: 'vehicles', row: 'B4', what: `traffic round junction ${k + 1} (${at.map(Math.round).join(', ')}) ${L.load ? `at ${L.load.toFixed(1)} a lane-100 m` : 'at the density table'}`,
  run() {
    const per = Array.from({ length: L.draws }, (_, d) => one(at, L, d));
    if (per.length === 1) return per[0];
    // each gate: its worst draw (the first that fails, else the one nearest its bar), the others' count in the note
    return per[0].map((g, i) => {
      const all = per.map((p, d) => ({ ...p[i], d })), bad = all.filter(x => !x.ok), low = g.name === 'discharge' || g.name === 'flow';
      const w = bad[0] || all.reduce((a, b) => (low ? b.value < a.value : b.value > a.value) ? b : a);
      return { ...w, note: `draw ${w.d} of ${L.draws}${bad.length ? `, ${bad.length} fail` : ', all pass'}: ${w.note}` };
    });
  },
})));

function one(at, L, draw) {
  {
    const r = watch(at, { secs: L.secs, every: 15, load: L.load, draw }), avg = a => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
    const second = avg(r.speed.slice(4, 8)), last = avg(r.speed.slice(-4));
    const heads = Object.entries(r.heads).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([w, n]) => `${w} ${n}`).join(', ');
    const gate = ok => !L.moves || ok;                                       // discharge and flow gate only below critical
    return [
      { name: 'overlap', value: r.worst, bar: 0.05, unit: 'm', ok: r.worst <= 0.05, note: `${r.pairs} pairs` },
      { name: 'loops', value: r.loops.length, bar: 0, unit: '', ok: !r.loops.length, note: r.loops[0] || '' },
      { name: 'stuck', value: r.longest, bar: L.stuck, unit: 's', ok: r.longest <= L.stuck, note: `heads ${heads}` },
      { name: 'discharge', value: r.through ?? SAT, bar: L.moves ? 0.6 * SAT : null, unit: 'PCU/h', ok: gate(r.through == null || r.through >= 0.6 * SAT), note: r.through == null ? 'no through queue met a green' : `all moves ${r.discharge.toFixed(0)}, ${r.green.toFixed(0)} s of queued green, ${(r.turnShare * 100).toFixed(0)}% of it behind a turner` },
      { name: 'flow', value: second ? last / second : 1, bar: L.moves ? 0.6 : null, unit: '×', ok: gate(!second || last >= 0.6 * second), note: `${second.toFixed(1)} → ${last.toFixed(1)} m/s (first minute ${avg(r.speed.slice(0, 4)).toFixed(1)})` },
    ];
  }
}
