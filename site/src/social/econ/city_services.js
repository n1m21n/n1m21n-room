import { dm } from '../../pow.js';
import { gid } from './goods.js';
// Full-city civilization & municipal infrastructure layer (Plan 15 §3, §10):
// Couples all ~75 URDPFI facility types from townplan.js to biological, sanitary, educational, civic, transport,
// and market physics across all 16 spiral wards (and scales cleanly to arbitrary POP).
//
// Civilization loops covered:
//   1. Water, sewage (CPHEEO 135 lpcd / 80% return), storm drain & waste -> sanitation index
//   2. Disease contagion (water/waste/crowding driven) -> cuts worker capacity & drives clinic/hospital + last-rites load
//   3. Education & libraries -> accelerates craft skill growth (learning-by-doing)
//   4. Safety, courts & fire -> lowers sanction enforcement cost & storm/fire loss
//   5. Markets, cold storage & transit -> cuts food spoilage & physical hauling distance
//   6. Culture, worship & parks -> lifts ward belonging/mood baseline

const dist2D = (ax, az, bx, bz) => dm.hypot(ax - bx, az - bz);

// Audit of townplan.js FACILITIES against full human-civilization loops
export const FACILITY_AUDIT = {
  coveredInPlan: [
    'education (childcare..college, ITI, library)',
    'health (dispensary, clinic, health centre, nursing home, hospital, chemist, vet)',
    'safety (police outpost, police station, fire station, court and sub-jail)',
    'civic & finance (municipal council, district office, post office, bank, co-op society, offices)',
    'water/sewage/power/waste (water works, tanks, sewage pumping/STP, public toilet, substation, petrol pump, waste/dump/recycling)',
    'markets & production (weekly market, covered market, grocer, wholesale market and cold storage, slaughterhouse, fish landing, hotel, industrial estate)',
    'play & culture (tot lot, ward park, playing field, stadium, pool/gym, common, botanical garden, town hall, cinema, worship, community hall)',
    'social care & last rites (old age home, orphanage, women hostel, cremation ground, cemetery, laundry yard)',
    'transport (bus stand, interstate bus stand, taxi stand, parking, railway station, goods yard, bus/tram depot, jetty)',
  ],
  gapsToWatch: [
    'communications/media (newspaper press / radio / internet exchange beyond telephone exchange)',
    'food/seed reserve (grain warehouse / public granary separate from wholesale market cold storage)',
    'training/apprenticeship guild hall (covered partly by ITI + craft_guild E2 idea)',
  ],
};

function wardCenter(plan, wardIdx) {
  const lots = plan.lots.filter(L => L.ward === wardIdx + 1);
  if (!lots.length) return [0, 0];
  let sx = 0, sz = 0;
  for (const L of lots) { sx += L.x; sz += L.z; }
  return [sx / lots.length, sz / lots.length];
}

// what each ward's places cover, counted off the plan as it stands (the agents found places during the run: recover())
export const HEALTH_KINDS = ['dispensary', 'clinic', 'health centre', 'nursing home', 'hospital'];
function cover(plan, i) {
  const allNodes = [...plan.facilities, ...plan.lots.filter(L => L.use !== 'home' && L.use !== 'tower' && L.use !== 'site' && L.use !== 'village')];
  const countKind = (names, cx, cz, radius) => {
    let n = 0;
    for (const o of allNodes) {
      const k = o.name ?? o.use;
      if (names.includes(k) && dist2D(o.x, o.z, cx, cz) <= radius) n++;
    }
    return n;
  };
  const [cx, cz] = wardCenter(plan, i);
  const pop = Math.max(100, Math.round(plan.wards[i].people));
  const clinics = countKind(HEALTH_KINDS, cx, cz, 500);
  const schools = countKind(['childcare', 'nursery', 'primary school', 'secondary school', 'library', 'ward reading room'], cx, cz, 500);
  const water = countKind(['water works', 'hill water tank', 'ward water tank'], cx, cz, 700);
  const sewage = countKind(['sewage pumping station', 'sewage treatment plant', 'public toilet'], cx, cz, 800);
  const waste = countKind(['waste collection point', 'dump and recycling yard'], cx, cz, 700);
  const safety = countKind(['police outpost', 'police station', 'fire station', 'court and sub-jail'], cx, cz, 700);
  const market = countKind(['grocer', 'covered market', 'weekly market', 'wholesale market and cold storage'], cx, cz, 450);
  const culture = countKind(['ward park', 'tot lot', 'playing field', 'common', 'town hall', 'place of worship', 'hill shrine', 'community hall'], cx, cz, 450);
  const transit = plan.stops.filter(s => dist2D(s.x, s.z, cx, cz) <= 400).length;
  return {
    ward: i + 1,
    pop,
    cx, cz,
    clinics,
    // Coverage ratios in [0, 1] scaled by population
    healthCov: healthCovOf(clinics, pop),
    eduCov: Math.min(1, (schools * 1500) / pop),
    water, sewage, waste,
    sanitationCov: sanitationOf(water, sewage, waste),
    safetyCov: Math.min(1, 0.2 + (safety * 2500) / pop),
    marketCov: Math.min(1, (market * 1200) / pop),
    cultureCov: Math.min(1, (culture * 1000) / pop),
    transitCov: Math.min(1, transit / 4),
  };
}
export const sanitationOf = (water, sewage, waste) => Math.min(1, 0.25 + 0.25 * Math.min(2, water) + 0.25 * Math.min(2, sewage) + 0.25 * Math.min(2, waste));
// a ward's contagion pressure: its sanitation gap plus what else drives it this year (waste heap, hunger, epidemic)
export const riskOf = (sanCov, other) => Math.max(0, (1 - sanCov) * 0.22 + other);
export const healthCovOf = (clinics, pop) => Math.min(1, (clinics * 1800) / pop);
// one ward's disease next year, given its risk and health cover (the same physics stepCityServices runs)
export const diseaseNext = (d, risk, healthCov) => Math.max(0, Math.min(0.85, d * 0.45 + risk * (1 - 0.5 * healthCov) - (0.12 + 0.55 * healthCov) * d * 0.5));
// count the places again (a place was founded), keeping each ward's running state
export function recover(E, plan) {
  if (!E.services) return;
  E.services.wards.forEach((w, i) => Object.assign(w, cover(plan, i)));
}

