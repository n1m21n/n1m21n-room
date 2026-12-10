// Block 2 · E1: the town's economy from first principles (plan 08 §8a–8c, 8f, 8g). On top of the town's people and
// households (town.js keeps birth, marriage, death and moving), every week:
//   1 households set what they want to hold (food for 4 weeks, fuel, cloth, pots, tools, their crafts' inputs, the
//     materials of a house they are building); what they hold above it is spare
//   2 each worker meets 2 contacts and 1 stranger: buys what his household lacks if the other has it spare and both
//     gain (price = midpoint of the two reservation values, paid in a spare good the other values), or hires him
//   3 each worker picks the week's work: a recipe, building the house, or rest (first in habit order that clears his
//     aspiration, else the best; 3% explore), works with skill that grows by doing, carries big jobs over weeks
//   4 households eat and burn fuel; goods rot into waste; waste goes to the heap; recycling recipes take it back
// Nothing names money, a price list, a job or a firm. What a good is worth is each household's belief, which starts at
// the labour it embodies (goods.js) and moves only by trading. Acceptance (will I take this as payment?) starts from
// durability and bulk and moves by experience: up when a good taken in payment was passed on within 4 weeks.
// Mass is exact: raw in + brought = stock + heap + work in progress + in use (houses) + air + left town, every year.
//
//   attachEcon(T, { shock })    after makeTown({ until: START_YEAR }); econYear(E, T) after each stepYear(T)
//   E.rows                      one row a year (econ/measure.js reads them)
import { rng, childSeed } from '../../world/seed.js';
import { G, GN, NG, gid, R, rid, HOUSE, CRAFTS, LAND, HAUL_KG_STEP, labourCost, FIELD_RINGS } from './goods.js';
import { initIdeas, ideasYear, hasIdea } from './ideas.js';
import { createRegime } from './regimes.js';

const FELL = rid.fell_timber, NC = CRAFTS.length, WEEK_L = 60, K_CONTACTS = 8;
const FOOD = [gid.fish, gid.fruit, gid.dried_fish, gid.grain];               // eaten in this order (shortest life first)
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const massOf = s => { let m = 0; for (let g = 0; g < NG; g++) m += s[g] * G[g].g; return m; };
// land per week (est.): field and grove in recipe batches, fish as a regrowing stock; pit, quarry, sand, salt endless
const FIELD_WK = 240, GROVE_WK = 50, WOODS_WK = 160, TREES = 5000, TREE_R = 0.06 / 52, FISH_K = 3000, FISH_R = 0.04;
// what a household wants to hold
const MARGIN = 1.3, FOOD_WEEKS = 20, FUEL_WEEKS = 6;
export const KCAL = { adult: 14000, child: 9000, old: 12000 };   // a week's energy need (35 Animals reads the adult's)
const LEARN = 0.012, PRICE_STEP = 0.03, BELIEF_PULL = 0.2, EXPLORE = 0.03, REST_V = 0.2;

// per craft: its recipes, and the inputs a worker of that craft keeps one batch of; per good: the cheapest recipe making it
const BY_CRAFT = CRAFTS.map((_, c) => R.filter(x => x.craft === c));
const CRAFT_IN = CRAFTS.map((_, c) => { const t = new Map(); for (const x of BY_CRAFT[c]) if (!x.land && !x.heap && x.name !== 'build_kiln') for (const [g, q] of x.in) t.set(g, Math.max(t.get(g) || 0, q)); return [...t]; });
const COST0 = labourCost();
const MAKER = G.map(x => { let best = null, bc = Infinity; for (const r of R) { const o = r.out.find(([g]) => g === x.id); if (!o || r.heap) continue; const c = (r.L + r.haul) / o[1]; if (c < bc) { bc = c; best = r; } } return best; });
// every recipe that makes a good, cheapest first (a clamp makes bricks without a kiln, at a higher cost)
const MAKERS = G.map(x => R.filter(r => !r.heap && r.out.some(([g]) => g === x.id)).sort((a, b) => (a.L + a.haul) / a.out.find(([g]) => g === x.id)[1] - (b.L + b.haul) / b.out.find(([g]) => g === x.id)[1]));
const LVL = G.filter(x => x.kind !== 'waste' && x.kind !== 'capital').map(x => x.id);
const FUEL_WOOD_FIRST = [[gid.firewood, 1], [gid.straw, 10]], FUEL_STRAW_FIRST = [[gid.straw, 10], [gid.firewood, 1]];
// starting acceptance from the good's physics only: lasts long and carries easily -> more willingly taken
function acc0(g) { const x = G[g], dur = x.life === 0 ? 1 : Math.min(1, x.life / 104), bulk = Math.min(1, x.g / 20000); return clamp(0.25 + 0.4 * dur - 0.3 * bulk, 0.05, 0.8); }

export function attachEcon(T, opts = {}) {
  const E = {
    w: 0, year: T.year, H: new Map(), P: new Map(), heap: new Int32Array(NG), cost: labourCost(), dist: Object.fromEntries(Object.entries(LAND).map(([k, v]) => [k, v.dist])),
    opts, shock: opts.shock || {}, trees: TREES, fish: FISH_K * 0.8, plots: T.map.plots.length, vacant: 0,
    raw: 0, brought: 0, air: 0, left: 0, inUseG: 0, wipG: 0, recycled: 0, wasteOut: 0, pending: [],
    rows: [], yr: null, track: [], log: [], builds: [],
  };
  E.lo = E.cost.map(c => c * 0.2); E.hi = E.cost.map(c => c * 5);
  E.haul = R.map(r => r.haul);
  E.onClose = (T, h, heir) => closeH(E, T, h, heir);
  T.onClose = E.onClose;
  E.r0 = rng(childSeed(T.seed, 'econ/start'));
  E.regime = createRegime(E, opts);
  initIdeas(E);
  for (const h of T.hh.values()) { const H = ensureH(E, T, h, true); H.house = true; }
  return E;
}
export const massCheck = E => {
  let stock = massOf(E.heap);
  for (const H of E.H.values()) stock += massOf(H.s);
  const lhs = E.raw + E.brought, rhs = stock + E.wipG + E.inUseG + E.air + E.left;
  return { raw: E.raw, brought: E.brought, stock, wip: E.wipG, inUse: E.inUseG, air: E.air, left: E.left, diff: lhs - rhs, recycled: E.recycled, waste: E.wasteOut, heap: massOf(E.heap) };
};

