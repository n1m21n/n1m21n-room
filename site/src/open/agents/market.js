// 35 Markets r1: a founded grocer's prices, from the town's own food money (research/open-world/systems/markets.md).
// The till sold a kilo of rice for 1 coin and a week's food for 6, against a food budget of 64 a head a week (kit.js
// FOOD / 52): ten times too cheap for the town's own purses. Now:
//   - a week's food for one costs what the town spends on food a head a week (FOOD / 52);
//   - a staple costs its sourced retail price in rupees, turned into tha by the same rupees FOOD stands for (the HCES
//     food spend a head a month, FOOD_RS), so if the food budget moves, every price moves with it;
//   - a grocer prices to the homes that walk to it by the streets (reach.js nearestPlace, the same homes whose scraps
//     feed its dogs): what they spend a head (floor of living plus what they spend above it, town.js wantsOf, held to
//     what their purse has) over what the town's homes spend a head. A grocer in a poor ward sells cheaper, one in a
//     well-off ward dearer;
//   - of every sale the keeper keeps the grocery margin (kit.js BUSINESSES.grocery.margin); the rest is the stock's cost.
//   GROCER                       the goods: { id, label, kg, rs } or { id, label, kg, week: true }
//   grocerBase(level)            the list at base price (tha) times a level
//   localLevel(T, lotKey)        this grocer's homes' spending a head over the town's (1 with no plan)
//   keeperCut(price)             the keeper's share of a sale
import { FOOD, BUSINESSES, LIVING } from '../../social/kit.js';
import { wantsOf, isHere } from '../../social/town.js';
import { purse } from './purse.js';
import { nearestPlace, isPlan } from './reach.js';

export const FOOD_RS = 2776 * 12;          // the rupees a head a year FOOD stands for: urban India's food spend, Rs 2,776 a month (HCES 2023-24 fact sheet, Statement 1)
// retail rupees a kilo, 2024 (Department of Consumer Affairs, price monitoring): rice 44.03 and atta 38.82 the year's
// all-India average (Lok Sabha unstarred question, 2025, table of yearly averages); tur dal 152.68 (all-India average,
// 17 April 2024); vegetables at onion's 49.98 (all-India average, August 2024)
export const GROCER = [
  { id: 'rice', label: 'a kilo of rice', kg: 1, rs: 44.03 },
  { id: 'flour', label: 'a kilo of flour', kg: 1, rs: 38.82 },
  { id: 'dal', label: 'half a kilo of lentils', kg: 0.5, rs: 152.68 },
  { id: 'veg', label: 'a kilo of vegetables', kg: 1, rs: 49.98 },
  { id: 'week', label: "a week's food for one", kg: 5, week: true },
];
const WEEKS = 52;
const tha = rs => rs * FOOD / FOOD_RS;
export const basePrice = g => (g.week ? FOOD / WEEKS : tha(g.rs * g.kg));
export const grocerBase = (level = 1) => GROCER.map(g => ({ ...g, price: basePrice(g) * level }));
export const keeperCut = price => price * BUSINESSES.grocery.margin;

// what a home spends a head this year: the floor for each head plus its wants above it (town.js), no more than it has
// but never under the floor (the floor is what the poorest twentieth spend: a home short of it borrows, purse.js debt)
function spendHead(T, h) {
  const ms = [...h.members].map(i => T.people[i]).filter(isHere); if (!ms.length) return null;
  const P = purse(T, h); if (!P) return null;
  const floor = ms.reduce((s, p) => s + LIVING.floor * (T.year - p.born < 18 ? LIVING.child : 1), 0);
  return Math.max(floor, Math.min(Math.max(0, P.have), floor + wantsOf(T, h, ms))) / ms.length;
}
const keyOf = L => `lot:${Math.round(L.x)},${Math.round(L.z)}`;
// per year: each grocer lot key -> [flats x spend a head, flats], and the town's mean. The sampled homes (W.E.H) stand
// for their ward; every lot standing this year counts its flats to the grocer it walks to by the streets (the same
// homes as its chalk board, world/priceboard.js), at its ward's mean spend (a ward with none sampled, the town's)
function levels(T) {
  const W = T._plan; if (W.market?.year === T.year && W.market.n === W.E.H.size) return W.market;
  const ward = new Map(); let s = 0, n = 0;
  for (const [id, H] of W.E.H) {
    const h = T.hh.get(id), L = H.lot; if (!h || !L) continue;
    const v = spendHead(T, h); if (v == null) continue;
    s += v; n++; const r = ward.get(L.ward) || ward.set(L.ward, [0, 0]).get(L.ward); r[0] += v; r[1]++;
  }
  const mean = n ? s / n : 0, by = new Map(), sampled = new Map(); let fs = 0, fn = 0;
  for (const H of W.E.H.values()) { const g = H.lot && nearestPlace(T, 'grocer', H.lot)?.lot; if (g) { const k = keyOf(g); sampled.set(k, (sampled.get(k) || 0) + 1); } }
  for (const L of W.plan.lots) {
    if (!(L.flats > 0) || (L.era ?? 0) > T.year) continue;
    const g = nearestPlace(T, 'grocer', L)?.lot; if (!g) continue;
    const w = ward.get(L.ward), v = w ? w[0] / w[1] : mean, k = keyOf(g), r = by.get(k) || by.set(k, [0, 0]).get(k);
    r[0] += v * L.flats; r[1] += L.flats; fs += v * L.flats; fn += L.flats;
  }
  return (W.market = { year: T.year, n: W.E.H.size, by, sampled, mean: fn ? fs / fn : mean });
}
// a world-frame key (interiors site id: plan z + dz, rounded) back to the plan's: the rounding may land a metre either side
function worldKey(M, key, dz) {
  if (!dz) return null;
  const [x, z] = key.slice(4).split(',').map(Number);
  for (const z0 of [Math.round(z - dz), Math.round(z + dz)]) for (const k of [z0, z0 - 1, z0 + 1]) { const r = M.by.get(`lot:${x},${k}`); if (r) return r; }
  return null;
}
export function localLevel(T, lotKey) {
  if (!isPlan(T) || !lotKey) return 1;
  const M = levels(T), r = M.by.get(lotKey) || worldKey(M, lotKey, T._dz);   // 35 Markets r2: a site id is in the world frame
  return r && r[1] && M.mean > 0 ? r[0] / r[1] / M.mean : 1;
}
// pillar evidence: the spread of grocer levels this year, and how many homes each prices to
export function marketSpread(T) {
  if (!isPlan(T)) return null;
  const M = levels(T), v = [...M.by.values()].map(([s, n]) => ({ level: s / n / M.mean, homes: n })).sort((a, b) => a.level - b.level);
  return { grocers: v.length, mean: M.mean, low: v[0], high: v[v.length - 1], median: v[v.length >> 1] };
}

// 35 Markets r1 (Life): the homes that walk to a grocer, and how many of them are the sim's own sampled households (the
// rest are the town's statistical homes, there in number only: visits.js crowdAt fills the shop with them)
export function catchment(T, lotKey) {
  if (!isPlan(T)) return { flats: 0, sampled: 0 };
  const M = levels(T); return { flats: M.by.get(lotKey)?.[1] || 0, sampled: M.sampled.get(lotKey) || 0 };
}
