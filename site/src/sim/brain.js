// Prefrontal GRU + Dual-Horizon Actor-Critic Neural Brain for n1m21n.
// Architecture (Computational Neuroscience inspired):
//   Observation (78 normalized features):
//     - 7 motives + 7 quadratic urgencies (14)
//     - 5 affect dimensions (5)
//     - 6 neuromodulators (6)
//     - 7 ledger memory traces (7)
//     - 9 circadian & cognitive features incl. sleepMinToday, workOwed (9)
//     - 11 world fluents (11)
//     - 10 spatial awareness features (10)
//     - 4 reward & action feedback features (4)
//     - 5 Hippocampal episodic memory context features (5)
//     - 5 Global Workspace salience broadcast features (5)
//     - 2 Nature World & Executive Arbitration features: inNature, omegaPFC (2)
//   Prefrontal Working Memory (GRU): h_t = GRU(obs_t, h_{t-1}) in R^32
//   Actor (Basal Ganglia Policy):    concat(obs_t, h_t) -> Linear(64, tanh) -> Linear(48, tanh) -> Logits(47)
//   Dual-Horizon Critic (McClure beta-delta):
//     - Short-Horizon Critic (gamma_s = 0.70): concat(obs_t, h_t) -> Linear(32, tanh) -> V_short(1)
//     - Long-Horizon Critic  (gamma_l = 0.97): concat(obs_t, h_t) -> Linear(32, tanh) -> V_long(1)
import { ACTIVITIES } from './data/activities.gen.js';
import { BRAIN_WEIGHTS } from './data/brain_weights.gen.js';
import { executiveWeight } from './reward.js';
import { clamp } from './rng.js';

export const BRAIN_ACTIONS = [...Object.keys(ACTIVITIES).filter(k => !ACTIVITIES[k].requires?.includes('open')), 'nature_escape', 'city_visit'];
export const ACTION_TO_IDX = Object.fromEntries(BRAIN_ACTIONS.map((a, i) => [a, i]));
export const MOTIVE_ORDER = ['energy', 'hunger', 'fun', 'focus', 'hygiene', 'bladder', 'social'];
export const NEURO_ORDER = ['DA', 'HT', 'NE', 'CORT', 'OXY', 'SLP'];
export const TRACE_ORDER = ['frustration', 'pride', 'fatigueDebt', 'loneliness', 'boredom', 'curiosity', 'comfort'];
export const FLUENT_ORDER = ['teeth', 'face', 'dressed', 'ingredients', 'food', 'dishes', 'voided', 'caffeine', 'inspired', 'news', 'paint'];

export const OBS_DIM =
  MOTIVE_ORDER.length * 2 + // 14
  5 +                       // affect
  NEURO_ORDER.length +      // 6
  TRACE_ORDER.length +      // 7
  9 +                       // circadian & cognitive
  FLUENT_ORDER.length +     // 11
  10 +                      // spatial awareness
  4 +                       // reward & action feedback
  5 +                       // hippocampal memory context
  5 +                       // global workspace salience
  2 +                       // inNature, omegaPFC
  4 +                       // societal construct (era): sustenance, pressure, natureUtility, socialNorm
  4;                        // weather & calendar exteroception: isRain, isClear, isWeekend, temp
// Total OBS_DIM = 86

export const ARCH = {
  obsDim: OBS_DIM,
  gruDim: 32,
  actDim: BRAIN_ACTIONS.length,
  actorH1: 64,
  actorH2: 48,
  criticH: 32,
  gammaShort: 0.70,
  gammaLong: 0.97,
};

const sigmoid = x => 1 / (1 + Math.exp(-clamp(x, -15, 15)));

