// Tier 1 Lite Mind + canonical PersonState (07-social-life.md §8.2, §8.4; MASTER-PLAN.md 2g).
// Uses the same 7 motives, BASE_DECAY, urgency(), ACTIVITIES rewards, and 27 EMOTIONS prototypes as sim/core.js.
import { ACTIVITIES } from '../sim/data/activities.gen.js';
import { EMOTIONS } from '../sim/data/emotions.gen.js';
import { MOTIVE_KEYS, BASE_DECAY, urgency } from '../sim/utility.js';
import { dist2 } from '../sim/emotion.js';
import { clamp, hashSeed } from '../sim/rng.js';

export const EMOTION_NAMES_27 = Object.keys(EMOTIONS);
export const MEMORY_SLOTS = 4;
export const DEFAULT_LOCAL_OPTIONS = [
  'city_walk', 'bench', 'greet', 'shop', 'eat', 'tea', 'read', 'work', 'sleep',
];

const ARCHETYPES = ['worker', 'shopkeeper', 'student', 'retired', 'night shift', 'wanderer'];

export function makePersonState({
  id = 0,
  seed = 1,
  archetype = null,
  home = null,
  place = 'street',
  x = 0,
  z = 0,
  traits = null,
  motives = null,
  mood = null,
  econ = null,
} = {}) {
  const s = (seed >>> 0) || hashSeed('p', id);
  const archIdx = s % ARCHETYPES.length;
  const resolvedTraits = traits || {
    E: ((hashSeed(s, 'E') & 0xffff) / 0xffff),
    A: ((hashSeed(s, 'A') & 0xffff) / 0xffff),
    N: ((hashSeed(s, 'N') & 0xffff) / 0xffff),
    O: ((hashSeed(s, 'O') & 0xffff) / 0xffff),
    C: ((hashSeed(s, 'C') & 0xffff) / 0xffff),
  };
  const m = {};
  for (const k of MOTIVE_KEYS) {
    m[k] = motives && k in motives ? clamp(motives[k]) : 0.72;
  }
  const md = {
    valence: mood?.valence != null ? clamp(mood.valence) : 0.62,
    arousal: mood?.arousal != null ? clamp(mood.arousal) : 0.48,
    stress: mood?.stress != null ? clamp(mood.stress) : 0.18,
  };
  return {
    id,
    seed: s,
    archetype: archetype || ARCHETYPES[archIdx],
    home,
    place,
    x,
    z,
    traits: resolvedTraits,
    motives: m,
    mood: md,
    econ: {
      stress: econ?.stress != null ? clamp(econ.stress) : 0,
      hunger: econ?.hunger != null ? clamp(econ.hunger) : 0,
      cold: econ?.cold != null ? clamp(econ.cold) : 0,
    },
    emotion: 'neutral',
    doing: 'city_walk',
    actTime: 0,
    memory: [],       // 4-slot ring memory: { t, kind, act, place, valence, otherId, note }
    ties: new Map(),  // otherId -> { w, t, n, valenceSum }
    tier: 2,          // 0 Full, 1 Lite, 2 Daily
    tierChangedAt: -Infinity,
    socialScore: 0,
    coreSnap: null,
  };
}

// 4-slot ring memory helper
export function pushMemory(person, entry) {
  if (!person.memory) person.memory = [];
  person.memory.push({
    t: entry.t ?? 0,
    kind: entry.kind || 'act',
    act: entry.act || person.doing || 'idle',
    place: entry.place || person.place || 'street',
    valence: entry.valence ?? person.mood?.valence ?? 0.5,
    otherId: entry.otherId ?? null,
    note: entry.note || '',
  });
  while (person.memory.length > MEMORY_SLOTS) person.memory.shift();
  return person.memory;
}

// Map 3-var mood [valence, arousal, stress] + motives -> nearest of the 27 EMOTIONS prototypes
export function mapMoodToEmotion27(mood, motives, { doing = null, prev = null, heldFor = 0, minHold = 4 } = {}) {
  const energy = clamp(motives?.energy ?? 0.7);
  if (doing === 'sleep' || energy < 0.12) return 'sleep';

  const valence = clamp(mood?.valence ?? 0.5);
  const arousal = clamp(mood?.arousal ?? 0.5);
  const stress = clamp(mood?.stress ?? 0.2);
  const dominance = clamp(0.5 + (valence - 0.5) * 0.4 - stress * 0.3);
  const state = { valence, arousal, stress, energy, dominance };

  let best = 'neutral';
  let bd = Infinity;
  for (let i = 0; i < EMOTION_NAMES_27.length; i++) {
    const name = EMOTION_NAMES_27[i];
    const d = dist2(state, EMOTIONS[name].prototype);
    if (d < bd) { bd = d; best = name; }
  }

  if (prev && prev !== best && EMOTIONS[prev] && heldFor < minHold) {
    const dc = dist2(state, EMOTIONS[prev].prototype);
    const margin = (EMOTIONS[prev].margin + EMOTIONS[best].margin) * 0.5;
    if (bd + margin * margin * 0.25 >= dc) return prev;
  }
  return best;
}

