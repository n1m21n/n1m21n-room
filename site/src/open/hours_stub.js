// Stand-in for S4's world/hours.js until it merges: the same two exports with the same signatures, so use.js and till.js
// can ask "is it open?" now. The integrator swaps the import in use.js (one line) for '../world/hours.js'.
//   stateAt(facility, simMin) -> { open, busy, event, lights }   facility: { type } or a type name; simMin: minutes, day 0 a Monday
//   hoursFor(type) -> { days: [0..6 open], open: minute of day, close: minute of day }
// Hours are plain office hours for counters, longer for shops and stations, always for the few that never shut.
const ALWAYS = new Set(['hospital', 'police station', 'police outpost', 'fire station', 'railway station', 'public toilet', 'petrol pump']);
const LONG = new Set(['chemist', 'grocer', 'bus stand', 'interstate bus stand', 'cinema', 'hotel', 'covered market']);
const DAY = 1440;

export function hoursFor(type) {
  if (ALWAYS.has(type)) return { days: [1, 1, 1, 1, 1, 1, 1], open: 0, close: DAY };
  if (LONG.has(type)) return { days: [1, 1, 1, 1, 1, 1, 1], open: 8 * 60, close: 22 * 60 };
  return { days: [1, 1, 1, 1, 1, 1, 0], open: 10 * 60, close: 17 * 60 };   // Mon-Sat 10:00-17:00, Sunday shut
}

export function stateAt(facility, simMin) {
  const type = typeof facility === 'string' ? facility : facility?.type;
  const h = hoursFor(type), wd = Math.floor(simMin / DAY) % 7, m = ((simMin % DAY) + DAY) % DAY;
  const open = !!h.days[wd] && m >= h.open && m < h.close;
  const busy = open && ((m >= 10 * 60 && m < 12 * 60) || (m >= 16 * 60 && m < 18 * 60));
  return { open, busy, event: null, lights: open || m >= 18 * 60 || m < 6 * 60 };
}