export function encodeObs(ctx) {
  const x = new Float32Array(OBS_DIM);
  let k = 0;

  const m = ctx.motives || {};
  for (const key of MOTIVE_ORDER) {
    const v = clamp(m[key] ?? 0.5, 0, 1);
    x[k++] = v * 2 - 1;
    x[k++] = (1 - v) * (1 - v) * 2 - 1;
  }

  const af = ctx.affect || {};
  x[k++] = clamp(af.valence ?? 0.5, 0, 1) * 2 - 1;
  x[k++] = clamp(af.arousal ?? 0.5, 0, 1) * 2 - 1;
  x[k++] = clamp(af.stress ?? 0.2, 0, 1) * 2 - 1;
  x[k++] = clamp(af.energy ?? 0.7, 0, 1) * 2 - 1;
  x[k++] = clamp(af.dominance ?? 0.5, 0, 1) * 2 - 1;

  const nv = ctx.neuro || {};
  for (const key of NEURO_ORDER) x[k++] = clamp(nv[key] ?? 0.5, 0, 1) * 2 - 1;

  const tr = ctx.traces || {};
  for (const key of TRACE_ORDER) x[k++] = clamp(tr[key] ?? 0, -1, 1);

  const hour = (((ctx.tMin ?? 0) % 1440) + 1440) % 1440 / 60;
  const ang = (hour / 24) * Math.PI * 2;
  x[k++] = Math.sin(ang);
  x[k++] = Math.cos(ang);
  x[k++] = (hour >= 22.5 || hour < 6.5) ? 1 : -1;
  x[k++] = clamp((ctx.sleepMinToday ?? 0) / 540, 0, 1.5) * 2 - 1;
  x[k++] = clamp(ctx.workOwed ?? 0, 0, 1) * 2 - 1;
  x[k++] = ctx.artActive ? 1 : -1;
  x[k++] = ctx.hasGoal ? 1 : -1;
  x[k++] = clamp((ctx.intentCount ?? 0) / 4, 0, 1) * 2 - 1;
  x[k++] = ctx.activeChain ? 1 : -1;

  const fl = ctx.fluents || {};
  for (const key of FLUENT_ORDER) x[k++] = clamp(fl[key] ?? 0, 0, 2) - 0.5;

  const sp = ctx.spatial || {};
  x[k++] = clamp(((sp.x ?? 0) - 10) / 30, -1, 1);
  x[k++] = clamp(((sp.z ?? 0) + 6) / 15, -1, 1);
  x[k++] = clamp(sp.openness ?? 0.6, 0, 1) * 2 - 1;
  x[k++] = clamp(sp.clutter ?? 0.2, 0, 1) * 2 - 1;
  x[k++] = clamp((sp.wallDistance ?? 1.5) / 3, 0, 1) * 2 - 1;
  x[k++] = clamp(sp.security ?? 0.4, 0, 1) * 2 - 1;
  x[k++] = clamp(sp.visitedFraction ?? 0, 0, 1) * 2 - 1;
  x[k++] = clamp(sp.localNovelty ?? 0, 0, 1) * 2 - 1;
  x[k++] = clamp((sp.zoneIdx ?? 0) / 5, 0, 1) * 2 - 1;
  x[k++] = clamp((sp.nearestObjectDist ?? 2) / 10, 0, 1) * 2 - 1;

  x[k++] = clamp((ctx.lastReward ?? 0) / 3, -1, 1);
  x[k++] = clamp((ctx.rollingReward ?? 0) / 3, -1, 1);
  x[k++] = clamp((ctx.lastRpe ?? 0) / 2, -1, 1);
  x[k++] = clamp((ctx.lastActHabit ?? 0) / 3, 0, 1) * 2 - 1;

  // Hippocampal memory context (5)
  const mem = ctx.memoryVec || [0, 0, 0, 0, 0];
  for (let i = 0; i < 5; i++) x[k++] = clamp(mem[i] ?? 0, -1, 1);

  // Global Workspace salience vector (5)
  const sal = ctx.salienceVec || [0, 0, 0, 0, 0];
  for (let i = 0; i < 5; i++) x[k++] = clamp(sal[i] ?? 0, 0, 1) * 2 - 1;

  // Nature escape & McClure executive arbitration (2)
  x[k++] = ctx.inNature ? 1 : -1;
  x[k++] = executiveWeight(m.energy ?? 0.6, af.stress ?? 0.2) * 2 - 1;

  // Societal Construct / Era context (4)
  const eraV = ctx.eraVec || [0.3, 0, -0.5, 0.2];
  for (let i = 0; i < 4; i++) x[k++] = clamp(eraV[i] ?? 0, -1, 1);

  // Weather & Calendar exteroception (4)
  const wxV = ctx.weatherVec || [-1, 1, -1, 0];
  for (let i = 0; i < 4; i++) x[k++] = clamp(wxV[i] ?? 0, -1, 1);

  return x;
}

