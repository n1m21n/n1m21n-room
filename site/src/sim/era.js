// Societal Construct / Era Layer (Evolutionary Mismatch & Contextual Constraints):
// Biology (motives, neurochemistry, peaceful nature relief) is invariant across human history.
// Society changes the *exchange rates and constraints* required to maintain sustenance & security:
//   - modern        : desk work & releasing art/music replenish sustenance; rent/upkeep/food drain it;
//                     escaping to endless nature calms biology (CORT down) while modern upkeep still ticks.
//   - forager       : exploring endless nature & gathering sustain life directly; no desk work pressure.
//   - craft         : steady daylight craft, making, and routines sustain security.
//   - contemplative : low upkeep; deep art, music, and nature solitude carry high meaning.
import { clamp } from './rng.js';

export const ERAS = {
  modern: {
    id: 'modern',
    label: 'modern capitalism',
    upkeepPerMin: 0.00028,      // ~0.40/day passive rent/upkeep/life drain
    foodCost: 0.015,            // mild cost per meal/fridge
    workPayPerMin: 0.0032,      // ~2h work = ~0.38 sustenance
    artPay: 0.14,               // finishing an art piece contributes meaningfully
    musicPayPerMin: 0.0014,     // making music contributes to artist craft/livelihood
    natureSurvivalPay: 0.0,     // nature is purely biological restoration, not financial sustenance
    workNorm: 0.85,
    natureUtility: 0.25,
    socialNorm: 0.60,
  },
  forager: {
    id: 'forager',
    label: 'stone age forager',
    upkeepPerMin: 0.00022,
    foodCost: 0.0,
    workPayPerMin: 0.0005,
    artPay: 0.04,
    musicPayPerMin: 0.0005,
    natureSurvivalPay: 0.0045,  // exploring nature directly sustains survival/shelter
    workNorm: 0.10,
    natureUtility: 0.95,
    socialNorm: 0.75,
  },
  craft: {
    id: 'craft',
    label: 'agrarian / craft',
    upkeepPerMin: 0.00025,
    foodCost: 0.008,
    workPayPerMin: 0.0026,
    artPay: 0.18,
    musicPayPerMin: 0.0012,
    natureSurvivalPay: 0.0010,
    workNorm: 0.75,
    natureUtility: 0.45,
    socialNorm: 0.75,
  },
  contemplative: {
    id: 'contemplative',
    label: 'monastic / bohemian',
    upkeepPerMin: 0.00010,
    foodCost: 0.005,
    workPayPerMin: 0.0015,
    artPay: 0.16,
    musicPayPerMin: 0.0022,
    natureSurvivalPay: 0.0012,
    workNorm: 0.30,
    natureUtility: 0.80,
    socialNorm: 0.40,
  },
};

export function makeEra({ era = 'modern', initialSustenance = 0.68 } = {}) {
  let active = ERAS[era] || ERAS.modern;
  let sustenance = clamp(initialSustenance, 0, 1);

  function setEra(id) {
    if (ERAS[id]) active = ERAS[id];
  }

  // Advance societal resource constraints for an activity of `mins` story minutes
  function step(act, mins, { artFinished = false, payMul = 1, costMul = 1 } = {}) {   // payMul/costMul: the town's economy (society/mind.js money())
    const prev = sustenance;
    sustenance -= active.upkeepPerMin * mins * costMul;
    if (act === 'eat' || act === 'fridge' || act === 'cook') sustenance -= active.foodCost * costMul;
    if (act === 'work' || act === 'work_through' || act === 'night_work') sustenance += active.workPayPerMin * mins * payMul;
    if (act === 'keys' || act === 'guitar') sustenance += active.musicPayPerMin * mins * payMul;
    if (act === 'nature_escape' || act === 'roam') sustenance += active.natureSurvivalPay * mins;
    if (artFinished) sustenance += active.artPay;
    sustenance = clamp(sustenance, 0, 1);

    // Evolutionary mismatch pressure: low sustenance under modern upkeep triggers financial/security anxiety
    const anxiety = sustenance < 0.45 ? (0.45 - sustenance) / 0.45 : 0; // 0..1
    const delta = sustenance - prev;
    return { sustenance: +sustenance.toFixed(3), delta: +delta.toFixed(4), anxiety: +anxiety.toFixed(3) };
  }

  // Contextual vector fed into the neural network's observation space (4 dims)
  function contextVec() {
    const pressure = clamp((0.65 - sustenance) * active.workNorm * 1.6, 0, 1);
    return [
      sustenance * 2 - 1,
      pressure * 2 - 1,
      active.natureUtility * 2 - 1,
      active.socialNorm * 2 - 1,
    ];
  }

  return {
    step,
    setEra,
    contextVec,
    get id() { return active.id; },
    get def() { return active; },
    get sustenance() { return +sustenance.toFixed(3); },
    get anxiety() { return +(sustenance < 0.45 ? (0.45 - sustenance) / 0.45 : 0).toFixed(3); },
    summary: () => ({ era: active.id, label: active.label, sustenance: +sustenance.toFixed(3), anxiety: +(sustenance < 0.45 ? (0.45 - sustenance) / 0.45 : 0).toFixed(3) }),
    snapshot: () => ({ id: active.id, sustenance }),
    restore(s) {
      if (!s) return;
      if (s.id && ERAS[s.id]) active = ERAS[s.id];
      if (typeof s.sustenance === 'number') sustenance = clamp(s.sustenance, 0, 1);
    },
  };
}
