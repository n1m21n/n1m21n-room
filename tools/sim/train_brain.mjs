// Dual-Horizon Recurrent GRU PPO + Dual-GAE Trainer (McClure beta-delta Executive Arbitration)
// Trains the Prefrontal GRU + Dual-Critic Actor-Critic brain directly inside SimCore
// with STM/LTM sticky memory, Global Workspace thinking, Endless Nature Escape, and Dual-Horizon rewards.
//
// Usage: node tools/sim/train_brain.mjs [--iters=70] [--episodes=6] [--days=3] [--bc=8]
import { writeFileSync } from 'node:fs';
import { makeSimCore } from '../../site/src/sim/core.js';
import { makeBrain, BRAIN_ACTIONS, ARCH } from '../../site/src/sim/brain.js';
import { makeRng, clamp } from '../../site/src/sim/rng.js';

const arg = (k, d) => {
  const a = process.argv.find(x => x.startsWith('--' + k + '='));
  return a ? +a.split('=')[1] : d;
};

const ITERS = arg('iters', 70);
const EPISODES_PER_ITER = arg('episodes', 6);
const DAYS_PER_EP = arg('days', 3);
const BC_EPOCHS = arg('bc', 8);
const GAMMA_S = ARCH.gammaShort;
const GAMMA_L = ARCH.gammaLong;
const GAE_LAMBDA = 0.92;
const PPO_EPOCHS = 4;
const BATCH_SIZE = 128;

const trainRng = makeRng(2026);
const brain = makeBrain({ rng: trainRng, weights: null });

function collectEpisode(seed, days, { teacher = false } = {}) {
  brain.resetHidden();
  const traj = [];
  const core = makeSimCore({
    seed,
    withGrid: true,
    brain,
    useBrain: !teacher,
    neuralShare: 1.0,
    onTransition: teacher ? null : tr => traj.push(tr),
  });

  if (teacher) {
    const endMin = core.time.tMin + days * 1440;
    let guard = 0;
    while (core.time.tMin < endMin && guard++ < 2000) {
      const obs = core.observe();
      const hPrev = new Float32Array(brain.hidden);
      const f = brain.forward(obs, hPrev);
      brain.hidden.set(f.hNew);
      const w = core.actWeights();
      const mask = core.actionMask(w);
      const act = core.pickAct();
      const actIdx = BRAIN_ACTIONS.indexOf(act);
      core.runAct(act);
      const r = core.reward.last || { total: 0, short: 0, long: 0 };
      if (actIdx >= 0 && mask[actIdx]) {
        traj.push({ obs, hPrev, mask, actIdx, rShort: r.short, rLong: r.long, reward: r.total });
      }
    }
  } else {
    core.advance(days * 1440);
  }

  const ds = core.days.slice(1);
  const meanV = ds.length ? ds.reduce((s, d) => s + d.v, 0) / ds.length : core.affect.valence;
  const meanS = ds.length ? ds.reduce((s, d) => s + d.s, 0) / ds.length : core.affect.stress;
  const sleepMin = ds.length ? ds.reduce((s, d) => s + (d.sleepMin || 0), 0) / ds.length : 0;
  const workMin = ds.length ? ds.reduce((s, d) => s + (d.actMin?.work || 0), 0) / ds.length : 0;
  const natureActs = ds.length ? ds.reduce((s, d) => s + (d.acts?.nature_escape || 0), 0) / ds.length : 0;
  const epReturn = traj.reduce((s, t) => s + t.reward, 0);
  const visited = core.spatial.sense().visitedFraction;
  const uniqueActs = new Set(traj.map(t => t.actIdx)).size;
  return { traj, epReturn, meanV, meanS, sleepMin, workMin, natureActs, visited, uniqueActs, ltm: core.memory.ltm.length, steps: traj.length };
}

// Dual-Horizon GAE: computes separate short-horizon and long-horizon advantages & returns,
// arbitrated per step by McClure's executive weight omega_PFC!
function computeDualGAE(traj) {
  const n = traj.length;
  const adv = new Float32Array(n);
  const retShort = new Float32Array(n);
  const retLong = new Float32Array(n);
  let gaeS = 0, gaeL = 0;

  for (let i = n - 1; i >= 0; i--) {
    const tr = traj[i];
    let nextVS = 0, nextVL = 0;
    if (i + 1 < n) {
      nextVS = traj[i + 1].vShort;
      nextVL = traj[i + 1].vLong;
    } else {
      const f = brain.forward(tr.nextObs, tr.hPrev);
      nextVS = f.vShort;
      nextVL = f.vLong;
    }
    const deltaS = tr.rShort + GAMMA_S * nextVS - tr.vShort;
    const deltaL = tr.rLong + GAMMA_L * nextVL - tr.vLong;
    gaeS = deltaS + GAMMA_S * GAE_LAMBDA * gaeS;
    gaeL = deltaL + GAMMA_L * GAE_LAMBDA * gaeL;
    retShort[i] = gaeS + tr.vShort;
    retLong[i] = gaeL + tr.vLong;
    const w = tr.omegaPFC ?? 0.5;
    adv[i] = (1 - w) * gaeS + w * gaeL;
  }
  return { adv, retShort, retLong };
}