// ------------------------------------------------------------------------------------------------ households, people
function ensureH(E, T, h, founder = false) {
  let H = E.H.get(h.id);
  if (H) return H;
  const r = E.r0;
  H = { id: h.id, s: new Int32Array(NG), b: new Float64Array(NG), a: new Float32Array(NG), t: new Int32Array(NG), u: new Float64Array(NG).fill(1), recvU: new Int32Array(NG), sold: new Float32Array(NG), paidM: new Float32Array(NG), ord: new Float32Array(NG), recvW: new Int32Array(NG).fill(-99),
    hunger: 0, cold: 0, house: false, proj: null, roofAt: 0, m: 0, kcal: 0, workers: [], built: 0, since: T.year };
  for (let g = 0; g < NG; g++) { H.b[g] = E.cost[g] * Math.exp(0.2 * (r.f() * 2 - 1)); H.a[g] = acc0(g); }
  updateLvl(E, H);
  if (E.spatial) E.spatial.assign(H, T.year);
  E.H.set(h.id, H);
  // founders and newcomers bring a little from where they came from (counted as brought in); new couples start empty
  const members = [...h.members].map(id => T.people[id]);
  if (founder || (members.length && members.every(p => p.origin === 'migrant' && p.arrived === T.year))) {
    const m = members.length, adults = members.filter(p => T.year - p.born >= 15).length;
    give(E, H, gid.grain, 30 * m); give(E, H, gid.firewood, 4); give(E, H, gid.cloth, 2 * m); give(E, H, gid.pot, 2);
    give(E, H, gid.tool, Math.max(1, adults - 1)); give(E, H, gid.salt, 2);
    if (r.chance(0.15)) give(E, H, gid.brick, r.int(200, 900));      // a cart of old bricks from a ruin
  }
  if (E.regime?.onEnsureH) E.regime.onEnsureH(E, H, founder);
  return H;
}
function give(E, H, g, n) { H.s[g] += n; E.brought += n * G[g].g; }
function ensureP(E, T, p) {
  let P = E.P.get(p.id);
  if (P) return P;
  const r = rng(childSeed(T.seed, `econ/p${p.id}`));
  P = { id: p.id, hh: p.hh, sk: new Float32Array(NC), pr: new Float32Array(NC), c: new Int32Array(K_CONTACTS).fill(-1), cw: new Float32Array(K_CONTACTS),
    asp: 0.8, job: null, carryR: -1, carry: 0, pledge: null, done: new Float32Array(NC), earned: new Float32Array(NC), fac: 0, last: null };
  for (let c = 0; c < NC; c++) { P.sk[c] = 0.5 + r.f() * 0.3; P.pr[c] = 1 + r.f() * 0.2; }
  E.P.set(p.id, P);
  return P;
}
// a household ends: goods to the heir household, or out of town with them, or to the heap if nobody is left
function closeH(E, T, h, heir) {
  const H = E.H.get(h.id);
  if (!H) return;
  const to = heir ? ensureH(E, T, heir) : null;
  if (to) { for (let g = 0; g < NG; g++) to.s[g] += H.s[g]; if (H.house && !to.house) { to.house = true; to.roofAt = H.roofAt; } else if (H.house) E.vacant++; }
  else if (T.leaving) { E.left += massOf(H.s); if (H.house) E.vacant++; }
  else { for (let g = 0; g < NG; g++) E.heap[g] += H.s[g]; if (H.house) E.vacant++; }
  if (H.proj) passProject(E, H, to);
  if (E.regime?.onCloseH) E.regime.onCloseH(E, H, to, T.leaving);
  H.s.fill(0);
  E.H.delete(h.id);
}
function passProject(E, H, to) {
  // a half-built house passes to the heir household if it has none; else the plot stands as it is (its parts stay in
  // use) and the materials gathered for the next part go with the goods
  const p = H.proj;
  H.proj = null;
  if (to && !to.house && !to.proj) { p.H = to; to.proj = p; return; }
  if (p.reserved) { const s = to ? to.s : E.heap; for (const [g, q] of HOUSE[p.part].inL) s[g] += q; E.wipG -= HOUSE[p.part].g; }
}

// ------------------------------------------------------------------------------------------------ the year
export function econYear(E, T) {
  E.year = T.year;
  E.logNow = E.year === E.opts.logYear;
  if (E.logNow) { E.flows = new Map(); E.flowYear = E.year; }
  const yr = E.yr = { deals: 0, pair: new Map(), paid: new Float64Array(NG), recv: new Float64Array(NG), passed: new Float64Array(NG), expired: new Float64Array(NG),
    pv: new Float64Array(NG), pn: new Float64Array(NG), hungerW: 0, personW: 0, coldW: 0, hungerC: 0, coldC: 0, made: new Float64Array(NG), hires: new Map(), crafts: new Float64Array(NC), rest: 0, tries: 0, starts: 0 };
  // people who died or left: their unfinished job goes back to the household or the heap
  for (const [id, P] of E.P) {
    const p = T.people[id];
    if (p.died == null && p.left == null) continue;
    if (P.job) { const H = E.H.get(P.hh); unreserve(E, P.job, H ? H.s : (p.left != null && p.died == null ? null : E.heap)); P.job = null; }
    E.P.delete(id);
  }
  // who lives where and who works this year
  const workers = [];
  for (const h of T.hh.values()) {
    const H = ensureH(E, T, h);
    H.workers = []; H.m = 0; H.kcal = 0;
    for (const id of h.members) {
      const p = T.people[id], age = T.year - p.born;
      H.m++; H.kcal += age < 14 ? KCAL.child : age >= 65 ? KCAL.old : KCAL.adult;
      if (age < 15 || age > 72) continue;
      const P = ensureP(E, T, p);
      P.hh = h.id; P.fac = age < 18 ? 0.5 : age >= 60 ? 0.6 : 1;
      P.top = [...Array(NC).keys()].sort((a, b) => P.pr[b] - P.pr[a]).slice(0, 3);
      H.workers.push(P); workers.push(P);
    }
    // a household with no house of its own wants to build one once it has lived a year in town, if a plot is free
    if (!H.house && !H.proj && T.year > H.since && (E.vacant > 0 || E.plots > 0)) {
      if (E.vacant > 0) { E.vacant--; H.house = true; H.roofAt = 0; }
      else { E.plots--; H.proj = { part: 0, left: HOUSE[0].L, until: 0, reserved: false, start: E.w }; }
    }
  }
  E.byId = new Map(workers.map(P => [P.id, P]));
  E.workers = workers;
  if (E.regime?.onYearStart) E.regime.onYearStart(E, T);
  // the log year: five people whose weeks the sheet reads, adults 20-55 from five households, as many trades as can be
  if (E.logNow) {
    const seen = new Set(), crafts = new Set(), cand = workers.filter(P => { const a = T.year - T.people[P.id].born; return a >= 20 && a <= 55; });
    E.track = [];
    for (const pass of [0, 1]) for (const P of cand) {
      if (E.track.length === 5 || seen.has(P.hh) || (pass === 0 && crafts.has(P.top[0]))) continue;
      seen.add(P.hh); crafts.add(P.top[0]); E.track.push(P.id);
    }
  }
  for (const P of workers) seedContacts(E, P);
  for (let k = 0; k < 52; k++) week(E, T);
  // yearly role learning (Roth-Erev on what each craft brought in) and the year's row
  for (const P of workers) {
    let tot = 0; for (let c = 0; c < NC; c++) tot += P.earned[c];
    for (let c = 0; c < NC; c++) { P.pr[c] = 0.8 * P.pr[c] + (tot > 0 ? P.earned[c] / tot : 0) * 2; P.earned[c] = 0; }
  }
  E.yr.ideas = ideasYear(E, T);
  if (E.regime?.onYearEnd) E.regime.onYearEnd(E, T);
  E.rows.push(yearRow(E, T));
}