function makeLayer(inDim, outDim, rng, gain = 1.0) {
  const scale = gain * Math.sqrt(2 / (inDim + outDim));
  const w = new Float32Array(outDim * inDim);
  const b = new Float32Array(outDim);
  for (let i = 0; i < w.length; i++) {
    const u1 = Math.max(1e-7, rng ? rng.next() : Math.random());
    const u2 = rng ? rng.next() : Math.random();
    w[i] = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2) * scale;
  }
  return { inDim, outDim, w, b };
}

function linearFwd(layer, inp, mode = 'tanh') {
  const { inDim, outDim, w, b } = layer;
  const out = new Float32Array(outDim);
  for (let o = 0; o < outDim; o++) {
    let s = b[o];
    const row = o * inDim;
    for (let i = 0; i < inDim; i++) s += w[row + i] * inp[i];
    out[o] = mode === 'tanh' ? Math.tanh(s) : mode === 'sigmoid' ? sigmoid(s) : s;
  }
  return out;
}

function concat(a, b) {
  const out = new Float32Array(a.length + b.length);
  out.set(a, 0);
  out.set(b, a.length);
  return out;
}

function maskedSoftmax(logits, mask, temp = 1.0) {
  const n = logits.length;
  const probs = new Float32Array(n);
  let maxL = -Infinity;
  for (let i = 0; i < n; i++) {
    if (mask && !mask[i]) continue;
    const v = logits[i] / temp;
    if (v > maxL) maxL = v;
  }
  if (!Number.isFinite(maxL)) {
    let cnt = 0;
    for (let i = 0; i < n; i++) if (!mask || mask[i]) cnt++;
    const p = 1 / (cnt || n);
    for (let i = 0; i < n; i++) probs[i] = (!mask || mask[i]) ? p : 0;
    return probs;
  }
  let sum = 0;
  for (let i = 0; i < n; i++) {
    if (mask && !mask[i]) { probs[i] = 0; continue; }
    const e = Math.exp(clamp((logits[i] / temp) - maxL, -30, 0));
    probs[i] = e;
    sum += e;
  }
  const inv = 1 / (sum || 1);
  for (let i = 0; i < n; i++) probs[i] *= inv;
  return probs;
}

