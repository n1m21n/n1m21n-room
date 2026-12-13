import { dm } from '../../pow.js';
// Getting places in town, on foot, measured on the built world (plan 31: nothing about a trip is written in, it is the
// walk between two real places). The town is a grid of chunks PX by PZ (citygen); a walk goes along the streets
// (Manhattan), and a walk inside one street is on average a third of its length (two points on a line).
//
//   walkHours(a, b)        -> hours from chunk a to chunk b, one way (null if either place is unknown)
//   workplaceOf(T, p)      -> { chunk } a real place, { home: true } a trade run from the flat, or null (not built)
//   marketOf(T, home)      -> the market street's chunk nearest a home
//   stallsAt(T, chunk)     -> how many stalls stand on that street (the built street plan)
//   seatsAt(T, chunk)      -> how many things to sit on stand out on that street (benches)
// Plan 32: once onPlan(T, E, plan) is called the town is the plan (townplan.js). A home is its household's lot
// (spatial.js), the market a household goes to is the nearest shop the agents opened (found.js), and a walk is the
// shortest way along the plan's streets (crowd_flow walk graph). Places are then { x, z } objects, not chunks.
import { PX, PZ, L, planChunk } from '../citygen.js';
import { BUSINESSES } from '../../social/kit.js';
import { SELLS } from './together.js';
import { SELL } from './found.js';
import { gaitOf } from './gait.js';
import { placeOf } from './known.js';
import { ageOf } from '../../social/town.js';
import { buildWalkGraph, buildFlowField } from '../../world/crowd_flow.js';
import { rainOn } from '../../world/sky.js';
import { YEAR } from '../../world/events.js';
import { gripFor } from '../contact.js';
import { strays } from './strays.js';
import { purse, gap } from './purse.js';
import { fundedShare } from './council.js';
import { keptOn, hasKept } from './upkeep.js';
import { swing } from '../../settings.js';

export function onPlan(T, E, plan) { T._plan = { E, plan, homes: new Map(), uses: new Map(), fields: new Map(), sig: -1 }; T._markets = null; T._rest = null; }   // a year worked out off the plan is not this town's
export const isPlan = T => !!T._plan;
// the walking graph is made on first use; the live town (open/livetown.js) makes it on a quiet frame before anyone needs it
export const warmWalk = T => { if (isPlan(T) && !T._plan.graph) T._plan.graph = buildWalkGraph(T._plan.plan); return true; };
// the places of one use standing now (the agents' shops, their meeting grounds), on the walk graph, with the walk from
// every street node to the nearest of them (rebuilt when the agents found or close one)
const PLANNED = new Set(['post office', 'municipal council']);   // 35 politics r2: the council office's notice board
function placesOf(W, use) {
  const sig = (W.plan.founded || []).length;
  if (W.sig !== sig) { W.sig = sig; W.uses.clear(); }
  if (W.uses.has(use)) return W.uses.get(use);
  W.graph ??= buildWalkGraph(W.plan); const g = W.graph;
  const list = W.plan.lots.filter(Lt => Lt.use === use).map(Lt => ({ x: Lt.x, z: Lt.z, lot: Lt, use, node: g.findNearestNode(Lt.x, Lt.z), W }));
  // the planning table's own buildings an agent walks to (step 16: the post office's box); the agents' lots come first
  if (PLANNED.has(use)) for (const f of W.plan.facilities || []) if (f.name === use) list.push({ x: f.x, z: f.z, fac: f, use, node: g.findNearestNode(f.x, f.z), W });
  const P = { list, byNode: new Map(list.map(s => [s.node, s])), field: list.length ? buildFlowField(g, list.map(s => s.node)) : null, near: new Map() };
  W.uses.set(use, P);
  return P;
}
const nodeOf = (W, p) => (p.node ??= (W.graph ??= buildWalkGraph(W.plan)).findNearestNode(p.x, p.z));
const off = (W, p) => { const g = W.graph ??= buildWalkGraph(W.plan), n = g.nodes[nodeOf(W, p)]; return dm.hypot(n.x - p.x, n.z - p.z); };   // the graph is made on first need: a settled town (settled.js) comes without it
// metres from a place to the nearest place of a use by the streets, and which one
function nearestOf(W, use, p) {
  const P = placesOf(W, use); if (!P.field) return null;
  const n = nodeOf(W, p); if (P.near.has(n)) { const s = P.near.get(n); return s && { place: s.place, m: off(W, p) + s.m }; }
  const d = P.field.dist[n]; if (!isFinite(d)) { P.near.set(n, null); return null; }
  let r = n; while (P.field.next[r] !== r) r = P.field.next[r];
  const place = P.byNode.get(r), s = { place, m: d + off(W, place) }; P.near.set(n, s);
  return { place, m: off(W, p) + s.m };
}
// the nearest place of a use to a home on the plan (null off the plan or if none stands)
// the nearest place of a use, in a straight line, that passes ok (a shopper whose shop is shut walks on to the next one)
export const nearestPlaceIf = (T, use, home, ok) => { if (!isPlan(T) || !home) return null; let best = null, bd = Infinity; for (const q of placesOf(T._plan, use).list) { const d = dm.hypot(q.x - home.x, q.z - home.z); if (d < bd && ok(q)) { bd = d; best = q; } } return best; };
export const placesNow = (T, use) => (isPlan(T) ? placesOf(T._plan, use).list : []);   // 35 B: every place of a use standing now (known.js)
export const nearestPlace = (T, use, home) => (isPlan(T) && home ? nearestOf(T._plan, use, home)?.place ?? null : null);
function planMetres(a, b) {
  const W = a.W || b.W;
  if (a === b) return 0;
  if (b.use) { const s = nearestOf(W, b.use, a); if (s && s.place === b) return s.m; }
  const t = nodeOf(W, b), f = W.fields.get(t) || W.fields.set(t, buildFlowField(W.graph ??= buildWalkGraph(W.plan), [t])).get(t), d = f.dist[nodeOf(W, a)];
  return isFinite(d) ? off(W, a) + d + off(W, b) : null;
}