// ------------------------------------------------------------------------------------------------ the week
function week(E, T) {
  const r = rng(childSeed(T.seed, `econ/w${E.w}`)), W = E.workers;
  E.r = r;
  land(E);
  if (E.regime?.onWeek) E.regime.onWeek(E, T);
  for (const H of E.H.values()) targets(E, H);
  r.shuffle(W);
  // meetings and trade (and hiring) first, so what was bought can be worked this week
  for (const P of W) { P.pledge = null; P.want = null; }
  for (const P of W) meet(E, T, P);
  // work
  for (const P of W) work(E, P);
  // finished waits (kiln cooling, compost, a curing wall)
  if (E.pending.length) {
    const due = E.pending.filter(j => j.until <= E.w);
    if (due.length) { E.pending = E.pending.filter(j => j.until > E.w); for (const j of due) finishJob(E, j); }
  }
  for (const H of E.H.values()) { consume(E, H); rot(E, H.s, r, H); for (let g = 0; g < NG; g++) { H.sold[g] *= 0.95; H.paidM[g] *= 0.95; H.ord[g] *= 0.95; } }
  rot(E, E.heap, r, null);
  for (const H of E.H.values()) if (H.house && H.roofAt && E.w >= H.roofAt && H.built) reroof(E, H);
  if (E.logNow) logWeek(E, T);
  E.w++;
}

function land(E) {
  const wk = E.w % 52, dry = E.shock.drought != null && E.year >= E.shock.drought && E.year < E.shock.drought + 2 ? 0.35 : 1;
  E.cap = {
    field: Math.round(FIELD_WK * (1 + 0.5 * Math.sin((2 * Math.PI * wk) / 52))),
    grove: GROVE_WK, woods: WOODS_WK, beach: 1e9, shore: Math.floor(E.fish * FISH_R * (1 - E.fish / FISH_K) + 6), pit: 1e9, quarry: 1e9,
  };
  E.dry = dry;                                                     // a drought cuts what a worked field yields, not the land
  for (let k = 2; k <= FIELD_RINGS; k++) E.cap['field' + k] = E.cap.field * (2 * k - 1);   // the outer rings of farmland
  E.fish = Math.min(FISH_K, E.fish + E.fish * FISH_R * (1 - E.fish / FISH_K));
  E.trees = Math.min(TREES, E.trees + E.trees * TREE_R * (1 - E.trees / TREES) * 52 / 52 + 1);
  if (E.shock.pit != null && E.year >= E.shock.pit && E.dist.pit !== 1) {
    E.dist.pit = 1;
    for (const x of R) if (x.land) E.haul[x.id] = Math.ceil((x.out.reduce((s, [g, q]) => s + q * G[g].g, 0) / 1000) * E.dist[x.land] * 10 / HAUL_KG_STEP);
    E.cost = labourCost(E.haul);                                   // what goods cost to make, at the new hauls
    E.lo = E.cost.map(c => c * 0.2); E.hi = E.cost.map(c => c * 5);
  }
}

// what a household wants to hold this week
function updateLvl(E, H) {
  let lg = 0; for (const g of LVL) lg += Math.log(H.b[g] / E.cost[g]);
  H.lvl = Math.exp(lg / LVL.length);
}
function targets(E, H) {
  const t = H.t;
  t.fill(0);
  setUrg(H);
  // grain is held for FOOD_WEEKS, and for what is left of the lean half of the year ahead (the field gives
  // less than the town eats from midsummer to midwinter; every farmer knows the seasons)
  const wk = E.w % 52, foodWeeks = Math.max(FOOD_WEEKS, wk < 26 ? 26 : 52 - wk);
  t[gid.grain] = Math.ceil((foodWeeks * H.kcal) / G[gid.grain].kcal);
  t[gid.fish] = Math.ceil((H.kcal * 0.2) / G[gid.fish].kcal);
  t[gid.fruit] = Math.ceil((H.kcal * 0.1) / G[gid.fruit].kcal);
  t[gid.dried_fish] = 2;
  t[gid.firewood] = FUEL_WEEKS;
  t[gid.cloth] = 2 * H.m;
  t[gid.pot] = 2 + Math.floor(H.m / 3);
  t[gid.salt] = 1;
  for (const P of H.workers) {
    const c = topCraft(P);
    t[gid.tool] += 1;
    for (const [g, q] of CRAFT_IN[c]) if (t[g] < q * MARGIN) t[g] = Math.ceil(q * MARGIN);
    if (CRAFTS[c] === 'fish') t[gid.salt] += 2;
  }
  for (let g = 0; g < NG; g++) if (H.ord[g] >= 1) t[g] += Math.floor(H.ord[g]);
  if (H.proj) {
    const startK = H.proj.part + (H.proj.reserved ? 1 : 0);
    const endK = Math.min(HOUSE.length, startK + 2);
    for (let k = startK; k < endK; k++) for (const [g, q] of HOUSE[k].inL) t[g] += q;
  }
  // derived wants, two steps up the chain: to have bricks he needs green bricks and wood to fire them, to have green
  // bricks he needs clay (one batch of the cheapest recipe that makes what he lacks)
  for (let step = 0; step < 2; step++) for (let g = 0; g < NG; g++) {
    if (H.s[g] >= t[g] || G[g].kcal || !MAKER[g] || MAKER[g].land) continue;
    for (const [i, q] of MAKER[g].in) if (H.s[i] < q * MARGIN) t[i] = Math.max(t[i], Math.ceil(q * MARGIN));
  }
}
const topCraft = P => { let b = 0; for (let c = 1; c < NC; c++) if (P.pr[c] > P.pr[b]) b = c; return b; };
// how badly a missing unit hurts: food more the hungrier the family, firewood more the colder. Hunger and cold change
// only when the week's food and fuel are used (consume), so this is set once a week in targets()
const urgOf = (H, g) => H.u[g];
function setUrg(H) { for (const g of FOOD) H.u[g] = 1 + 4 * (H.hunger || 0); H.u[gid.firewood] = 1 + 2 * (H.cold || 0); H.u[gid.cloth] = 1 + 2 * (H.cold || 0); }   // cold is felt for want of fire or of clothes alike
// what one more unit is worth to this household, in tenth-days: belief times how badly it is wanted; above the target
// a good is worth only what it would fetch (belief times acceptance)
function val(H, g) {
  const tg = H.t[g], have = H.s[g];
  if (have < tg) return H.b[g] * (1 + urgOf(H, g) * (tg - have) / tg);
  // spare: worth what it would fetch, less the more of it piles up; what piles up without loss is what he has been
  // selling or paying with lately (about 20 weeks of it), or a month's labour of it
  const lot = H._mGood === g ? Math.max(tg, 12000 / H.b[g]) : Math.max(tg, 300 / H.b[g], H.sold[g], H.paidM[g]);
  return (H.b[g] * Math.max(H.a[g], 0.05)) / (1 + (have - tg) / lot);
}
const spareOf = (H, g) => H.s[g] - H.t[g];

