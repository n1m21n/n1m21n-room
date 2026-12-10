// 3-Tier Mind LOD + Spatial-Hash Co-Presence Encounters (07-social-life.md §8.3, §8.4; MASTER-PLAN.md 2g).
//   Tier 2: Typed-array daily/weekly state for up to 50,000+ town citizens
//   Tier 1: Lite Mind (mind_lite.js) for <= 150 street NPCs
//   Tier 0: Full SimCore (sim/core.js) for <= 12 nearest NPCs within 30m
// Uses deterministic keyed PRNG (rngFor / hashSeed), 20s hysteresis, LRU coreSnap cache, and <= 3 encounter tries/person/step.
import { makeSimCore } from '../sim/core.js';
import { MOTIVE_KEYS, BASE_DECAY } from '../sim/utility.js';
import { clamp, hashSeed, rngFor, sigmoid } from '../sim/rng.js';
import {
  EMOTION_NAMES_27,
  makePersonState,
  stepLiteMind,
  pushMemory,
  mapMoodToEmotion27,
} from './mind_lite.js';

const NUM_MOTIVES = MOTIVE_KEYS.length; // 7
const ARCHETYPES = ['worker', 'shopkeeper', 'student', 'retired', 'night shift', 'wanderer'];
const EMO_TO_IDX = Object.fromEntries(EMOTION_NAMES_27.map((n, i) => [n, i]));

const TIE_HALF_LIFE_MIN = 20 * 1440; // 20 sim days
const MAX_ENCOUNTER_TRIES = 3;
const HASH_BUCKETS = 4096; // power of 2 for fast bitmask

function cellHash(cx, cz) {
  let h = (Math.imul(cx | 0, 73856093) ^ Math.imul(cz | 0, 19349663)) >>> 0;
  return h & (HASH_BUCKETS - 1);
}

// Lazy exponential decay on read
export function decayedTieWeight(tie, tMin, halfLifeMin = TIE_HALF_LIFE_MIN) {
  if (!tie || tie.w <= 0) return 0;
  const dt = Math.max(0, tMin - (tie.t ?? tMin));
  return tie.w * Math.pow(2, -dt / halfLifeMin);
}

