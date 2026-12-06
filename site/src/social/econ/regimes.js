// Block 2 · E3: Financial & Economic Regimes R1–R8 (plan 08 §8e, §12).
// Rule swaps on top of the same town, physics, and minds:
//   R1  Barter           goods only, strict double coincidence of wants (B must want A's payment good)
//   R2  Commodity money  one durable good (salt) accepted by all as medium of exchange
//   R3  Ledger currency  conserved integer balances per household, credit limit + yearly interest
//   R3b Mutual credit    zero-sum conserved integer balances, no interest, credit limit
//   R4  Gift economy     no prices; give spare goods to needy contacts; 8-entry gift memory, shame = takes - gives
//   R5  Ostrom commons   shared raw patches, yearly quota per household, monitor chance, fine
//   R6  Planned alloc    yearly planner with stale, noisy reports sets craft quotas & rations; soft budget
//   R7  Tax + Transfer   flat yearly wealth tax -> flat UBI transfer on top of R2 or R3
//   R8  Co-op            output split proportionally by hours worked across participating households
import { G, GN, NG, gid, CRAFTS, LAND } from './goods.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const LANDS = Object.keys(LAND);

export const REGIME_IDS = ['R1', 'R2', 'R3', 'R3b', 'R4', 'R5', 'R6', 'R7', 'R8', 'R9'];