// ------------------------------------------------------------------------------------------------ meetings and trade
function seedContacts(E, P) {
  const W = E.workers, r = E.r0, H = E.H.get(P.hh);
  for (let k = 0; k < K_CONTACTS; k++) {
    if (P.c[k] >= 0 && E.byId.has(P.c[k])) continue;
    let Q = W[r.int(0, W.length - 1)];
    if (E.spatial && H?.lot && r.f() < 0.65) {
      for (let t = 0; t < 4; t++) {
        const cand = W[r.int(0, W.length - 1)], HB = E.H.get(cand.hh);
        if (cand.hh !== P.hh && HB?.lot && Math.abs(HB.lot.ward - H.lot.ward) <= 2) { Q = cand; break; }
      }
    }
    if (Q && Q.hh !== P.hh) { P.c[k] = Q.id; P.cw[k] = 1; } else { P.c[k] = -1; P.cw[k] = 0; }
  }
}
function pickContact(E, P) {
  let tot = 0;
  for (let k = 0; k < K_CONTACTS; k++) if (P.c[k] >= 0) tot += P.cw[k];
  if (tot <= 0) return null;
  let x = E.r.f() * tot;
  for (let k = 0; k < K_CONTACTS; k++) if (P.c[k] >= 0 && (x -= P.cw[k]) <= 0) return E.byId.get(P.c[k]) || null;
  return null;
}
function meet(E, T, P) {
  const r = E.r, A = E.H.get(P.hh);
  if (!A) return;
  const met = [pickContact(E, P), pickContact(E, P), E.workers[r.int(0, E.workers.length - 1)]];
  let bought = false;
  for (let i = 0; i < 3; i++) {
    const Q = met[i];
    if (!Q || Q.hh === P.hh || (i === 1 && Q === met[0])) continue;
    const B = E.H.get(Q.hh);
    if (!B) continue;
    const t1 = trade(E, A, B, P, Q), t2 = trade(E, B, A, Q, P), h = hire(E, A, P, Q, B);
    const k = P.c.indexOf(Q.id);
    if (t1 || t2 || h) {
      bought ||= t1;
      if (k >= 0) P.cw[k] = Math.min(4, P.cw[k] * 1.1 + 0.1);
      else { let lo = 0; for (let j = 1; j < K_CONTACTS; j++) if (P.c[j] < 0 || P.cw[j] < P.cw[lo]) lo = j; if (P.c[lo] < 0 || P.cw[lo] < 1) { P.c[lo] = Q.id; P.cw[lo] = 1; } }
    }
  }
  for (let k = 0; k < K_CONTACTS; k++) if (P.c[k] >= 0) P.cw[k] *= 0.98;
  // a want nobody could fill: bid it up
  const y = topWant(A);
  if (y >= 0 && !bought) { A.b[y] = Math.min(E.hi[y], A.b[y] * (1 + PRICE_STEP)); updateLvl(E, A); }
}
function topWant(H, from = null) {
  let best = -1, bs = 0;
  for (let g = 0; g < NG; g++) { const tg = H.t[g]; if (!tg || H.s[g] >= tg || (from && from.s[g] <= from.t[g])) continue; const s = ((tg - H.s[g]) / tg) * urgOf(H, g) * H.b[g]; if (s > bs) { bs = s; best = g; } }
  return best;
}
const TRADE_HELPERS = { topWant, spareOf, val, updateLvl, clamp, BELIEF_PULL, PRICE_STEP, REST_V, passOn, received, WEEK_L };
// A buys from B the good A wants most that B holds spare, paying in the spare good of A's that B values most
function trade(E, A, B, P, Q) {
  if (E.regime?.trade) { const r = E.regime.trade(E, A, B, P, Q, TRADE_HELPERS); if (r !== null) return r; }
  // B hears what A lacks most: if B has none of it spare, he keeps it in mind as an order he could make (a third of it)
  const y0 = topWant(A);
  if (y0 >= 0 && spareOf(B, y0) <= 0 && !G[y0].kcal) B.ord[y0] = Math.max(B.ord[y0], (A.t[y0] - A.s[y0]) / 3);
  const y = topWant(A, B);
  if (y < 0) return false;
  const sB = spareOf(B, y);
  if (sB <= 0) return false;
  const need = A.t[y] - A.s[y], ra = val(A, y), rb = Math.max(B.b[y] * Math.max(B.a[y], 0.05), E.cost[y] * REST_V * B.lvl);
  E.yr.tries++;
  if (ra <= rb) { B.b[y] = Math.max(E.lo[y], E.cost[y] * REST_V * B.lvl, B.b[y] * (1 - PRICE_STEP)); updateLvl(E, B); return false; }
  let p = (ra + rb) / 2;
  if (y === gid.grain && A.hunger > 0.1 && hasIdea(B, E, 'fair_grain')) p = Math.min(p, E.cost[gid.grain] * 2.5 * B.lvl);
  // the payment: A's spare good with the best ratio of B's value to A's (mutual gain is checked below)
  let x = -1, best = 0;
  for (let g = 0; g < NG; g++) {
    if (g === y || spareOf(A, g) <= 0) continue;
    const ratio = val(B, g) / val(A, g);
    if (ratio > best) { best = ratio; x = g; }
  }
  if (x < 0) return false;
  const vb = val(B, x), va = val(A, x), sA = spareOf(A, x);
  let qy = Math.min(sB, need), qx = Math.ceil((qy * p) / vb);
  if (qx > sA) { qy = Math.floor((sA * vb) / p); qx = Math.ceil((qy * p) / vb); }
  // one unit of x worth more than the whole purchase: take more y, if A still gains on the extra units
  if (qy * p < vb * 0.999 && qx === 1) qy = Math.min(sB, Math.ceil(vb / p));
  if (qy < 1 || qx < 1 || qx > sA) return false;
  const gainA = Math.min(qy, need) * ra + Math.max(0, qy - need) * A.b[y] * Math.max(A.a[y], 0.05) - qx * va;
  const gainB = qx * vb - qy * rb;
  if (gainA <= 0 || gainB <= 0) return false;
  // the deal
  A.s[y] += qy; B.s[y] -= qy; A.s[x] -= qx; B.s[x] += qx;
  const unit = (qy * p) / qx;
  A.b[y] = clamp(A.b[y] + BELIEF_PULL * (p - A.b[y]), E.lo[y], E.hi[y]); B.b[y] = clamp(B.b[y] + BELIEF_PULL * (p - B.b[y]), E.lo[y], E.hi[y]);
  A.b[x] = clamp(A.b[x] + BELIEF_PULL * (unit - A.b[x]), E.lo[x], E.hi[x]); B.b[x] = clamp(B.b[x] + BELIEF_PULL * (unit - B.b[x]), E.lo[x], E.hi[x]);
  if (spareOf(B, y) <= 0) B.b[y] = Math.min(E.hi[y], B.b[y] * (1 + PRICE_STEP));     // sold out: ask more next time
  updateLvl(E, A); updateLvl(E, B);
  A.paidM[x] += qx; B.sold[y] += qy; B.ord[y] = Math.max(0, B.ord[y] - qy);
  passOn(E, A, x, qx); received(E, B, x, qx, y);
  B.a[x] += 0.02 * (A.a[x] - B.a[x]);                                                  // seeing what others take
  const yr = E.yr, key = y * NG + x;
  // the deal's prices in each side's own units (its price level), both goods
  const l = (A.lvl + B.lvl) / 2; yr.pv[y] += p / l; yr.pn[y]++; yr.pv[x] += unit / l; yr.pn[x]++;
  yr.deals++; yr.paid[x]++;
  let pr = yr.pair.get(key); if (!pr) yr.pair.set(key, pr = { n: 0, sellers: new Set(), qy: 0, qx: 0 });
  pr.n++; pr.sellers.add(B.id); pr.qy += qy; pr.qx += qx;
  if (E.logNow) { (P.last ||= []).push(`bought ${qy} ${GN[y]} for ${qx} ${GN[x]}`); (Q.last ||= []).push(`sold ${qy} ${GN[y]} for ${qx} ${GN[x]}`); }
  return true;
}
// acceptance learning (Kiyotaki–Wright): a good taken in payment and passed on within 4 weeks was a good thing to take
function received(E, H, x, q, forGood) {
  const yr = E.yr;
  if (H.t[x] > H.s[x] - q) { yr.recv[x] += 0; return; }        // he wanted it to use: not a payment medium
  if (H.recvU[x] > 0 && E.w - H.recvW[x] > 4) { yr.expired[x] += H.recvU[x]; H.a[x] = Math.max(0.05, H.a[x] - 0.03); H.recvU[x] = 0; }
  H.recvU[x] += q; H.recvW[x] = E.w; yr.recv[x] += q;
}
function passOn(E, H, x, q) {
  if (H.recvU[x] <= 0) return;
  if (E.w - H.recvW[x] <= 4) { const n = Math.min(q, H.recvU[x]); H.recvU[x] -= n; E.yr.passed[x] += n; H.a[x] = Math.min(1, H.a[x] + 0.04); }
  else { E.yr.expired[x] += H.recvU[x]; H.recvU[x] = 0; H.a[x] = Math.max(0.05, H.a[x] - 0.03); }
}
// hiring: A has a big job open (a firing, a kiln, a house part); Q would rather work on it for pay than on his own
function hire(E, A, P, Q, B) {
  if (E.regime?.hire) { const r = E.regime.hire(E, A, P, Q, B, TRADE_HELPERS); if (r !== null) return r; }
  if (Q.pledge || Q.job) return false;
  const job = P.job && P.job.left > WEEK_L ? P.job : A.proj && A.proj.reserved && A.proj.left > 0 ? A.proj : null;
  const gate = A.proj && hasIdea(Q, E, 'house_aid') ? Q.asp * 0.9 : Q.asp * 1.05;
  if (!job || !(job.vpt > gate)) return false;
  const d = 30, wage = ((job.vpt + Q.asp) / 2) * d * 0.5;          // half the value of the labour goes to the worker
  let x = -1, best = 0;
  for (let g = 0; g < NG; g++) { if (spareOf(A, g) <= 0) continue; const v = val(B, g); if (v > best) { best = v; x = g; } }
  if (x < 0) return false;
  const qx = Math.max(1, Math.round(wage / best));
  if (qx > spareOf(A, x)) return false;
  A.s[x] -= qx; B.s[x] += qx; A.paidM[x] += qx;
  passOn(E, A, x, qx); received(E, B, x, qx, -1);
  Q.pledge = { job, d };
  const yr = E.yr, emp = yr.hires.get(P.id) || new Map();
  yr.hires.set(P.id, emp); emp.set(Q.id, (emp.get(Q.id) || 0) + 1);
  if (E.logNow) { (P.last ||= []).push(`hired a hand for ${qx} ${GN[x]}`); (Q.last ||= []).push(`worked for a neighbour for ${qx} ${GN[x]}`); }
  return true;
}

