// Plan 21 C5 (research/open-world/21-pillar-lift.md, pillar 6 meaning): why anyone goes to a kit A building, gathered in
// one place from the systems that make it so:
//   errands  (errands.js ERRANDS)    somebody asks him to go there
//   counter  (till.js FEES)          what its counters sell, pay or ask for (a bill, a fine, a paper, a wage)
//   need     (occupancy.js VISIT)    the motive that brings the town's people there
//   events   (events.js)             a rush, a session, a meeting: when it is worth going (and when to expect a line)
//   reasonsOf(type) -> { errands: [id], counter: [id], need, events: [kind], rush: [name] }
import { ERRANDS } from './errands.js';
import { FEES } from './till.js';
import { eventKindsOf, rushOf } from '../world/events.js';

export function reasonsOf(type, visitOf = null) {
  return {
    errands: ERRANDS.filter(e => e.steps.some(([t]) => [].concat(t).includes(type))).map(e => e.id),
    counter: (FEES[type] || []).map(g => g.id),
    need: visitOf ? visitOf({ type }).need : null,
    events: eventKindsOf(type).filter(k => k !== 'fire alarm'),
    rush: rushOf(type).map(([name]) => name),
  };
}