export function createRegime(E, opts = {}) {
  const id = opts.regime;
  if (!id || id === 'R0') return null;

  const baseId = id === 'R7' ? (opts.baseRegime || 'R2') : id === 'R9' ? 'R3' : id;
  const moneyGood = opts.moneyGood ?? gid.salt;
  const creditLimit = opts.creditLimit ?? 120;
  const interestRate = id === 'R3b' ? 0 : id === 'R9' ? 0.02 : (opts.interestRate ?? 0.05);
  const initialBal = id === 'R3b' ? 0 : (opts.initialBal ?? 100);
  const taxRate = opts.taxRate ?? 0.08;
  const monitorP = opts.monitorP ?? 0.25;
  const fineFrac = opts.fineFrac ?? 0.25;
  const noiseLevel = opts.noiseLevel ?? 0.25;

  const state = {
    id,
    baseId,
    moneyGood,
    creditLimit,
    interestRate,
    initialBal,
    taxRate,
    monitorP,
    fineFrac,
    noiseLevel,
    ledgerSupply: 0,
    outsideBal: 0,
    defaults: 0,
    lastYearDefaults: 0,
    fines: 0,
    gifts: 0,
    taxMoved: 0,
    quotas: null,
    planReport: null,
    planPriorities: null,
  };

  const hooks = {
    id,
    state,

    onEnsureH(E, H, founder) {
      if (baseId === 'R2') {
        H._mGood = moneyGood;
        H.a[moneyGood] = 1.0;
        if (founder) {
          // Give founders a small extra float of commodity money (counted in brought for M1)
          const extra = 4;
          H.s[moneyGood] += extra;
          E.brought += extra * G[moneyGood].g;
        }
      }
      if (baseId === 'R3' || baseId === 'R3b') {
        const init = founder ? initialBal : 0;
        H.bal = init;
        H.trust = 1.0;
        state.ledgerSupply += init;
      }
      if (id === 'R4') {
        H.giftMem = [];
        H.gives = 0;
        H.takes = 0;
        H.shame = 0;
      }
      if (id === 'R5') {
        H.extracted = Object.fromEntries(LANDS.map(l => [l, 0]));
        H.barred = Object.fromEntries(LANDS.map(l => [l, false]));
      }
      if (id === 'R6') {
        H.lastStock = new Int32Array(H.s);
      }
    },

    onCloseH(E, H, to, leaving) {
      if (baseId === 'R3' || baseId === 'R3b') {
        if (to) {
          to.bal = (to.bal || 0) + (H.bal || 0);
        } else if (id === 'R3b') {
          // Keep mutual credit strictly zero-sum among living households if possible
          const first = [...E.H.values()].find(x => x !== H);
          if (first) first.bal = (first.bal || 0) + (H.bal || 0);
          else state.outsideBal += (H.bal || 0);
        } else {
          state.outsideBal += (H.bal || 0);
        }
        H.bal = 0;
      }
    },

    onYearStart(E, T) {
      if (id === 'R5') {
        const nH = Math.max(1, E.H.size);
        // Sustainable yearly per-household quotas per land source
        state.quotas = {
          field: Math.max(4, Math.floor((240 * 52) / nH)),
          grove: Math.max(2, Math.floor((50 * 52) / nH)),
          woods: Math.max(2, Math.floor((160 * 52) / nH)),
          shore: Math.max(2, Math.floor((E.fish * 0.04 * 52) / nH)),
          beach: Math.max(4, Math.floor(2000 / nH)),
          pit: Math.max(4, Math.floor(2000 / nH)),
          quarry: Math.max(2, Math.floor(1000 / nH)),
        };
        for (const H of E.H.values()) {
          for (const l of LANDS) {
            H.extracted[l] = 0;
            H.barred[l] = false;
          }
        }
      }

      if (id === 'R6') {
        planYearStart(E, state);
      }
    },

    onYearEnd(E, T) {
      if (id === 'R9') {
        applyEmergentBanking(E, state);
      } else if (baseId === 'R3' && state.interestRate > 0) {
        applyInterest(E, state);
      }
      if (id === 'R7') {
        applyTaxTransfer(E, state);
      }
      if (id === 'R6') {
        for (const H of E.H.values()) H.lastStock = new Int32Array(H.s);
      }
    },
  };

  if (baseId === 'R2') {
    hooks.onWeek = (E) => { for (const H of E.H.values()) H.a[moneyGood] = 1.0; };
  }
  if (id === 'R4') hooks.trade = (E, A, B, P, Q, helpers) => giftTrade(E, A, B, P, Q, state, helpers);
  else if (baseId === 'R3' || baseId === 'R3b') hooks.trade = (E, A, B, P, Q, helpers) => ledgerTrade(E, A, B, P, Q, state, helpers);
  else if (baseId === 'R2') hooks.trade = (E, A, B, P, Q, helpers) => commodityTrade(E, A, B, P, Q, state, helpers);
  else if (id === 'R1') hooks.trade = (E, A, B, P, Q, helpers) => barterTrade(E, A, B, P, Q, helpers);

  if (id === 'R4') hooks.hire = (E, A, P, Q, B) => giftHire(E, A, P, Q, B, state);
  else if (id === 'R6') hooks.hire = (E, A, P, Q, B) => planHire(E, A, P, Q, B);
  else if (id === 'R8') hooks.hire = (E, A, P, Q, B) => coopHire(E, A, P, Q, B);
  else if (baseId === 'R3' || baseId === 'R3b') hooks.hire = (E, A, P, Q, B, helpers) => ledgerHire(E, A, P, Q, B, state, helpers);

  if (id === 'R5') {
    hooks.canHarvest = (E, H, x) => !(x.land && H.barred?.[x.land]);
    hooks.onHarvest = (E, H, P, x, n) => {
      if (!x.land || !state.quotas) return;
      H.extracted[x.land] += n;
      const quota = state.quotas[x.land] ?? 1e9;
      if (H.extracted[x.land] > quota && E.r.f() < state.monitorP) {
        state.fines++;
        H.barred[x.land] = true;
        let fined = 0;
        for (const [g] of x.out) {
          const takeN = Math.min(H.s[g], Math.max(1, Math.floor(H.s[g] * state.fineFrac)));
          if (takeN > 0) {
            H.s[g] -= takeN;
            E.heap[g] += takeN;
            E.wasteOut += takeN * G[g].g;
            fined += takeN;
          }
        }
        if (fined === 0 && H.s[gid.grain] > 2) {
          const takeN = Math.max(1, Math.floor(H.s[gid.grain] * 0.1));
          H.s[gid.grain] -= takeN;
          E.heap[gid.grain] += takeN;
          E.wasteOut += takeN * G[gid.grain].g;
        }
      }
    };
  }

  if (id === 'R8') {
    hooks.onOutput = (E, H, P, x, n, job) => {
      if (!job?.hours || job.hours.size === 0) return false;
      let totalHours = 0;
      for (const hrs of job.hours.values()) totalHours += hrs;
      if (totalHours <= 0) return false;
      const entries = [...job.hours.entries()].filter(([hhId]) => E.H.has(hhId));
      if (!entries.length) return false;
      for (const [g, q] of x.out) {
        const totQ = q * n;
        let given = 0;
        for (const [hhId, hrs] of entries) {
          const share = Math.floor((totQ * hrs) / totalHours);
          if (share > 0) {
            E.H.get(hhId).s[g] += share;
            given += share;
          }
        }
        const rem = totQ - given;
        if (rem > 0) {
          const lead = E.H.has(H.id) ? H : E.H.get(entries[0][0]);
          lead.s[g] += rem;
        }
        E.yr.made[g] += totQ;
      }
      return true;
    };
  }

  return hooks;
}