export function attachCityServices(E, plan) {
  const nw = plan.wards.length;
  const wards = Array.from({ length: nw }, (_, i) => ({
    ...cover(plan, i),
    // Dynamic yearly state
    disease: 0,          // active infection prevalence [0, 1]
    risk: 0,             // last year's contagion pressure (what a new place would face)
    other: 0,            // the part of it not from the sanitation gap (heap, hunger, epidemic)
    sickLoad: 0,         // untreated cases
    lastRitesLoad: 0,    // deaths needing cremation/cemetery
    spoilageMul: 1,      // cold storage / market effect on food rot
    skillMul: 1,         // school / library effect on craft learning
  }));

  E.services = { wards, audit: FACILITY_AUDIT };
  return E.services;
}

// Yearly municipal & epidemiological step (including optional E.shock.epidemic at a given year)
export function stepCityServices(E, T) {
  if (!E.services) return null;
  const wards = E.services.wards;
  const nw = wards.length;
  const epiShock = E.shock?.epidemic != null && E.year >= E.shock.epidemic && E.year < E.shock.epidemic + 2 ? 0.35 : 0;

  // Measure per-ward waste & hunger pressure from simulated households
  const wHunger = new Float64Array(nw);
  const wCount = new Int32Array(nw);
  for (const H of E.H.values()) {
    const idx = Math.max(0, Math.min(nw - 1, (H.lot?.ward || 1) - 1));
    wHunger[idx] += H.hunger || 0;
    wCount[idx]++;
  }

  // Only rotting organic waste breeds disease: 'spoil' is dug earth and crumbled unfired brick, inert like ash and rubble
  const bioHeap = E.heap[gid.organic] || 0;
  const heapPerCap = Math.min(1, bioHeap / Math.max(1, E.workers.length * 400));
  let totDisease = 0, totLastRites = 0;

  for (let i = 0; i < nw; i++) {
    const w = wards[i];
    const meanHunger = wCount[i] ? wHunger[i] / wCount[i] : 0.1;
    // Sanitation gap + waste + hunger + external epidemic shock drive contagion; healthCov suppresses it
    w.other = heapPerCap * 0.08 + meanHunger * 0.18 + epiShock;
    const risk = riskOf(w.sanitationCov, w.other);
    w.risk = risk;
    w.disease = diseaseNext(w.disease, risk, w.healthCov);
    w.sickLoad = Math.round(w.pop * w.disease);
    w.lastRitesLoad = Math.round(w.pop * (0.008 + w.disease * 0.04));
    w.spoilageMul = 1 - 0.25 * w.marketCov;     // markets + cold storage reduce rot
    w.skillMul = 1 + 0.25 * w.eduCov;           // schools + libraries speed craft learning
    totDisease += w.disease * w.pop;
    totLastRites += w.lastRitesLoad;
  }

  // Disease depresses worker physical capacity (P.fac) in affected wards—no hardcoded outcome, pure biology
  for (const P of E.workers) {
    const H = E.H.get(P.hh);
    if (!H) continue;
    const idx = Math.max(0, Math.min(nw - 1, (H.lot?.ward || 1) - 1));
    const w = wards[idx];
    if (w.disease > 0.05) P.fac *= Math.max(0.45, 1 - 0.65 * w.disease);
  }

  return {
    meanDisease: +(totDisease / wards.reduce((s, w) => s + w.pop, 0)).toFixed(4),
    totLastRites,
    worstWard: [...wards].sort((a, b) => b.disease - a.disease)[0]?.ward || 1,
  };
}
