import { dm } from '../../pow.js';
// Entertainment r1 (research/open-world/systems/entertainment.md): the evening out, as the town's agents chose it.
// together.js runs the choice: each agent's fun want grows a day at a time, and on an evening going to a place is
// weighed like calling on a tie: the want it relieves, the ties they expect there, the walk, the rain on an open
// ground, against what the fee costs their household. The fee is the place's own: its staff's pay (their trades' own
// pay in the town) over the visits it had. Nothing here sets how often or where; this file only reads the record.
//   venueOn(T, id, day) -> the plan facility they went to that evening, or null       (day.js lays out the hours)
//   goersAt(T, fac, day, hour, whereAt) -> { sample, more }    the sample inside now and the town's share (game.js)
import { isHere, ageOf } from '../../social/town.js';
import { townRest } from './together.js';
import { VENUE_ACTS, VENUES } from './venues.js';
import { bandPeople } from '../contact.js';
import { popScale } from './work.js';
import { townName } from '../../social/names.js';

export const venueOn = (T, id, day) => townRest(T).funs?.get(id)?.get(((day % 365) + 365) % 365) ?? null;

export function goersAt(T, fac, day, hour, whereAt) {
  const sample = [];
  for (const p of T.people) { if (!isHere(p)) continue;
    const s = whereAt(T, p, day, hour); if (s && VENUE_ACTS.has(s.act) && s.chunk && Math.abs(s.chunk.x - fac.x) < 1 && Math.abs(s.chunk.z - fac.z) < 1) sample.push(p.id); }
  return { sample, more: Math.round(sample.length * Math.max(0, popScale(T) - 1)) };
}

// what is on at a cinema this week: a title in the town's own tongue, one run a week
export function filmOn(T, fac, day) {
  const week = Math.floor(day / 7), seed = `film/${Math.round(fac.x)},${Math.round(fac.z)}/${T.year}/${week}`;
  const a = townName(T.nation, seed + '/a'), b = townName(T.nation, seed + '/b');
  return [`The Road to ${a}`, `${a} and ${b}`, `Night Over ${a}`, `The ${a} Letters`, `Return to ${a}`][(week + Math.round(Math.abs(fac.x))) % 5];
}

// 35 entertainment <- physics: two players meeting at the activity's pace are a knock of the band contact.js gives that
// closing speed (a run on the pitch bumps, a jog at the gym brushes); null where nobody runs
export const playKnock = name => { const v = VENUES[name]; return v?.pace ? bandPeople(2 * v.pace) : null; };

// the counter of the place at (x, z), plan coords: the fee the town's own goers pay there now, and what is on
export function showAt(T, name, x, z, day) {
  let best = null, bd = Infinity;
  for (const v of townRest(T).venues) { if (v.f.name !== name) continue; const d = dm.hypot(v.f.x - x, v.f.z - z); if (d < bd) { bd = d; best = v; } }
  return best && { fee: best.fee, title: name === 'cinema' ? filmOn(T, best.f, day) : null, knock: playKnock(name) };
}