// ------------------------------------------------------------------------------------------------ R1: Strict Barter
// Double coincidence of wants: B only accepts payment good x if B actually wants x (B.s[x] < B.t[x])
function barterTrade(E, A, B, P, Q, { topWant, spareOf, val, updateLvl, clamp, BELIEF_PULL, PRICE_STEP, REST_V }) {
  const y0 = topWant(A);
  if (y0 >= 0 && spareOf(B, y0) <= 0 && !G[y0].kcal) B.ord[y0] = Math.max(B.ord[y0], (A.t[y0] - A.s[y0]) / 3);
  const y = topWant(A, B);
  if (y < 0) return false;
  const sB = spareOf(B, y);
  if (sB <= 0) return false;
  const need = A.t[y] - A.s[y], ra = val(A, y), rb = Math.max(B.b[y] * Math.max(B.a[y], 0.05), E.cost[y] * REST_V * B.lvl);
  E.yr.tries++;
  if (ra <= rb) { B.b[y] = Math.max(E.lo[y], E.cost[y] * REST_V * B.lvl, B.b[y] * (1 - PRICE_STEP)); updateLvl(E, B); return false; }
  const p = (ra + rb) / 2;

  // Strict double coincidence: x must be spare for A AND wanted by B (B.s[x] < B.t[x])
  let x = -1, best = 0;
  for (let g = 0; g < NG; g++) {
    if (g === y || spareOf(A, g) <= 0 || B.s[g] >= B.t[g]) continue;
    const ratio = val(B, g) / val(A, g);
    if (ratio > best) { best = ratio; x = g; }
  }
  if (x < 0) return false;

  const vb = val(B, x), va = val(A, x), sA = spareOf(A, x);
  let qy = Math.min(sB, need), qx = Math.ceil((qy * p) / vb);
  if (qx > sA) { qy = Math.floor((sA * vb) / p); qx = Math.ceil((qy * p) / vb); }
  if (qy * p < vb * 0.999 && qx === 1) qy = Math.min(sB, Math.ceil(vb / p));
  if (qy < 1 || qx < 1 || qx > sA) return false;
  const gainA = Math.min(qy, need) * ra + Math.max(0, qy - need) * A.b[y] * Math.max(A.a[y], 0.05) - qx * va;
  const gainB = qx * vb - qy * rb;
  if (gainA <= 0 || gainB <= 0) return false;

  A.s[y] += qy; B.s[y] -= qy; A.s[x] -= qx; B.s[x] += qx;
  const unit = (qy * p) / qx;
  A.b[y] = clamp(A.b[y] + BELIEF_PULL * (p - A.b[y]), E.lo[y], E.hi[y]); B.b[y] = clamp(B.b[y] + BELIEF_PULL * (p - B.b[y]), E.lo[y], E.hi[y]);
  A.b[x] = clamp(A.b[x] + BELIEF_PULL * (unit - A.b[x]), E.lo[x], E.hi[x]); B.b[x] = clamp(B.b[x] + BELIEF_PULL * (unit - B.b[x]), E.lo[x], E.hi[x]);
  if (spareOf(B, y) <= 0) B.b[y] = Math.min(E.hi[y], B.b[y] * (1 + PRICE_STEP));
  updateLvl(E, A); updateLvl(E, B);
  A.paidM[x] += qx; B.sold[y] += qy; B.ord[y] = Math.max(0, B.ord[y] - qy);
  recordDeal(E, A, B, y, x, qy, qx, p, unit);
  return true;
}

