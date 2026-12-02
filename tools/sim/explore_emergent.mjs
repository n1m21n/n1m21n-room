// Dynamic Parameter-Sweep Emergent Behavior Lab
// Sweeps slight parameter variations (Order/Chaos temperature, Societal Era, Weather/Seeds)
// over 14-day horizons to discover new emergent routines, phase shifts, flow peaks, and anomalies.
import { makeSimCore } from '../../site/src/sim/core.js';

const REGIMES = [
  { name: 'baseline_modern',    era: 'modern',        brainTemp: 1.00 },
  { name: 'high_order_stoic',   era: 'modern',        brainTemp: 0.80 },
  { name: 'high_chaos_curious', era: 'modern',        brainTemp: 1.25 },
  { name: 'craft_guild_era',    era: 'craft',         brainTemp: 1.00 },
  { name: 'contemplative_era',  era: 'contemplative', brainTemp: 1.00 },
  { name: 'forager_era',        era: 'forager',       brainTemp: 1.05 },
];

for (const reg of REGIMES) {
  const actMin = {}, tri = {}, seasons = {};
  let totalMin = 0, flowHigh = 0, incPeaks = 0, cityTotal = 0, workTotal = 0, artTotal = 0, musicTotal = 0, natTotal = 0;
  let valSum = 0, strSum = 0, samples = 0, uniqSum = 0, maxSolitude = 0;

  for (let seed = 201; seed <= 206; seed++) {
    const c = makeSimCore({ seed, brainMode: 'rl', era: reg.era, brainTemp: reg.brainTemp });
    for (let d = 0; d < 14; d++) {
      for (let h = 0; h < 24; h++) {
        c.advance(60);
        valSum += c.affect.valence;
        strSum += c.affect.stress;
        samples++;
        if (c.flow > 0.45) flowHigh++;
        if (c.incubation > 0.50) incPeaks++;
        if (c.solitudeHours > maxSolitude) maxSolitude = c.solitudeHours;
      }
      const s = c.selfModel.currentSeason();
      if (s) seasons[s] = (seasons[s] || 0) + 1;
    }
    for (const day of c.days) {
      for (const [a, m] of Object.entries(day.actMin || {})) {
        actMin[a] = (actMin[a] || 0) + m;
        totalMin += m;
      }
      workTotal += (day.actMin.work || 0) + (day.actMin.work_through || 0);
      artTotal += (day.actMin.art_sketch || 0) + (day.actMin.art_refine || 0) + (day.actMin.art_review || 0);
      musicTotal += (day.actMin.keys || 0) + (day.actMin.guitar || 0);
      natTotal += (day.actMin.nature_escape || 0);
      cityTotal += (day.actMin.city_visit || 0);
    }
    const acts = c.journal.filter(e => e.kind === 'act').map(e => e.act);
    uniqSum += new Set(acts).size;
    for (let i = 0; i < acts.length - 2; i++) {
      if (acts[i] !== acts[i + 1] && acts[i + 1] !== acts[i + 2]) {
        const k = `${acts[i]}->${acts[i + 1]}->${acts[i + 2]}`;
        tri[k] = (tri[k] || 0) + 1;
      }
    }
  }

  const daysN = 6 * 14;
  const topTri = Object.entries(tri).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => `${k}(${v})`);
  const topSeason = Object.entries(seasons).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k, v]) => `${k}:${v}d`);
  console.log(`\n=== ${reg.name} (era=${reg.era}, temp=${reg.brainTemp}) ===`);
  console.log({
    valence: +(valSum / samples).toFixed(3),
    stress: +(strSum / samples).toFixed(3),
    workMinDay: +(workTotal / daysN).toFixed(1),
    artMinDay: +(artTotal / daysN).toFixed(1),
    musicMinDay: +(musicTotal / daysN).toFixed(1),
    natureMinDay: +(natTotal / daysN).toFixed(1),
    cityMinDay: +(cityTotal / daysN).toFixed(1),
    flowHrsTotal: flowHigh,
    incPeaks,
    maxSolitudeHrs: +maxSolitude.toFixed(1),
    avgUniqueActs: +(uniqSum / 6).toFixed(1),
    topSeasons: topSeason,
    top3Chains: topTri,
  });
}
