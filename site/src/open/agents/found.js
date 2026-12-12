import { dm } from '../../pow.js';
// Plan 32: the agents found the town's places. Nothing in the table builds a place of a group the agents hold
// (townplan AGENT_GROUPS); each year the people of each ward weigh one more place of each kind they know how to run:
//   relief  what it would take off a measured want, per person-day: the services' own model run on to where it settles
//           (L2: a deficit costs its square)
//   cost    what it costs them: the lot's yearly rent and its staff's pay, shared per head of the ward, felt as a rise
//           in each household's money deficit (the census's own money want, also squared)
// The best kind worth more than it costs is founded, at most one per ward a year, on the home lot nearest the ward's
// households. A kind whose place reaches no measured want is never founded: the agents only build what they want.
// Places that sell are founded the way a seller decides, not by a vote (sellYear): someone opens a food shop on the lot
// where the most households would find it nearer than the shop they walk to now, if the margin on what they buy beats
// the rent and what the seller earns already; a shop whose buyers have gone elsewhere and no longer pays is closed.
// Buyers go to the nearest seller (straight line between lots: the ranking, not the walk, is what decides).
//   foundYear(E, T, plan)  -> [{ use, lot, ward, year, value } | { close, lot, year }] this year (also on plan.founded)
import { SITE_RENT, OCCUPATIONS, LIVING, LOAN, BUSINESSES, FOOD } from '../../social/kit.js';
import { isHere } from '../../social/town.js';
import { cost } from './laws.js';
import { healthCovOf, diseaseNext, recover, sanitationOf, riskOf } from '../../social/econ/city_services.js';
import { foundOn, unfound } from '../../world/townplan.js';
import { keepOf } from './upkeep.js';
import { purse, gap, FOOD_SHARE } from './purse.js';
import { notice } from './paper.js';
import { addedRate } from './council.js';
import { sickOn } from './clinic.js';
import { rainOn } from '../../world/sky.js';
import { YEAR } from '../../world/events.js';
import { knocksOn, streetAt } from '../contact.js';
import { strays } from './strays.js';
import { ties } from '../../social/graph.js';
import { VENUES } from './venues.js';
import { PLAY } from './together.js';

// where a disease settles if this year's risk holds (the yearly step is a contraction: it converges in a few dozen steps)
function settle(d, risk, cov) { for (let k = 0; k < 60; k++) d = diseaseNext(d, risk, cov); return d; }

// the kinds the agents can found: who it takes to run one, and what one more of it would relieve in a ward
export const KINDS = [
  { use: 'clinic', staff: ['doctor'], want: 'health',
    relief: w => cost(settle(w.disease, w.risk, w.healthCov)) - cost(settle(w.disease, w.risk, healthCovOf(w.clinics + 1, w.pop))) },
  // step 11 (33 E, utility): sanitation, which takes disease off at its source (the ward's risk) where a clinic treats it.
  // Run by one unskilled hand (the roster's attendant and sweeper have no pay row: a labourer's pay is that wage)
  { use: 'public toilet', staff: ['labourer'], want: 'health', relief: w => sanRelief(w, w.water, w.sewage + 1, w.waste) },
  { use: 'waste collection point', staff: ['labourer'], want: 'health', relief: w => sanRelief(w, w.water, w.sewage, w.waste + 1) },
];
// what one more sanitation place would take off a ward's disease, settled (the same model the services step runs)
function sanRelief(w, water, sewage, waste) {
  return cost(settle(w.disease, w.risk, w.healthCov)) - cost(settle(w.disease, riskOf(sanitationOf(water, sewage, waste), w.other), w.healthCov));
}
const mid = ([a, b]) => (a + b) / 2;
export const yearlyPrice = k => SITE_RENT + k.staff.reduce((s, o) => s + mid(OCCUPATIONS[o].inc), 0);