// ------------------------------------------------------------------------------------------------ R2: Commodity Money
// One durable good accepted by all; A can pay with moneyGood even from its reserve above 0 if needed
function commodityTrade(E, A, B, P, Q, state, { topWant, spareOf, val, updateLvl, clamp, BELIEF_PULL, PRICE_STEP, REST_V, passOn, received }) {
  const m = state.moneyGood;
  const y0 = topWant(A);
  if (y0 >= 0 && spareOf(B, y0) <= 0 && !G[y0].kcal) B.ord[y0] = Math.max(B.ord[y0], (A.t[y0] - A.s[y0]) / 3);
  const y = topWant(A, B);
  if (y < 0) return false;
  const sB = spareOf(B, y);
  if (sB <= 0) return false;
  const need = A.t[y] - A.s[y], ra = val(A, y), rb = Math.max(B.b[y] * Math.max(B.a[y], 0.05), E.cost[y] * REST_V * B.lvl);
  E.yr.tries++;
  if (ra <= rb) { B.b[y] = Math.max(E.lo[y], E.cost[y] * REST_V * B.lvl, B.b[y] * (1 - PRICE_STEP)); updateLvl(E, B); return false; }
  const p = (ra + rb) / 2;

  // Prefer paying with commodity money if A holds it (above 0 if urgent, or spare), else best spare good
  let x = -1, best = 0;
  if (y !== m && A.s[m] > 0) {
    const availM = spareOf(A, m) > 0 ? spareOf(A, m) : (A.hunger > 0.05 || A.proj ? A.s[m] : 0);
    if (availM > 0) { x = m; best = val(B, m) / val(A, m); }
  }
  if (x < 0) {
    for (let g = 0; g < NG; g++) {
      if (g === y || spareOf(A, g) <= 0) continue;
      const ratio = val(B, g) / val(A, g);
      if (ratio > best) { best = ratio; x = g; }
    }
  }
  if (x < 0) return false;

  const vb = val(B, x), va = val(A, x), sA = x === m ? A.s[m] : spareOf(A, x);
  let qy = Math.min(sB, need), qx = Math.ceil((qy * p) / vb);
  if (qx > sA) { qy = Math.floor((sA * vb) / p); qx = Math.ceil((qy * p) / vb); }
  if (qy * p < vb * 0.999 && qx === 1) qy = Math.min(sB, Math.ceil(vb / p));
  if (qy < 1 || qx < 1 || qx > sA) return false;
  const gainA = Math.min(qy, need) * ra + Math.max(0, qy - need) * A.b[y] * Math.max(A.a[y], 0.05) - qx * va;
  const gainB = qx * vb - qy * rb;
  if (gainA <= 0 || gainB <= 0) return false;

  A.s[y] += qy; B.s[y] -= qy; A.s[x] -= qx; B.s[x] += qx;
  const unit = (qy * p) / qx;
  A.b[y] = clamp(A.b[y] + BELIEF_PULL * (p - A.b[y]), E.lo[y], E.hi[y]); B.b[y] = clamp(B.b[y] + BELIEF_PULL * (p - B.b[y]), E.lo[y], E.hi[y]);
  A.b[x] = clamp(A.b[x] + BELIEF_PULL * (unit - A.b[x]), E.lo[x], E.hi[x]); B.b[x] = clamp(B.b[x] + BELIEF_PULL * (unit - B.b[x]), E.lo[x], E.hi[x]);
  if (spareOf(B, y) <= 0) B.b[y] = Math.min(E.hi[y], B.b[y] * (1 + PRICE_STEP));
  updateLvl(E, A); updateLvl(E, B);
  A.paidM[x] += qx; B.sold[y] += qy; B.ord[y] = Math.max(0, B.ord[y] - qy);
  passOn(E, A, x, qx); received(E, B, x, qx, y);
  B.a[x] += 0.02 * (A.a[x] - B.a[x]);
  recordDeal(E, A, B, y, x, qy, qx, p, unit);
  return true;
}