function shuffle(arr, rng) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng.next() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function evaluate(seeds = [501, 502, 503, 504, 505, 506]) {
  let retSum = 0, vSum = 0, sSum = 0, sleepSum = 0, workSum = 0, natSum = 0, visSum = 0, uniqSum = 0, ltmSum = 0, stepsSum = 0;
  for (const s of seeds) {
    const r = collectEpisode(s, 4, { teacher: false });
    retSum += r.epReturn; vSum += r.meanV; sSum += r.meanS; sleepSum += r.sleepMin; workSum += r.workMin;
    natSum += r.natureActs; visSum += r.visited; uniqSum += r.uniqueActs; ltmSum += r.ltm; stepsSum += r.steps;
  }
  const n = seeds.length;
  return {
    meanReturn: +(retSum / n).toFixed(2),
    meanRewardPerStep: +(retSum / Math.max(1, stepsSum)).toFixed(4),
    valence: +(vSum / n).toFixed(3),
    stress: +(sSum / n).toFixed(3),
    sleepMin: +(sleepSum / n).toFixed(0),
    workMin: +(workSum / n).toFixed(0),
    naturePerDay: +(natSum / n).toFixed(2),
    visited: +(visSum / n).toFixed(3),
    uniqueActs: +(uniqSum / n).toFixed(1),
    ltmAvg: +(ltmSum / n).toFixed(1),
  };
}

const tStart = Date.now();
console.log(`=== n1m21n Prefrontal GRU + Dual-Horizon Actor-Critic PPO Training ===`);
console.log(`ObsDim: ${ARCH.obsDim} | GRU: ${ARCH.gruDim} | Actions: ${ARCH.actDim} | Gamma S/L: ${GAMMA_S}/${GAMMA_L}`);

let teacherRet = 0, teacherSteps = 0;
for (const s of [501, 502, 503, 504, 505, 506]) {
  const r = collectEpisode(s, 4, { teacher: true });
  teacherRet += r.epReturn; teacherSteps += r.steps;
}
console.log(`Baseline teacher (4d avg): return=${(teacherRet / 6).toFixed(2)} (${(teacherRet / teacherSteps).toFixed(4)}/step)`);

// Phase 1: Brief BC warm-start
if (BC_EPOCHS > 0) {
  const bcData = [];
  for (let s = 1; s <= 12; s++) {
    const ep = collectEpisode(1000 + s, 3, { teacher: true });
    let gS = 0, gL = 0;
    for (let i = ep.traj.length - 1; i >= 0; i--) {
      gS = ep.traj[i].rShort + GAMMA_S * gS;
      gL = ep.traj[i].rLong + GAMMA_L * gL;
      bcData.push({ ...ep.traj[i], retShort: gS, retLong: gL });
    }
  }
  console.log(`Phase 1 (BC warm-start): ${bcData.length} transitions`);
  for (let e = 1; e <= BC_EPOCHS; e++) {
    shuffle(bcData, trainRng);
    for (let i = 0; i < bcData.length; i += BATCH_SIZE) {
      const slice = bcData.slice(i, i + BATCH_SIZE);
      const batch = slice.map(tr => {
        const f = brain.forward(tr.obs, tr.hPrev);
        let maxL = -Infinity;
        for (let j = 0; j < f.logits.length; j++) if (tr.mask[j] && f.logits[j] > maxL) maxL = f.logits[j];
        let sum = 0;
        for (let j = 0; j < f.logits.length; j++) if (tr.mask[j]) sum += Math.exp(clamp(f.logits[j] - maxL, -30, 0));
        const pAct = Math.exp(clamp(f.logits[tr.actIdx] - maxL, -30, 0)) / (sum || 1);
        return { obs: tr.obs, hPrev: tr.hPrev, mask: tr.mask, actIdx: tr.actIdx, oldLogProb: Math.log(Math.max(1e-8, pAct)), adv: 1.0, retShort: tr.retShort, retLong: tr.retLong };
      });
      brain.ppoStep(batch, { lr: 1.0e-3, clipEps: 0.5, vfCoef: 0.5, entCoef: 0.01 });
    }
  }
}