// a household's purse, the gap and the food share live with the money (purse.js)
export { purse, gap, FOOD_SHARE };
// the trades that sell on their own (together.js reads it from here)
export const SELLS = new Set(['vendor', 'owner', 'sales']);                                  // lone worker: 47.6 h/week (lab, 2026-12-08)
export const SELL = { use: 'grocer', margin: BUSINESSES.grocery.margin };
// an open ground to meet in, kept by a guard (the gardener the roster also lists has no pay row in OCCUPATIONS yet);
// what it relieves is belonging, measured by the daily agents themselves (meet.js)
export const MEET = { use: 'ward park', staff: ['guard'], want: 'belonging' };
// 34 W4: what the council charges the ward a year for each place it keeps (council.js): every kind here but the clinic,
// which is paid at the door by the visit (clinic.js)
export function keepRows() { return [...KINDS, MEET].filter(k => k.use !== 'clinic').map(k => [k.use, yearlyPrice(k)]); }

export function foundYear(E, T, plan) {
  if (!E.services) return [];
  plan.founded ||= [];
  const out = foundHealth(E, T, plan);
  return out.concat(sellYear(E, T, plan), playYear(E, T, plan));
}

const median = a => { if (!a.length) return 0; const b = [...a].sort((x, y) => x - y); return b[b.length >> 1]; };

// who opened it: someone of the plan's people (most of whom are not in the sampled town), so they are drawn like the
// town's people of that trade that year: the age and sex of one of them (picked by the lot's hash). A town with none of
// the trade: one of those at work. { born, fem, key } is enough to see them.
export function founderOf(T, year, lot, trades = SELLS) {
  const ad = T.people.filter(p => isHere(p) && p.occ && p.occ !== 'retired' && p.born <= year), pool = ad.filter(p => trades.has(p.occ));
  const from = pool.length ? pool : ad; if (!from.length) return null;
  const h = (Math.imul((lot + 1) ^ (year << 8), 2654435761) >>> 0) % from.length, q = from[h];
  return { born: q.born, fem: q.sex === 'f', key: `${lot}@${year}` };
}

export function sellYear(E, T, plan) {
  const out = [], year = T.year, lots = plan.lots;
  // lived-in lots this year (built by now), each with its people and what they spend on food a year
  const live = []; for (let i = 0; i < lots.length; i++) { const L = lots[i]; if (L.era <= year && L.people > 0) live.push(i); }
  const spend = FOOD;                                                   // what a head's food costs here (prices.js)
  const sellers = []; for (let i = 0; i < lots.length; i++) if (lots[i].founded && lots[i].use === SELL.use) sellers.push(i);
  const d2 = (a, b) => (lots[a].x - lots[b].x) ** 2 + (lots[a].z - lots[b].z) ** 2;
  // what each seller earns: the margin on the food its nearest buyers buy
  const near = new Float64Array(lots.length).fill(Infinity), take = new Map(sellers.map(s => [s, 0]));
  for (const j of live) { let b = -1; for (const s of sellers) { const d = d2(j, s); if (d < near[j]) { near[j] = d; b = s; } } if (b >= 0) take.set(b, take.get(b) + lots[j].people * spend * SELL.margin); }
  // what a seller gives up: what earners in the ward already earn (the town's sample where the ward has none)
  const earners = id => [...(T.hh.get(id)?.members || [])].map(i => T.people[i]).filter(p => isHere(p) && p.inc > 0).map(p => p.inc);
  const byWard = new Map(), all = [];
  for (const [id, H] of E.H) { if (!H.lot) continue; const e = earners(id); all.push(...e); const w = byWard.get(H.lot.ward) || []; w.push(...e); byWard.set(H.lot.ward, w); }
  const alt = ward => median(byWard.get(ward)?.length ? byWard.get(ward) : all);
  // close what no longer pays
  for (const s of sellers) if (take.get(s) - SITE_RENT < alt(lots[s].ward)) { unfound(lots[s]); const q = { close: true, lot: s, year }; plan.founded.push(q); notice(plan, q); out.push(q); take.delete(s); }
  if (out.length) { near.fill(Infinity); for (const j of live) for (const s of take.keys()) near[j] = Math.min(near[j], d2(j, s)); }
  // open: in each ward, the home lot that would win the most buyers from where they shop now
  const lived = new Set([...E.H.values()].filter(H => H.lot).map(H => `${H.lot.x},${H.lot.z}`));
  for (const w of plan.wards) {
    const cand = []; for (const j of live) { const L = lots[j]; if (L.ward === w.n && L.use === 'home' && !lived.has(`${L.x},${L.z}`)) cand.push(j); }
    if (!cand.length) continue;
    const stride = Math.max(1, Math.floor(cand.length / 24));
    let best = -1, bv = -Infinity;
    for (let c = 0; c < cand.length; c += stride) { const i = cand[c]; let v = 0; for (const j of live) if (d2(i, j) < near[j]) v += lots[j].people; v = v * spend * SELL.margin - SITE_RENT - alt(w.n); if (v > bv) { bv = v; best = i; } }
    if (best < 0 || bv <= 0) continue;
    foundOn(lots[best], SELL.use);
    for (const j of live) near[j] = Math.min(near[j], d2(best, j));
    const q = { use: SELL.use, lot: best, ward: w.n, year, value: Math.round(bv), by: founderOf(T, year, best) }; lots[best].by = q.by; plan.founded.push(q); notice(plan, q); out.push(q);
  }
  return out;
}

