// Global Workspace Theory (Baars / Dehaene) Thinking Loop:
// Specialized brain modules (Hypothalamus, Amygdala, Hippocampus, Prefrontal, Cortex/Curiosity)
// each bid with salience scores. The winning focus enters the Global Workspace and broadcasts to:
//   - the neural policy (action bias + salience features)
//   - live thought bubbles (grounded in actual memory, emotion, escape, or craft intent)
//   - spatial navigation & peaceful Nature World escape drive.
// Loop: Thinking (workspace) -> Action (brain) -> Memory (STM/LTM) -> Context -> Learning -> Thinking.
import { clamp } from './rng.js';

const THOUGHT_TEMPLATES = {
  hypothalamus: {
    energy:  'eyes are getting heavy — need proper rest soon.',
    hunger:  'stomach is reminding me to eat something real.',
    bladder: 'should head to the bathroom first.',
    hygiene: 'a wash or shower would reset my head.',
    social:  'been quiet too long — maybe call someone or check on the snake.',
    fun:     'need a change of pace for a bit.',
    focus:   'head feels scattered — need a quiet pause.',
  },
  amygdala: {
    escape:  'walls feel too close — escaping to the endless nature world.',
    calm:    'breathing slower out here in the open air.',
    clutter: 'too cramped here, need open space.',
  },
  prefrontal: {
    work:    'still have desk work to finish today — earned rest feels better after.',
    art:     'the canvas is waiting — want to push this piece further.',
    intent:  'remembering what I promised myself to finish today.',
  },
  hippocampus: {
    warm:    act => `remembering how good ${act.replace(/_/g, ' ')} felt last time.`,
    caution: act => `last time ${act.replace(/_/g, ' ')} left me drained — pacing myself.`,
  },
  curiosity: {
    explore: 'curious what is beyond the next corner — time to wander.',
    nature:  'wondering how far the horizon stretches out in the nature world.',
    spark:   'routine feels too neat right now — want to break it with something creative.',
    detour:  'sudden pull to go off-script and see what happens.',
  },
};

const CREATIVE_SPARK_ACTS = ['roam', 'art_sketch', 'keys', 'guitar', 'city_visit', 'gallery_view', 'records'];

