// Hippocampal Episodic Memory System: Short-Term Memory (STM), Long-Term Memory (LTM),
// Amygdala-modulated emotional stickiness (McGaugh 2004), power-law forgetting, sleep consolidation,
// and context-driven associative recall.
// Feeds the Thinking -> Action -> Memory -> Context -> Learning -> Thinking loop.
import { clamp } from './rng.js';

const STM_CAP = 16;
const LTM_CAP = 64;
const BASE_TAU_MIN = 360; // 6 story hours base retention half-scale (sticky memories last days/weeks)

// Compact 7-dim context fingerprint for associative retrieval
function ctxFingerprint(ctx) {
  const hour = (((ctx.tMin ?? 0) % 1440) + 1440) % 1440 / 60;
  const ang = (hour / 24) * Math.PI * 2;
  return [
    clamp(ctx.valence ?? 0.5, 0, 1) * 2 - 1,
    clamp(ctx.arousal ?? 0.5, 0, 1) * 2 - 1,
    clamp(ctx.stress ?? 0.2, 0, 1) * 2 - 1,
    clamp(ctx.energy ?? 0.7, 0, 1) * 2 - 1,
    clamp((ctx.zoneIdx ?? 0) / 5, 0, 1) * 2 - 1,
    Math.sin(ang),
    Math.cos(ang),
  ];
}

function cosine(a, b) {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return dot / (Math.sqrt(na * nb) + 1e-6);
}

// Amygdala-modulated stickiness: emotionally intense, high-arousal, surprising (|RPE|), or milestone moments stick much longer
export function computeStickiness({ valence = 0.5, arousal = 0.5, stress = 0.2, rpe = 0, milestone = false } = {}) {
  const emoIntensity = Math.abs(valence - 0.5) * 2; // 0..1
  const s =
    0.18 +
    0.34 * emoIntensity +
    0.24 * clamp(arousal, 0, 1) +
    0.28 * clamp(Math.abs(rpe), 0, 1.5) +
    0.22 * clamp(stress, 0, 1) +
    (milestone ? 0.35 : 0);
  return +clamp(s, 0.15, 1.5).toFixed(3);
}

// Power-law retention strength at time tMin (Ebbinghaus / Wickelgren power-law modulated by stickiness & rehearsals)
export function retention(mem, tMin) {
  const age = Math.max(0, tMin - mem.t);
  const tau = BASE_TAU_MIN * (1 + 3.0 * mem.stickiness) * (1 + 0.45 * (mem.rehearsals || 0));
  return mem.stickiness / Math.sqrt(1 + age / tau);
}

