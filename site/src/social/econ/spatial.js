import { dm } from '../../pow.js';
import { FIELD_RINGS } from './goods.js';
// Spatial coupling between the spiral town plan (world/townplan.js) and the first-principles economy/minds (econ.js).
// Assigns simulated households to real spiral-town lots/wards, computes per-household physical hauling distances to
// land features (river, canal, jungle, sea, quarry), biases local contacts by physical proximity, and projects
// ward-level shortages, prices, emergent norms and mood baselines across arbitrary-scale (50k+) populations.
import { rng, childSeed } from '../../world/seed.js';
import { ties } from '../graph.js';

const dist2D = (ax, az, bx, bz) => dm.hypot(ax - bx, az - bz);
function minPolyDist(x, z, pts) {
  let best = Infinity;
  for (let i = 0; i < pts.length; i++) {
    const d = dist2D(x, z, pts[i][0], pts[i][1]);
    if (d < best) best = d;
  }
  return best;
}

export function attachSpatial(E, T, plan) {
  const homeLots = plan.lots.filter(L => L.use === 'home' || L.use === 'tower');
  const r = rng(childSeed(T.seed, 'econ/spatial'));
  // Sort lots by era then spiral distance so early households settle in the core and later growth expands outward
  const ordered = [...homeLots].sort((a, b) => a.era - b.era || dm.hypot(a.x, a.z) - dm.hypot(b.x, b.z));

  // Land anchors from the spiral plan
  const shoreZ = plan.land.beach;
  const junglePts = plan.land.jungle;
  const canalPts = plan.land.canal;
  const riverPts = plan.land.river;
  const quarryAnchor = [plan.spiral.R_OUT * 0.95, -plan.spiral.R_OUT * 0.7]; // NE hills

  // Facility lookup per ward for access/service proximity
  const grocers = [...plan.facilities, ...plan.lots].filter(o => (o.name ?? o.use) === 'grocer');
  const clinics = [...plan.facilities, ...plan.lots].filter(o => ['dispensary', 'clinic', 'health centre', 'hospital'].includes(o.name ?? o.use));

  const S = {
    plan,
    ordered,
    cursor: 0,
    byBand: Array.from({ length: plan.bands.length }, () => []),
    wardStats: [],
    taken: new Set(),
    lotOf: new Map(),
    // where the household's ties live, if they are housed already: [x, z, weight]
    tiesOf(H, year) {
      if (S.G?.year !== year) S.G = { year, g: ties(T) };
      const hh = T.hh.get(H.id ?? H.hh), mine = hh ? [...hh.members] : [], at = new Map();
      for (const [id, o] of E.H) { if (!o.lot) continue; const h = T.hh.get(id); if (h) for (const m of h.members) at.set(m, o.lot); }
      const out = [];
      for (const m of mine) for (const [q, w] of S.G.g.get(m) || []) { const L = at.get(q); if (L && !mine.includes(q)) out.push([L.x, L.z, w]); }
      return out;
    },
    assign(H, year) {
      if (H.lot) return H.lot;
      // A household chooses its home (plan 32): among the free lots built by now, the one nearest the people it is tied
      // to (kin, friends: graph.js ties, weighted by the tie), so it can see them. One with no tie housed yet takes any
      // free lot. The town still grows outward because only lots built by this year are offered.
      const eligible = ordered.filter(c => c.era <= year && !S.taken.has(c));
      const pool = eligible.length ? eligible : ordered;
      const near = S.tiesOf(H, year);
      const lot = near.length
        ? pool.reduce((b, c) => { const v = near.reduce((s, [x, z, w]) => s + w * dist2D(c.x, c.z, x, z), 0); return v < b.v ? { c, v } : b; }, { c: null, v: Infinity }).c
        : pool[r.int(0, pool.length - 1)];
      S.taken.add(lot); S.lotOf.set(H, lot);
      H.lot = { x: lot.x, z: lot.z, ward: lot.ward || 1, band: lot.band, era: lot.era, road: lot.road };
      // Physical hauling distance factor (normalized around 1.0 = ~300 m)
      const dField = Math.max(80, minPolyDist(lot.x, lot.z, canalPts));
      const dJungle = Math.max(80, minPolyDist(lot.x, lot.z, junglePts));
      const dRiver = Math.max(60, minPolyDist(lot.x, lot.z, riverPts));
      const dShore = Math.max(60, Math.abs(shoreZ - lot.z));
      const dQuarry = Math.max(100, dist2D(lot.x, lot.z, quarryAnchor[0], quarryAnchor[1]));
      const dGrocer = grocers.length ? Math.min(...grocers.map(k => dist2D(lot.x, lot.z, k.x, k.z))) : 300;
      const dClinic = clinics.length ? Math.min(...clinics.map(c => dist2D(lot.x, lot.z, c.x, c.z))) : 400;
      H.landScale = {
        field: dField / 300,
        grove: dJungle / 450,
        woods: dJungle / 400,
        pit: dRiver / 250,
        shore: dShore / 350,
        beach: dShore / 350,
        quarry: dQuarry / 500,
        grocer: dGrocer,
        clinic: dClinic,
      };
      for (let k = 2; k <= FIELD_RINGS; k++) H.landScale['field' + k] = H.landScale.field;   // outer rings lie the same way, further
      return H.lot;
    },
  };

  E.spatial = S;
  for (const H of E.H.values()) S.assign(H, T.year);
  return S;
}

