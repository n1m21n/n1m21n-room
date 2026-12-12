import { dm } from '../../pow.js';
// 35 B · rule 7 (34-direction.md §6): what each household knows of the town. Nobody sees the whole map. A household
// knows a place of a kind (a grocer, a clinic) when
//   walked  it lies within a short walk of home by the streets (NEAR: the neighbourhood people walk every day);
//   told    a household it is tied to knows it (kin, neighbours, workmates: social/graph.js ties) and goes there;
//   read    it opened in the household's own ward and the household takes the paper (the opening notice, paper.js);
//   asked   it knows none of these, so it asks a neighbour, who points it to the nearest one by the streets.
// Its place of that kind is then the nearest one it knows, by the streets (reach.js). A place shut or opened changes
// what people know the next year (cached per year). Only the sim's households have minds; the plan's other people
// (lots with no household on them: strays.js, priceboard.js) still go to the nearest.
//   knownPlaces(T, use, p)  -> [{ place, how, m }]  every place of that use the household knows, nearest first
//   placeOf(T, use, p)      -> { place, how, m } | null   the one they go to
//   howKnown(how)           -> the words a person uses for it (person card)
import { isPlan, homeOf, nearestPlace, placesNow, walkHours, WALK } from './reach.js';
import { papersKnown } from './together.js';
import { ties } from '../../social/graph.js';

// Perry's neighbourhood unit (1929): the daily walk from home is about a quarter mile, ~400 m
export const NEAR = { m: 400 };

const metres = (home, q) => { const h = walkHours(home, q); return h == null ? null : h * WALK * 3600; };
function store(T, use) {
  const W = T._plan, sig = (W.plan.founded || []).length;
  if (W.known?.year !== T.year || W.known.sig !== sig) W.known = { year: T.year, sig, by: new Map(), G: null };
  return W.known.by.get(use) || W.known.by.set(use, { walked: new Map(), out: new Map() }).get(use);
}
// the places a household walks past every day: those within NEAR of home by the streets
function walked(T, use, hid, home, S) {
  if (S.walked.has(hid)) return S.walked.get(hid);
  const out = [];
  for (const q of placesNow(T, use)) {
    if (dm.hypot(q.x - home.x, q.z - home.z) > NEAR.m) continue;         // the streets are never shorter than the line
    const m = metres(home, q); if (m != null && m <= NEAR.m) out.push({ place: q, how: 'walked', m });
  }
  S.walked.set(hid, out); return out;
}
export function knownPlaces(T, use, p) {
  if (!isPlan(T) || !p) return [];
  const home = homeOf(T, p); if (!home) return [];
  const S = store(T, use), hid = p.hh; if (S.out.has(hid)) return S.out.get(hid);
  const got = new Map(), add = (q, how) => { if (!q || got.has(q.lot ?? q)) return; const m = metres(home, q); if (m != null) got.set(q.lot ?? q, { place: q, how, m }); };
  for (const k of walked(T, use, hid, home, S)) got.set(k.place.lot ?? k.place, k);
  // told: what the households they are tied to walk past
  const K = T._plan.known; K.G ??= ties(T);
  const h = T.hh.get(hid), tied = new Set();
  for (const i of h?.members || []) for (const j of K.G.get(i)?.keys() || []) { const o = T.people[j]; if (o && o.hh !== hid) tied.add(o.hh); }
  for (const t of tied) { const o = T.hh.get(t), q = o && [...o.members].map(i => T.people[i]).find(Boolean); const th = q && homeOf(T, q); if (th) for (const k of walked(T, use, t, th, S)) add(k.place, 'told'); }
  // read: the openings in their own ward, if they take the paper
  const ward = T._plan.E.H.get(hid)?.lot?.ward;
  if (ward != null && papersKnown(T, h) > 0) for (const q of placesNow(T, use)) if (q.lot?.ward === ward) add(q, 'read');
  // asked: knowing none, a neighbour points them to the nearest
  if (!got.size) add(nearestPlace(T, use, home), 'asked');
  const out = [...got.values()].sort((a, b) => a.m - b.m);
  S.out.set(hid, out); return out;
}
export const placeOf = (T, use, p) => knownPlaces(T, use, p)[0] || null;
export const howKnown = k => k && ({ walked: 'round the corner', told: 'a friend uses it', read: 'saw it in the paper', asked: 'a neighbour pointed us' })[k.how];