export function makeMemory() {
  let stm = [];      // recent working-memory episodes
  let ltm = [];      // consolidated long-term sticky episodes
  let lastRecall = null;
  let lastContextVec = [0, 0, 0, 0, 0]; // [recalledValence, recalledStress, stickiness, match, ltmLoad]

  // Store a lived experience in STM; exceptionally sticky events immediately seed LTM too
  function encode(ep) {
    const stickiness = computeStickiness(ep);
    const entry = {
      t: Math.round(ep.tMin ?? 0),
      day: ep.day ?? 0,
      act: ep.act || 'idle',
      zone: ep.zone || 'room',
      valence: +(ep.valence ?? 0.5).toFixed(3),
      stress: +(ep.stress ?? 0.2).toFixed(3),
      reward: +(ep.reward ?? 0).toFixed(3),
      rpe: +(ep.rpe ?? 0).toFixed(3),
      stickiness,
      rehearsals: 0,
      fp: ctxFingerprint(ep),
      note: ep.note || '',
    };
    stm.push(entry);
    if (stm.length > STM_CAP) stm.shift();

    // Flashbulb / highly sticky events consolidate immediately into LTM
    if (stickiness >= 0.85) insertLTM({ ...entry });
    return entry;
  }

  function insertLTM(entry) {
    // Merge if an almost identical recent LTM exists for same act + zone
    const dup = ltm.find(m => m.act === entry.act && m.zone === entry.zone && Math.abs(m.t - entry.t) < 90);
    if (dup) {
      dup.stickiness = Math.max(dup.stickiness, entry.stickiness);
      dup.rehearsals = (dup.rehearsals || 0) + 1;
      return;
    }
    ltm.push(entry);
    if (ltm.length > LTM_CAP) {
      // Evict weakest retained memory
      let wi = 0, ws = Infinity;
      for (let i = 0; i < ltm.length; i++) {
        const s = retention(ltm[i], entry.t);
        if (s < ws) { ws = s; wi = i; }
      }
      ltm.splice(wi, 1);
    }
  }

  // Sleep consolidation (Hippocampal replay + Synaptic Homeostasis SHY):
  // Sticky STM traces are replayed & strengthened into LTM; weak noise traces are downscaled & pruned.
  // Returns { promoted, replayed } so waking life can carry subtle morning residue from what he slept on.
  function consolidate(tMin) {
    let promoted = 0;
    const replayed = [];
    for (const m of stm) {
      if (m.stickiness >= 0.48) {
        const strengthened = { ...m, stickiness: +Math.min(2.0, m.stickiness * 1.08).toFixed(3), rehearsals: (m.rehearsals || 0) + 1 };
        insertLTM(strengthened);
        replayed.push({ act: m.act, zone: m.zone, valence: m.valence, stress: m.stress, stickiness: strengthened.stickiness, note: m.note || '' });
        promoted++;
      } else {
        m.stickiness = +(m.stickiness * 0.76).toFixed(3); // SHY downscaling
      }
    }
    // Also replay the single stickiest recent LTM trace (pathway strengthening during REM/NREM)
    const recentLtm = ltm.filter(m => (tMin - m.t) <= 2880).sort((a, b) => b.stickiness - a.stickiness);
    if (recentLtm.length) {
      recentLtm[0].rehearsals = Math.min(25, (recentLtm[0].rehearsals || 0) + 1);
      recentLtm[0].stickiness = +Math.min(2.0, recentLtm[0].stickiness * 1.04).toFixed(3);
      if (!replayed.some(r => r.act === recentLtm[0].act)) {
        replayed.push({ act: recentLtm[0].act, zone: recentLtm[0].zone, valence: recentLtm[0].valence, stress: recentLtm[0].stress, stickiness: recentLtm[0].stickiness, note: recentLtm[0].note || '' });
      }
    }
    replayed.sort((a, b) => b.stickiness - a.stickiness);
    ltm = ltm.filter(m => retention(m, tMin) >= 0.08);
    return { promoted, replayed: replayed.slice(0, 2) };
  }

  // Associative recall from both STM (high recency) and LTM (sticky long-term) given current context
  function recall(ctx) {
    const tMin = ctx.tMin ?? 0;
    const fp = ctxFingerprint(ctx);
    const pool = [
      ...stm.map(m => ({ m, src: 'stm', recency: Math.exp(-Math.max(0, tMin - m.t) / 180) })),
      ...ltm.map(m => ({ m, src: 'ltm', recency: retention(m, tMin) })),
    ];
    if (!pool.length) {
      lastRecall = null;
      lastContextVec = [0, 0, 0, 0, 0];
      return { top: null, actBias: {}, contextVec: lastContextVec };
    }

    const actBias = {};
    let best = null, bestScore = -Infinity;
    for (const item of pool) {
      const sim = (cosine(fp, item.m.fp) + 1) * 0.5; // 0..1
      const score = sim * (0.4 + item.recency) * (0.5 + item.m.stickiness);
      // Context learning: memories with positive reward/valence in similar states bias toward repeating that act;
      // stressful/negative sticky memories bias away from it
      const delta = clamp(item.m.reward * 0.35 + (item.m.valence - 0.5) * 0.45 - item.m.stress * 0.25, -0.5, 0.5);
      actBias[item.m.act] = clamp((actBias[item.m.act] || 0) + delta * sim * Math.min(1, item.recency), -0.8, 0.8);
      if (score > bestScore) { bestScore = score; best = { ...item.m, src: item.src, match: +sim.toFixed(3), score: +score.toFixed(3) }; }
    }

    if (best) {
      // Retrieval practice slightly strengthens the recalled LTM
      const orig = ltm.find(x => x.t === best.t && x.act === best.act);
      if (orig) orig.rehearsals = Math.min(20, (orig.rehearsals || 0) + 1);
      lastRecall = best;
      lastContextVec = [
        best.valence * 2 - 1,
        best.stress * 2 - 1,
        clamp(best.stickiness / 1.5, 0, 1) * 2 - 1,
        best.match * 2 - 1,
        clamp(ltm.length / LTM_CAP, 0, 1) * 2 - 1,
      ];
    }
    return { top: best, actBias, contextVec: lastContextVec };
  }

  return {
    encode,
    consolidate,
    recall,
    get stm() { return stm; },
    get ltm() { return ltm; },
    get lastRecall() { return lastRecall; },
    get contextVec() { return lastContextVec; },
    summary: () => ({
      stmCount: stm.length,
      ltmCount: ltm.length,
      stickiest: [...ltm].sort((a, b) => b.stickiness - a.stickiness).slice(0, 3).map(m => ({ act: m.act, zone: m.zone, stickiness: m.stickiness, valence: m.valence })),
      lastRecall: lastRecall ? { act: lastRecall.act, zone: lastRecall.zone, src: lastRecall.src, stickiness: lastRecall.stickiness, match: lastRecall.match } : null,
    }),
    snapshot: () => ({ stm: stm.map(m => ({ ...m, fp: [...m.fp] })), ltm: ltm.map(m => ({ ...m, fp: [...m.fp] })), lastRecall, lastContextVec: [...lastContextVec] }),
    restore(s) {
      if (!s) return;
      stm = (s.stm || []).map(m => ({ ...m, fp: [...(m.fp || [0, 0, 0, 0, 0, 0, 0])] }));
      ltm = (s.ltm || []).map(m => ({ ...m, fp: [...(m.fp || [0, 0, 0, 0, 0, 0, 0])] }));
      lastRecall = s.lastRecall || null;
      lastContextVec = Array.isArray(s.lastContextVec) ? [...s.lastContextVec] : [0, 0, 0, 0, 0];
    },
  };
}