// Entertainment -> founding: a game room (a hall of tables, a clerk at the counter) opens in a ward whose evenings out have
// nowhere to go. Demand is the want's own pace: each head goes out once in PLAY.daysToBored days. Supply is the seats
// of the roofed places already in the ward (floor over a body's room, one sitting an evening). A room is founded where
// the ward's unmet visits would fill its seats (the fee then clears them, as together.js has every place's fee do), on
// the home lot nearest the ward's households; at most one a ward a year.
export const GAME = { use: 'game room', staff: ['clerk'] };
export function playYear(E, T, plan) {
  const out = [], V = VENUES[GAME.use], year = T.year, lots = plan.lots;
  const seatsOf = (name, area) => { const v = VENUES[name]; return v && v.roof && !v.council ? area / v.m2 : 0; };
  const lived = new Set([...E.H.values()].filter(H => H.lot).map(H => `${H.lot.x},${H.lot.z}`));
  for (const w of plan.wards) {
    let seats = 0; for (const f of plan.facilities) if (f.ward === w.n) seats += seatsOf(f.name, f.area);
    for (const L of lots) if (L.ward === w.n && L.founded && L.use === GAME.use && L.era <= year) seats += seatsOf(L.use, L.w * L.d);
    const unmet = w.people / PLAY.daysToBored - seats, need = (x => x.w * x.d)(lots.find(L => L.ward === w.n && L.use === 'home') || { w: 0, d: 0 }) / V.m2;
    if (!(need > 0) || unmet < need) continue;
    const at = [...E.H.values()].filter(H => H.lot && H.lot.ward === w.n).map(H => H.lot); if (!at.length) at.push({ x: w.cx, z: w.cz });
    let lot = -1, bd = Infinity;
    lots.forEach((L, i) => { if (L.ward !== w.n || L.use !== 'home' || L.era > year || lived.has(`${L.x},${L.z}`)) return; const d = at.reduce((s, q) => s + dm.hypot(L.x - q.x, L.z - q.z), 0); if (d < bd) { bd = d; lot = i; } });
    if (lot < 0) continue;
    foundOn(lots[lot], GAME.use);
    const q = { use: GAME.use, lot, ward: w.n, year, value: Math.round(unmet), by: founderOf(T, year, lot, new Set(GAME.staff)) }; lots[lot].by = q.by;
    plan.founded.push(q); notice(plan, q); out.push(q);
  }
  return out;
}

