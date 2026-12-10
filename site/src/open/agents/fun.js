// Entertainment r1 (research/open-world/systems/entertainment.md): the evening out, as the town's agents chose it.
// together.js runs the choice: each agent's fun want grows a day at a time, and on an evening going to a place is
// weighed like calling on a tie: the want it relieves, the ties they expect there, the walk, the rain on an open
// ground, against what the fee costs their household. The fee is the place's own: its staff's pay (their trades' own
// pay in the town) over the visits it had. Nothing here sets how often or where; this file only reads the record.
//   venueOn(T, id, day) -> the plan facility they went to that evening, or null       (day.js lays out the hours)
//   goersAt(T, fac, day, hour, whereAt) -> { sample, more }    the sample inside now and the town's share (game.js)
import { isHere, ageOf } from '../../social/town.js';
import { townRest } from './together.js';
import { VENUE_ACTS } from './venues.js';
import { popScale } from './work.js';

export const venueOn = (T, id, day) => townRest(T).funs?.get(id)?.get(((day % 365) + 365) % 365) ?? null;

export function goersAt(T, fac, day, hour, whereAt) {
  const sample = [];
  for (const p of T.people) { if (!isHere(p)) continue;
    const s = whereAt(T, p, day, hour); if (s && VENUE_ACTS.has(s.act) && s.chunk && Math.abs(s.chunk.x - fac.x) < 1 && Math.abs(s.chunk.z - fac.z) < 1) sample.push(p.id); }
  return { sample, more: Math.round(sample.length * Math.max(0, popScale(T) - 1)) };
}