let eval0 = evaluate();
console.log(`Post-BC eval:`, eval0);
const scoreEval = ev =>
  ev.meanReturn +
  ev.valence * 14 - ev.stress * 14 +
  (ev.sleepMin >= 360 && ev.sleepMin <= 600 ? 12 : -12) +
  Math.min(120, ev.workMin) * 0.10 +
  Math.min(20, ev.uniqueActs) * 0.4;

let bestScore = scoreEval(eval0);
let bestWeights = brain.exportWeights({ phase: 'bc', ...eval0 });

// Phase 2: Dual-Horizon Recurrent PPO RL
console.log(`Phase 2 (Dual-Horizon GRU PPO): ${ITERS} iterations`);
let totalSteps = 0;
for (let iter = 1; iter <= ITERS; iter++) {
  const allSamples = [];
  let iterRet = 0, iterSteps = 0;

  for (let e = 0; e < EPISODES_PER_ITER; e++) {
    const seed = 3000 + iter * 37 + e * 11;
    const ep = collectEpisode(seed, DAYS_PER_EP, { teacher: false });
    const { adv, retShort, retLong } = computeDualGAE(ep.traj);
    for (let i = 0; i < ep.traj.length; i++) {
      allSamples.push({
        obs: ep.traj[i].obs,
        hPrev: ep.traj[i].hPrev,
        mask: ep.traj[i].mask,
        actIdx: ep.traj[i].actIdx,
        oldLogProb: ep.traj[i].logProb,
        adv: adv[i],
        retShort: retShort[i],
        retLong: retLong[i],
      });
    }
    iterRet += ep.epReturn;
    iterSteps += ep.steps;
  }
  totalSteps += iterSteps;

  let meanAdv = 0, varAdv = 0;
  for (const s of allSamples) meanAdv += s.adv;
  meanAdv /= Math.max(1, allSamples.length);
  for (const s of allSamples) varAdv += (s.adv - meanAdv) ** 2;
  const stdAdv = Math.sqrt(varAdv / Math.max(1, allSamples.length)) + 1e-6;
  for (const s of allSamples) s.adv = clamp((s.adv - meanAdv) / stdAdv, -5, 5);

  const frac = (iter - 1) / Math.max(1, ITERS - 1);
  const lr = 8e-5 + 0.5 * (3.2e-4 - 8e-5) * (1 + Math.cos(Math.PI * frac));
  const entCoef = 0.030 - 0.012 * frac;

  let lastStat = null;
  for (let ep = 0; ep < PPO_EPOCHS; ep++) {
    shuffle(allSamples, trainRng);
    for (let i = 0; i < allSamples.length; i += BATCH_SIZE) {
      const batch = allSamples.slice(i, i + BATCH_SIZE);
      if (batch.length < 16) continue;
      lastStat = brain.ppoStep(batch, { lr, clipEps: 0.2, vfCoef: 0.5, entCoef, maxGradNorm: 0.5 });
    }
  }

  if (iter % 10 === 0 || iter === 1 || iter === ITERS) {
    const ev = evaluate();
    const sc = scoreEval(ev);
    let tag = '';
    if (sc > bestScore) {
      bestScore = sc;
      bestWeights = brain.exportWeights({ iter, totalSteps, ...ev });
      tag = ' *BEST*';
    }
    console.log(
      `  iter ${String(iter).padStart(2)}/${ITERS} | trainRet=${(iterRet / EPISODES_PER_ITER).toFixed(1)} | evalRet=${ev.meanReturn} (${ev.meanRewardPerStep}/st) | V=${ev.valence} S=${ev.stress} sleep=${ev.sleepMin}m work=${ev.workMin}m nat=${ev.naturePerDay}/d ltm=${ev.ltmAvg} acts=${ev.uniqueActs} | ent=${lastStat?.entropy} vL=${lastStat?.vLoss}${tag}`
    );
  }
}

const outPath = 'site/src/sim/data/brain_weights.gen.js';
const header = `// GENERATED by tools/sim/train_brain.mjs (Prefrontal GRU + Dual-Horizon Actor-Critic PPO).\n// Trained over ${totalSteps} environment steps in ${((Date.now() - tStart) / 1000).toFixed(1)}s.\n`;
writeFileSync(outPath, header + 'export const BRAIN_WEIGHTS = ' + JSON.stringify(bestWeights) + ';\n');
console.log(`\nSaved trained GRU Dual-Critic weights to ${outPath} (${(JSON.stringify(bestWeights).length / 1024).toFixed(1)} KB) in ${((Date.now() - tStart) / 1000).toFixed(1)}s`);
console.log('Best eval metadata:', bestWeights.meta);