// Project simulated household states & emergent norms onto all 16 wards (scales to any plan.people, e.g. 50k+)
export function projectWards(E, plan) {
  const nw = plan.wards.length;
  const agg = Array.from({ length: nw }, (_, i) => ({
    ward: i + 1,
    planPop: Math.round(plan.wards[i].people),
    simHH: 0,
    hunger: 0,
    cold: 0,
    houses: 0,
    grainB: 0,
    brickB: 0,
    grocerDist: 0,
    ideas: new Map(),
  }));

  for (const H of E.H.values()) {
    const wIdx = Math.max(0, Math.min(nw - 1, ((H.lot?.ward || 1) - 1)));
    const a = agg[wIdx];
    a.simHH++;
    a.hunger += H.hunger || 0;
    a.cold += H.cold || 0;
    if (H.house) a.houses++;
    a.grainB += H.b[0] / (H.lvl || 1);
    a.brickB += H.b[9] / (H.lvl || 1);
    a.grocerDist += H.landScale?.grocer || 300;
    for (const P of H.workers) {
      if (!P.ideas) continue;
      for (const iid of P.ideas) a.ideas.set(iid, (a.ideas.get(iid) || 0) + 1);
    }
  }

  return agg.map(a => {
    const n = Math.max(1, a.simHH);
    const hunger = a.hunger / n;
    const cold = a.cold / n;
    // Ward-level mood baseline (valence, stress) derived from physical shortages
    const stress = Math.min(1, hunger * 1.4 + cold * 0.6);
    const valence = Math.max(0, Math.min(1, 0.65 - hunger * 0.8 - cold * 0.35 + (a.houses / n) * 0.15));
    let topIdea = null, topCnt = 0;
    for (const [iid, cnt] of a.ideas) if (cnt > topCnt) { topCnt = cnt; topIdea = iid; }
    const ideaObj = topIdea && E.ideas ? E.ideas.find(x => x.id === topIdea) : null;
    return {
      ward: a.ward,
      planPop: a.planPop,
      simHH: a.simHH,
      hunger: +hunger.toFixed(3),
      cold: +cold.toFixed(3),
      houseShare: +(a.houses / n).toFixed(2),
      grainPrice: +(a.grainB / n).toFixed(2),
      brickPrice: +(a.brickB / n).toFixed(2),
      avgGrocerM: Math.round(a.grocerDist / n),
      valence: +valence.toFixed(2),
      stress: +stress.toFixed(2),
      topNorm: ideaObj ? (ideaObj.name || ideaObj.subject) : '-',
    };
  });
}