// ------------------------------------------------------------------------------------------------ work
function feasible(E, H, x) {
  if (x.land && (E.cap[x.land] <= 0 || (x.id === FELL && E.trees < 50))) return false;
  if (E.regime?.canHarvest && !E.regime.canHarvest(E, H, x)) return false;
  if (x.tool === gid.kiln && H.s[gid.kiln] < 1) return false;
  for (const [g, q] of x.in) if (H.s[g] < q && !(x.heap && E.heap[g] >= q)) return false;
  return true;
}
// what the household lacks most, followed down the chain: if the recipe that makes it is missing an input, the recipe
// that makes that input (bricks -> green bricks -> clay), up to four steps
function needRecipe(E, H) {
  // the three goods it lacks most, in order; the first whose chain he can work on now
  const ws = topWants(H);
  for (const w of ws) { const x = chainRecipe(E, H, w); if (x) return x; }
  return null;
}
function topWants(H) {
  let a = -1, b = -1, c = -1, sa = 0, sb = 0, sc = 0, food = 0;
  for (let g = 0; g < NG; g++) {
    const tg = H.t[g]; if (!tg || H.s[g] >= tg) continue;
    const s = ((tg - H.s[g]) / tg) * urgOf(H, g) * H.b[g];
    // foods are one need (calories): the most-wanted food sets how much food matters; which food is sought is below
    if (G[g].kcal) { if (s > food) food = s; continue; }
    if (s > sa) { c = b; sc = sb; b = a; sb = sa; a = g; sa = s; } else if (s > sb) { c = b; sc = sb; b = g; sb = s; } else if (s > sc) { c = g; sc = s; }
  }
  const out = WANTS; out.length = 0;
  const put = (g, sg) => { if (g >= 0 && sg >= food) out.push(g); };
  put(a, sa); put(b, sb); put(c, sc);
  if (food) {
    // the foods it is short of, cheapest calories first (by its own beliefs): a hungry family farms grain before it
    // goes after dried fish
    const at = out.length;
    for (const g of FOOD) if (H.s[g] < H.t[g]) {
      const k = H.b[g] / G[g].kcal; let i = out.length;
      out.push(g);
      while (i > at && H.b[out[i - 1]] / G[out[i - 1]].kcal > k) { out[i] = out[i - 1]; i--; }
      out[i] = g;
    }
  }
  if (a >= 0 && sa < food) out.push(a); if (b >= 0 && sb < food) out.push(b); if (c >= 0 && sc < food) out.push(c);
  return out;
}
const WANTS = [];
function chainRecipe(E, H, g) {
  for (let k = 0; g >= 0 && k < 4; k++) {
    // the cheapest maker he could use: one whose tool (a kiln) he has, else the next
    const ms0 = MAKERS[g];
    if (!ms0.length) return null;
    let x = null;
    for (const m of ms0) if (feasible(E, H, m)) return m;
    for (const m of ms0) if (m.tool !== gid.kiln || H.s[gid.kiln] >= 1) { x = m; break; }
    x ||= ms0[0];
    if (x.land) return null;
    let miss = -1, ms = 0;
    for (const [i, q] of x.in) { const short = (q - H.s[i]) / q; if (short > ms && !(x.heap && E.heap[i] >= q)) { ms = short; miss = i; } }
    if (miss < 0 && x.tool === gid.kiln) miss = gid.kiln;
    g = miss;
  }
  return null;
}
function optionValue(E, H, P, x) {
  let v = 0;
  for (const [g, q] of x.out) v += q * val(H, g);
  for (const [g, q] of x.in) v -= q * (x.heap && H.s[g] < q ? 0.05 : H.b[g]);
  const prod = P.sk[x.craft] * (x.tool === gid.tool && H.s[gid.tool] < 1 ? 0.5 : 1);
  const haul = x.land && H.landScale ? Math.round(E.haul[x.id] * (H.landScale[x.land] ?? 1)) : E.haul[x.id];
  return (v / (labOf(E, x) + haul)) * prod;
}
// labour one batch takes: a field in drought needs more tending (watering, a thinner crop) for the same harvest
const labOf = (E, x) => (x.land && x.land.startsWith('field') && E.dry < 1 ? Math.round(x.L / E.dry) : x.L);
function houseValue(E, H, P) {
  const p = H.proj;
  if (!p || E.w < p.until) return -1;
  const part = HOUSE[p.part];
  if (!p.reserved) for (const [g, q] of part.inL) if (H.s[g] < q) return -1;
  // a roof over his own family: worth the materials and the labour, more the longer they have waited
  let m = 0; for (const [g, q] of part.inL) m += q * H.b[g];
  const waitBoost = 1 + Math.min(1, (E.w - p.start) / 104);
  return ((m + part.L) / part.L) * 1.2 * waitBoost * P.sk[CRAFTS.indexOf('build')];
}
function work(E, P) {
  const H = E.H.get(P.hh);
  if (!H) return;
  let avail = WEEK_L * P.fac;
  P.last = E.logNow ? P.last || [] : null;
  // promised labour first
  if (P.pledge) { const { job, d } = P.pledge, eff = Math.min(d, avail); if (P.pledge.coop && job.hours) job.hours.set(P.hh, (job.hours.get(P.hh) || 0) + eff); job.left -= eff * P.sk[job.craft]; avail -= eff; E.yr.crafts[job.craft] += eff; checkDone(E, job); }
  // a big job of his own carries on
  if (P.job && P.job.left > 0) {
    const j = P.job, use = avail;
    if (j.hours) j.hours.set(P.hh, (j.hours.get(P.hh) || 0) + use);
    j.left -= use * P.sk[j.craft]; avail = 0; E.yr.crafts[j.craft] += use;
    if (P.last) P.last.push(`worked on ${R[j.r].name.replace('_', ' ')} (${Math.max(0, Math.round(j.left / 10))} days left)`);
    checkDone(E, j);
    return;
  }
  for (let pass = 0; pass < 2 && avail > 1; pass++) {
    // options: recipes he can do now, his household's house, rest
    // rest is worth a fixed share of what his household's goods are worth to it: beliefs have no fixed unit (there is
    // no money), so leisure is weighed in the same units
    const restV = REST_V * H.lvl;
    let best = null, bv = restV, pick = null;
    const hv = houseValue(E, H, P);
    const opts = [];
    // the recipes he knows: his three most practised crafts, and two he happens to think of
    const top = P.top || (P.top = [0, 1, 2]);
    for (let k = 0; k < 3; k++) for (const x of BY_CRAFT[top[k]]) if (feasible(E, H, x)) opts.push([x, optionValue(E, H, P, x)]);
    for (let k = 0; k < 2; k++) { const x = R[E.r.int(0, R.length - 1)]; if (x.craft !== top[0] && x.craft !== top[1] && x.craft !== top[2] && feasible(E, H, x)) opts.push([x, optionValue(E, H, P, x)]); }
    if (hv > 0) opts.push(['house', hv]);
    // what the household lacks most: the recipe that makes it is in mind too
    const mk = needRecipe(E, H);
    if (mk && !opts.some(o => o[0] === mk)) opts.push([mk, optionValue(E, H, P, mk)]);
    if (!opts.length) break;
    // needs before habit: the house, or making what the household lacks, if it clears his aspiration
    let need = null;
    for (const o of opts) if ((o[0] === 'house' || o[0] === mk) && o[1] > restV && (!need || o[1] > need[1])) need = o;
    if (need) pick = need;
    else if (E.r.f() < EXPLORE) pick = opts[E.r.int(0, opts.length - 1)];
    else {
      // habit order: his crafts by propensity; the first that clears his aspiration
      for (const c of top) {
        for (const o of opts) { const oc = o[0] === 'house' ? CRAFTS.indexOf('build') : o[0].craft; if (oc === c && o[1] >= P.asp * 0.9 && o[1] > restV) { pick = o; break; } }
        if (pick) break;
      }
      if (!pick) for (const o of opts) { const v = o[1] * (1 + 0.1 * (E.r.f() * 2 - 1)); if (v > bv) { bv = v; best = o; } }
      pick ||= best;
    }
    if (!pick) { E.yr.rest += avail; if (P.last) P.last.push('rested'); break; }
    const used = pick[0] === 'house' ? doHouse(E, H, P, avail) : doRecipe(E, H, P, pick[0], avail);
    P.asp += 0.1 * (pick[1] - P.asp);
    if (used <= 0) break;
    avail -= used;
  }
}
// small recipes: as many whole batches as the labour, the inputs and the land allow; a big one becomes a job
function doRecipe(E, H, P, x, avail) {
  const prod = P.sk[x.craft] * (x.tool === gid.tool && H.s[gid.tool] < 1 ? 0.5 : 1);
  const haul = x.land && H.landScale ? Math.round(E.haul[x.id] * (H.landScale[x.land] ?? 1)) : E.haul[x.id];
  const cost = labOf(E, x) + haul;
  if (cost > WEEK_L) {
    // a job over weeks: take the inputs now (work in progress), the output when the labour and the wait are done
    reserve(E, H, x);
    P.job = { r: x.id, left: cost, craft: x.craft, owner: P, H, vpt: optionValue(E, H, P, x), wait: x.wait, isJob: true };
    E.yr.starts++;
    if (P.last) P.last.push(`began ${x.name.replace('_', ' ')}`);
    const j = P.job; j.left -= avail * prod; E.yr.crafts[x.craft] += avail; checkDone(E, j);
    return avail;
  }
  let lab = avail * prod + (P.carryR === x.id ? P.carry : 0), n = Math.floor(lab / cost);
  if (x.land) n = Math.min(n, E.cap[x.land]);
  if (x.id === FELL && E.trees < 4000 && hasIdea(P, E, 'wood_quota')) n = Math.min(n, 2);
  for (const [g, q] of x.in) n = Math.min(n, Math.floor((H.s[g] + (x.heap ? E.heap[g] : 0)) / q));
  if (n <= 0) { P.carryR = x.id; P.carry = lab; E.yr.crafts[x.craft] += avail; return avail; }
  const usedLab = n * cost;
  P.carryR = x.id; P.carry = Math.max(0, lab - usedLab);
  for (const [g, q] of x.in) take(E, H, g, q * n, x.heap);
  if (x.land) { E.cap[x.land] -= n; E.raw += x.raw * n; if (x.name === 'fell_timber') E.trees -= n; if (x.land === 'shore' && x.name === 'fish') E.fish -= n; if (E.regime?.onHarvest) E.regime.onHarvest(E, H, P, x, n); }
  recipeFlow(E, x, n);
  for (const [g, q] of x.out) { H.s[g] += q * n; E.yr.made[g] += q * n; }
  for (const [g, q] of x.waste) { E.heap[g] += q * n; E.wasteOut += q * n * G[g].g; }
  E.air += x.air * n;
  wearTool(E, H, x, n);
  const spent = Math.min(avail, usedLab / prod);
  E.yr.crafts[x.craft] += spent;
  const v = optionValue(E, H, P, x) * spent;
  P.earned[x.craft] += Math.max(0, v);
  if (P.last) P.last.push(`${x.name.replace('_', ' ')} ×${n}`);
  return Math.max(spent, 1);
}
// the goods-flow sheet: grams from one node to another over the log year (land, goods, and ends: eaten, burnt, houses,
// rotted, waste, air); only recorded in the log year
function flow(E, a, b, grams) { if (!E.logNow || grams <= 0) return; const k = a + '>' + b; E.flows.set(k, (E.flows.get(k) || 0) + grams); }
function recipeFlow(E, x, n) {
  if (!E.logNow) return;
  const outG = x.out.reduce((s, [g, q]) => s + q * G[g].g, 0), wasteG = x.waste.reduce((s, [g, q]) => s + q * G[g].g, 0), tot = outG + wasteG + x.air;
  if (x.land) for (const [g, q] of x.out) flow(E, x.land, GN[g], q * n * G[g].g);
  for (const [i, qi] of x.in) {
    const m = qi * n * G[i].g;
    for (const [o, qo] of x.out) flow(E, GN[i], GN[o], (m * qo * G[o].g) / tot);
    flow(E, GN[i], 'waste', (m * wasteG) / tot); flow(E, GN[i], 'air', (m * x.air) / tot);
  }
}
function take(E, H, g, q, heapOk) {
  const own = Math.min(H.s[g], q);
  H.s[g] -= own;
  if (q > own) { E.heap[g] -= q - own; E.recycled += (q - own) * G[g].g; }
}
function wearTool(E, H, x, n) {
  if (x.tool === gid.tool && H.s[gid.tool] > 0 && E.r.f() < n / 120) { H.s[gid.tool]--; E.heap[gid.scraps] += G[gid.tool].g / G[gid.scraps].g; E.wasteOut += G[gid.tool].g; }
  if (x.tool === gid.kiln && E.r.f() < 1 / 40) { H.s[gid.kiln]--; E.heap[gid.rubble] += G[gid.kiln].g / G[gid.rubble].g; E.wasteOut += G[gid.kiln].g; }
}
function reserve(E, H, x) { let m = 0; for (const [g, q] of x.in) { take(E, H, g, q, x.heap); m += q * G[g].g; } E.wipG += m; }
function unreserve(E, j, to) {
  if (!j.isJob) return;
  const x = R[j.r]; let m = 0;
  for (const [g, q] of x.in) { m += q * G[g].g; if (to) to[g] += q; }
  E.wipG -= m;
  if (!to) E.left += m;
}
function checkDone(E, j) {
  if (j.left > 0 || j.closed) return;
  if (j.isJob) { j.closed = true; j.until = E.w + (j.wait || 0); j.owner.job = null; if (j.wait) E.pending.push(j); else finishJob(E, j); }
  else houseStep(E, j.H, j);
}
function finishJob(E, j) {
  const x = R[j.r], H = E.H.get(j.H.id) || null, s = H ? H.s : E.heap;
  let m = 0; for (const [g, q] of x.in) m += q * G[g].g;
  E.wipG -= m;
  recipeFlow(E, x, 1);
  if (!E.regime?.onOutput || !E.regime.onOutput(E, H || j.H, j.owner, x, 1, j)) {
    for (const [g, q] of x.out) { s[g] += q; E.yr.made[g] += q; }
  }
  for (const [g, q] of x.waste) { E.heap[g] += q; E.wasteOut += q * G[g].g; }
  E.air += x.air;
  if (H) wearTool(E, H, x, 1);
  j.owner.earned[x.craft] += Math.max(0, j.vpt * (x.L + E.haul[x.id]));
}

