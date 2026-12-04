// His life in the open world: the room sim's motives (energy, hunger, fun, focus, hygiene, bladder, social + stress,
// curiosity, comfort, pride) decay with time and move with what he is doing. Every activity the open world adds
// (cycle, motor_ride, drive, dance, boxing, crawl, greet, beach, swim, jungle, shop, visit_flat, city_walk, run) has its
// rewards / drains in tools/emotions/motive_matrix.json -> sim/data/activities.gen.js, the same table the room sim
// learns from. The ledger records each session (act, minutes, reward) so the sim's tools can replay or train on it.
import { ACTIVITIES } from '../sim/data/activities.gen.js';
import { DRIVE_WEIGHTS, homeostaticPotential } from '../sim/reward.js';

const CORE = Object.keys(DRIVE_WEIGHTS);
export const OPEN_ACTS = Object.keys(ACTIVITIES).filter(k => ACTIVITIES[k].requires?.includes('open'));
const MIN_PER_SEC = 1;                                   // one real second = one sim minute out here

export function makeLife(start = {}) {
  const m = { energy: 0.75, hunger: 0.7, fun: 0.45, focus: 0.6, hygiene: 0.8, bladder: 0.85, social: 0.4, stress: 0.35, curiosity: 0.5, comfort: 0.6, pride: 0.4, ...start };
  const clamp = v => Math.max(0, Math.min(1, v));
  const ledger = [], totals = {};
  let cur = null, since = 0, gained = 0, pot0 = homeostaticPotential(m), newAct = null;
  return {
    m, ledger, totals,
    get act() { return cur; },
    // act: one of OPEN_ACTS or null (idle); returns { started, ended } so the HUD can toast
    tick(dt, act) {
      const mins = dt * MIN_PER_SEC;
      // background decay (the room sim's per-minute baseline, gentle out here)
      m.energy = clamp(m.energy - 0.0012 * mins); m.hunger = clamp(m.hunger - 0.0018 * mins); m.bladder = clamp(m.bladder - 0.0015 * mins);
      m.hygiene = clamp(m.hygiene - 0.0006 * mins); m.social = clamp(m.social - 0.0008 * mins); m.fun = clamp(m.fun - 0.001 * mins);
      let ended = null; newAct = null;
      if (act !== cur) {
        if (cur && since > 2) { const e = { act: cur, minutes: +(since * MIN_PER_SEC).toFixed(1), reward: +gained.toFixed(3) }; ledger.push(e); ended = e; if (ledger.length > 200) ledger.shift(); }
        cur = act; since = 0; gained = 0; newAct = act;
      }
      if (!cur) return { ended };
      since += dt;
      const A = ACTIVITIES[cur], k = (A.rate ?? 0.03) * mins;
      // rewards fill toward 1 (diminishing as the motive fills), drains pull down per minute
      for (const [mo, v] of Object.entries(A.rewards || {})) if (mo in m) m[mo] = clamp(m[mo] + v * k * (1 - m[mo]) * 2);
      for (const [mo, v] of Object.entries(A.drain || {})) if (mo in m) m[mo] = clamp(m[mo] - v * mins);
      // reward = drop in homeostatic deficit (Keramati & Gutkin, as reward.js) + stress relief
      const pot = homeostaticPotential(m), r = (pot0 - pot) + 0;
      pot0 = pot; gained += r; totals[cur] = (totals[cur] || 0) + r;
      return { started: newAct, ended, r };
    },
    // the motive he needs most (for the HUD hint)
    need() { let best = null, lo = 2; for (const k of CORE) if (m[k] * DRIVE_WEIGHTS[k] < lo) { lo = m[k] * DRIVE_WEIGHTS[k]; best = k; } return best; },
    label: a => ACTIVITIES[a]?.label || a,
  };
}
