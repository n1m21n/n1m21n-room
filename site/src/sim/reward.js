// Dual-Horizon Solidified RL Reward Function R(s, a, s') for the n1m21n character simulation.
// Separates:
//   1. Short-Horizon Hedonic / Homeostatic Channel (gamma_s ~ 0.70):
//      Keramati & Gutkin (2014) homeostatic deficit reduction, immediate affect, comfort, and instant spatial novelty.
//   2. Long-Horizon Mastery / Peace / Circadian Channel (gamma_l ~ 0.97):
//      Desk work mastery, earned-leisure bonus, multi-step art/craft/GOAP goals, day intentions,
//      peaceful Nature World escape restoration, and healthy circadian sleep architecture.
// Combined with McClure et al. (2004) prefrontal arbitration omega_PFC = sigmoid(k * (energy - stress - theta)).
import { clamp } from './rng.js';

export const DRIVE_WEIGHTS = {
  energy:  1.35,   // vitality: body upkeep
  hunger:  1.25,   // vitality: nutrition
  bladder: 1.40,   // vitality: urgent physiological need
  hygiene: 0.85,   // vitality / comfort
  fun:     0.95,   // stimulation
  focus:   0.85,   // mastery
  social:  0.95,   // connection
};

export const REWARD_WEIGHTS = {
  homeo:     1.00,
  affect:    0.75,
  goal:      0.90,
  spatial:   0.55,
  coherence: 0.70,
};

const LEISURE_ACTS = new Set(['tv', 'keys', 'guitar', 'read', 'roam', 'gallery_view', 'bench', 'records']);

export function homeostaticPotential(motives) {
  let h = 0;
  for (const [k, w] of Object.entries(DRIVE_WEIGHTS)) {
    const v = clamp(motives?.[k] ?? 0.5, 0, 1);
    const d = 1 - v;
    h += w * d * d;
  }
  return h;
}

// McClure et al. (2004) executive control weight: rested & calm -> long-horizon PFC control;
// fatigued or stressed -> short-horizon hedonic/escape control.
export function executiveWeight(energy = 0.6, stress = 0.2) {
  const x = 4.0 * (clamp(energy, 0, 1) - clamp(stress, 0, 1) - 0.15);
  return 1 / (1 + Math.exp(-x));
}