// ------------------------------------------------------------------------------------------------ houses
function doHouse(E, H, P, avail) {
  const p = H.proj, part = HOUSE[p.part], c = CRAFTS.indexOf('build');
  if (!p.reserved) {
    let m = 0; for (const [g, q] of part.inL) { H.s[g] -= q; m += q * G[g].g; flow(E, GN[g], 'houses', q * G[g].g); }
    E.wipG += m; p.reserved = true; p.left = part.L; p.H = H; p.craft = c; p.vpt = houseValue(E, H, P);
  }
  p.left -= avail * P.sk[c];
  E.yr.crafts[c] += avail; P.earned[c] += p.vpt * avail;
  if (P.last) P.last.push(`built the ${part.part}`);
  if (p.left <= 0) houseStep(E, H, p);
  return avail;
}
function houseStep(E, H, p) {
  if (p.left > 0 || !p.reserved) return;
  const part = HOUSE[p.part];
  E.wipG -= part.g; E.inUseG += part.g; p.reserved = false;
  p.part++; p.until = E.w + part.wait;
  if (p.part >= HOUSE.length || p.roofOnly) {
    if (!p.roofOnly) { E.builds.push({ year: E.year, weeks: E.w - p.start, hh: H.id }); H.built = E.w; }
    H.house = true; H.proj = null; H.roofAt = E.w + HOUSE.find(x => x.part === 'roof').life;
  }
}
// a thatch roof lasts about 8 years: it rots to the heap and the household puts a new one on
function reroof(E, H) {
  const roof = HOUSE.findIndex(x => x.part === 'roof');
  E.inUseG -= HOUSE[roof].g; E.heap[gid.organic] += HOUSE[roof].g / G[gid.organic].g; E.wasteOut += HOUSE[roof].g;
  H.roofAt = 0;
  if (!H.proj) H.proj = { part: roof, left: HOUSE[roof].L, until: E.w, reserved: false, start: E.w, roofOnly: true };
}

