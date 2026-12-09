// Plan 32 step 4: the agents found their meeting grounds (MEET in found.js). Belonging is only measured by the daily
// agents (together.js), so a ward cannot weigh a ground from a formula the way it weighs a clinic: it tries one.
// Each round, every ward that wants one proposes a ground on the free home lot nearest where the ties of its lonely
// people live (each tie weighted by the tie and by how lonely the person is). The town then lives some years with all
// the proposed grounds, and each ward keeps its ground only if the belonging it took off its own people is worth more
// than what it costs them:
//   relief  the fall in felt belonging (L2: deficit², social weight) of the people who met at the ground, each person's
//           fall split over the grounds they met at by days, per sampled adult of the ward (a ground is credited with
//           what it did, not with what a neighbour's trial ground did for its people)
//   cost    the lot's rent and the keeper's pay per head of the ward, felt as a rise in each household's money deficit
// Rounds go on until no ward keeps one.
//   meetRounds(E, T, plan, { years }) -> [{ use, lot, ward, year, value }]  (also on plan.founded)
import { restDays } from './together.js';
import { onPlan, homeOf } from './reach.js';
import { MEET, purse, gap, yearlyPrice } from './found.js';
import { cost } from './laws.js';
import { foundOn, unfound } from '../../world/townplan.js';
import { DRIVE_WEIGHTS } from '../../sim/reward.js';
import { YEAR } from '../../world/events.js';

// a ward's people and its felt belonging in the last year (sampled adults)
function byWard(T, E, R) {
  const W = new Map();
  for (const a of R.A) {
    const H = E.H.get(a.p.hh), w = H?.lot?.ward; if (w == null) continue;
    const o = W.get(w) || W.set(w, { felt: 0, n: 0, A: [] }).get(w);
    o.felt += (a.fs || 0) / YEAR; o.n++; o.A.push(a);
  }
  return W;
}
// each tried ground's relief: every adult's fall in felt belonging, split over the grounds they met at
function credit(Rb, Ra) {
  const was = new Map(Rb.A.map(a => [a.p, (a.fs || 0) / YEAR])), out = new Map();
  for (const a of Ra.A) {
    if (!a.gu || !was.has(a.p)) continue;
    const fall = was.get(a.p) - (a.fs || 0) / YEAR, days = [...a.gu.values()].reduce((s, n) => s + n, 0);
    for (const [sq, n] of a.gu) if (sq.lot != null) out.set(sq.lot, (out.get(sq.lot) || 0) + fall * n / days);
  }
  return out;
}

export function meetRounds(E, T, plan, { years = 5, seed = 'meet' } = {}) {
  plan.founded ||= [];
  const lots = plan.lots, kept = [], run = () => { onPlan(T, E, plan); return restDays(T, { years, from: -(years - 1) * YEAR, seed }); };
  const purses = new Map(); for (const [id, H] of E.H) { const h = T.hh.get(id), p = h && purse(T, h); if (p && H.lot) purses.set(id, { ...p, ward: H.lot.ward }); }
  const pop = new Map(); for (const L of lots) if (L.era <= T.year && L.people > 0) pop.set(L.ward, (pop.get(L.ward) || 0) + L.people);
  const lived = new Set([...E.H.values()].filter(H => H.lot).map(H => `${H.lot.x},${H.lot.z}`));
  let R = run(), before = byWard(T, E, R);
  for (;;) {
    const tries = [];
    for (const [ward, o] of before) {
      // where the ties of the ward's lonely people live
      const pts = [];
      for (const a of o.A) { const b = Math.min(1, a.belong); if (!b) continue; for (const [j, w] of a.link) { const h = homeOf(T, R.A[j].p); if (h) pts.push([h.x, h.z, w * b]); } }
      if (!pts.length) continue;
      let lot = -1, bd = Infinity;
      lots.forEach((L, i) => {
        if (L.ward !== ward || L.use !== 'home' || L.era > T.year || lived.has(`${L.x},${L.z}`)) return;
        const d = pts.reduce((s, [x, z, w]) => s + w * Math.hypot(L.x - x, L.z - z), 0); if (d < bd) { bd = d; lot = i; }
      });
      if (lot >= 0) { foundOn(lots[lot], MEET.use); tries.push({ ward, lot }); }
    }
    if (!tries.length) break;
    plan.founded.push(...tries.map(t => ({ use: MEET.use, lot: t.lot, ward: t.ward, year: T.year })));   // standing while tried
    const R0 = R; R = run(); const got = credit(R0, R);
    plan.founded.length -= tries.length;
    let any = 0;
    for (const t of tries) {
      const b = before.get(t.ward), n = pop.get(t.ward) || 1;
      const relief = DRIVE_WEIGHTS.social * (got.get(lots[t.lot]) ?? 0) / b.n;
      const perHead = yearlyPrice(MEET) / n, who = [...purses.values()].filter(p => p.ward === t.ward);
      const ppl = who.reduce((s, p) => s + p.n, 0) || 1;
      const pay = who.reduce((s, p) => s + p.n * (cost(gap(p.have - perHead * p.n, p.need)) - cost(gap(p.have, p.need))), 0) / ppl;
      const value = relief - pay; if (process.env.MEET_DEBUG) console.error(`ward ${t.ward} lot ${t.lot}: relief ${relief.toFixed(4)} pay ${pay.toFixed(5)} (before ${(b.felt / b.n).toFixed(3)}, n ${b.n})`);
      if (value > 0) { const q = { use: MEET.use, lot: t.lot, ward: t.ward, year: T.year, value: +value.toFixed(4) }; plan.founded.push(q); kept.push(q); any++; }
      else unfound(lots[t.lot]);
    }
    if (!any) break;
    R = run(); before = byWard(T, E, R);
  }
  onPlan(T, E, plan);
  return kept;
}
