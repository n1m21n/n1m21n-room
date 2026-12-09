// One table per road class (plan 21, A1/A2): how wide the median is, where the lanes run, what is painted, how the
// surface looks, and how busy the road is. The town's road builder (open/towngen.js), its traffic (open/townlife.js)
// and tests/road-check.mjs all read this, so a road class is described once.
//
// Across a road: lat = 0 on the centre line, + towards the road's left normal (-tz, tx) as townlife has it. Left-hand
// traffic: the way of increasing arc length (dir +1) drives at lat < 0.
//
// References (research/open-world/21-pillar-lift.md, fundamental 1): IRC:86 urban arterials (3.5 m lanes, 1.2-2 m
// raised median, kerb 0.15 m), IRC:35 markings (0.15 m edge lines, 3 m dash / 4.5 m gap lane lines, 0.2 m stop line,
// zebra bars 0.5 m on 0.5 m), and a weekday 11:00 Indian arterial for the counts.

export const KINDS = ['highway', 'spiral', 'radial', 'local', 'cross', 'lane', 'alley'];

// median width (m) by carriageway width: a divided road is a spiral, radial or highway road 14 m or wider
export const medianW = R => (R.w >= 14 && ['spiral', 'radial', 'highway'].includes(R.kind)) ? (R.w >= 22 ? 2 : 1.2) : 0;

// the centres of the moving lanes for one direction, as offsets from the centre line (always > 0; dir +1 uses -off)
export function lanes(R) {
  const m = medianW(R) / 2;
  if (m) { const cw = R.w / 2 - m, n = cw >= 9 ? 3 : 2, lw = Math.min(3.5, (cw - 0.3 - 2) / n);   // 0.3 m off the median kerb, a 2 m kerb strip (parking, the gutter)
    return Array.from({ length: n }, (_, k) => +(m + 0.3 + lw * (k + 0.5)).toFixed(2)); }
  return R.w >= 14 ? [R.w / 2 * 0.2, R.w / 2 * 0.5] : [R.w / 4];
}
// where a parked car stands (offset from the centre line), clear of the outer lane
export const parkedCar = R => R.w / 2 - (medianW(R) ? 1.0 : 1.2);
// plan 33 step 14c: the width one lane has ([inner, outer] offsets from the centre line): to the next lane halfway, to the
// median kerb (or the centre line), and out to the kerb strip (a divided road) or a parked car's side (PARK_HALF: half a
// parked car's width, 1.8 m, and a clearance)
const PARK_HALF = 1.0;
export function laneBand(R, li) {
  const L = lanes(R), m = medianW(R) / 2, off = L[li];
  const inner = li > 0 ? (L[li - 1] + off) / 2 : m ? m + 0.3 : 0;
  const outer = li < L.length - 1 ? (off + L[li + 1]) / 2 : m ? off + (off - inner) : Math.max(off, parkedCar(R) - PARK_HALF);
  return [inner, outer];
}

// what is painted, per class: edge lines, lane dashes, a centre line, junction marks (stop line, zebra, arrows)
export const MARK = {
  highway: { edge: true, dash: true, centre: false, junction: true },
  spiral:  { edge: true, dash: true, centre: true, junction: true },     // centre: only where undivided (the 12 m first turn)
  radial:  { edge: true, dash: true, centre: false, junction: true },
  local:   { edge: false, dash: false, centre: true, junction: true },
  cross:   { edge: false, dash: false, centre: false, junction: false },
  lane:    { edge: false, dash: false, centre: false, junction: false },
  alley:    { edge: false, dash: false, centre: false, junction: false },
};
export const LINE = { w: 0.15, dash: 3, gap: 4.5, stop: 0.3, zebra: 0.5 };

// the surface: base colour, how worn (patches a 6 m piece, 0..1), whether it has tyre tracks and a gutter line.
// Drawn on the 'asphalt' material (look.js adds aggregate and polish); lower classes are older and greyer
export const SURFACE = {
  highway: { col: '#3C3A41', patch: 0.08, tracks: true, gutter: true, y: 0.014 },
  radial:  { col: '#403E46', patch: 0.12, tracks: true, gutter: true, y: 0.012 },
  spiral:  { col: '#433F48', patch: 0.14, tracks: true, gutter: true, y: 0.010 },
  local:   { col: '#514D55', patch: 0.22, tracks: true, gutter: true, y: 0.008 },
  cross:   { col: '#5E5A60', patch: 0.3, tracks: false, gutter: false, y: 0.006 },
  lane:    { col: '#67625F', patch: 0.35, tracks: false, gutter: false, y: 0.004 },
  alley:    null,                                                          // the alley keeps its packed-earth paint
};

// how busy, per 100 m of road (A2): cars and two-wheelers per direction, walkers on both walks together, vendors and
// parked vehicles per side. Set from a weekday 11:00 Indian street of each class
export const DENSITY = {
  highway: { cars: 5, two: 4, walkers: 3, vendors: 0, parked: 0.1 },
  spiral:  { cars: 4.5, two: 6, walkers: 22, vendors: 1.5, parked: 0.4 },
  radial:  { cars: 4.5, two: 6, walkers: 22, vendors: 1.5, parked: 0.4 },
  local:   { cars: 2.4, two: 3, walkers: 12, vendors: 0.6, parked: 0.3 },
  cross:   { cars: 1.5, two: 2, walkers: 8, vendors: 0.3, parked: 0.22 },
  lane:    { cars: 1, two: 2, walkers: 6, vendors: 0.2, parked: 0.22 },
  alley:    { cars: 0, two: 0, walkers: 4, vendors: 0, parked: 0 },
};
