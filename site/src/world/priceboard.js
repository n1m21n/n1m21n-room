// 34 W7 · media: the chalk board out front of a grocer. It reads the purses of the homes that shop there (every home
// that walks to it by the streets, as the dogs' scraps do: strays.js) and chalks up what they can
// see for themselves: what a day's food costs one grown person (the floor of living times the food share, over the
// year) and how many of its homes are short of their year's need. A ward where wages fall reads it on the board.
//   boardLines(T, lot) -> [['en', text]]   cached per lot and year on T._plan.boards
//   priceBoard(T, lot) -> a board mesh (world/signs.js board), or null off the plan
import { toon } from '../look.js';
import { purse, gap } from '../open/agents/purse.js';
import { grocerBase, localLevel } from '../open/agents/market.js';
import { priceLevel } from '../open/till.js';
import * as THREE from 'three';
import { board } from './signs.js';
import { nearestPlace } from '../open/agents/reach.js';

// 35 physical debt (the board read "0 homes shop here" at a third of the grocers): the homes are the town's, not the
// agent sample's. Every lot standing this year counts its flats to the grocer it walks to by the streets (reach.js,
// the one its scraps and dogs go to too); how many of them are short is the share of the sampled homes of its ward that
// are (the sample stands for its ward; a ward with none sampled, the town's share)
function shops(T) {
  const W = T._plan; if (W.boards?.year === T.year) return W.boards;
  const lots = W.plan.lots, sites = lots.filter(L => L.founded && L.use === 'grocer' && L.era <= T.year), by = new Map(sites.map(s => [s, { homes: 0, short: 0 }]));
  const walkTo = L => { let b = nearestPlace(T, 'grocer', L)?.lot; if (!by.has(b)) { b = null; let bd = Infinity; for (const s of sites) { const d = (s.x - L.x) ** 2 + (s.z - L.z) ** 2; if (d < bd) { bd = d; b = s; } } } return b; };
  const ward = new Map(), all = [0, 0];
  for (const [id, H] of W.E.H) {
    const L = H.lot, h = T.hh.get(id), p = L && h && purse(T, h); if (!p) continue;
    const r = ward.get(L.ward) || ward.set(L.ward, [0, 0]).get(L.ward), sh = gap(p.have, p.need) > 0 ? 1 : 0; r[0]++; r[1] += sh; all[0]++; all[1] += sh;
  }
  for (const L of lots) {
    if (!(L.flats > 0) || (L.era ?? 0) > T.year) continue;
    const b = walkTo(L); if (!b) continue;
    const s = ward.get(L.ward) || all, r = by.get(b); r.homes += L.flats; r.short += L.flats * s[1] / Math.max(1, s[0]);
  }
  for (const r of by.values()) r.short = Math.round(r.short);
  return (W.boards = Object.assign(by, { year: T.year }));
}
export function boardLines(T, lot) {
  const r = shops(T).get(lot) || { homes: 0, short: 0 };
  // 35 Markets r1: this grocer's own prices (agents/market.js), the till's at the town's price level, before its seeded swing
  const lv = localLevel(T, `lot:${Math.round(lot.x)},${Math.round(lot.z)}`) * priceLevel(T), P = Object.fromEntries(grocerBase(lv).map(g => [g.id, Math.max(1, Math.round(g.price))]));
  return [['en', `Rice ${P.rice} · Dal ${P.dal}`], ['en', `A week's food: ${P.week}`], ['en', `${r.homes} home${r.homes === 1 ? "" : "s"} shop${r.homes === 1 ? "s" : ""} here`], ['en', `${r.short} short this year`]];
}
// 35 physical (money): the board stands on the pavement as an A-frame: two chalk panels hinged at the top, the same
// lines on both faces (one to each way along the street), in a timber frame on four legs. Origin on the ground,
// the front face toward +z.
export const AFRAME = { h: 1.0, w: 0.62, spread: 0.21, wood: 0.04, colour: 0xA87C4F };   // [S: a shop's pavement board]
let WOOD = null;
export function priceBoard(T, lot) {
  if (!T._plan?.E?.H) return null;
  const lines = boardLines(T, lot), g = new THREE.Group(), A = AFRAME, L = A.h / Math.cos(A.spread);
  WOOD ??= toon(A.colour);                      // the town has no lamps: a lit material draws black
  for (const s of [1, -1]) {
    const face = board(lines, { look: 'chalk', w: A.w - 2 * A.wood, h: L * 0.8, px: 320, hand: true });
    face.position.set(0, A.h - L * 0.45 * Math.cos(A.spread), s * L * 0.45 * Math.sin(A.spread) + s * 0.012);
    face.rotation.set(-s * A.spread, s > 0 ? 0 : Math.PI, 0); g.add(face);
    const leg = new THREE.BoxGeometry(A.wood, L, A.wood);
    for (const x of [-1, 1]) { const m = new THREE.Mesh(leg, WOOD); m.position.set(x * (A.w - A.wood) / 2, A.h / 2, s * L / 2 * Math.sin(A.spread)); m.rotation.x = s * A.spread; g.add(m); }
    for (const t of [0.1, 0.9]) { const m = new THREE.Mesh(new THREE.BoxGeometry(A.w, A.wood * 0.8, A.wood * 0.6), WOOD); m.position.set(0, A.h - L * t * Math.cos(A.spread), s * L * t * Math.sin(A.spread)); m.rotation.x = s * A.spread; g.add(m); }
  }
  g.userData.prices = true; g.userData.sign = lines.map(l => l[1]).join(' / '); g.userData.noCollide = true;
  return g;
}
export function dropPriceBoard(g) {                     // geometry and textures (the wood stays: it is shared)
  g.traverse(o => { o.geometry?.dispose?.(); if (o.material && o.material !== WOOD) { o.material.map?.dispose?.(); o.material.dispose?.(); } });
}
