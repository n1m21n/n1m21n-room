// Mind LOD, Tier 1 Lite Mind, and Zero-LLM Thought Bank tests (node tests/mind-lod.mjs)
import { makeMindLOD, decayedTieWeight } from '../src/open/lod.js';
import {
  EMOTION_NAMES_27,
  makePersonState,
  stepLiteMind,
  mapMoodToEmotion27,
  applyEconHooks,
  pushMemory,
  worstMotive,
} from '../src/open/mind_lite.js';
import { makeThoughtBank, generateBankThought } from '../src/sim/thought_bank.js';

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL:', m); } };

// 1. 50,000 Tier-2 citizens + <=150 Tier-1 Lite + <=12 Tier-0 Full + promote/demote determinism + 20s hysteresis
{
  const a = makeMindLOD({ townSeed: 42, count: 50000 });
  const b = makeMindLOD({ townSeed: 42, count: 50000 });

  a.step(1, { px: 0, pz: 0 });
  b.step(1, { px: 0, pz: 0 });
  const sa = a.stats();
  ok(a.count === 50000, `50,000 citizens initialized (got ${a.count})`);
  ok(sa.tier0 === 12, `Tier 0 capped at 12 (got ${sa.tier0})`);
  ok(sa.liteTotal <= 150 && sa.liteTotal > 50, `Tier 1+0 <= 150 and populated (got ${sa.liteTotal})`);
  ok(sa.tier2 === 50000 - sa.liteTotal, 'Tier 2 accounts for remaining citizens');

  // Hysteresis: moving immediately (< 20s) should NOT demote recently promoted Tier 0 NPCs
  const prevFullIds = [...a.fullMap.keys()];
  a.step(5, { px: 90, pz: 90 });
  b.step(5, { px: 90, pz: 90 });
  ok(prevFullIds.every(id => a.fullMap.has(id)), '20s hysteresis prevents immediate demotion before 20s');

  // After >= 20s, out-of-range NPCs demote and new nearby NPCs promote
  a.step(20, { px: 90, pz: 90 });
  b.step(20, { px: 90, pz: 90 });
  const sa2 = a.stats();
  ok(sa2.demotes > 0 && sa2.snaps > 0, `demotion after 20s hysteresis saves coreSnap LRU (demotes=${sa2.demotes}, snaps=${sa2.snaps})`);

  // Move back to origin after another 20s -> restores from coreSnap LRU deterministically
  a.step(22, { px: 0, pz: 0 });
  b.step(22, { px: 0, pz: 0 });

  // Determinism check across a and b
  const sig = lod => {
    const st = lod.stats();
    const liteSig = [...lod.liteMap.entries()]
      .sort((x, y) => x[0] - y[0])
      .slice(0, 20)
      .map(([id, p]) => [id, +p.motives.social.toFixed(5), +p.mood.valence.toFixed(5), p.emotion, p.ties.size]);
    return JSON.stringify({ st, liteSig });
  };
  ok(sig(a) === sig(b), 'promote/demote + step sequence is 100% deterministic');

  // Tier 2 daily step over all 50,000 citizens stays bounded
  a.stepTier2(1);
  let allBounded = true;
  for (let i = 0; i < 50000; i++) {
    const v = a.mood[i * 3];
    const e = a.motives[i * 7];
    if (!Number.isFinite(v) || v < 0 || v > 1 || !Number.isFinite(e) || e < 0 || e > 1) {
      allBounded = false;
      break;
    }
  }
  ok(allBounded, 'all 50,000 Tier-2 citizens remain finite and in [0, 1]');
}

// 2. Frame budget (< 2 ms/step for 150 Lite + 12 Full)
{
  const lod = makeMindLOD({ townSeed: 77, count: 50000 });
  // Warmup initial promotions
  lod.step(1, { px: 0, pz: 0 });
  const warmupStats = lod.stats();

  const STEPS = 50;
  const t0 = performance.now();
  for (let i = 0; i < STEPS; i++) {
    lod.step(0.5, { px: 0, pz: 0 });
  }
  const perStepMs = (performance.now() - t0) / STEPS;
  console.log(`perf: ${perStepMs.toFixed(3)} ms/step (tier0=${warmupStats.tier0}, liteTotal=${warmupStats.liteTotal})`);
  ok(perStepMs < 2.0, `steady-state step < 2.0 ms/step (got ${perStepMs.toFixed(3)} ms)`);
}

