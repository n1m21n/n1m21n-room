// 34 W7 · media: the chalk board out front of a grocer. It reads the purses of the homes that shop there (every home
// that walks to it by the streets, as the dogs' scraps do: strays.js) and chalks up what they can
// see for themselves: what a day's food costs one grown person (the floor of living times the food share, over the
// year) and how many of its homes are short of their year's need. A ward where wages fall reads it on the board.
//   boardLines(T, lot) -> [['en', text]]   cached per lot and year on T._plan.boards
//   priceBoard(T, lot) -> a board mesh (world/signs.js board), or null off the plan
import { purse, gap, FOOD_SHARE } from '../open/agents/purse.js';
import { LIVING } from '../social/kit.js';
import { board } from './signs.js';
import { nearestPlace } from '../open/agents/reach.js';

function shops(T) {
  const W = T._plan; if (W.boards?.year === T.year) return W.boards;
  const lots = W.plan.lots, sites = lots.filter(L => L.founded && L.use === 'grocer' && L.era <= T.year), by = new Map(sites.map(s => [s, { homes: 0, short: 0 }]));
  for (const [id, H] of W.E.H) {
    const L = H.lot, h = T.hh.get(id), p = L && h && purse(T, h); if (!p) continue;
    // 35: the grocer its people walk to by the streets (reach.js), the same one its scraps and its dogs go to (strays.js)
    let b = nearestPlace(T, 'grocer', L)?.lot; if (!by.has(b)) { b = null; let bd = Infinity; for (const s of sites) { const d = (s.x - L.x) ** 2 + (s.z - L.z) ** 2; if (d < bd) { bd = d; b = s; } } }
    if (!b) continue; const r = by.get(b); r.homes++; if (gap(p.have, p.need) > 0) r.short++;
  }
  return (W.boards = Object.assign(by, { year: T.year }));
}
export function boardLines(T, lot) {
  const r = shops(T).get(lot) || { homes: 0, short: 0 }, day = LIVING.floor * FOOD_SHARE / 365;
  return [['en', `Food, a day: ${day.toFixed(0)}`], ['en', `${r.homes} home${r.homes === 1 ? "" : "s"} shop${r.homes === 1 ? "s" : ""} here`], ['en', `${r.short} short this year`]];
}
export function priceBoard(T, lot) {
  if (!T._plan?.E?.H) return null;
  const m = board(boardLines(T, lot), { look: 'chalk', w: 0.6, h: 0.8, px: 320 }); m.userData.prices = true;
  return m;
}