// the way along the plan's streets from a to b, as points [[x, z], ...] (a and b included); null off the plan
export function walkPath(T, a, b) {
  if (!isPlan(T) || !a || !b) return null; const W = T._plan; W.graph ??= buildWalkGraph(W.plan); const g = W.graph;
  const t = nodeOf(W, b), f = W.fields.get(t) || W.fields.set(t, buildFlowField(g, [t])).get(t);
  let n = nodeOf(W, a); if (!isFinite(f.dist[n])) return null;
  const pts = [[a.x, a.z]]; for (let k = 0; k < 4000; k++) { pts.push([g.nodes[n].x, g.nodes[n].z]); if (f.next[n] === n) break; n = f.next[n]; }
  pts.push([b.x, b.z]); return pts;
}
// a comfortable adult walking pace: 1.27-1.46 m/s (Bohannon 1997, comfortable gait speed, ages 20-79)
export const WALK = 1.3;
const key = k => (k ? k.split(':')[0].split(',').map(Number) : null);

export function walkHours(a, b) {
  if (!a || !b) return null;
  if (a.W || b.W) { const m = planMetres(a, b); return m == null ? null : m / WALK / 3600; }
  const m = a[0] === b[0] && a[1] === b[1] ? L / 3 : Math.abs(a[0] - b[0]) * PX + Math.abs(a[1] - b[1]) * PZ;
  return m / WALK / 3600;
}

// 35 A (space -> body): the walk at this person's own pace (gait.js, by age and sex) rather than the town's mean WALK
export const walkHoursOf = (T, p, a, b) => { const h = walkHours(a, b); return h == null || !p ? h : h * WALK / gaitOf(ageOf(T, p), p.sex); };

export function marketOf(T, home, p = null) {
  // no one square: each goes to their shop; 35 A (space -> mind): a shopper goes to the grocer they know (known.js, rule
  // 7: walked, told, read or asked), which is not always the nearest on the map; a seller's stall stays by the nearest
  if (isPlan(T)) return (p && placeOf(T, SELL.use, p)?.place) || nearestPlace(T, SELL.use, home);
  T._markets ??= [...new Set(T.map.sites.filter(s => s.market).map(s => s.chunk + ''))].map(k => k.split(',').map(Number));
  // no street was laid out as a market: sellers and buyers still have to meet somewhere, and the one place that costs
  // the whole town least to reach is where they do (the street with the least walk summed over every lived-in home)
  if (!T._markets.length) {
    const lived = T.map.homes.filter(h => h.hh != null).map(h => h.chunk), streets = [...new Set(T.map.homes.map(h => h.chunk + ''))].map(k => k.split(',').map(Number));
    const sum = c => lived.reduce((s, h) => s + walkHours(h, c), 0);
    if (streets.length) T._markets = [streets.reduce((b, c) => (sum(c) < sum(b) ? c : b))];
  }
  if (!T._markets.length) return null;
  const d = c => (home ? Math.abs(c[0] - home[0]) * PX + Math.abs(c[1] - home[1]) * PZ : 0);
  return T._markets.reduce((b, c) => (d(c) < d(b) ? c : b));
}