export function computeReward(prev, next, info = {}) {
  const act = info.act || 'idle';
  const actDef = info.actDef || {};
  const hour = (((next.tMin ?? 0) % 1440) + 1440) % 1440 / 60;
  const isNight = hour >= 22.5 || hour < 6.5;
  const deadNight = hour >= 1 && hour < 5;
  const workOwed = clamp(info.workOwed ?? 0, 0, 1);

  // 1. Short-Horizon Homeostatic Drive Satisfaction
  const hPrev = homeostaticPotential(prev.motives);
  const hNext = homeostaticPotential(next.motives);
  let homeo = (hPrev - hNext) * 1.45;
  let minM = 1;
  for (const [k, w] of Object.entries(DRIVE_WEIGHTS)) {
    const v = clamp(next.motives?.[k] ?? 0.5, 0, 1);
    if (v < minM) minM = v;
    if (v < 0.22) homeo -= w * (0.22 - v) * 2.1;
  }
  if (minM > 0.38) homeo += 0.12 * (minM - 0.38);

  // 2. Affective & Neurochemical Balance
  const vPrev = prev.affect?.valence ?? 0.5;
  const vNext = next.affect?.valence ?? 0.5;
  const sPrev = prev.affect?.stress ?? 0.2;
  const sNext = next.affect?.stress ?? 0.2;
  const cort = next.neuro?.CORT ?? 0.25;
  const ht = next.neuro?.HT ?? 0.5;
  const oxy = next.neuro?.OXY ?? 0.5;
  const fatigueDebt = next.traces?.fatigueDebt ?? 0;

  let affect = 0.55 * (vNext - 0.5) + 0.85 * (vNext - vPrev);
  affect -= 1.25 * Math.max(0, sNext - 0.30) ** 2 + 0.50 * Math.max(0, sNext - sPrev);
  affect += 0.20 * (ht - 0.5) + 0.15 * (oxy - 0.5) - 0.35 * Math.max(0, cort - 0.45) - 0.18 * fatigueDebt;
  if (actDef.kind === 'erratic') affect -= 0.28;
  if (info.interrupted) affect -= 0.14;

  // 3. Long-Horizon Mastery, Craft, Earned Leisure & Goals
  let goal = 0;
  if (info.goalEvent === 'done') goal += 0.42 * Math.min(2.0, 0.5 + 0.35 * (info.goalSteps || 1));
  else if (info.goalEvent === 'dropped' || info.goalEvent === 'blocked') goal -= 0.18;

  for (const ie of info.intentEvents || []) {
    if (ie.type === 'kept') goal += ie.carried ? 0.85 : (ie.late ? 0.45 : 0.65);
    else if (ie.type === 'missed') goal -= ie.carried ? 0.20 : 0.32;
  }
  for (const ce of info.chainEvents || []) {
    if (ce.type === 'chain-complete') goal += 0.30;
    else if (ce.type === 'chain-broken') goal -= 0.18;
  }
  if (actDef.artStage) goal += 0.20;
  if (info.artVerdict === 'proud') goal += 0.65;
  else if (info.artVerdict === 'satisfied') goal += 0.45;
  else if (info.artVerdict === 'disappointed') goal -= 0.12;
  if (act === 'keys' || act === 'guitar') goal += 0.16 + 0.25 * (info.musicRelief || 0);

  // Instrumental Desk Work Mastery + Earned Leisure dynamics (weekends relax work pressure)
  const wx = info.weather || { isRain: false, isClear: true, isWeekend: false };
  if (act === 'work' && hour >= 9.0 && hour < 19.0 && workOwed > 0.05) {
    const wkScale = wx.isWeekend ? 0.40 : 1.0;
    goal += (1.75 * workOwed + (info.interrupted ? 0 : 0.40)) * wkScale;
  }
  if (act === 'work_through' && workOwed <= 0.1) goal -= 0.40;
  if (LEISURE_ACTS.has(act)) {
    if (workOwed < 0.35 || wx.isWeekend) goal += 0.24; // earned leisure or relaxed weekend!
    else if (act === 'tv' && hour >= 10 && hour < 17 && workOwed > 0.65 && !wx.isWeekend) goal -= 0.22;
  }
  // Weather-context fit: rain boosts cozy indoor tea/music/art/reading; clear weather boosts outdoor walks/city
  if (wx.isRain && ['tea', 'keys', 'guitar', 'read', 'art_sketch', 'art_refine', 'art_review', 'window'].includes(act)) {
    goal += 0.24;
  } else if (wx.isClear && ['city_visit', 'roam', 'gallery_view'].includes(act)) {
    goal += act === 'city_visit' ? 0.24 : 0.12;
  }

  // Societal Construct sustenance & evolutionary mismatch tension
  const eraDelta = info.eraDelta ?? 0;
  const eraAnxiety = info.eraAnxiety ?? 0;
  goal += clamp(eraDelta * 2.2, -0.35, 0.55) - 0.50 * eraAnxiety;

  // 4. Spatial Awareness, Curiosity & Peaceful Nature Escape
  const sp = next.spatial || {};
  const openness = sp.openness ?? 0.6;
  const clutter = sp.clutter ?? 0.2;
  const security = sp.security ?? 0.3;
  const noveltyGain = info.noveltyGain ?? 0;
  const travelDist = info.travelDist ?? 0;
  const bumps = info.bumps ?? 0;
  const inNature = !!info.inNature || act === 'nature_escape' || sp.zone === 'nature';

  let spatial = 0.48 * clamp(noveltyGain, 0, 1.5);
  if (sNext > 0.42) spatial += 0.22 * (security - 0.3);
  else if (vNext > 0.60 && (next.motives?.energy ?? 0.5) > 0.50) spatial += 0.18 * (openness - 0.4);
  if (act === 'roam' && noveltyGain > 0.05) spatial += 0.22;
  if (act === 'gallery_view' || act === 'bench') spatial += 0.10 * openness;
  // Peaceful Nature Escape: restorative in fair weather when stressed/low; penalized in rain or back-to-back chaining
  if (inNature) {
    const needPeace = sPrev > 0.36 || vPrev < 0.48 || (prev.neuro?.CORT ?? 0.25) > 0.40;
    const natureHab = info.habitLevel ?? 0;
    if (wx.isRain) {
      spatial -= 0.62; // stay indoors when it rains!
    } else if (info.repeated) {
      spatial -= 0.48; // prevent nature_escape -> nature_escape loops
    } else if (needPeace && natureHab < 1.3) {
      spatial += 0.54;
    } else if (eraAnxiety > 0.25 || (!wx.isWeekend && hour >= 10 && hour < 17 && workOwed > 0.65)) {
      spatial -= 0.24; // modern upkeep / weekday work pulls him back home
    } else {
      spatial += 0.08 - 0.18 * Math.min(2, natureHab);
    }
  }
  // Procedural City Visit: counters social isolation & sparks daytime inspiration in fair weather
  if (act === 'city_visit' || sp.zone === 'city') {
    const lonely = (prev.motives?.social ?? 0.7) < 0.72 || (prev.motives?.fun ?? 0.7) < 0.62;
    const cityHab = info.habitLevel ?? 0;
    if (wx.isRain) spatial -= 0.38;
    else if (isNight) spatial -= 0.28;
    else if (info.repeated) spatial -= 0.42;
    else if (sPrev > 0.58) spatial -= 0.18;
    else spatial += (lonely ? 0.68 : 0.32) - 0.18 * Math.min(2, cityHab);
  }
  spatial -= 0.010 * Math.min(25, Math.max(0, travelDist));
  spatial -= 0.28 * bumps + 0.10 * Math.max(0, clutter - 0.55);

  // 5. Circadian & Behavioral Coherence
  let coherence = 0;
  const slp = next.neuro?.SLP ?? 0.3;
  const energyPrev = prev.motives?.energy ?? 0.5;
  const sleepToday = info.sleepMinToday ?? 0;
  if (act === 'sleep') {
    if (sleepToday >= 440) {
      coherence -= 1.35 * Math.min(2.0, (sleepToday - 400) / 140);
    } else if (!isNight && energyPrev > 0.35) {
      coherence -= 1.20;
    } else if (isNight || slp > 0.65 || energyPrev < 0.25) {
      coherence += 0.65;
    }
  } else if (deadNight && act !== 'loo' && actDef.kind === 'normal' && sleepToday < 380) {
    coherence -= 0.75;
  }
  const oKind = info.outcome || 'ok';
  coherence += ({ ok: 0.06, surprise: 0.18, partial: -0.04, side: -0.02, fail: -0.20 })[oKind] ?? 0;
  const hab = info.habitLevel ?? 0;
  if (act !== 'sleep' && act !== 'work') {
    coherence -= 0.18 * Math.min(3, hab);
    if (info.repeated) coherence -= 0.16;
  }

  // Separate Short-Horizon (hedonic/homeostatic) vs Long-Horizon (mastery/circadian/peace) channels
  const rShort = clamp(homeo * 0.95 + affect * 0.70 + spatial * 0.45 + (oKind === 'fail' ? -0.18 : 0.04), -3.0, 3.0);
  const rLong  = clamp(goal * 1.05 + coherence * 0.85 + (inNature ? spatial * 0.65 : spatial * 0.35) - 0.35 * Math.max(0, sNext - 0.35), -3.0, 3.0);

  const raw =
    REWARD_WEIGHTS.homeo * homeo +
    REWARD_WEIGHTS.affect * affect +
    REWARD_WEIGHTS.goal * goal +
    REWARD_WEIGHTS.spatial * spatial +
    REWARD_WEIGHTS.coherence * coherence;
  const total = clamp(raw, -3.0, 3.0);

  return {
    total: +total.toFixed(4),
    short: +rShort.toFixed(4),
    long: +rLong.toFixed(4),
    homeo: +homeo.toFixed(4),
    affect: +affect.toFixed(4),
    goal: +goal.toFixed(4),
    spatial: +spatial.toFixed(4),
    coherence: +coherence.toFixed(4),
  };
}

