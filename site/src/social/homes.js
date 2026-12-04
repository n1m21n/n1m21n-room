// The town map: the 1966 core's city chunks with every home unit and street shop site in them, and the outskirts
// plots around it, all from the same planChunk the open world builds (so a person's home is a real door on a real
// street, and a house built on a plot in the sim stands on that plot in the world).
//   home key  "i,j:lot:floor:col" (core)  "i,j:N3:floor:col" (a plot)   site key  "i,j:lot:col" / "i,j:N3:s"
import { planChunk, districtOf, zoneOf, CORE, EDGE_R, plotBuilding } from '../open/citygen.js';
import { HOME, LAND } from './kit.js';

export const TOWN_CHUNKS = { i: [CORE.i[0] - EDGE_R, CORE.i[1] + EDGE_R], j: [CORE.j[0] - EDGE_R, CORE.j[1] + EDGE_R] };

// the homes (and shop sites) inside one planned building
export function unitsOf(prefix, chunk, lot, b, shops, { market = false, land = 1 } = {}) {
  const homes = [], sites = [];
  b.cols.forEach((c, ci) => {
    if (c.type !== 'unit') return;
    const shop = shops.find(s => s.ci === ci);
    if (shop) sites.push({ key: `${prefix}:${ci}`, chunk, lot, col: ci, kind: shop.plan.kind, name: shop.plan.name, market, biz: null });
    for (let f = shop ? 1 : 0; f < b.floors; f++) {
      const H = HOME[c.unit0.kind] || HOME['1bhk'], whole = b.kind === 'bungalow' || b.kind === 'house';
      const m = LAND[b.kind] * land * (market ? 0.85 : 1) * (1 + 0.02 * Math.min(f, 6));
      homes.push({ key: `${prefix}:${f}:${ci}`, chunk, lot, floor: f, col: ci, building: b.kind, unit: c.unit0.kind, whole, market,
        cap: H.cap + (whole && b.floors > 1 ? 2 : 0), rent: Math.round(H.rent * m), price: Math.round(H.price * m), hh: null, owner: null });
    }
  });
  return { homes, sites };
}

export function townMap(world, area = TOWN_CHUNKS) {
  const homes = [], sites = [], plots = [];
  for (let i = area.i[0]; i <= area.i[1]; i++) for (let j = area.j[0]; j <= area.j[1]; j++) {
    if (zoneOf(i, j) !== 'city') continue;
    const p = planChunk(world, i, j);
    if (p.edge) {                                                        // outskirts: land, cheaper the further out
      const far = Math.max(1, Math.abs(i - (CORE.i[0] + CORE.i[1]) / 2), Math.abs(j - (CORE.j[0] + CORE.j[1]) / 2));
      for (const pl of p.plots) plots.push({ key: pl.key, chunk: [i, j], seed: pl.seed, w: pl.w, far, land: +(1.1 - 0.12 * far).toFixed(2), use: null, owner: null, built: null });
      continue;
    }
    p.st.lots.forEach((lot, li) => {
      const u = unitsOf(`${i},${j}:${li}`, [i, j], li, lot.b, lot.shops, { market: p.st.kind === 'market' });
      homes.push(...u.homes); sites.push(...u.sites);
    });
  }
  return { homes, sites, plots, byKey: new Map(homes.map(h => [h.key, h])), siteByKey: new Map(sites.map(s => [s.key, s])), plotByKey: new Map(plots.map(p => [p.key, p])) };
}

// put a building on a plot: its homes and shop join the map (the world builds the same one via setPlots)
export function buildOnPlot(map, plot, use, year, shopKind) {
  plot.use = use; plot.built = year; plot.shopKind = shopKind;
  const { b, shops } = plotBuilding(plot, use);
  const u = unitsOf(plot.key, plot.chunk, plot.key.split(':')[1], b, shops, { land: plot.land });
  for (const h of u.homes) { map.homes.push(h); map.byKey.set(h.key, h); }
  for (const s of u.sites) { map.sites.push(s); map.siteByKey.set(s.key, s); }
  return u;
}