// ------------------------------------------------------------------------------------------------ R3 / R3b: Ledger Currency
function ledgerTrade(E, A, B, P, Q, state, { topWant, spareOf, val, updateLvl, clamp, BELIEF_PULL, PRICE_STEP, REST_V }) {
  const y0 = topWant(A);
  if (y0 >= 0 && spareOf(B, y0) <= 0 && !G[y0].kcal) B.ord[y0] = Math.max(B.ord[y0], (A.t[y0] - A.s[y0]) / 3);
  const y = topWant(A, B);
  if (y < 0) return false;
  const sB = spareOf(B, y);
  if (sB <= 0) return false;
  const need = A.t[y] - A.s[y], ra = val(A, y), rb = Math.max(B.b[y] * Math.max(B.a[y], 0.05), E.cost[y] * REST_V * B.lvl);
  E.yr.tries++;
  if (ra <= rb) { B.b[y] = Math.max(E.lo[y], E.cost[y] * REST_V * B.lvl, B.b[y] * (1 - PRICE_STEP)); updateLvl(E, B); return false; }
  const p = (ra + rb) / 2;

  const limA = state.id === 'R9' ? Math.round(40 + (A.house ? 80 : 0) + (A.trust || 1) * 40) : state.creditLimit;
  const creditAvail = (A.bal || 0) + limA;
  if (creditAvail < Math.max(1, Math.round(p))) return false;
  let qy = Math.min(sB, need, Math.floor(creditAvail / Math.max(1e-6, p)));
  if (qy < 1) return false;
  const pay = Math.max(1, Math.round(qy * p));
  if ((A.bal || 0) - pay < -limA) return false;

  A.s[y] += qy; B.s[y] -= qy;
  A.bal -= pay; B.bal += pay;
  if (state.id === 'R9') { A.trust = Math.min(2, (A.trust || 1) + 0.01); B.trust = Math.min(2, (B.trust || 1) + 0.01); }
  A.b[y] = clamp(A.b[y] + BELIEF_PULL * (p - A.b[y]), E.lo[y], E.hi[y]);
  B.b[y] = clamp(B.b[y] + BELIEF_PULL * (p - B.b[y]), E.lo[y], E.hi[y]);
  if (spareOf(B, y) <= 0) B.b[y] = Math.min(E.hi[y], B.b[y] * (1 + PRICE_STEP));
  updateLvl(E, A); updateLvl(E, B);
  B.sold[y] += qy; B.ord[y] = Math.max(0, B.ord[y] - qy);
  recordDeal(E, A, B, y, gid.salt, qy, pay, p, p);
  return true;
}

