// Narrative Self-Model: closes the Voice -> Identity -> Subconscious feedback loop
// across TWO timescales:
//   - Fast motifs (~12h half-life): what he keeps thinking & talking about today
//   - Slow creative seasons (~10-day half-life): gradual multi-week identity drift + natural satiation
// Also absorbs overnight sleep replay into subtle morning residue. Fully deterministic & snapshot-safe.
import { clamp } from './rng.js';

const MOTIF_RULES = [
  { id: 'escape',    re: /\b(horizon|walls|outside|open air|nature|breathe|escape|walk|sky|wind)\b/i, belief: 'i keep stepping outside whenever the room feels tight', seasonLabel: 'outdoorsy reset phase' },
  { id: 'music',     re: /\b(keys|piano|guitar|chord|dorian|lydian|phrygian|melody|sound|synth|vinyl|record|track)\b/i, belief: 'a musical phrase keeps pulling me back to the keys', seasonLabel: 'deep music phase' },
  { id: 'craft',     re: /\b(sketch|canvas|paint|easel|draw|piece|brush|color|finish)\b/i, belief: 'still circling an unfinished visual piece in my head', seasonLabel: 'visual studio phase' },
  { id: 'work',      re: /\b(graph|infinite|desk|node|build|work|deadline|upkeep|ship)\b/i, belief: 'trying to earn my evenings with clean stretches at the desk', seasonLabel: 'focused building phase' },
  { id: 'city',      re: /\b(city|street|lane|chai|shop|voices|footsteps|people|faces|noise)\b/i, belief: 'missing street noise and passing faces lately', seasonLabel: 'social city phase' },
  { id: 'curiosity', re: /(\?|\b(wonder|curious|what if|maybe|weird|explore|detour|random|try)\b)/i, belief: 'restless to break routine and try something off-script', seasonLabel: 'restless exploration phase' },
  { id: 'rest',      re: /\b(tea|quiet|slow|tired|sleep|rest|settle|exhale|rain|warm)\b/i, belief: 'protecting a slower, quieter pace when things get loud', seasonLabel: 'quiet inward phase' },
];

const ACT_TO_AXIS = {
  nature_escape: 'escape',
  keys: 'music', guitar: 'music', records: 'music',
  art_sketch: 'craft', art_refine: 'craft', art_render: 'craft', art_review: 'craft',
  work: 'work', work_through: 'work',
  city_visit: 'city', phone_call: 'city', greet_visitor: 'city',
  roam: 'curiosity', gallery_view: 'curiosity',
  tea: 'rest', read: 'rest', bench: 'rest', tv: 'rest',
};

const INTENT_MAP = [
  { act: 'keys',          re: /\b(keys|piano|chord|melody)\b/i },
  { act: 'guitar',        re: /\b(guitar|strings|strum)\b/i },
  { act: 'art_sketch',    re: /\b(sketch|canvas|easel|draw|paint)\b/i },
  { act: 'work',          re: /\b(desk|graph|node|work|build)\b/i },
  { act: 'tea',           re: /\b(tea|kettle|chai)\b/i },
  { act: 'nature_escape', re: /\b(outside|horizon|open air|nature|walk)\b/i },
  { act: 'city_visit',    re: /\b(city|street|lane|record shop|people|faces)\b/i },
  { act: 'records',       re: /\b(vinyl|record|sleeve)\b/i },
];