export function makeRewardTracker() {
  let cumulative = 0, count = 0, rolling = 0, last = null, lastRpe = 0, lastRpeShort = 0, lastRpeLong = 0;
  const history = [];

  function record(r, rpe = 0, rpeShort = 0, rpeLong = 0) {
    cumulative += r.total;
    count++;
    rolling = count === 1 ? r.total : 0.92 * rolling + 0.08 * r.total;
    last = r;
    lastRpe = rpe;
    lastRpeShort = rpeShort;
    lastRpeLong = rpeLong;
    history.push({ ...r, rpe: +rpe.toFixed(4) });
    if (history.length > 120) history.shift();
    return r;
  }

  return {
    record,
    get cumulative() { return +cumulative.toFixed(3); },
    get rolling() { return +rolling.toFixed(4); },
    get count() { return count; },
    get last() { return last; },
    get lastRpe() { return +lastRpe.toFixed(4); },
    get lastRpeShort() { return +lastRpeShort.toFixed(4); },
    get lastRpeLong() { return +lastRpeLong.toFixed(4); },
    get history() { return history; },
    snapshot: () => ({ cumulative, count, rolling, last, lastRpe, lastRpeShort, lastRpeLong }),
    restore(s) {
      if (!s) return;
      cumulative = s.cumulative ?? 0;
      count = s.count ?? 0;
      rolling = s.rolling ?? 0;
      last = s.last ?? null;
      lastRpe = s.lastRpe ?? 0;
      lastRpeShort = s.lastRpeShort ?? 0;
      lastRpeLong = s.lastRpeLong ?? 0;
    },
  };
}