function ledgerHire(E, A, P, Q, B, state, { WEEK_L }) {
  if (Q.pledge || Q.job) return false;
  const job = P.job && P.job.left > WEEK_L ? P.job : A.proj && A.proj.reserved && A.proj.left > 0 ? A.proj : null;
  if (!job || !(job.vpt > Q.asp * 1.05)) return false;
  const d = 30, wage = Math.max(1, Math.round(((job.vpt + Q.asp) / 2) * d * 0.5));
  if ((A.bal || 0) - wage < -state.creditLimit) return false;
  A.bal -= wage; B.bal += wage;
  Q.pledge = { job, d };
  const yr = E.yr, emp = yr.hires.get(P.id) || new Map();
  yr.hires.set(P.id, emp); emp.set(Q.id, (emp.get(Q.id) || 0) + 1);
  return true;
}

function applyInterest(E, state) {
  let collected = 0;
  const creditors = [];
  for (const H of E.H.values()) {
    if (H.bal < 0) {
      const fee = Math.round(-H.bal * state.interestRate);
      if (fee > 0) { H.bal -= fee; collected += fee; }
    } else if (H.bal > 0) {
      creditors.push(H);
    }
  }
  if (collected > 0 && creditors.length > 0) {
    const totPos = creditors.reduce((s, H) => s + H.bal, 0);
    let given = 0;
    for (const H of creditors) {
      const share = Math.floor((collected * H.bal) / totPos);
      H.bal += share;
      given += share;
    }
    creditors[0].bal += collected - given;
  } else if (collected > 0) {
    state.ledgerSupply -= collected; // no creditors to receive it
  }
}

// R9: Endogenous interest rate from liquidity utilization + defaults, collateralized credit, and bank reserve stress
function applyEmergentBanking(E, state) {
  let deposits = 0, loans = 0, yearDefaults = 0;
  for (const H of E.H.values()) {
    if (H.bal > 0) deposits += H.bal;
    else if (H.bal < 0) loans += -H.bal;
  }
  const util = loans / Math.max(1, deposits);
  const defRate = (state.lastYearDefaults || 0) / Math.max(1, E.H.size);
  state.interestRate = Math.max(0, Math.min(0.25, 0.01 + 0.14 * util + 0.5 * defRate));

  applyInterest(E, state);

  const creditors = [...E.H.values()].filter(H => H.bal > 0).sort((a, b) => b.bal - a.bal);
  for (const H of E.H.values()) {
    const lim = Math.round(40 + (H.house ? 80 : 0) + (H.trust || 1) * 40);
    if (H.bal < -lim * 1.15) {
      yearDefaults++;
      state.defaults++;
      const writeOff = Math.floor((-H.bal - lim) * 0.6);
      if (writeOff > 0 && creditors.length) {
        const c0 = creditors[0];
        const absorb = Math.min(c0.bal, writeOff);
        c0.bal -= absorb;
        H.bal += absorb;
      }
      if (creditors.length) {
        const c0 = creditors[0];
        for (let g = 4; g < 20; g++) {
          const sp = Math.max(0, H.s[g] - H.t[g]);
          const seize = Math.floor(sp * 0.2);
          if (seize > 0) { H.s[g] -= seize; c0.s[g] += seize; }
        }
      }
      H.trust = Math.max(0.2, (H.trust || 1) * 0.5);
    } else if (H.bal >= 0) {
      H.trust = Math.min(2, (H.trust || 1) + 0.05);
    }
  }
  state.lastYearDefaults = yearDefaults;
}

// ------------------------------------------------------------------------------------------------ R4: Gift Economy
function giftTrade(E, A, B, P, Q, state, { topWant, spareOf }) {
  const y = topWant(A, B);
  if (y < 0) return false;
  const sB = spareOf(B, y);
  if (sB <= 0) return false;
  // Shame check: refuse non-emergency gifts if recipient has high accumulated shame
  if ((A.shame || 0) > 6 && A.hunger <= 0.05) return false;
  const qy = Math.min(sB, A.t[y] - A.s[y]);
  if (qy < 1) return false;

  A.s[y] += qy; B.s[y] -= qy;
  B.sold[y] += qy; B.ord[y] = Math.max(0, B.ord[y] - qy);
  A.takes = (A.takes || 0) + 1;
  B.gives = (B.gives || 0) + 1;
  A.shame = A.takes - (A.gives || 0);
  B.shame = (B.takes || 0) - B.gives;
  pushGiftMem(A, { dir: 'take', with: B.id, g: y, q: qy, w: E.w });
  pushGiftMem(B, { dir: 'give', with: A.id, g: y, q: qy, w: E.w });
  state.gifts++;
  recordDeal(E, A, B, y, y, qy, 0, B.b[y], B.b[y]);
  return true;
}