export function workplaceOf(T, p) {
  const b = p.biz != null ? T.biz[p.biz] : null;
  if (isPlan(T)) {                                                     // on the plan: a seller keeps the nearest shop; other sites are not on it yet
    if (b && BUSINESSES[b.kind] && !BUSINESSES[b.kind].site) return { home: true };
    if (SELLS.has(p.occ)) { const m = marketOf(T, homeOf(T, p)); return m ? { chunk: m } : null; }
    const q = T._postOf?.(p); if (q) return { chunk: q.at };          // Work r1: a post at a building of their trade (work.js)
    return null;
  }
  if (b?.site) return { chunk: key(b.site) };
  if (b && BUSINESSES[b.kind] && !BUSINESSES[b.kind].site) return { home: true };
  if (SELLS.has(p.occ)) { const h = T.hh.get(p.hh); const m = marketOf(T, h ? key(h.home) : null); return m ? { chunk: m } : null; }
  return null;                                                         // a job in the city: no such place is built yet
}

export const homeOf = (T, p) => {
  if (isPlan(T)) { const W = T._plan, H = W.E.H.get(p.hh); if (!H?.lot) return null; let o = W.homes.get(p.hh); if (!o || o.x !== H.lot.x || o.z !== H.lot.z) W.homes.set(p.hh, (o = { x: H.lot.x, z: H.lot.z, W })); return o; }
  const h = T.hh.get(p.hh); return h ? key(h.home) : null; };

// the stalls on a street are the ones the built street has (street kit), counted once a town
export function stallsAt(T, c) {
  if (isPlan(T)) return 0;
  const k = c + ''; T._stalls ??= new Map();
  if (!T._stalls.has(k)) { const st = planChunk(T.world, c[0], c[1]).st; T._stalls.set(k, st ? st.items.filter(i => i.id === 'stall').length : 0); }
  return T._stalls.get(k);
}
// what a street offers to sit on out of doors: anything people can sit at, whatever it is called
const SITS = new Set(['bench']);
export function seatsAt(T, c) {
  if (!c) return 0;
  if (isPlan(T)) return 1;                                             // every home on the plan has its doorstep: a stool at the front door (townlife.js)
  const k = c + ''; T._seats ??= new Map();
  if (!T._seats.has(k)) { const st = planChunk(T.world, c[0], c[1]).st; T._seats.set(k, st ? st.items.filter(i => SITS.has(i.id)).length : 0); }
  return T._seats.get(k);
}

// 35 A · the walk on a given day: the walker's own pace (walkHoursOf), then what the day lays on it.
//   physics, nature  a wet street is walked slower: WALK_DAY.wet of the grip lost (contact.js gripFor) comes off the pace.
//                    [lit] gait on slippery floors: shorter, slower steps (Cham & Redfern 2002, Gait Posture 15:159;
//                    Cappellini et al. 2010, J Neurophysiol 103:746)
//   play             the weather's hold on the walk follows the climate slider (settings.js)
//   politics         a broken footpath in a ward its rate kept short: up to WALK_DAY.pothole longer at none paid
//   municipal        an uncleared waste point in the ward they walk to: the long way round it (WALK_DAY.waste hours)
//   animals          each street dog lying up within WALK_DAY.near m of where they go: a wary minute round it
//   money            a household not short of its year takes a shared ride for a walk's part past WALK_DAY.rideOver
//                    hours, at WALK_DAY.ride of the time [est: a shared auto at about 2.5x walking pace]
// day.js lays the meeting, the clinic and the visit on it; the person card shows the clinic's walk today
export const WALK_DAY = { wet: 0.3, pothole: 0.1, waste: 0.05, dog: 1 / 60, near: 15, rideOver: 0.5, ride: 0.4 };
export function walkHoursOn(T, p, a, b, day) {
  let h = walkHoursOf(T, p, a, b); if (h == null || !isPlan(T) || !b) return h;
  const doy = ((day % YEAR) + YEAR) % YEAR, W = T._plan;
  h /= 1 - Math.max(0, Math.min(0.9, swing('climate', WALK_DAY.wet * (1 - gripFor(rainOn(T.seed, T.year, doy))), 0)));
  const ward = W.plan.wardOf?.(b.x, b.z);
  if (ward != null) { h *= 1 + WALK_DAY.pothole * (1 - fundedShare(T, ward)); if (hasKept(T, ward, 'waste collection point') && !keptOn(T, ward, day, 'waste collection point')) h += WALK_DAY.waste; }
  for (const g of strays(T)) if (dm.hypot(g.x - b.x, g.z - b.z) < WALK_DAY.near) h += WALK_DAY.dog;
  const hh = p && T.hh?.get(p.hh), P = hh && purse(T, hh);
  if (P && gap(P.have, P.need) <= 0 && h > WALK_DAY.rideOver) h = WALK_DAY.rideOver + (h - WALK_DAY.rideOver) * WALK_DAY.ride;
  return h;
}
