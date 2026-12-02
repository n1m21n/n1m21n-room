// Non-Intervening Metacognitive Observer (Nelson & Narens 1990; Fleming & Daw 2017):
// Purely observational second-order monitor watching the cognitive loop WITHOUT controlling actions.
// Numerically tracks:
//   1. Loop Rigidity / Compulsion Index (normalized Shannon entropy + repeat rate over last 24 acts)
//   2. Dual-Critic Inner Conflict (|vShort - vLong|: short-term impulse vs long-term mastery tug-of-war)
//   3. Predictive Surprise / Calibration Drift (rolling |RPE|)
//   4. Global Workspace Lock-In / Rumination Index (Herfindahl concentration of winning modules)
//   5. Anomaly / Emergence Flags (compulsive_loop, nature_escape_binge, inner_conflict, high_surprise, burnout_risk)
import { clamp } from './rng.js';

const WIN = 24;

export function makeMetaObserver() {
  let actWin = [];
  let modWin = [];
  let rpeAbsAvg = 0;
  let conflictAvg = 0;
  let lastReport = null;

  function observe({ act, workspaceModule, rpe = 0, vShort = 0, vLong = 0, stress = 0.2, sustenance = 0.7 }) {
    actWin.push(act);
    if (actWin.length > WIN) actWin.shift();
    if (workspaceModule) {
      modWin.push(workspaceModule);
      if (modWin.length > WIN) modWin.shift();
    }

    const absRpe = Math.abs(rpe);
    // Normalize dual-horizon values to per-step average return: (1 - gamma) * V so V_short and V_long compare apples-to-apples
    const vShortNorm = vShort * (1 - 0.70);
    const vLongNorm = vLong * (1 - 0.97);
    const conflict = clamp(Math.abs(vShortNorm - vLongNorm), 0, 2);
    rpeAbsAvg = actWin.length === 1 ? absRpe : 0.88 * rpeAbsAvg + 0.12 * absRpe;
    conflictAvg = actWin.length === 1 ? conflict : 0.88 * conflictAvg + 0.12 * conflict;

    // 1. Action Shannon entropy & loop rigidity (1 = totally stuck repeating one act; 0 = maximally diverse)
    const counts = {};
    let repeats = 0;
    for (let i = 0; i < actWin.length; i++) {
      counts[actWin[i]] = (counts[actWin[i]] || 0) + 1;
      if (i > 0 && actWin[i] === actWin[i - 1]) repeats++;
    }
    const n = actWin.length || 1;
    let H = 0;
    for (const c of Object.values(counts)) { const p = c / n; H -= p * Math.log2(p); }
    const maxH = Math.log2(Math.min(n, 16) || 2);
    const rigidity = clamp(1 - H / (maxH || 1), 0, 1);

    // 2. Global Workspace lock-in (Herfindahl index: 1 = one module dominates 100%, 0.2 = evenly shared across 5)
    const mCounts = {};
    for (const m of modWin) mCounts[m] = (mCounts[m] || 0) + 1;
    const mn = modWin.length || 1;
    let hhi = 0;
    for (const c of Object.values(mCounts)) hhi += (c / mn) ** 2;

    // 3. Numerical anomaly / emergence detection
    const flags = [];
    const natureShare = (counts.nature_escape || 0) / n;
    if (n >= 10 && (rigidity > 0.62 || repeats / n > 0.40)) flags.push('compulsive_loop');
    if (n >= 10 && natureShare > 0.30) flags.push('nature_escape_binge');
    if (conflictAvg > 0.35) flags.push('inner_conflict');
    if (rpeAbsAvg > 1.2) flags.push('high_surprise');
    if (hhi > 0.72 && mn >= 8) flags.push('workspace_lockin');
    if (stress > 0.65 && sustenance < 0.35) flags.push('mismatch_burnout');

    lastReport = {
      rigidity: +rigidity.toFixed(3),
      entropyBits: +H.toFixed(2),
      innerConflict: +conflictAvg.toFixed(3),
      surpriseDrift: +rpeAbsAvg.toFixed(3),
      workspaceLockIn: +hhi.toFixed(3),
      natureShare: +natureShare.toFixed(3),
      flags,
    };
    return lastReport;
  }

  return {
    observe,
    get report() { return lastReport || { rigidity: 0, entropyBits: 0, innerConflict: 0, surpriseDrift: 0, workspaceLockIn: 0, natureShare: 0, flags: [] }; },
    snapshot: () => ({ actWin: [...actWin], modWin: [...modWin], rpeAbsAvg, conflictAvg, lastReport }),
    restore(s) {
      if (!s) return;
      actWin = Array.isArray(s.actWin) ? [...s.actWin] : [];
      modWin = Array.isArray(s.modWin) ? [...s.modWin] : [];
      rpeAbsAvg = s.rpeAbsAvg ?? 0;
      conflictAvg = s.conflictAvg ?? 0;
      lastReport = s.lastReport || null;
    },
  };
}