function pushGiftMem(H, entry) {
  H.giftMem.push(entry);
  if (H.giftMem.length > 8) H.giftMem.shift();
}

function giftHire(E, A, P, Q, B, state) {
  if (Q.pledge || Q.job) return false;
  const job = A.proj && A.proj.reserved && A.proj.left > 0 ? A.proj : null;
  if (!job || (A.shame || 0) > 6) return false;
  const d = 30;
  Q.pledge = { job, d };
  A.takes = (A.takes || 0) + 1; B.gives = (B.gives || 0) + 1;
  A.shame = A.takes - (A.gives || 0); B.shame = (B.takes || 0) - B.gives;
  pushGiftMem(A, { dir: 'take', with: B.id, g: -1, q: d, w: E.w });
  pushGiftMem(B, { dir: 'give', with: A.id, g: -1, q: d, w: E.w });
  state.gifts++;
  const yr = E.yr, emp = yr.hires.get(P.id) || new Map();
  yr.hires.set(P.id, emp); emp.set(Q.id, (emp.get(Q.id) || 0) + 1);
  return true;
}

// ------------------------------------------------------------------------------------------------ R6: Planned Allocation
function planYearStart(E, state) {
  const Hs = [...E.H.values()];
  if (!Hs.length) return;
  const r = E.r0;
  // Stale & noisy reports from last year's stocks
  let repGrain = 0, repWood = 0, repBrick = 0, totalNeedGrain = 0, totalNeedWood = 0;
  for (const H of Hs) {
    const noise = 1 + (r.f() * 2 - 1) * state.noiseLevel;
    const prev = H.lastStock || H.s;
    repGrain += prev[gid.grain] * noise;
    repWood += prev[gid.firewood] * noise;
    repBrick += prev[gid.brick] * noise;
    totalNeedGrain += H.m * 4 * 52;
    totalNeedWood += 52;
  }
  state.planReport = { repGrain, repWood, repBrick };

  // Planner redistributes surplus grain, firewood, and brick toward household needs (100% conserved)
  for (const [g, targetFn] of [
    [gid.grain, H => Math.ceil((20 * H.kcal) / G[gid.grain].kcal)],
    [gid.firewood, () => 6],
    [gid.brick, H => (H.proj ? 200 : 0)],
  ]) {
    let pool = 0;
    for (const H of Hs) {
      const keep = targetFn(H);
      if (H.s[g] > keep) {
        const takeN = Math.floor((H.s[g] - keep) * 0.6);
        H.s[g] -= takeN;
        pool += takeN;
      }
    }
    if (pool <= 0) continue;
    const needy = Hs.filter(H => H.s[g] < targetFn(H));
    const recips = needy.length ? needy : Hs;
    const each = Math.floor(pool / recips.length);
    let rem = pool - each * recips.length;
    for (const H of recips) {
      const add = each + (rem > 0 ? 1 : 0);
      if (rem > 0) rem--;
      H.s[g] += add;
    }
  }

  // Nudge worker propensities based on noisy planner assessment
  const grainShort = repGrain < totalNeedGrain * 0.5;
  const woodShort = repWood < totalNeedWood * 0.5;
  const farmC = CRAFTS.indexOf('farm'), groveC = CRAFTS.indexOf('grove'), brickC = CRAFTS.indexOf('brick');
  for (const P of E.workers) {
    if (grainShort) P.pr[farmC] *= 1.15;
    if (woodShort) P.pr[groveC] *= 1.15;
    if (!grainShort && repBrick < Hs.length * 100) P.pr[brickC] *= 1.1;
  }
}