// 3. Co-presence encounters forming ties, triadic closure, decaying ties, and feeding mood/emotions + econ hooks
{
  const lod = makeMindLOD({ townSeed: 99, count: 500 });
  // Place 6 NPCs tightly together at (0, 0) so co-presence triggers encounters
  for (let i = 0; i < 6; i++) {
    lod.setPosition(i, (i % 3) * 1.2, Math.floor(i / 3) * 1.2);
  }
  lod.rebuildCoarseIndex();
  lod.step(1, { px: 0, pz: 0 });

  // Lower social motive slightly to encourage acceptance
  for (let i = 0; i < 6; i++) {
    const p = lod.liteMap.get(i);
    if (p) p.motives.social = 0.25;
  }

  for (let s = 0; s < 15; s++) {
    lod.step(1, { px: 0, pz: 0 });
  }
  const st = lod.stats();
  ok(st.encounters > 0, `co-presence formed encounters (count=${st.encounters})`);

  let hasTie = false, hasMem = false;
  for (let i = 0; i < 6; i++) {
    const p = lod.liteMap.get(i);
    if (p && p.ties.size > 0) hasTie = true;
    if (p && p.memory.some(m => m.kind === 'encounter')) hasMem = true;
  }
  ok(hasTie, 'encounters created social ties');
  ok(hasMem, 'encounters recorded into 4-slot ring memory');

  // Decaying ties half-life check (20 sim days = 28800 min)
  const sampleTie = { w: 1.0, t: 0, n: 1, valenceSum: 0.5 };
  const wHalf = decayedTieWeight(sampleTie, 20 * 1440);
  ok(Math.abs(wHalf - 0.5) < 1e-6, `tie decays to 0.5 at 20-day half-life (got ${wHalf})`);

  // Economic stress / hunger / cold hooks + 27-emotion mapping + 4-slot ring memory cap
  const p = makePersonState({ id: 999, seed: 123 });
  for (let i = 0; i < 6; i++) pushMemory(p, { t: i, act: 'city_walk', valence: 0.6 });
  ok(p.memory.length === 4, `4-slot ring memory capped at 4 (got ${p.memory.length})`);

  const vBefore = p.mood.valence, sBefore = p.mood.stress;
  applyEconHooks(p, { stress: 0.9, hunger: 0.8, cold: 0.7 }, 10);
  stepLiteMind(p, 5, { tMin: 500 });
  ok(p.mood.stress > sBefore && p.mood.valence < vBefore, 'econ stress/hunger/cold hooks raise stress and lower valence');
  ok(EMOTION_NAMES_27.includes(p.emotion), `emotion mapped to 27 prototypes (${p.emotion})`);
  ok(mapMoodToEmotion27({ valence: 0.95, arousal: 0.9, stress: 0.03 }, { energy: 0.85 }) === 'joyful', '27-emotion prototype mapping hits joyful');
  ok(mapMoodToEmotion27({ valence: 0.3, arousal: 0.75, stress: 0.75 }, { energy: 0.6 }) === 'anxious', '27-emotion prototype mapping hits anxious');
}

// 4. Zero-LLM offline thought bank: all 27 emotions, contextual keys, anti-repeat ring buffer
{
  const bank = makeThoughtBank({ ringSize: 16 });
  const lines = [];
  for (let i = 0; i < 12; i++) {
    const line = bank.generate({
      archetype: 'shopkeeper',
      emotion_27: 'anxious',
      worst_motive: 'hunger',
      place: 'cafe',
      recent_memory: { kind: 'encounter', act: 'greet', place: 'street', valence: 0.7 },
      econ_stress: 0.8,
      seed: 101,
      step: i,
    });
    lines.push(line);
  }
  const unique = new Set(lines);
  ok(unique.size === lines.length, `anti-repeat ring buffer produced ${unique.size}/${lines.length} unique thoughts`);
  ok(lines.every(l => typeof l === 'string' && l.length > 10), 'all generated thoughts are non-empty contextual strings');

  // Verify all 27 emotions produce valid thoughts
  let all27Ok = true;
  for (const emo of EMOTION_NAMES_27) {
    const t = generateBankThought({
      archetype: 'worker',
      emotion_27: emo,
      worst_motive: worstMotive({ energy: 0.3, hunger: 0.7, fun: 0.7, focus: 0.7, hygiene: 0.7, bladder: 0.7, social: 0.7 }),
      place: 'street',
      econ_stress: 0.2,
      seed: 55,
      step: 0,
    });
    if (!t || typeof t !== 'string') all27Ok = false;
  }
  ok(all27Ok && EMOTION_NAMES_27.length === 27, `thought bank covers all ${EMOTION_NAMES_27.length} emotions at 0 LLM calls`);
}

console.log(`mind-lod: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
