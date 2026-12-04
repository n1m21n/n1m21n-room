// The town map: a block of city chunks around the origin, and every home unit and street shop site in it, from the
// same planChunk the open world builds (so a person's home is a real door on a real street).
//   home key  "i,j:lot:floor:col"   site key  "i,j:lot:col"
import { planChunk, zoneOf } from '../open/citygen.js';
import { HOME, LAND } from './kit.js';

export const TOWN_CHUNKS = { i: [-1, 1], j: [-1, 1] };                 // 3 x 3 chunks: about 330 homes, 45 shop sites

export function townMap(world, area = TOWN_CHUNKS) {
  const homes = [], sites = [];
  for (let i = area.i[0]; i <= area.i[1]; i++) for (let j = area.j[0]; j <= area.j[1]; j++) {
    if (zoneOf(i, j) !== 'city') continue;
    const p = planChunk(world, i, j);
    p.st.lots.forEach((lot, li) => {
      const b = lot.b, market = p.st.kind === 'market';
      b.cols.forEach((c, ci) => {
        if (c.type !== 'unit') return;
        const shop = lot.shops.find(s => s.ci === ci);
        if (shop) sites.push({ key: `${i},${j}:${li}:${ci}`, chunk: [i, j], lot: li, col: ci, kind: shop.plan.kind, name: shop.plan.name, market, biz: null });
        for (let f = shop ? 1 : 0; f < b.floors; f++) {
          const H = HOME[c.unit0.kind] || HOME['1bhk'], whole = b.kind === 'bungalow' || b.kind === 'house';
          const m = LAND[b.kind] * (market ? 0.85 : 1) * (1 + 0.02 * Math.min(f, 6));
          homes.push({ key: `${i},${j}:${li}:${f}:${ci}`, chunk: [i, j], lot: li, floor: f, col: ci, building: b.kind, unit: c.unit0.kind, whole, market,
            cap: H.cap, rent: Math.round(H.rent * m), price: Math.round(H.price * m), hh: null, owner: null });
        }
      });
    });
  }
  return { homes, sites, byKey: new Map(homes.map(h => [h.key, h])), siteByKey: new Map(sites.map(s => [s.key, s])) };
}