function planHire(E, A, P, Q, B) {
  // Soft budget constraint: firms/projects can always hire without upfront goods payment
  if (Q.pledge || Q.job) return false;
  const job = P.job && P.job.left > 60 ? P.job : A.proj && A.proj.reserved && A.proj.left > 0 ? A.proj : null;
  if (!job || !(job.vpt > Q.asp * 0.95)) return false;
  Q.pledge = { job, d: 30 };
  const yr = E.yr, emp = yr.hires.get(P.id) || new Map();
  yr.hires.set(P.id, emp); emp.set(Q.id, (emp.get(Q.id) || 0) + 1);
  return true;
}

// ------------------------------------------------------------------------------------------------ R7: Tax + Transfer Overlay
function applyTaxTransfer(E, state) {
  const Hs = [...E.H.values()];
  if (Hs.length < 2) return;

  if (state.baseId === 'R3') {
    let pool = 0;
    for (const H of Hs) {
      let w = Math.max(0, H.bal || 0);
      for (let g = 0; g < NG; g++) w += H.s[g] * E.cost[g];
      if (H.house) w += 500;
      const tax = Math.min(Math.max(0, H.bal), Math.round(w * state.taxRate));
      if (tax > 0) { H.bal -= tax; pool += tax; }
    }
    if (pool > 0) {
      const share = Math.floor(pool / Hs.length);
      let rem = pool - share * Hs.length;
      for (const H of Hs) {
        H.bal += share + (rem > 0 ? 1 : 0);
        if (rem > 0) rem--;
      }
      state.taxMoved += pool;
    }
    return;
  }

  // R2 commodity money tax + flat transfer in moneyGood (mass-conserved)
  const m = state.moneyGood;
  let pool = 0;
  for (const H of Hs) {
    if (H.s[m] > 1) {
      const tax = Math.max(1, Math.floor(H.s[m] * state.taxRate));
      const actual = Math.min(H.s[m] - 1, tax);
      H.s[m] -= actual;
      pool += actual;
    }
  }
  if (pool > 0) {
    const share = Math.floor(pool / Hs.length);
    let rem = pool - share * Hs.length;
    for (const H of Hs) {
      H.s[m] += share + (rem > 0 ? 1 : 0);
      if (rem > 0) rem--;
    }
    state.taxMoved += pool;
  }
}

// ------------------------------------------------------------------------------------------------ R8: Co-op
function coopHire(E, A, P, Q, B) {
  if (Q.pledge || Q.job) return false;
  const job = P.job && P.job.left > 60 ? P.job : A.proj && A.proj.reserved && A.proj.left > 0 ? A.proj : null;
  if (!job || !(job.vpt > Q.asp * 0.85)) return false;
  Q.pledge = { job, d: 30, coop: true };
  if (!job.hours) job.hours = new Map([[A.id, 60]]);
  const yr = E.yr, emp = yr.hires.get(P.id) || new Map();
  yr.hires.set(P.id, emp); emp.set(Q.id, (emp.get(Q.id) || 0) + 1);
  return true;
}

// ------------------------------------------------------------------------------------------------ Shared helper
function recordDeal(E, A, B, y, x, qy, qx, p, unit) {
  const yr = E.yr, key = y * NG + x;
  const l = (A.lvl + B.lvl) / 2;
  yr.pv[y] += p / l; yr.pn[y]++;
  if (qx > 0 && x !== y) { yr.pv[x] += unit / l; yr.pn[x]++; }
  yr.deals++;
  if (qx > 0) yr.paid[x]++;
  let pr = yr.pair.get(key);
  if (!pr) yr.pair.set(key, pr = { n: 0, sellers: new Set(), qy: 0, qx: 0 });
  pr.n++; pr.sellers.add(B.id); pr.qy += qy; pr.qx += qx;
}