// ------------------------------------------------------------------------------------------------ eating, fuel, rot
function consume(E, H) {
  let need = H.kcal;
  for (const g of FOOD) {
    if (need <= 0) break;
    const k = G[g].kcal, n = Math.min(H.s[g], Math.ceil(need / k));
    H.s[g] -= n; need -= n * k; E.air += n * G[g].g; flow(E, GN[g], 'eaten', n * G[g].g);
  }
  H.hunger = Math.max(0, need) / H.kcal;
  E.yr.hungerW += H.hunger * H.m; E.yr.personW += H.m; E.yr.hungerC += H.hunger * H.hunger * H.m;   // felt cost (L2, deficit²)
  // a week's cooking fire: 10 kg of wood, or straw, or scraps from the heap
  const wood = H.b[gid.firewood], straw = 10 * H.b[gid.straw];
  const fuel = straw < wood ? FUEL_STRAW_FIRST : FUEL_WOOD_FIRST;
  H.cold = 1;
  for (const [g, q] of fuel) if (H.s[g] >= q) { H.s[g] -= q; burn(E, q * G[g].g); flow(E, GN[g], 'burnt', q * G[g].g); H.cold = 0; break; }
  if (H.cold && E.heap[gid.scraps] >= 20) { E.heap[gid.scraps] -= 20; E.recycled += 20 * G[gid.scraps].g; burn(E, 20 * G[gid.scraps].g); H.cold = 0.5; }
  E.yr.fuelOut = (E.yr.fuelOut || 0) + H.cold * H.m;                // person-weeks short of cooking fire (0.5 on heap scraps)
  if (H.s[gid.cloth] < H.m) { H.cold = Math.min(1, H.cold + 0.5); E.yr.clothOut = (E.yr.clothOut || 0) + H.m; }
  E.yr.coldW += H.cold; E.yr.coldC += H.cold * H.cold * H.m;
}
function burn(E, g) { const ash = Math.floor(g / 20 / G[gid.ash].g); E.heap[gid.ash] += ash; E.air += g - ash * G[gid.ash].g; E.wasteOut += ash * G[gid.ash].g; }
function rot(E, s, r, H) {
  for (let g = 0; g < NG; g++) {
    const x = G[g], n0 = s[g];
    if (!n0 || !x.life) continue;
    const exp = n0 / x.life, n = Math.min(n0, Math.floor(exp) + (r.f() < exp % 1 ? 1 : 0));
    if (!n) continue;
    s[g] -= n; flow(E, GN[g], 'rotted', n * x.g);
    if (x.rot === -1) E.air += n * x.g;
    else { E.heap[x.rot] += n * x.rotN; E.wasteOut += n * x.g; }
    if (H && H.recvU[g] > 0) { H.a[g] = Math.max(0.05, H.a[g] - 0.02); }
  }
}