export function makeBrain({ rng = null, weights = BRAIN_WEIGHTS, temp = 1.0 } = {}) {
  const inGru = ARCH.obsDim + ARCH.gruDim; // 110
  // Prefrontal GRU working-memory cell
  const gZ = makeLayer(inGru, ARCH.gruDim, rng, 0.8);
  const gR = makeLayer(inGru, ARCH.gruDim, rng, 0.8);
  const gH = makeLayer(inGru, ARCH.gruDim, rng, 0.8);

  // Actor (Basal Ganglia Policy)
  const a1 = makeLayer(inGru, ARCH.actorH1, rng, 1.0);
  const a2 = makeLayer(ARCH.actorH1, ARCH.actorH2, rng, 1.0);
  const aOut = makeLayer(ARCH.actorH2, ARCH.actDim, rng, 0.05);

  // Short-Horizon Critic (Hedonic / Homeostatic)
  const cs1 = makeLayer(inGru, ARCH.criticH, rng, 1.0);
  const csOut = makeLayer(ARCH.criticH, 1, rng, 0.5);

  // Long-Horizon Critic (Mastery / Circadian / Peace)
  const cl1 = makeLayer(inGru, ARCH.criticH, rng, 1.0);
  const clOut = makeLayer(ARCH.criticH, 1, rng, 0.5);

  const layers = [gZ, gR, gH, a1, a2, aOut, cs1, csOut, cl1, clOut];
  let hState = new Float32Array(ARCH.gruDim);
  let plasticPref = new Float32Array(ARCH.actDim); // live online RPE plasticity (lets lived experience reshape policy)
  let trained = false;
  let meta = { episodes: 0, steps: 0, meanReturn: 0 };

  function loadWeights(obj) {
    if (!obj || !obj.layers || obj.layers.length !== layers.length) return false;
    if (obj.arch && (obj.arch.obsDim !== ARCH.obsDim || obj.arch.actDim !== ARCH.actDim || obj.arch.gruDim !== ARCH.gruDim)) return false;
    for (let l = 0; l < layers.length; l++) {
      const src = obj.layers[l], dst = layers[l];
      if (!src || src.w.length !== dst.w.length || src.b.length !== dst.b.length) return false;
      dst.w.set(src.w);
      dst.b.set(src.b);
    }
    trained = true;
    meta = obj.meta || meta;
    return true;
  }

  if (weights) loadWeights(weights);

  function exportWeights(extraMeta = {}) {
    const round = arr => Array.from(arr, v => Math.round(v * 1e4) / 1e4);
    return {
      v: 2,
      arch: { ...ARCH },
      actions: [...BRAIN_ACTIONS],
      meta: { ...meta, ...extraMeta },
      layers: layers.map(L => ({ w: round(L.w), b: round(L.b) })),
    };
  }

  // Forward pass through Prefrontal GRU + Actor + Dual-Horizon Critics
  function forward(obs, hPrev = hState) {
    const xh = concat(obs, hPrev);
    const z = linearFwd(gZ, xh, 'sigmoid');
    const r = linearFwd(gR, xh, 'sigmoid');
    const rh = new Float32Array(ARCH.gruDim);
    for (let i = 0; i < ARCH.gruDim; i++) rh[i] = r[i] * hPrev[i];
    const xrh = concat(obs, rh);
    const cand = linearFwd(gH, xrh, 'tanh');
    const hNew = new Float32Array(ARCH.gruDim);
    for (let i = 0; i < ARCH.gruDim; i++) hNew[i] = (1 - z[i]) * hPrev[i] + z[i] * cand[i];

    const feat = concat(obs, hNew);
    const hA1 = linearFwd(a1, feat, 'tanh');
    const hA2 = linearFwd(a2, hA1, 'tanh');
    const logits = linearFwd(aOut, hA2, 'linear');

    const hCs = linearFwd(cs1, feat, 'tanh');
    const vShort = linearFwd(csOut, hCs, 'linear')[0];

    const hCl = linearFwd(cl1, feat, 'tanh');
    const vLong = linearFwd(clOut, hCl, 'linear')[0];

    return { logits, vShort, vLong, value: 0.5 * (vShort + vLong), hNew, xh, xrh, z, r, cand, feat, hA1, hA2, hCs, hCl };
  }

  function evaluate(obs, mask, { temperature = temp, priorWeights = null, neuralShare = 0.88, extraBias = null, commitH = false } = {}) {
    const hPrev = new Float32Array(hState);
    const f = forward(obs, hPrev);
    if (commitH) hState.set(f.hNew);

    const logits = new Float32Array(f.logits.length);
    if (priorWeights && neuralShare < 1.0) {
      let maxP = 1e-6;
      for (let i = 0; i < BRAIN_ACTIONS.length; i++) {
        const pw = priorWeights[BRAIN_ACTIONS[i]] || 0;
        if (pw > maxP) maxP = pw;
      }
      const pShare = 1 - neuralShare;
      for (let i = 0; i < BRAIN_ACTIONS.length; i++) {
        const pw = Math.max(1e-6, (priorWeights[BRAIN_ACTIONS[i]] || 0) / maxP);
        logits[i] = neuralShare * f.logits[i] + pShare * Math.log(pw);
      }
    } else {
      logits.set(f.logits);
    }
    // Global Workspace, Hippocampal memory & live online plasticity preference
    for (let i = 0; i < logits.length; i++) logits[i] += plasticPref[i];
    if (extraBias) {
      for (const [actName, b] of Object.entries(extraBias)) {
        const idx = ACTION_TO_IDX[actName];
        if (idx != null && Number.isFinite(b)) logits[idx] += clamp(b, -1.2, 1.2);
      }
    }
    const probs = maskedSoftmax(logits, mask, temperature);
    let entropy = 0;
    for (let i = 0; i < probs.length; i++) if (probs[i] > 1e-8) entropy -= probs[i] * Math.log(probs[i]);
    return { probs, logits, vShort: f.vShort, vLong: f.vLong, value: f.value, entropy, hPrev, hNew: f.hNew, cache: f };
  }

  function selectAction(obs, mask, sampleRng = rng, opts = {}) {
    const ev = evaluate(obs, mask, { ...opts, commitH: true });
    const { probs, vShort, vLong, value, entropy, hPrev } = ev;
    const u = sampleRng ? sampleRng.next() : Math.random();
    let acc = 0, actIdx = -1;
    for (let i = 0; i < probs.length; i++) {
      if (probs[i] <= 0) continue;
      acc += probs[i];
      if (u <= acc) { actIdx = i; break; }
    }
    if (actIdx < 0) {
      let best = -1, bp = -1;
      for (let i = 0; i < probs.length; i++) if (probs[i] > bp) { bp = probs[i]; best = i; }
      actIdx = best >= 0 ? best : 0;
    }
    const prob = Math.max(1e-8, probs[actIdx]);
    const topActs = Array.from(probs, (p, i) => [BRAIN_ACTIONS[i], +p.toFixed(3)])
      .filter(([, p]) => p > 0.01)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);

    return {
      act: BRAIN_ACTIONS[actIdx],
      actIdx,
      prob,
      logProb: Math.log(prob),
      vShort,
      vLong,
      value,
      entropy,
      hPrev,
      topActs,
    };
  }

  // Dual-Horizon TD RPE with McClure executive arbitration omega_PFC
  function computeRPE(rewardObj, vShortPrev, vLongPrev, nextObs, omegaPFC = 0.5, done = false) {
    const fNext = done ? { vShort: 0, vLong: 0 } : forward(nextObs, hState);
    const rS = typeof rewardObj === 'number' ? rewardObj : (rewardObj.short ?? rewardObj.total ?? 0);
    const rL = typeof rewardObj === 'number' ? rewardObj : (rewardObj.long ?? rewardObj.total ?? 0);
    const rpeShort = rS + ARCH.gammaShort * fNext.vShort - vShortPrev;
    const rpeLong = rL + ARCH.gammaLong * fNext.vLong - vLongPrev;
    const rpe = (1 - omegaPFC) * rpeShort + omegaPFC * rpeLong;
    return { rpe, rpeShort, rpeLong, vShortNext: fNext.vShort, vLongNext: fNext.vLong };
  }

  // ---- Adam Optimizer + 1-step Recurrent PPO Backpropagation ----
  let adamT = 0;
  const adam = layers.map(L => ({
    mw: new Float32Array(L.w.length), vw: new Float32Array(L.w.length),
    mb: new Float32Array(L.b.length), vb: new Float32Array(L.b.length),
    gw: new Float32Array(L.w.length), gb: new Float32Array(L.b.length),
  }));

  function zeroGrad() {
    for (const a of adam) { a.gw.fill(0); a.gb.fill(0); }
  }

  function linearBwd(layer, st, inp, out, dOut, mode = 'tanh') {
    const { inDim, outDim, w } = layer;
    const dInp = new Float32Array(inDim);
    for (let o = 0; o < outDim; o++) {
      const dz = mode === 'tanh' ? dOut[o] * (1 - out[o] * out[o])
               : mode === 'sigmoid' ? dOut[o] * out[o] * (1 - out[o])
               : dOut[o];
      st.gb[o] += dz;
      const row = o * inDim;
      for (let i = 0; i < inDim; i++) {
        st.gw[row + i] += dz * inp[i];
        dInp[i] += w[row + i] * dz;
      }
    }
    return dInp;
  }

  function adamStep(lr = 3e-4, batchSize = 1, maxGradNorm = 0.5, weightDecay = 1e-4) {
    adamT++;
    const invB = 1 / Math.max(1, batchSize);
    let norm2 = 0;
    for (const a of adam) {
      for (let i = 0; i < a.gw.length; i++) { const g = a.gw[i] * invB; norm2 += g * g; }
      for (let i = 0; i < a.gb.length; i++) { const g = a.gb[i] * invB; norm2 += g * g; }
    }
    const norm = Math.sqrt(norm2);
    const clip = norm > maxGradNorm ? maxGradNorm / norm : 1.0;
    const b1 = 0.9, b2 = 0.999, eps = 1e-8;
    const bc1 = 1 - b1 ** adamT, bc2 = 1 - b2 ** adamT;

    for (let l = 0; l < layers.length; l++) {
      const L = layers[l], st = adam[l];
      for (let i = 0; i < L.w.length; i++) {
        const g = st.gw[i] * invB * clip + weightDecay * L.w[i];
        st.mw[i] = b1 * st.mw[i] + (1 - b1) * g;
        st.vw[i] = b2 * st.vw[i] + (1 - b2) * g * g;
        L.w[i] -= lr * (st.mw[i] / bc1) / (Math.sqrt(st.vw[i] / bc2) + eps);
      }
      for (let i = 0; i < L.b.length; i++) {
        const g = st.gb[i] * invB * clip;
        st.mb[i] = b1 * st.mb[i] + (1 - b1) * g;
        st.vb[i] = b2 * st.vb[i] + (1 - b2) * g * g;
        L.b[i] -= lr * (st.mb[i] / bc1) / (Math.sqrt(st.vb[i] / bc2) + eps);
      }
    }
    return norm;
  }

  // Dual-Horizon Recurrent PPO minibatch step
  // tr: { obs, hPrev, mask, actIdx, oldLogProb, adv, retShort, retLong }
  function ppoStep(batch, { lr = 3e-4, clipEps = 0.2, vfCoef = 0.5, entCoef = 0.02, maxGradNorm = 0.5 } = {}) {
    zeroGrad();
    let piLossSum = 0, vLossSum = 0, entSum = 0;

    for (const tr of batch) {
      const hPrev = tr.hPrev || new Float32Array(ARCH.gruDim);
      const f = forward(tr.obs, hPrev);
      const probs = maskedSoftmax(f.logits, tr.mask, 1.0);
      const pAct = Math.max(1e-8, probs[tr.actIdx]);
      const logProb = Math.log(pAct);
      const ratio = Math.exp(clamp(logProb - tr.oldLogProb, -10, 10));
      const surr1 = ratio * tr.adv;
      const surr2 = clamp(ratio, 1 - clipEps, 1 + clipEps) * tr.adv;
      const clipped = (tr.adv >= 0 && ratio > 1 + clipEps) || (tr.adv < 0 && ratio < 1 - clipEps);
      piLossSum += -Math.min(surr1, surr2);

      let ent = 0;
      for (let i = 0; i < probs.length; i++) if (probs[i] > 1e-8) ent -= probs[i] * Math.log(probs[i]);
      entSum += ent;

      const dLogits = new Float32Array(probs.length);
      const pgScale = clipped ? 0 : -ratio * tr.adv;
      for (let i = 0; i < probs.length; i++) {
        if (tr.mask && !tr.mask[i]) continue;
        const p = probs[i];
        dLogits[i] = pgScale * ((i === tr.actIdx ? 1 : 0) - p) + (p > 1e-8 ? entCoef * p * (Math.log(p) + ent) : 0);
      }

      // Actor backprop -> dFeatA
      const dHA2 = linearBwd(aOut, adam[5], f.hA2, f.logits, dLogits, 'linear');
      const dHA1 = linearBwd(a2, adam[4], f.hA1, f.hA2, dHA2, 'tanh');
      const dFeatA = linearBwd(a1, adam[3], f.feat, f.hA1, dHA1, 'tanh');

      // Short-Horizon Critic backprop -> dFeatS
      const vErrS = f.vShort - tr.retShort;
      const dHCs = linearBwd(csOut, adam[7], f.hCs, [f.vShort], [vfCoef * vErrS], 'linear');
      const dFeatS = linearBwd(cs1, adam[6], f.feat, f.hCs, dHCs, 'tanh');

      // Long-Horizon Critic backprop -> dFeatL
      const vErrL = f.vLong - tr.retLong;
      const dHCl = linearBwd(clOut, adam[9], f.hCl, [f.vLong], [vfCoef * vErrL], 'linear');
      const dFeatL = linearBwd(cl1, adam[8], f.feat, f.hCl, dHCl, 'tanh');

      vLossSum += 0.5 * (vErrS * vErrS + vErrL * vErrL);

      // Sum gradients into GRU output hNew (tail slice of feat)
      const dHNew = new Float32Array(ARCH.gruDim);
      for (let i = 0; i < ARCH.gruDim; i++) {
        const idx = ARCH.obsDim + i;
        dHNew[i] = dFeatA[idx] + dFeatS[idx] + dFeatL[idx];
      }

      // Backprop through GRU gates: hNew = (1 - z) * hPrev + z * cand
      const dZ = new Float32Array(ARCH.gruDim);
      const dCand = new Float32Array(ARCH.gruDim);
      for (let i = 0; i < ARCH.gruDim; i++) {
        dZ[i] = dHNew[i] * (f.cand[i] - hPrev[i]);
        dCand[i] = dHNew[i] * f.z[i];
      }
      const dXrh = linearBwd(gH, adam[2], f.xrh, f.cand, dCand, 'tanh');
      const dR = new Float32Array(ARCH.gruDim);
      for (let i = 0; i < ARCH.gruDim; i++) dR[i] = dXrh[ARCH.obsDim + i] * hPrev[i];
      linearBwd(gR, adam[1], f.xh, f.r, dR, 'sigmoid');
      linearBwd(gZ, adam[0], f.xh, f.z, dZ, 'sigmoid');
    }

    const gradNorm = adamStep(lr, batch.length, maxGradNorm);
    const n = Math.max(1, batch.length);
    trained = true;
    return {
      piLoss: +(piLossSum / n).toFixed(4),
      vLoss: +(vLossSum / n).toFixed(4),
      entropy: +(entSum / n).toFixed(4),
      gradNorm: +gradNorm.toFixed(4),
    };
  }

  // Live online TD/Hebbian plasticity: lived RPE slowly reshapes action preferences over days/weeks
  function adapt(actOrIdx, rpe, lr = 0.032) {
    const idx = typeof actOrIdx === 'number' ? actOrIdx : ACTION_TO_IDX[actOrIdx];
    for (let i = 0; i < plasticPref.length; i++) plasticPref[i] *= 0.996;
    if (idx != null && idx >= 0 && idx < plasticPref.length && Number.isFinite(rpe)) {
      plasticPref[idx] = clamp(plasticPref[idx] + lr * clamp(rpe, -1.5, 1.5), -0.85, 0.85);
    }
  }

  return {
    get trained() { return trained; },
    get meta() { return meta; },
    get hidden() { return hState; },
    get plasticity() { return plasticPref; },
    resetHidden: () => { hState.fill(0); },
    resetPlasticity: () => { plasticPref.fill(0); },
    forward,
    evaluate,
    selectAction,
    computeRPE,
    adapt,
    ppoStep,
    loadWeights,
    exportWeights,
    snapshot: () => ({ h: Array.from(hState), p: Array.from(plasticPref) }),
    restore(s) {
      if (s?.h && s.h.length === ARCH.gruDim) hState.set(s.h);
      else hState.fill(0);
      if (s?.p && s.p.length === ARCH.actDim) plasticPref.set(s.p);
      else plasticPref.fill(0);
    },
  };
}
