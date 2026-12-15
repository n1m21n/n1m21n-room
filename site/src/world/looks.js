// Plan 36 L1: a look for each place. The hour's grade (open/main.js GRADE, setSky) is the base; a place only nudges it,
// and every nudge comes from what the place is, read from the town's own data, never from a list of named places:
//   enclosure  how shut in the street is: its width (towngen streetAt), or a room's height indoors (rooms.js key)
//   water      a channel, canal or drain in his block or the next (towngen index e.water)
//   green      open ground: country, jungle, beach (the chunk's zone)
//   lamps      the colour of the lamps that light him after dark (lights.js KINDS, warm sodium to cool tubes)
//   mood       a festival day lifts the town, rain dulls it (world/events.js festivalOn, the live rain); at most 5%
// placeLook(P) is pure: the same place gives the same offsets. easeLook() walks the live offsets toward a new place over
// about five seconds, so stepping out of a shop or round a corner never snaps the picture. Off (settings look.place or
// ?noplace): every offset is the identity, exactly.
export const LOOK_EASE = 5;          // [S] seconds for most of a place's look to arrive (a 1/e time of 5/3 s)
export const MOOD_MAX = 0.05;        // [S] the most a town's mood moves the picture (plan 36: mood +-5%)

const clamp01 = v => Math.max(0, Math.min(1, v));
const lerp = (a, b, t) => a + (b - a) * t;

// the identity: what the grade gets when places are off
export function noLook() {
  return { exposure: 1, airNear: 1, airMist: 1, shafts: 1, bloom: 1, splitS: [1, 1, 1], splitH: [1, 1, 1] };
}

// P: { indoor 0..1, roomH metres, streetW metres (0 = no street), open 0..1 (open ground), water 0..1, lampWarm -1..1,
//      lampK 0..1 (how much the lamps light him now), mood -1..1 }
export function placeLook(P = {}) {
  const indoor = clamp01(P.indoor || 0), open = clamp01(P.open || 0), water = clamp01(P.water || 0);
  const lampK = clamp01(P.lampK || 0), warm = Math.max(-1, Math.min(1, P.lampWarm || 0)), mood = Math.max(-1, Math.min(1, P.mood || 0));
  // enclosure outdoors: a 4 m alley is shut in, a 20 m main road is open sky (towngen road widths run about 4 to 24 m)
  const shut = (1 - indoor) * (1 - open) * (P.streetW > 0 ? 1 - clamp01((P.streetW - 4) / 16) : 0);
  // a tall hall (a market, a station) holds a column of light; a 2.7 m flat holds none
  const tall = indoor * clamp01(((P.roomH || 3) - 3) / 4);
  const L = noLook();
  // the eye opens a little in a narrow street; water and open ground carry the sky's glare back up at it
  L.exposure = (1 + 0.06 * shut) * (1 - 0.03 * water * (1 - indoor)) * (1 - 0.02 * open);
  // air: water and open ground hold more of it (mist off water lies low), a shut-in street hides the far end less
  L.airNear = (1 + 0.25 * water + 0.15 * open - 0.2 * shut) * lerp(1, 0.8, indoor);
  L.airMist = (1 + 0.6 * water + 0.3 * open) * (1 - indoor);
  L.shafts = 1 + 0.35 * shut + 0.6 * tall;
  // lamps bloom more where they are many and close; water doubles them back
  L.bloom = 1 + 0.25 * lampK + 0.15 * water;
  // split tones: shadows lean to the water's blue, highlights to the lamps' colour at night, and to the leaf green on open ground
  const sb = 0.03 * water * (1 - indoor), lw = 0.04 * lampK * warm, gr = 0.02 * open * (1 - lampK);
  L.splitS = [1 - sb * 0.6, 1, 1 + sb];
  L.splitH = [1 + lw, 1 + lw * 0.3 + gr, 1 - lw + gr * -0.5];
  // mood: a festival warms and brightens a touch, rain greys it; never past MOOD_MAX
  const m = mood * MOOD_MAX;
  L.exposure *= 1 + 0.4 * m;
  L.splitH = L.splitH.map((v, i) => v * (1 + m * [0.6, 0.2, -0.6][i]));
  L.splitS = L.splitS.map((v, i) => v * (1 + m * [0.3, 0, -0.3][i]));
  return L;
}

// the lamps' colour as -1 (cool tubes) .. 1 (amber sodium), from their colour: red over blue
export function lampWarmOf(cols) {
  let w = 0, n = 0;
  for (const c of cols) { if (!c) continue; const s = c.r + c.g + c.b; if (s <= 0) continue; w += (c.r - c.b) / s * s; n += s; }
  return n ? Math.max(-1, Math.min(1, w / n * 2.5)) : 0;
}

// walk live offsets L toward target T over dt seconds (both from placeLook / noLook)
export function easeLook(L, T, dt, tau = LOOK_EASE / 3) {
  const k = 1 - Math.exp(-Math.max(0, dt) / tau);
  for (const key of ['exposure', 'airNear', 'airMist', 'shafts', 'bloom']) L[key] += (T[key] - L[key]) * k;
  for (const key of ['splitS', 'splitH']) for (let i = 0; i < 3; i++) L[key][i] += (T[key][i] - L[key][i]) * k;
  return L;
}

export function lookDistance(A, B) {
  let d = 0;
  for (const key of ['exposure', 'airNear', 'airMist', 'shafts', 'bloom']) d = Math.max(d, Math.abs(A[key] - B[key]));
  for (const key of ['splitS', 'splitH']) for (let i = 0; i < 3; i++) d = Math.max(d, Math.abs(A[key][i] - B[key][i]));
  return d;
}