// ------------------------------------------------------------------------------------------------ the year's row
function median(a) { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; }
// a good's price this year: the mean price it changed hands at (in the traders' own price levels); a good nobody traded
// is priced at the median household belief
export function prices(E) { const out = {}; const Hs = [...E.H.values()], yr = E.yr; for (let g = 0; g < NG; g++) out[GN[g]] = yr && yr.pn[g] >= 5 ? yr.pv[g] / yr.pn[g] : median(Hs.map(H => H.b[g] / (H.lvl || 1))); return out; }
function yearRow(E, T) {
  const yr = E.yr, price = prices(E), Hs = [...E.H.values()];
  const wealth = Hs.map(H => { let w = H.bal || 0; for (let g = 0; g < NG; g++) w += H.s[g] * price[GN[g]]; if (H.built) w += houseWorth(price); return w; });
  const types = [...yr.pair.entries()].filter(([, v]) => v.n >= 20 && v.sellers.size >= 5).map(([k, v]) => ({ y: GN[(k / NG) | 0], x: GN[k % NG], n: v.n, sellers: v.sellers.size }));
  const media = [];
  for (let g = 0; g < NG; g++) if (yr.deals && yr.paid[g] / yr.deals >= 0.25) media.push({ good: GN[g], share: yr.paid[g] / yr.deals, passed: yr.recv[g] ? yr.passed[g] / yr.recv[g] : 0 });
  const firms = [...yr.hires.values()].map(m => [...m.values()].filter(n => n >= 4).length).filter(n => n > 0);
  const crafts = {}; let tot = 0; for (let c = 0; c < NC; c++) tot += yr.crafts[c];
  for (let c = 0; c < NC; c++) crafts[CRAFTS[c]] = +(yr.crafts[c] / Math.max(1, tot)).toFixed(3);
  const acc = {}; for (let g = 0; g < NG; g++) acc[GN[g]] = +median(Hs.map(H => H.a[g])).toFixed(2);
  const occ = {}; for (const P of E.workers) { const c = CRAFTS[topCraft(P)]; occ[c] = (occ[c] || 0) + 1; }
  return {
    year: T.year, pop: [...E.H.values()].reduce((s, H) => s + H.m, 0), households: Hs.length, workers: E.workers.length,
    deals: yr.deals, tries: yr.tries, types, media, price, acc, firms, crafts, occ, gini: gini(wealth),
    hunger: yr.personW ? yr.hungerW / yr.personW : 0, felt: { hunger: yr.personW ? yr.hungerC / yr.personW : 0, cold: yr.personW ? yr.coldC / yr.personW : 0 }, cold: yr.coldW / Math.max(1, Hs.length * 52), rest: yr.rest / Math.max(1, tot + yr.rest),
    builds: E.builds.filter(b => b.year === T.year), projects: Hs.filter(H => H.proj && !H.proj.roofOnly).length, houses: Hs.filter(H => H.house).length,
    made: Object.fromEntries([...yr.made].map((n, g) => [GN[g], n]).filter(([, n]) => n)), heap: Object.fromEntries([...E.heap].map((n, g) => [GN[g], n]).filter(([, n]) => n)),
    mass: massCheck(E), trees: Math.round(E.trees), fish: Math.round(E.fish),
    ideas: yr.ideas,
    ...(E.regime ? { regime: E.regime.id, ledgerSupply: E.regime.state.ledgerSupply, outsideBal: E.regime.state.outsideBal, fines: E.regime.state.fines, gifts: E.regime.state.gifts } : {}),
  };
}
export function houseWorth(price) { let w = 0; for (const p of HOUSE) { for (const [g, q] of p.inL) w += q * price[GN[g]]; w += p.L; } return w; }
export function gini(xs) {
  const a = xs.filter(x => x >= 0).sort((x, y) => x - y), n = a.length;
  if (n < 2) return 0;
  let cum = 0, sum = 0; for (let i = 0; i < n; i++) { cum += (i + 1) * a[i]; sum += a[i]; }
  return sum ? (2 * cum) / (n * sum) - (n + 1) / n : 0;
}
// the five tracked people's weeks, in the log year
function logWeek(E, T) {
  // the town's week: food held, how hungry households are, how much of the field was left unused
  let grain = 0, hun = 0, n = 0; for (const H of E.H.values()) { grain += H.s[gid.grain]; hun += H.hunger * H.m; n += H.m; }
  (E.town ||= []).push({ w: E.w % 52, grain, hunger: n ? hun / n : 0, fieldLeft: E.cap.field });
  for (const id of E.track) {
    const P = E.P.get(id), p = T.people[id];
    if (!P) continue;
    const H = E.H.get(P.hh);
    E.log.push({ id, w: E.w % 52, did: P.last ? P.last.join('; ') : '', hunger: H ? +H.hunger.toFixed(2) : null, food: H ? H.s[gid.grain] : 0 });
    P.last = [];
  }
}
export { GN, CRAFTS };