export function makeSelfModel() {
  let recentVoice = [];
  const motifs = { escape: 0, music: 0, craft: 0, work: 0, city: 0, curiosity: 0, rest: 0 };
  const seasons = { escape: 0, music: 0, craft: 0, work: 0, city: 0, curiosity: 0, rest: 0 };
  let openThread = null;      // { text, tMin, actHint }
  let pendingBias = null;     // { act, strength, tMin }
  let sleepResidue = null;    // { act, zone, valence, tMin }
  let lastIngestT = -1;
  let lastActT = -1;

  function decayFast(dtMin) {
    const k = Math.exp(-Math.max(0, dtMin) / 720); // ~12h half-life
    for (const id in motifs) motifs[id] = +(motifs[id] * k).toFixed(4);
  }

  function decaySlow(dtMin) {
    const k = Math.exp(-Math.max(0, dtMin) / 14400); // ~10-day half-life (multi-week creative seasons)
    for (const id in seasons) seasons[id] = +(seasons[id] * k).toFixed(4);
  }

  // Slow identity drift from lived actions (called on every completed act in core.js)
  function observeAct(act, tMin = 0, reward = 0) {
    if (lastActT >= 0 && tMin > lastActT) decaySlow(tMin - lastActT);
    lastActT = tMin;
    const axis = ACT_TO_AXIS[act];
    if (!axis) return;
    const weight = 0.08 + Math.max(0, reward) * 0.06;
    seasons[axis] = +Math.min(6, (seasons[axis] || 0) + weight).toFixed(4);
  }

  // Overnight hippocampal replay leaves subtle waking residue (no scripted dream stories)
  function absorbSleepReplay(replay, tMin = 0) {
    const top = replay?.replayed?.[0];
    if (!top || !top.act || top.act === 'sleep' || top.act === 'loo') return null;
    sleepResidue = { act: top.act, zone: top.zone, valence: top.valence, tMin: Math.round(tMin) };
    const axis = ACT_TO_AXIS[top.act];
    if (axis) motifs[axis] = +Math.min(5, (motifs[axis] || 0) + 0.55).toFixed(4);
    if (top.valence >= 0.45) {
      pendingBias = { act: top.act, strength: 0.20, tMin: Math.round(tMin) };
    }
    return sleepResidue;
  }

  function ingestThought(text, { source = 'curiosity', act = 'idle', tMin = 0 } = {}) {
    if (!text || typeof text !== 'string') return null;
    const clean = text.trim().slice(0, 140);
    if (!clean) return null;
    if (recentVoice.length && recentVoice[recentVoice.length - 1].text === clean) return null;

    if (lastIngestT >= 0 && tMin > lastIngestT) decayFast(tMin - lastIngestT);
    lastIngestT = tMin;

    recentVoice.push({ t: Math.round(tMin), text: clean, source });
    if (recentVoice.length > 8) recentVoice.shift();

    const matched = [];
    for (const rule of MOTIF_RULES) {
      if (rule.re.test(clean)) {
        motifs[rule.id] = +Math.min(5, (motifs[rule.id] || 0) + 0.65).toFixed(4);
        seasons[rule.id] = +Math.min(6, (seasons[rule.id] || 0) + 0.06).toFixed(4);
        matched.push(rule.id);
      }
    }

    let actHint = null;
    for (const im of INTENT_MAP) {
      if (im.act !== act && im.re.test(clean)) { actHint = im.act; break; }
    }
    const isQuestion = clean.includes('?');
    const isForward = /\b(then|next|later|maybe|should|want to|need to|gonna|still)\b/i.test(clean);
    if (isQuestion || (isForward && actHint)) {
      openThread = { text: clean, tMin: Math.round(tMin), actHint };
    } else if (openThread && tMin - openThread.tMin > 90) {
      openThread = null;
    }

    const neuroDelta = {};
    if (isQuestion || matched.includes('curiosity')) {
      neuroDelta.DA = 0.016;
      neuroDelta.NE = 0.012;
    }
    if (matched.includes('rest')) {
      neuroDelta.HT = 0.015;
      neuroDelta.CORT = -0.012;
    }
    if (matched.includes('escape') || matched.includes('city')) {
      neuroDelta.NE = (neuroDelta.NE || 0) + 0.010;
    }

    if (actHint) {
      pendingBias = { act: actHint, strength: 0.22, tMin: Math.round(tMin) };
    }

    return {
      matched,
      actHint,
      isQuestion,
      neuroDelta,
      sticky: isQuestion || matched.length >= 2,
    };
  }

  // Returns subtle introspective bias + gentle season satiation pivot (if one phase dominates too long)
  function actBias(tMin = 0) {
    const out = {};
    if (pendingBias) {
      const age = Math.max(0, tMin - pendingBias.tMin);
      if (age > 45) pendingBias = null;
      else out[pendingBias.act] = +clamp(pendingBias.strength * Math.exp(-age / 25), 0, 0.25).toFixed(4);
    }
    // Natural season satiation: if one slow season > 3.6, slightly dampen it so he pivots to a fresh season
    let topAxis = null, topVal = 0;
    for (const [k, v] of Object.entries(seasons)) if (v > topVal) { topVal = v; topAxis = k; }
    if (topAxis && topVal > 3.6) {
      const fatigue = -clamp((topVal - 3.6) * 0.08, 0, 0.18);
      for (const [act, ax] of Object.entries(ACT_TO_AXIS)) {
        if (ax === topAxis) out[act] = +((out[act] || 0) + fatigue).toFixed(4);
      }
    }
    return Object.keys(out).length ? out : null;
  }

  function currentSeason() {
    let best = null, bestV = 0.6;
    for (const r of MOTIF_RULES) {
      if ((seasons[r.id] || 0) > bestV) { bestV = seasons[r.id]; best = r.seasonLabel; }
    }
    return best;
  }

  function beliefs(maxN = 2) {
    return MOTIF_RULES
      .map(r => ({ id: r.id, score: motifs[r.id] || 0, belief: r.belief }))
      .filter(x => x.score >= 0.45)
      .sort((a, b) => b.score - a.score)
      .slice(0, maxN)
      .map(x => x.belief);
  }

  function summary(tMin = 0) {
    const activeThread = openThread && (tMin - openThread.tMin <= 90) ? openThread.text : null;
    const residue = sleepResidue && (tMin - sleepResidue.tMin <= 180)
      ? `woke up still thinking about ${sleepResidue.act.replace(/_/g, ' ')} in ${sleepResidue.zone}`
      : null;
    return {
      beliefs: beliefs(2),
      season: currentSeason(),
      openThread: activeThread || residue,
      recentVoice: recentVoice.slice(-4).map(v => v.text),
      motifs: { ...motifs },
      seasons: { ...seasons },
    };
  }

  return {
    observeAct,
    absorbSleepReplay,
    ingestThought,
    actBias,
    beliefs,
    currentSeason,
    summary,
    get recentVoice() { return recentVoice; },
    get openThread() { return openThread; },
    snapshot: () => ({
      recentVoice: recentVoice.slice(-8),
      motifs: { ...motifs },
      seasons: { ...seasons },
      openThread: openThread ? { ...openThread } : null,
      pendingBias: pendingBias ? { ...pendingBias } : null,
      sleepResidue: sleepResidue ? { ...sleepResidue } : null,
      lastIngestT,
      lastActT,
    }),
    restore(s) {
      if (!s) return;
      recentVoice = Array.isArray(s.recentVoice) ? s.recentVoice.slice(-8) : [];
      if (s.motifs) Object.assign(motifs, s.motifs);
      if (s.seasons) Object.assign(seasons, s.seasons);
      openThread = s.openThread ? { ...s.openThread } : null;
      pendingBias = s.pendingBias ? { ...s.pendingBias } : null;
      sleepResidue = s.sleepResidue ? { ...s.sleepResidue } : null;
      lastIngestT = s.lastIngestT ?? -1;
      lastActT = s.lastActT ?? -1;
    },
  };
}