export function makeMindLOD({
  townSeed = 1,
  count = 50000,
  worldRadius = 1200,
  maxFull = 12,
  maxLite = 150,
  fullRadius = 30,
  liteRadius = 120,
  hysteresisSec = 20,
  maxSnaps = 40,
  cellSize = 6,
  coarseCellSize = 48,
} = {}) {
  const N = count;

  // --- Tier 2 Typed-Array State for N citizens ---
  const x = new Float32Array(N);
  const z = new Float32Array(N);
  const motives = new Float32Array(N * NUM_MOTIVES);
  const mood = new Float32Array(N * 3); // [valence, arousal, stress]
  const econ = new Float32Array(N * 3); // [econStress, econHunger, econCold]
  const tier = new Uint8Array(N);
  const tierChangedAt = new Float32Array(N);
  const seed = new Uint32Array(N);
  const archetype = new Uint8Array(N);
  const place = new Uint16Array(N);
  const emotion = new Uint8Array(N);
  const socialScore = new Float32Array(N);

  // Coarse spatial index over all N citizens (zero-GC linked list)
  const coarseHead = new Int32Array(HASH_BUCKETS);
  const coarseNext = new Int32Array(N);

  // Fine spatial index for active street NPCs (Tier 0 + Tier 1)
  const fineHead = new Int32Array(HASH_BUCKETS);
  const fineNext = new Int32Array(N);

  // Active Tier 1 PersonState map (id -> PersonState), Tier 0 SimCore map (id -> core)
  const liteMap = new Map();
  const fullMap = new Map();
  // Persistent ties & 4-slot memories & coreSnap LRU keyed by citizen id
  const tiesStore = new Map();
  const memStore = new Map();
  const snapLRU = new Map(); // id -> { snap, usedAt }

  let simSec = 0;
  let simMin = 7 * 60;
  let encounterCount = 0;
  let promoteCount = 0;
  let demoteCount = 0;

  // Deterministic initialization of all N citizens
  coarseHead.fill(-1);
  for (let i = 0; i < N; i++) {
    const s = hashSeed(townSeed, 'p', i);
    seed[i] = s;
    tier[i] = 2;
    tierChangedAt[i] = -1e6;
    archetype[i] = s % ARCHETYPES.length;
    place[i] = 0;

    // Scatter citizens across the town; keep a deterministic cluster near origin for immediate street density
    const r = rngFor(s, 'init');
    const localBias = i < 400 ? 0.14 : 1.0;
    const px = (r.next() * 2 - 1) * worldRadius * localBias;
    const pz = (r.next() * 2 - 1) * worldRadius * localBias;
    x[i] = px;
    z[i] = pz;

    const mOff = i * NUM_MOTIVES;
    for (let k = 0; k < NUM_MOTIVES; k++) {
      motives[mOff + k] = 0.55 + r.next() * 0.35;
    }
    const mdOff = i * 3;
    mood[mdOff] = 0.52 + r.next() * 0.25;     // valence
    mood[mdOff + 1] = 0.38 + r.next() * 0.3;  // arousal
    mood[mdOff + 2] = 0.10 + r.next() * 0.2;  // stress

    emotion[i] = EMO_TO_IDX.neutral ?? 0;

    const b = cellHash(Math.floor(px / coarseCellSize), Math.floor(pz / coarseCellSize));
    coarseNext[i] = coarseHead[b];
    coarseHead[b] = i;
  }

  function rebuildCoarseIndex() {
    coarseHead.fill(-1);
    for (let i = 0; i < N; i++) {
      const b = cellHash(Math.floor(x[i] / coarseCellSize), Math.floor(z[i] / coarseCellSize));
      coarseNext[i] = coarseHead[b];
      coarseHead[b] = i;
    }
  }

  function setSnapLRU(id, snap) {
    if (snapLRU.has(id)) snapLRU.delete(id);
    snapLRU.set(id, snap);
    while (snapLRU.size > maxSnaps) {
      const oldest = snapLRU.keys().next().value;
      snapLRU.delete(oldest);
    }
  }

  function syncTier2ToPerson(id) {
    const mOff = id * NUM_MOTIVES;
    const mObj = {};
    for (let k = 0; k < NUM_MOTIVES; k++) mObj[MOTIVE_KEYS[k]] = motives[mOff + k];
    const mdOff = id * 3;
    const p = makePersonState({
      id,
      seed: seed[id],
      archetype: ARCHETYPES[archetype[id]],
      place: 'street',
      x: x[id],
      z: z[id],
      motives: mObj,
      mood: { valence: mood[mdOff], arousal: mood[mdOff + 1], stress: mood[mdOff + 2] },
      econ: { stress: econ[mdOff], hunger: econ[mdOff + 1], cold: econ[mdOff + 2] },
    });
    p.emotion = EMOTION_NAMES_27[emotion[id]] || 'neutral';
    p.socialScore = socialScore[id];
    if (tiesStore.has(id)) p.ties = tiesStore.get(id);
    else tiesStore.set(id, p.ties);
    if (memStore.has(id)) p.memory = memStore.get(id);
    else memStore.set(id, p.memory);
    p.tier = tier[id];
    p.tierChangedAt = tierChangedAt[id];
    return p;
  }

  function syncPersonToTier2(p) {
    const id = p.id;
    x[id] = p.x;
    z[id] = p.z;
    const mOff = id * NUM_MOTIVES;
    for (let k = 0; k < NUM_MOTIVES; k++) {
      motives[mOff + k] = clamp(p.motives[MOTIVE_KEYS[k]]);
    }
    const mdOff = id * 3;
    mood[mdOff] = clamp(p.mood.valence);
    mood[mdOff + 1] = clamp(p.mood.arousal);
    mood[mdOff + 2] = clamp(p.mood.stress);
    econ[mdOff] = clamp(p.econ.stress);
    econ[mdOff + 1] = clamp(p.econ.hunger);
    econ[mdOff + 2] = clamp(p.econ.cold);
    emotion[id] = EMO_TO_IDX[p.emotion] ?? 0;
    socialScore[id] = p.socialScore || 0;
  }

  function promoteToLite(id) {
    if (tier[id] === 1 || tier[id] === 0) return liteMap.get(id);
    const p = syncTier2ToPerson(id);
    p.tier = 1;
    p.tierChangedAt = simSec;
    tier[id] = 1;
    tierChangedAt[id] = simSec;
    liteMap.set(id, p);
    promoteCount++;
    return p;
  }

  function demoteFromLite(id) {
    if (tier[id] === 0) demoteFromFull(id);
    const p = liteMap.get(id);
    if (p) {
      syncPersonToTier2(p);
      liteMap.delete(id);
    }
    tier[id] = 2;
    tierChangedAt[id] = simSec;
    demoteCount++;
  }

  function promoteToFull(id) {
    if (tier[id] === 0 && fullMap.has(id)) return fullMap.get(id);
    const p = liteMap.get(id) || promoteToLite(id);
    const snap = snapLRU.get(id);
    const core = makeSimCore({ seed: p.seed, withGrid: false, useBrain: false });
    if (snap) {
      core.restore(snap);
    }
    // Sync shared motives from PersonState into SimCore so Lite-tier changes carry over
    for (const k of MOTIVE_KEYS) {
      if (k in core.motives) core.motives[k] = p.motives[k];
    }
    core.recompute();
    fullMap.set(id, core);
    p.tier = 0;
    p.tierChangedAt = simSec;
    tier[id] = 0;
    tierChangedAt[id] = simSec;
    promoteCount++;
    return core;
  }

  function demoteFromFull(id) {
    const core = fullMap.get(id);
    const p = liteMap.get(id);
    if (core) {
      setSnapLRU(id, core.snapshot());
      if (p) {
        for (const k of MOTIVE_KEYS) {
          if (k in core.motives) p.motives[k] = clamp(core.motives[k]);
        }
        p.mood.valence = clamp(core.affect.valence);
        p.mood.arousal = clamp(core.affect.arousal);
        p.mood.stress = clamp(core.affect.stress);
        p.emotion = core.emotion?.current || mapMoodToEmotion27(p.mood, p.motives);
      }
      fullMap.delete(id);
    }
    if (p) {
      p.tier = 1;
      p.tierChangedAt = simSec;
    }
    tier[id] = 1;
    tierChangedAt[id] = simSec;
    demoteCount++;
  }

  function canChangeTier(id) {
    return (simSec - tierChangedAt[id]) >= hysteresisSec;
  }

  // Update LOD tiers around player (px, pz) with distance + 20s temporal hysteresis
  function updateLOD(px = 0, pz = 0) {
    const r0In2 = fullRadius * fullRadius;
    const r0Out2 = (fullRadius * 1.4) * (fullRadius * 1.4);
    const r1In2 = liteRadius * liteRadius;
    const r1Out2 = (liteRadius * 1.4) * (liteRadius * 1.4);

    // 1. Demote out-of-range Tier 0 -> Tier 1 (respecting 20s hysteresis)
    for (const id of [...fullMap.keys()]) {
      const dx = x[id] - px, dz = z[id] - pz;
      const d2 = dx * dx + dz * dz;
      if (d2 > r0Out2 && canChangeTier(id)) {
        demoteFromFull(id);
      }
    }

    // 2. Demote out-of-range Tier 1 -> Tier 2 (respecting 20s hysteresis)
    for (const id of [...liteMap.keys()]) {
      if (tier[id] === 0) continue;
      const dx = x[id] - px, dz = z[id] - pz;
      const d2 = dx * dx + dz * dz;
      if (d2 > r1Out2 && canChangeTier(id)) {
        demoteFromLite(id);
      }
    }

    // 3. Gather candidates from coarse spatial cells covering liteRadius
    const cellSpan = Math.ceil(liteRadius / coarseCellSize) + 1;
    const pcx = Math.floor(px / coarseCellSize);
    const pcz = Math.floor(pz / coarseCellSize);
    const nearLite = [];
    const nearFull = [];
    const seen = new Set();

    for (let dcx = -cellSpan; dcx <= cellSpan; dcx++) {
      for (let dcz = -cellSpan; dcz <= cellSpan; dcz++) {
        const b = cellHash(pcx + dcx, pcz + dcz);
        for (let id = coarseHead[b]; id !== -1; id = coarseNext[id]) {
          if (seen.has(id)) continue;
          seen.add(id);
          const dx = x[id] - px, dz = z[id] - pz;
          const d2 = dx * dx + dz * dz;
          if (d2 <= r1In2) nearLite.push({ id, d2 });
          if (d2 <= r0In2) nearFull.push({ id, d2 });
        }
      }
    }

    nearLite.sort((a, b) => a.d2 - b.d2 || a.id - b.id);
    nearFull.sort((a, b) => a.d2 - b.d2 || a.id - b.id);

    // 4. Promote to Tier 1 up to maxLite
    const justPromoted = new Set();
    for (let i = 0; i < nearLite.length && liteMap.size < maxLite; i++) {
      const { id } = nearLite[i];
      if (tier[id] === 2 && canChangeTier(id)) {
        promoteToLite(id);
        justPromoted.add(id);
      }
    }

    // 5. Promote to Tier 0 up to maxFull (allow direct 2->1->0 on the same step)
    for (let i = 0; i < nearFull.length && fullMap.size < maxFull; i++) {
      const { id } = nearFull[i];
      if (tier[id] !== 0 && (canChangeTier(id) || justPromoted.has(id))) {
        if (tier[id] === 2) {
          if (liteMap.size >= maxLite) continue;
          promoteToLite(id);
        }
        promoteToFull(id);
      }
    }
  }

  // Co-presence encounters over active street NPCs (Tier 0 + Tier 1) via spatial hash
  function stepEncounters(stepIdx) {
    const active = [...liteMap.values()];
    if (active.length < 2) return 0;

    // Build fine spatial hash (zero-GC)
    fineHead.fill(-1);
    for (let i = 0; i < active.length; i++) {
      const p = active[i];
      const b = cellHash(Math.floor(p.x / cellSize), Math.floor(p.z / cellSize));
      fineNext[p.id] = fineHead[b];
      fineHead[b] = p.id;
    }

    let stepHits = 0;
    for (let i = 0; i < active.length; i++) {
      const a = active[i];
      if (a.doing === 'sleep') continue;

      const acx = Math.floor(a.x / cellSize);
      const acz = Math.floor(a.z / cellSize);
      let tries = 0;

      // Scan own cell + neighbors, capped at MAX_ENCOUNTER_TRIES (3) per person per step
      outer: for (let dcx = -1; dcx <= 1; dcx++) {
        for (let dcz = -1; dcz <= 1; dcz++) {
          const b = cellHash(acx + dcx, acz + dcz);
          for (let bid = fineHead[b]; bid !== -1; bid = fineNext[bid]) {
            if (bid <= a.id) continue; // each pair considered at most once
            const c = liteMap.get(bid);
            if (!c || c.doing === 'sleep') continue;

            tries++;
            if (tries > MAX_ENCOUNTER_TRIES) break outer;

            const dx = a.x - c.x, dz = a.z - c.z;
            if (dx * dx + dz * dz > cellSize * cellSize) continue;

            // Existing tie (decayed on read)
            const tieAB = decayedTieWeight(a.ties.get(c.id), simMin);

            // Triadic closure: check mutual friends
            let closureBoost = 0;
            for (const [fid, fTie] of a.ties) {
              const wAF = decayedTieWeight(fTie, simMin);
              if (wAF <= 0.05) continue;
              const cTie = c.ties.get(fid);
              if (cTie) {
                const wCF = decayedTieWeight(cTie, simMin);
                if (wCF > 0.05) closureBoost += Math.min(wAF, wCF);
              }
            }

            // Trait homophily
            const dE = (a.traits.E - c.traits.E);
            const dA = (a.traits.A - c.traits.A);
            const sim = Math.exp(-(dE * dE + dA * dA) / 0.32);
            const avgE = (a.traits.E + c.traits.E) * 0.5;
            const need = 1 - Math.min(a.motives.social, c.motives.social);

            let pAcc = sigmoid(-0.8 + 1.1 * sim + 1.4 * tieAB + 0.6 * avgE + 0.9 * need);
            if (closureBoost > 0) pAcc = Math.min(0.95, pAcc * (1 + 0.65 * Math.min(1.5, closureBoost)));

            const r = rngFor(townSeed, 'enc', stepIdx, a.id, c.id);
            if (r.chance(pAcc)) {
              // Quality in [-1, 1]
              const q = clamp(
                0.25 + 0.45 * ((a.traits.A + c.traits.A) * 0.5) + 0.25 * (sim - 0.5) - 0.30 * ((a.mood.stress + c.mood.stress) * 0.5) + (r.next() - 0.5) * 0.4,
                -1, 1
              );
              const mins = 5 + r.next() * 15;
              const deltaW = q >= 0 ? 0.12 * (0.3 + q) * Math.log1p(mins) : -0.05;

              const prevA = decayedTieWeight(a.ties.get(c.id), simMin);
              const nextW = clamp(prevA + deltaW, 0, 5);
              const prevEntryA = a.ties.get(c.id);
              const prevEntryC = c.ties.get(a.id);
              a.ties.set(c.id, { w: nextW, t: simMin, n: (prevEntryA?.n || 0) + 1, valenceSum: (prevEntryA?.valenceSum || 0) + q });
              c.ties.set(a.id, { w: nextW, t: simMin, n: (prevEntryC?.n || 0) + 1, valenceSum: (prevEntryC?.valenceSum || 0) + q });

              // Feed social motive & mood/emotion
              const socialGain = q >= 0 ? 0.12 * (0.4 + q) : 0.03;
              const valShift = q * 0.08;
              const stressShift = q >= 0 ? -0.04 * q : 0.05 * (-q);

              a.motives.social = clamp(a.motives.social + socialGain);
              c.motives.social = clamp(c.motives.social + socialGain);
              a.mood.valence = clamp(a.mood.valence + valShift);
              c.mood.valence = clamp(c.mood.valence + valShift);
              a.mood.stress = clamp(a.mood.stress + stressShift);
              c.mood.stress = clamp(c.mood.stress + stressShift);

              pushMemory(a, { t: simMin, kind: 'encounter', act: 'greet', place: a.place, valence: clamp(0.5 + q * 0.5), otherId: c.id });
              pushMemory(c, { t: simMin, kind: 'encounter', act: 'greet', place: c.place, valence: clamp(0.5 + q * 0.5), otherId: a.id });

              // Sync Tier 0 SimCores if present
              if (tier[a.id] === 0 && fullMap.has(a.id)) {
                const ca = fullMap.get(a.id);
                ca.cue({ act: 'greet', n: 1, secs: mins * 4 });
              }
              if (tier[c.id] === 0 && fullMap.has(c.id)) {
                const cc = fullMap.get(c.id);
                cc.cue({ act: 'greet', n: 1, secs: mins * 4 });
              }

              stepHits++;
              encounterCount++;
            }
          }
        }
      }
    }
    return stepHits;
  }

  // Step Tier 2 Daily/Weekly typed-array state for all 50k citizens (typically called hourly/daily)
  function stepTier2(dtHours = 1) {
    const dtMin = dtHours * 60;
    const decayE = BASE_DECAY.energy * 0.15 * dtMin;
    const decayH = BASE_DECAY.hunger * 0.15 * dtMin;
    const decayS = BASE_DECAY.social * 0.15 * dtMin;

    for (let i = 0; i < N; i++) {
      if (tier[i] !== 2) continue;
      const mOff = i * NUM_MOTIVES;
      // Gentle daily/weekly homeostatic oscillation
      motives[mOff] = clamp(motives[mOff] - decayE + 0.04 * dtHours);     // energy
      motives[mOff + 1] = clamp(motives[mOff + 1] - decayH + 0.05 * dtHours); // hunger
      motives[mOff + 6] = clamp(motives[mOff + 6] - decayS + 0.03 * dtHours); // social

      const mdOff = i * 3;
      const eStress = econ[mdOff];
      const avgM = (motives[mOff] + motives[mOff + 1] + motives[mOff + 6]) / 3;
      mood[mdOff] = clamp(mood[mdOff] * 0.9 + (avgM - 0.25 * eStress) * 0.1);
      mood[mdOff + 2] = clamp(mood[mdOff + 2] * 0.9 + (0.15 + 0.5 * eStress) * 0.1);
    }
  }

  let stepIdx = 0;
  let moved = false;
  function step(dtSec = 1, { px = 0, pz = 0, stepEncountersFlag = true } = {}) {
    stepIdx++;
    simSec += dtSec;
    if (moved) { rebuildCoarseIndex(); moved = false; }   // setPosition moved someone: the index must see it before updateLOD
    const dtMin = dtSec; // 1 real second = 1 sim minute in open world (open/life.js)
    simMin += dtMin;

    updateLOD(px, pz);

    // Step Tier 1 Lite Minds (excluding Tier 0 which are stepped by SimCore)
    for (const [id, p] of liteMap) {
      if (tier[id] === 0) continue;
      stepLiteMind(p, dtMin, { tMin: simMin });
    }

    // Step Tier 0 Full SimCores
    for (const [id, core] of fullMap) {
      core.tick(dtSec);
      const p = liteMap.get(id);
      if (p) {
        for (const k of MOTIVE_KEYS) {
          if (k in core.motives) p.motives[k] = clamp(core.motives[k]);
        }
        p.mood.valence = clamp(core.affect.valence);
        p.mood.arousal = clamp(core.affect.arousal);
        p.mood.stress = clamp(core.affect.stress);
        p.emotion = core.emotion?.current || p.emotion;
      }
    }

    if (stepEncountersFlag) stepEncounters(stepIdx);
  }

  function setPosition(id, nx, nz) {
    if (id < 0 || id >= N) return;
    x[id] = nx;
    z[id] = nz;
    moved = true;
    const p = liteMap.get(id);
    if (p) { p.x = nx; p.z = nz; }
  }

  function setEcon(id, { stress = 0, hunger = 0, cold = 0 } = {}) {
    if (id < 0 || id >= N) return;
    const off = id * 3;
    econ[off] = clamp(stress);
    econ[off + 1] = clamp(hunger);
    econ[off + 2] = clamp(cold);
    const p = liteMap.get(id);
    if (p) {
      p.econ.stress = econ[off];
      p.econ.hunger = econ[off + 1];
      p.econ.cold = econ[off + 2];
    }
  }

  // one citizen's state for the UI (person card, thoughts): from the live lite mind if near, else the typed arrays
  function getState(id) {
    if (!(id >= 0 && id < N)) return null;
    const off = id * NUM_MOTIVES, m = {};
    for (let k = 0; k < NUM_MOTIVES; k++) m[MOTIVE_KEYS[k]] = motives[off + k];
    let worst = MOTIVE_KEYS[0];
    for (const k of MOTIVE_KEYS) if (m[k] < m[worst]) worst = k;
    const p = liteMap.get(id);
    return {
      tier: tier[id], emotion: p?.emotion || EMOTION_NAMES_27[emotion[id]] || 'neutral', motives: m, worstMotive: worst,
      mood: { valence: mood[id * 3], arousal: mood[id * 3 + 1], stress: mood[id * 3 + 2] },
      econ: { stress: econ[id * 3], hunger: econ[id * 3 + 1], cold: econ[id * 3 + 2] },
      mem: p?.memory || memStore.get(id) || [],
    };
  }

  // a face met in the town's own day (the encounters above): how well i knows j now, its weight faded by time, on the
  // town graph's scale (graph.js TIE: 1 is a household) so a street brush can weigh it the same way
  function tieWith(i, j) { const t = liteMap.get(i)?.ties?.get(j); return t ? Math.min(1, decayedTieWeight(t, simMin)) : 0; }   // on its own clock
  return {
    count: N,
    getState, tieWith,
    tier,
    x,
    z,
    motives,
    mood,
    econ,
    emotion,
    socialScore,
    liteMap,
    fullMap,
    tiesStore,
    memStore,
    snapLRU,
    step,
    stepTier2,
    stepEncounters,
    updateLOD,
    promoteToLite,
    demoteFromLite,
    promoteToFull,
    demoteFromFull,
    setPosition,
    setEcon,
    rebuildCoarseIndex,
    stats: () => ({
      simSec,
      simMin,
      tier2: N - liteMap.size,
      tier1: liteMap.size - fullMap.size,
      tier0: fullMap.size,
      liteTotal: liteMap.size,
      snaps: snapLRU.size,
      encounters: encounterCount,
      promotes: promoteCount,
      demotes: demoteCount,
    }),
  };
}