export function makeWorkspace() {
  let last = null;
  let history = [];
  const refractory = { hypothalamus: 0, amygdala: 0, prefrontal: 0, hippocampus: 0, curiosity: 0 };

  // Run one Global Workspace competition step ("Thinking") before action selection
  function think({ motives, affect, neuro, spatial, workOwed, artActive, intents, recall, tMin, inNature, flow = 0 }) {
    for (const k in refractory) refractory[k] *= 0.80; // decay adaptation so modules take turns naturally
    const proposals = [];

    // 1. Hypothalamus: bodily urgency bid (deep creative/work flow gates non-critical hunger/fatigue)
    let worstM = 'energy', worstVal = 1;
    for (const [k, v] of Object.entries(motives || {})) {
      if (v < worstVal) { worstVal = v; worstM = k; }
    }
    const flowGate = worstVal < 0.18 ? 1.0 : (1 - 0.35 * clamp(flow, 0, 1));
    const hypoSalience = clamp(((1 - worstVal) ** 1.7) * 1.35 * flowGate, 0, 1.2);
    const hypoActMap = { energy: 'sleep', hunger: 'eat', bladder: 'loo', hygiene: 'shower', social: 'phone_call', fun: 'keys', focus: 'bench' };
    proposals.push({
      module: 'hypothalamus',
      salience: +hypoSalience.toFixed(3),
      focus: worstM,
      biasAct: hypoActMap[worstM] || null,
      biasStrength: clamp(hypoSalience * 0.45, 0, 0.5),
      thought: THOUGHT_TEMPLATES.hypothalamus[worstM] || '',
    });

    // 2. Amygdala / Insula: emotional threat, overwhelm, and Nature Escape bid
    const stress = affect?.stress ?? 0.2;
    const valence = affect?.valence ?? 0.6;
    const cort = neuro?.CORT ?? 0.25;
    const clutter = spatial?.clutter ?? 0.2;
    const escapeUrgency = clamp(stress * 0.95 + Math.max(0, 0.45 - valence) * 0.9 + Math.max(0, cort - 0.4) * 0.7 + clutter * 0.25, 0, 1.3);
    proposals.push({
      module: 'amygdala',
      salience: +escapeUrgency.toFixed(3),
      focus: inNature ? 'calm' : (escapeUrgency > 0.52 ? 'escape' : 'clutter'),
      biasAct: inNature ? 'roam' : (escapeUrgency > 0.52 ? 'nature_escape' : null),
      biasStrength: clamp(escapeUrgency * 0.55, 0, 0.6),
      thought: inNature ? THOUGHT_TEMPLATES.amygdala.calm : THOUGHT_TEMPLATES.amygdala.escape,
    });

    // 3. Prefrontal Cortex: long-horizon mastery (work, art, day intentions)
    const hour = (((tMin ?? 0) % 1440) + 1440) % 1440 / 60;
    const workDay = hour >= 9 && hour < 18.5;
    const pfcWork = workDay ? clamp((workOwed ?? 0) * 0.92 * (motives?.energy ?? 0.6), 0, 1.1) : 0;
    const pfcArt = artActive ? 0.58 : 0;
    const pfcIntent = (intents?.length || 0) > 0 ? 0.50 : 0;
    const pfcSalience = Math.max(pfcWork, pfcArt, pfcIntent);
    const pfcFocus = pfcWork >= pfcArt && pfcWork >= pfcIntent ? 'work' : (pfcArt >= pfcIntent ? 'art' : 'intent');
    proposals.push({
      module: 'prefrontal',
      salience: +pfcSalience.toFixed(3),
      focus: pfcFocus,
      biasAct: pfcFocus === 'work' ? 'work' : (pfcFocus === 'art' ? 'art_refine' : null),
      biasStrength: clamp(pfcSalience * 0.42, 0, 0.48),
      thought: THOUGHT_TEMPLATES.prefrontal[pfcFocus],
    });

    // 4. Hippocampus: sticky episodic memory recall bid (balanced so PFC, Amygdala, Hypothalamus & Curiosity share awareness)
    const topMem = recall?.top || null;
    const hippoSalience = topMem ? clamp(topMem.match * topMem.stickiness * 0.56, 0, 0.92) : 0;
    const warm = topMem && (topMem.valence >= 0.55 || topMem.reward > 0.15);
    proposals.push({
      module: 'hippocampus',
      salience: +hippoSalience.toFixed(3),
      focus: topMem ? topMem.act : 'none',
      biasAct: topMem && warm ? topMem.act : null,
      biasStrength: topMem ? clamp((warm ? 0.32 : -0.22) * topMem.match, -0.3, 0.35) : 0,
      thought: topMem ? (warm ? THOUGHT_TEMPLATES.hippocampus.warm(topMem.act) : THOUGHT_TEMPLATES.hippocampus.caution(topMem.act)) : '',
    });

    // 5. Cortex / Curiosity & Creative Chaos: exploration, novelty hunger, and routine-breaking spark
    const visited = spatial?.visitedFraction ?? 0.2;
    const localNovelty = spatial?.localNovelty ?? 0.3;
    const da = neuro?.DA ?? 0.5;
    const energyNow = motives?.energy ?? 0.6;
    const funNow = motives?.fun ?? 0.6;
    const routineStale = clamp((1 - localNovelty) * 0.34 + (1 - funNow) * 0.32, 0, 0.70);
    const creativeSpark = clamp((energyNow - 0.38) * 0.48 + (da - 0.45) * 0.42 - Math.max(0, stress - 0.42) * 0.65, 0, 0.60);
    const curiositySalience = clamp((1 - visited) * 0.28 * energyNow + routineStale * 0.42 + creativeSpark * 0.36, 0, 0.92);
    const chaosDrive = clamp(curiositySalience * 0.65 + creativeSpark * 0.45 - stress * 0.55 - Math.max(0, 0.42 - energyNow) * 0.65, 0, 1);
    const sparkIdx = Math.abs(Math.floor((tMin ?? 0) / 17) + Math.round(visited * 100)) % CREATIVE_SPARK_ACTS.length;
    const sparkAct = inNature ? 'roam' : CREATIVE_SPARK_ACTS[sparkIdx];
    const curFocus = inNature ? 'nature' : (creativeSpark > 0.32 ? 'spark' : (routineStale > 0.45 ? 'detour' : 'explore'));
    proposals.push({
      module: 'curiosity',
      salience: +curiositySalience.toFixed(3),
      focus: curFocus,
      biasAct: sparkAct,
      biasStrength: clamp(curiositySalience * 0.38, 0, 0.42),
      thought: THOUGHT_TEMPLATES.curiosity[curFocus] || THOUGHT_TEMPLATES.curiosity.explore,
    });

    // Global Workspace competition with refractory adaptation (prevents single-module lock-in)
    for (const p of proposals) p.effSalience = p.salience - (refractory[p.module] || 0) * 0.22;
    proposals.sort((a, b) => b.effSalience - a.effSalience);
    const winner = proposals[0];
    refractory[winner.module] = Math.min(1.5, (refractory[winner.module] || 0) + 0.30);
    const broadcast = {
      t: Math.round(tMin ?? 0),
      module: winner.module,
      focus: winner.focus,
      salience: winner.salience,
      biasAct: winner.biasAct,
      biasStrength: winner.biasStrength,
      thought: winner.thought,
      escapeDrive: +escapeUrgency.toFixed(3),
      chaosDrive: +chaosDrive.toFixed(3),
      salienceVec: [
        hypoSalience,
        escapeUrgency,
        pfcSalience,
        hippoSalience,
        curiositySalience,
      ].map(v => +clamp(v, 0, 1).toFixed(3)),
    };

    last = broadcast;
    history.push({ t: broadcast.t, module: broadcast.module, focus: broadcast.focus, salience: broadcast.salience });
    if (history.length > 60) history.shift();
    return broadcast;
  }

  return {
    think,
    get last() { return last; },
    get history() { return history; },
    snapshot: () => ({ last, history: history.slice(-20), refractory: { ...refractory } }),
    restore(s) {
      if (!s) return;
      last = s.last || null;
      history = Array.isArray(s.history) ? s.history.slice(-20) : [];
      if (s.refractory) Object.assign(refractory, s.refractory);
    },
  };
}
