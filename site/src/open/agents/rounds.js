import { dm } from '../../pow.js';
// Step 16: the rounds that carry the town's words to its doors. Pure: (T, day) -> the day's walkers, nothing stored.
//   the post      the letters due today (together.js lettersOn) go out from the post office nearest each reader's home
//   the paper     the homes that took today's paper (together.js paperOn) get it from the same post office, before dawn
// Each post office sends one walker per round; the walk is the plan's streets (reach.js walkPath), door to door in the
// order of the nearest door next, back to the office after. Time on the way is the walk at the town's pace (reach.WALK)
// plus a moment at each door.
//   roundsOn(T, day)          -> [{ kind: 'post' | 'paper', from, t0, t1, stops: [{ x, z, t, ids }], pts, ts }]
//   walkerAt(R, hour)         -> { x, z, ry, act } where a round's walker is at that hour, or null before / after
import { lettersOn, paperOn, PAPER } from './together.js';
import { homeOf, nearestPlace, walkPath, WALK, isPlan } from './reach.js';

export const ROUND = { post: 10, door: 0.75 / 60 };                  // the post leaves at ten; under a minute at a door

function plan(T, kind, ids, leave) {
  const by = new Map();                                              // post office -> home key -> { at, ids }
  for (const id of ids) { const p = T.people[id], h = p && homeOf(T, p); if (!h) continue; const po = nearestPlace(T, 'post office', h); if (!po) continue;
    const k = `${Math.round(h.x)},${Math.round(h.z)}`, m = by.get(po) || by.set(po, new Map()).get(po); (m.get(k) || m.set(k, { at: h, ids: [] }).get(k)).ids.push(id); }
  const out = [];
  for (const [po, homes] of by) {
    const left = [...homes.values()], order = []; let cur = po;
    while (left.length) { let bi = 0, bd = Infinity; for (let i = 0; i < left.length; i++) { const d = dm.hypot(left[i].at.x - cur.x, left[i].at.z - cur.z); if (d < bd) { bd = d; bi = i; } } cur = left.splice(bi, 1)[0].at; order.push({ at: cur, ids: homes.get(`${Math.round(cur.x)},${Math.round(cur.z)}`).ids }); }
    const pts = [], ts = [], stops = []; let t = leave, prev = po;
    const leg = (to, stay) => { const w = walkPath(T, prev, to) || [[prev.x, prev.z], [to.x, to.z]];
      for (let i = pts.length ? 1 : 0; i < w.length; i++) { if (pts.length) t += dm.hypot(w[i][0] - pts.at(-1)[0], w[i][1] - pts.at(-1)[1]) / WALK / 3600; pts.push(w[i]); ts.push(t); }
      if (stay) { t += stay; pts.push(pts.at(-1)); ts.push(t); } prev = to; };
    for (const s of order) { leg(s.at, ROUND.door); stops.push({ x: s.at.x, z: s.at.z, t, ids: s.ids }); }
    leg(po, 0);
    out.push({ kind, from: { x: po.x, z: po.z }, t0: leave, t1: t, stops, pts, ts });
  }
  return out;
}
export function roundsOn(T, day) {
  if (!isPlan(T)) return [];
  T._rounds ??= new Map(); if (T._rounds.has(day)) return T._rounds.get(day); if (T._rounds.size > 8) T._rounds.clear();
  const readers = [], post = lettersOn(T, day);
  for (const p of T.people) if (paperOn(T, p.id, day)) readers.push(p.id);
  const r = [...plan(T, 'post', post, ROUND.post), ...plan(T, 'paper', readers, PAPER.round)];
  T._rounds.set(day, r); return r;
}
export function walkerAt(R, hour) {
  if (hour < R.t0 || hour >= R.t1 || R.pts.length < 2) return null;
  let lo = 1, hi = R.ts.length - 1; while (lo < hi) { const md = (lo + hi) >> 1; if (R.ts[md] < hour) lo = md + 1; else hi = md; }
  const [ax, az] = R.pts[lo - 1], [bx, bz] = R.pts[lo], f = (hour - R.ts[lo - 1]) / ((R.ts[lo] - R.ts[lo - 1]) || 1);
  const still = ax === bx && az === bz, at = R.stops.find(s => Math.abs(s.t - R.ts[lo]) < 1e-9 && still);
  return { x: ax + (bx - ax) * f, z: az + (bz - az) * f, ry: dm.atan2(bx - ax, bz - az), act: still ? (R.kind === 'post' ? 'bringing a letter' : 'leaving the paper') : R.kind === 'post' ? 'on the post round' : 'on the paper round' };
}