function foundHealth(E, T, plan) {
  const out = [], purses = [];
  for (const [id, H] of E.H) { const h = T.hh.get(id), p = h && purse(T, h); if (p && H.lot) purses.push({ ...p, lot: H.lot }); }
  if (!purses.length) return out;
  const lived = new Set(purses.map(p => `${p.lot.x},${p.lot.z}`));
  for (const w of E.services.wards) {
    // the ward's own households decide; a ward with none of the sampled households is weighed by the town's sample
    const own = purses.filter(p => p.lot.ward === w.ward), who = own.length ? own : purses, n = who.reduce((s, p) => s + p.n, 0);
    let best = null;
    for (const k of KINDS) {
      // 34 W18 (markets -> politics): a place on the rate costs each head what the council would add to the ward's rate
      // for it (council.js, the ward's people on its lots); the clinic is paid at the door, so it is the price over the ward
      const perHead = keepOf(k.use) > 0 ? addedRate(T, w.ward, yearlyPrice(k)) : yearlyPrice(k) / w.pop;
      const pay = who.reduce((s, p) => s + p.n * (cost(gap(p.have - perHead * p.n, p.need)) - cost(gap(p.have, p.need))), 0);
      const value = k.relief(w) * n - pay;
      if (value > 0 && (!best || value > best.value)) best = { k, value };
    }
    if (!best) continue;
    // the home lot in the ward nearest its households (or its middle), not one a sampled household lives on
    const at = own.length ? own.map(p => p.lot) : [{ x: w.cx, z: w.cz }];
    let lot = -1, bd = Infinity;
    plan.lots.forEach((L, i) => {
      if (L.ward !== w.ward || L.use !== 'home' || lived.has(`${L.x},${L.z}`)) return;
      const d = at.reduce((s, q) => s + dm.hypot(L.x - q.x, L.z - q.z), 0); if (d < bd) { bd = d; lot = i; }
    });
    if (lot < 0) continue;
    foundOn(plan.lots[lot], best.k.use);
    const q = { use: best.k.use, lot, ward: w.ward, year: T.year, value: +best.value.toFixed(4), by: founderOf(T, T.year, lot, new Set(best.k.staff)) }; plan.lots[lot].by = q.by;
    plan.founded.push(q); notice(plan, q); out.push(q);
  }
  if (out.length) recover(E, plan);
  return out;
}

// 35 A · a grocer's day at its counter, as the one who walks in hears it (main.js greets with it, useworld.js):
//   body     the keeper (the grown-up of a trade who lives on the lot) is down sick today (clinic.js): another minds it
//   nature   a downpour (SHOP_DAY.rain and over) keeps buyers in
//   physics  a crash out on its street yesterday (contact.js, by the street's name)
//   animals  SHOP_DAY.dogs or more street dogs lying up within SHOP_DAY.near m, waiting on the scraps (strays.js)
//   shared   the keeper's close ties from other homes buy on the slate (social/graph.js)
export const SHOP_DAY = { rain: 0.5, dogs: 2, near: 8 };
function keeperOf(T, L) {
  const W = T._plan; if (!W) return null; let any = null;
  for (const [id, H] of W.E.H) { if (H.lot !== L) continue; for (const i of T.hh.get(id)?.members || []) { const p = T.people[i]; if (!p || !isHere(p) || T.year - p.born < 18) continue; if (SELLS.has(p.occ)) return p; any ||= p; } }
  return any;
}
export function shopDay(T, L, day) {
  if (!L || !T._plan) return null;
  const k = keeperOf(T, L), out = [];
  if (k && sickOn(T, k.id, day)) out.push(`${k.name?.split(' ')[0] || 'The keeper'} is down sick; I am minding the counter.`);
  if (rainOn(T.seed, T.year, ((day % YEAR) + YEAR) % YEAR) >= SHOP_DAY.rain) out.push('Quiet today, the rain keeps people in.');
  const st = streetAt(T, L), kn = knocksOn(T, day - 1); if (st && kn?.crash && kn.streets.includes(st)) out.push(`There was a crash out on ${st} yesterday.`);
  let dogs = 0; for (const g of strays(T)) if (g.site === L || dm.hypot(g.x - L.x, g.z - L.z) < SHOP_DAY.near) dogs++;   // 35 Animals: its own dogs come to its door to eat
  if (dogs >= SHOP_DAY.dogs) out.push(`Mind the ${dogs} dogs by the door, they wait for scraps.`);
  if (k) { if (T._ties?.year !== T.year) T._ties = { year: T.year, G: ties(T) }; let n = 0; for (const [j, w] of T._ties.G.get(k.id) || []) if (w >= 0.6 && T.people[j]?.hh !== k.hh && isHere(T.people[j])) n++; if (n) out.push(`${n} regular${n > 1 ? 's' : ''} buy on the slate here.`); }
  return out.length ? out.join(' ') : null;
}