// Economic stress, household hunger, and cold hooks
export function applyEconHooks(person, hooks = null, dtMin = 1) {
  const e = hooks || person.econ;
  if (!e) return;
  const econStress = clamp(e.stress ?? 0);
  const econHunger = clamp(e.hunger ?? 0);
  const econCold = clamp(e.cold ?? 0);

  if (hooks) {
    person.econ.stress = econStress;
    person.econ.hunger = econHunger;
    person.econ.cold = econCold;
  }

  const m = person.motives;
  const mood = person.mood;
  if (econHunger > 0) {
    m.hunger = clamp(m.hunger - 0.0025 * econHunger * dtMin);
  }
  if (econCold > 0) {
    m.energy = clamp(m.energy - 0.0015 * econCold * dtMin);
    mood.valence = clamp(mood.valence - 0.008 * econCold * dtMin);
  }
  if (econStress > 0 || econCold > 0 || econHunger > 0) {
    const load = clamp(0.6 * econStress + 0.25 * econHunger + 0.15 * econCold);
    mood.stress = clamp(mood.stress + 0.015 * load * dtMin);
    mood.valence = clamp(mood.valence - 0.010 * load * dtMin);
    m.focus = clamp(m.focus - 0.0010 * econStress * dtMin);
  }
}

// Satisficing utility over local options: returns the chosen activity name.
// Picks the first option whose utility beats `threshold` (with inertia for current act), or best overall.
export function pickSatisficingAct(person, options = DEFAULT_LOCAL_OPTIONS, { threshold = 0.22, inertia = 0.08 } = {}) {
  const m = person.motives;
  const list = options && options.length ? options : DEFAULT_LOCAL_OPTIONS;
  let best = person.doing || list[0];
  let bestU = -Infinity;

  for (let i = 0; i < list.length; i++) {
    const act = list[i];
    const def = ACTIVITIES[act];
    if (!def) continue;
    let u = 0;
    const rewards = def.rewards || {};
    for (const k in rewards) {
      if (k in m) u += urgency(m[k]) * rewards[k];
    }
    if (act === person.doing) u += inertia;
    // Slight trait modulation: extraverts lean toward social acts
    if (def.category === 'social') u += (person.traits?.E ?? 0.5) * 0.06;
    if (u >= threshold) return act;
    if (u > bestU) { bestU = u; best = act; }
  }
  return best;
}

// Worst (most urgent) motive key
export function worstMotive(motives) {
  let worstK = 'energy';
  let worstV = Infinity;
  for (let i = 0; i < MOTIVE_KEYS.length; i++) {
    const k = MOTIVE_KEYS[i];
    const v = motives[k] ?? 0.7;
    if (v < worstV) { worstV = v; worstK = k; }
  }
  return worstK;
}

// Step Tier 1 Lite Mind by dtMin simulated minutes
export function stepLiteMind(person, dtMin = 5, { options = DEFAULT_LOCAL_OPTIONS, tMin = 0, econ = null } = {}) {
  if (dtMin <= 0) return person;
  const m = person.motives;
  const mood = person.mood;

  // 1. Passive motive decay using sim/utility.js BASE_DECAY (scaled gently for open-world minutes)
  for (let i = 0; i < MOTIVE_KEYS.length; i++) {
    const k = MOTIVE_KEYS[i];
    m[k] = clamp(m[k] - (BASE_DECAY[k] || 0.002) * 0.6 * dtMin);
  }

  // 2. Active activity rewards & drains from sim/data/activities.gen.js
  const curDef = ACTIVITIES[person.doing];
  if (curDef) {
    const rate = (curDef.rate ?? 0.03) * dtMin;
    const rewards = curDef.rewards || {};
    for (const k in rewards) {
      if (k in m) m[k] = clamp(m[k] + rewards[k] * rate * (1 - m[k]) * 1.8);
    }
    const drain = curDef.drain || {};
    for (const k in drain) {
      if (k in m) m[k] = clamp(m[k] - drain[k] * dtMin);
    }
  }

  // 3. Economic stress / hunger / cold hooks
  applyEconHooks(person, econ, dtMin);

  // 4. Update 3-var mood [valence, arousal, stress] smoothly toward body + memory + traits
  const bodyValence = (m.energy + m.hunger + m.fun + m.social + m.hygiene) / 5;
  const bodyArousal = clamp(0.65 * m.energy + 0.35 * m.fun);
  const memVal = person.memory.length
    ? person.memory.reduce((s, e) => s + e.valence, 0) / person.memory.length
    : bodyValence;
  const deficit = 1 - Math.min(m.energy, m.hunger, m.social);
  const targetStress = clamp(
    0.12 + 0.35 * deficit + 0.22 * (person.traits?.N ?? 0.5) + 0.45 * (person.econ?.stress ?? 0) + 0.20 * (person.econ?.cold ?? 0)
  );
  const targetValence = clamp(0.60 * bodyValence + 0.25 * memVal + 0.15 * (1 - targetStress));
  const alpha = clamp(1 - Math.exp(-0.08 * dtMin));

  mood.valence = clamp(mood.valence + (targetValence - mood.valence) * alpha);
  mood.arousal = clamp(mood.arousal + (bodyArousal - mood.arousal) * alpha);
  mood.stress = clamp(mood.stress + (targetStress - mood.stress) * alpha);

  // 5. Satisficing utility act selection
  person.actTime = (person.actTime || 0) + dtMin;
  const minDur = curDef?.minDur ?? 10;
  if (person.actTime >= minDur) {
    const nextAct = pickSatisficingAct(person, options);
    if (nextAct !== person.doing) {
      pushMemory(person, { t: tMin, kind: 'act', act: person.doing, place: person.place, valence: mood.valence });
      person.doing = nextAct;
      person.actTime = 0;
    }
  }

  // 6. Map to 27 emotion prototypes
  person.emotion = mapMoodToEmotion27(mood, m, { doing: person.doing, prev: person.emotion });

  return person;
}
