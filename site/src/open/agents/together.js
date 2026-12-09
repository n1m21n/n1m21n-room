// Plan 31 T2, the together shape (L5): days off are not written anywhere. Each morning every worker weighs resting
// against working. Resting relieves strain (L1) and, if their friends and kin are free too, the need to belong (L2).
// Working brings the day's pay (L3). Nobody knows who will be free: each worker expects it from cues they can see in
// the sky (the moon's day, the sun's day of the year) and learns from who actually was (L4, L6, L7). Whether shared
// days off, a week or yearly feasts appear is up to them.
// T2b, the market (exchange shape): sellers sell only when buyers come, and buyers come only when sellers are there.
// A household eats from its stock every day and refills it with one trip; a seller's takings that day are the
// buyers present shared among the sellers present. Both sides learn who turns up from the same sky cues.
//   restDays(T, { years, social, market, seed }) -> { share, sellers, buyers per day, workers, hoursPerWeek, day0 }
import { ties } from '../../social/graph.js';
import { isHere, householdOf } from '../../social/town.js';
import { DAY } from '../../social/day.js';
import { DRIVE_WEIGHTS } from '../../sim/reward.js';
import { rngFor } from '../../sim/rng.js';
import { strainAfter, strainDeficit, cost, relief, pickFirst, choose, predict, learn, moonDay, MOON_DAYS, FULL_MOON, BODY } from './laws.js';
import { sickOn } from './clinic.js';
import { YEAR, Y0 } from '../../world/events.js';
import { LIVING, LOAN } from '../../social/kit.js';
import { walkHours, workplaceOf, homeOf, marketOf, stallsAt, seatsAt, isPlan, nearestPlace } from './reach.js';
import { MEET, SELLS } from './found.js';
import { stallRoom } from '../citygen.js';

// how the need to belong builds: a deficit of 1 after two weeks without seeing friends and kin outside the house
export const BELONG = { daysToLonely: 14 };
// L4 learning rate and L3 noise come from the person (mind): a steady, open mind learns faster, a nervous one is noisier
const rateOf = t => 0.05 + 0.1 * (t.O ?? 0.5);
const tempOf = t => 0.05 + 0.15 * (t.N ?? 0.5);
// a day's pay is worth what it does for the household's bills: the year's needs (the town's floor of living per head,
// the rent, the loan due) against what the purse holds. The felt cost is the same as every other want (deficit², the
// census's own money measure); the hours anyone works are whatever that relief buys against the body. No weight is
// tuned to a survey: ILOSTAT's ~48 h is only the check (lab case together)
// a trip to buy food: what one person carries home on foot, what a person eats a day (the trip's length is the walk to
// the market and back, reach.js)
export const CARRY = { kg: 12, foodKgPerDay: 0.7 };
// what one stall sells in a whole day: a seller who turns up brings this times the share of the day they stay. Only as
// many sellers as the street has stalls get one; the rest sell what they carried in (CARRY.kg) off a cloth
export const STALL = { kgPerDay: 60 };
// who sells to the public (by trade)
// how finely a worker can cut their day: in half hours
const DAY_STEP = 0.5;
export { SELLS };                                                                            // found.js holds it

const works = p => isHere(p) && p.occ && p.occ !== 'retired';
const adult = T => p => isHere(p) && T.year - p.born >= 15;
const gauss = r => Math.sqrt(-2 * Math.log(1 - r.next())) * Math.cos(2 * Math.PI * r.next());
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);

// Round 2 (the square): friends outside the house are not met for free. They are met where people turn up, and the
// one place everyone can turn up is the market square. Going out costs a trip (L1); it can fill the larder (if you
// shop for the house) and meets whichever of your ties are there, so its worth rises with turnout (L5, together).
// Each person expects their ties' turnout from the sky (L7) and learns it only when they go and see (L6).
// Round 3 (the street): the square is not the only place ties turn up. Anyone whose own street has somewhere to sit out
// of doors can go there instead, a short walk; there they meet only the ties who live on that street and came out too.
// Which one is worth more is the person's own guess of who will be there (learned, as at the square).
//   near: 'built' (the street plan's seats), 'all' (every home street has one), 'none' (lab ablations)
export function restDays(T, { years = 5, social = 1, market = true, seed = 'rest', from = 0, keep = 0, ahead = 7, near = 'built' } = {}) {
  const G = ties(T), P = T.people.filter(adult(T)), at0 = new Map(P.map((p, i) => [p.id, i]));
  const m = P.length, day0 = (T.year - Y0) * YEAR + from, days = years * YEAR;
  const kept = keep ? P.map(() => new Uint16Array(keep)) : null, K0 = days - keep;   // the last `keep` days: bit 1 rest, bit 2 out, bit 9 out on the street
  const r = rngFor(seed, T.seed);
  const A = P.map((p, i) => {
    const link = [];
    for (const [q, w] of G.get(p.id) || []) if (T.people[q].hh !== p.hh && at0.has(q)) link.push([at0.get(q), w]);
    const h = householdOf(T, p), ms = h ? h.members.size : 1, work = works(p), wp = work ? workplaceOf(T, p) : null;
    // the walk to work and back is the walk between the two real places; a trade run from home has none; a job at a place
    // not built yet keeps the old guess and is counted as unmeasured
    const commute = !work ? 0 : wp?.home ? 0 : wp?.chunk ? walkHours(homeOf(T, p), wp.chunk) ?? DAY.commute : DAY.commute;
    return {
      i, p, link, work, sells: work && market && SELLS.has(p.occ), commute, unbuilt: work && !wp,
      hours: work ? DAY.workLen[0] + r.next() * (DAY.workLen[1] - DAY.workLen[0]) : 0,
      perDay: ((h ? h.money / ms : 0) + (p.inc || 0)) / YEAR, pay: (p.inc || 0) / YEAR,
      strain: 0, belong: r.next(), seen: [new Float32Array(MOON_DAYS), new Float32Array(YEAR)],
      S: [new Float32Array(MOON_DAYS), new Float32Array(YEAR)], B: [new Float32Array(MOON_DAYS), new Float32Array(YEAR)],
      F: [new Float32Array(MOON_DAYS), new Float32Array(YEAR)], near: [new Float32Array(MOON_DAYS), new Float32Array(YEAR)], Sm: 0.5, Bm: 0.5, rate: rateOf(p.traits || {}), temp: tempOf(p.traits || {}), worked: 0, paid: 0, out: 0, house: null,
    };
  });
  // one shopper a household: someone at home if there is one, else a worker
  const H = market ? [...T.hh.values()].filter(h => h.members.size).map(h => {
    const ms = [...h.members].map(id => T.people[id]).filter(adult(T));
    const shopper = ms.find(q => !works(q)) || ms[0];
    if (!shopper) return null;
    const mk = marketOf(T, homeOf(T, shopper)), trip = 2 * (walkHours(homeOf(T, shopper), mk) ?? 0);
    const hh = { a: at0.get(shopper.id), trip, K: Math.max(1, CARRY.kg / (CARRY.foodKgPerDay * h.members.size)), kg: CARRY.foodKgPerDay * h.members.size, went: 0, empty: 0 };
    hh.stock = hh.K * r.next(); A[hh.a].house = hh;
    return hh;
  }).filter(Boolean) : [];
  // each household's purse: what it holds now and what a year of its needs costs (as the census reckons it)
  const purses = new Map();
  for (const h of T.hh.values()) {
    const ms = [...h.members].map(i => T.people[i]).filter(isHere); if (!ms.length) continue;
    const need = ms.reduce((s, q) => s + LIVING.floor * (T.year - q.born < 18 ? LIVING.child : 1), 0)
      + (!h.owns ? T.map.byKey.get(h.home)?.rent || 0 : 0) + (h.loan > 0 ? Math.min(h.loan * (1 + LOAN.rate), h.loanPay) : 0);
    const pension = ms.filter(q => q.occ === 'retired').reduce((s, q) => s + (q.inc || 0), 0);
    purses.set(h.id, { m: Math.max(0, h.money) + ms.reduce((s, q) => s + Math.max(0, q.money || 0), 0), need: Math.max(1, need), pension });
  }
  for (const a of A) a.purse = purses.get(a.p.hh) || null;
  // the person's own street, if there is somewhere on it to sit out; the walk is the in-street walk there and back
  for (const a of A) { const c = homeOf(T, a.p); a.spot = c && near !== 'none' && (near === 'all' || seatsAt(T, c) > 0) ? c + '' : null; a.nearTrip = a.spot ? 2 * walkHours(c, c) : 0; a.near_ = 0; }
  // where each goes to buy and meet: on the street town everyone shares the one square; on the plan (plan 32) each goes to
  // the shop nearest their home and meets there only the ties who use the same shop
  const plan = isPlan(T);
  for (const a of A) a.sq = plan ? marketOf(T, homeOf(T, a.p)) : 0;
  // on the plan nobody is told where to meet: each may go to their own shop or to any shop their ties use, and learns
  // how many of their ties they find at each (a running mean, started at the share of their ties' weight that shops
  // there). A meeting place is wherever people end up converging
  // the agents' open grounds count too: one is the nearest ground to a person's home or to a tie's (no shopping there)
  if (plan) for (const a of A) a.gd = nearestPlace(T, MEET.use, homeOf(T, a.p));
  if (plan) for (const a of A) a.knows = new Set([a.gd, ...a.link.map(([j]) => A[j].gd)].filter(Boolean));   // the grounds near them or a tie
  if (plan) for (const a of A) {
    const home = homeOf(T, a.p), sum = a.link.reduce((s, [, w]) => s + w, 0) || 1, at = new Map();
    for (const sq of [a.sq, a.gd, ...a.link.flatMap(([j]) => [A[j].sq, A[j].gd])]) if (sq && !at.has(sq)) { const t = walkHours(home, sq); if (t != null) at.set(sq, { sq, trip: 2 * t, met: 0, shop: sq.use !== MEET.use }); }
    // the prior: a tie might be at either place it uses (its shop, its ground), so each counts the tie's weight there;
    // what they actually find there is learned by going
    for (const [j, w] of a.link) for (const q of new Set([A[j].sq, A[j].gd])) { const c = at.get(q); if (c) c.met += w / sum; }
    // a ground has no errand to bring people at the same time, so nobody goes unless they expect their ties to go too
    // (L7). The full moon is a cue everyone sees and knows their ties see: on that day each expects every tie who knows
    // the ground (it is a ground near their home or near a tie's) to come; on other days, the prior above. What they find
    // on each day of the moon is then learned by going (L6), so the cue stands only if people keep turning up
    for (const c of at.values()) if (!c.shop) {
      c.metM = new Float32Array(MOON_DAYS).fill(c.met);
      c.metM[FULL_MOON] = a.link.reduce((s, [j, w]) => s + (A[j].knows.has(c.sq) ? w : 0), 0) / sum;
    }
    // whether a shop is open: what they expect of shops in general (a.F, learned at every shop) plus what they have found
    // at this one (c.F, an offset learned only there, nothing until they go)
    for (const c of at.values()) if (c.shop) c.F = [a.F[0], a.F[1], new Float32Array(MOON_DAYS), new Float32Array(YEAR)];
    a.cands = [...at.values()]; a.pick = at.get(a.sq) || a.cands[0] || null; a.seenMean = 0.5;
    if (a.house && a.pick) a.house.trip = a.pick.trip;
  }
  const owed = (P, x = 0) => Math.max(0, 1 - (P.m + x) / (P.need * ahead / YEAR)), payWorth = (a, x) => (a.purse ? relief(owed(a.purse), owed(a.purse, x)) : 0);
  const W = A.filter(a => a.work), n = W.length, sellers = A.filter(a => a.sells).length, mkt = plan ? null : marketOf(T, null), stalls0 = mkt ? stallsAt(T, mkt) : 0;
  // a seller who comes and finds no stall free puts one up (kept from then on), while the street has kerb free for one
  let stalls = stalls0; const room = mkt ? Math.max(stalls0, stallRoom(T.world, mkt[0], mkt[1])) : 0;
  // step 8 (33 D): a shop is open on the days its keeper opens it. A seller keeps the shop nearest their home; a shop
  // none of the town's sellers keeps is kept by someone outside the sample, who opens like the sellers of the town did today
  const keeps = new Map(); if (plan) for (let i = 0; i < m; i++) if (A[i].sells && A[i].sq) (keeps.get(A[i].sq) || keeps.set(A[i].sq, []).get(A[i].sq)).push(i);
  const share = new Float32Array(days), Sd = new Float32Array(days), Bd = new Float32Array(days), Od = new Float32Array(days);
  const rest = new Uint8Array(m), go = new Uint8Array(m), hrs = new Float32Array(m);   // go: 0 home, 1 the square, 2 their street
  const felt = { money: 0, md: 0, energy: 0, social: 0, larder: 0, wd: 0, pd: 0, hd: 0, lonely: 0, spent: 0, len: [], sv: 0, so: 0, iw: 0, iwk: 0 };   // felt cost (L2, deficit² capped at 1 = fully deprived), per person-day, last year
  // the trip to the square: a shopper walks from their home to the market and back; anyone else goes from the street
  // they are on (their home's), the same walk
  const tripOf = a => plan ? (a.pick ? a.pick.trip : 0) : a.house ? a.house.trip : (a.trip ??= 2 * (walkHours(homeOf(T, a.p), marketOf(T, homeOf(T, a.p))) ?? 0));
  const body = (strain, add) => DRIVE_WEIGHTS.energy * (cost(strainDeficit(strainAfter(strain, add))) - cost(strainDeficit(strainAfter(strain, 0))));
  const takings = (a, b, sv) => a.pay * Math.min(3, (b / Math.max(0.05, a.Bm)) / Math.max(0.05, sv / Math.max(0.05, a.Sm)));
  // what going to the square is worth today, before the trip: friends met + food brought home
  // on the plan, what share of their ties they expect at a place today: what they found there before, scaled by how
  // today's sky cue compares with their usual day
  const metAt = (a, at, c) => (plan ? (c ? clamp((c.metM ? c.metM[at[0]] : c.met) * clamp(predict(a.seen, at)) / Math.max(0.05, a.seenMean)) : 0) : clamp(predict(a.seen, at)));
  const outing = (a, at, c = a.pick) => {
    const b = a.belong + 1 / BELONG.daysToLonely;
    let v = social * DRIVE_WEIGHTS.social * relief(b, b * (1 - metAt(a, at, c)));
    const h = a.house;
    if (h && (!plan || c?.shop)) { const x0 = Math.max(0, h.stock - 1), x1 = x0 + clamp(predict(plan ? c.F : a.F, plan ? [...at, ...at] : at)) * (h.K - x0), def = x => 1 - x / h.K;
      v += DRIVE_WEIGHTS.hunger * (cost(def(x0)) - cost(def(x1))); }
    return v;
  };
  // where to go out today, for how the body feels now: the place worth most after the walk there and back
  const pickPlace = (a, at, strain) => { if (!plan || !a.cands?.length) return; let best = -Infinity; for (const c of a.cands) { const v = outing(a, at, c) - body(strain, c.trip); if (v > best) { best = v; a.pick = c; } } };
  // what sitting out on their own street is worth today: only the ties from that street, and no shopping
  const sitOut = (a, at) => { if (!a.spot) return -Infinity; const b = a.belong + 1 / BELONG.daysToLonely; return social * DRIVE_WEIGHTS.social * relief(b, b * (1 - clamp(predict(a.near, at)))); };
  for (let d = 0; d < days; d++) {
    const at = [moonDay(day0 + d), (day0 + d) % YEAR], at2 = [...at, ...at];
    let k = 0, sOn = 0, bOn = 0, out = 0, sHere = 0;
    for (let i = 0; i < m; i++) {                                     // morning: workers choose how long to work today
      const a = A[i]; rest[i] = 0; hrs[i] = 0;
      if (!a.work) continue;
      // every length from nothing (a day off) to the whole day at the place, in steps: the pay goes with the hours, the
      // body pays for them, and a short day leaves time and strength to go out. Breaks, half days and days off are not
      // written anywhere: they are whatever lengths people pick.
      // step 10: someone ill pays for any work with a body at its limit (the same as their walk to the clinic, clinic.js),
      // so an ill worker mostly rests; nobody is told to stay home
      a.ill = plan && sickOn(T, a.p.id, day0 + d) === true;
      const s0 = a.ill ? Math.max(a.strain, BODY.weekHours) : a.strain;
      pickPlace(a, at, s0);
      const earn = a.sells ? takings(a, clamp(predict(a.B, at)), clamp(predict(a.S, at), 0.05)) : a.pay, o = outing(a, at);
      // getting there and back is paid in full on any day worked, however short (the body's cost of the commute)
      const n = Math.round(a.hours / DAY_STEP), H = j => (j ? (a.hours * j) / n + 2 * a.commute : 0);
      // the noise is in the person's morning, not in each option: today they feel the body a little more or less (a
      // nervous mind swings more), then take the length that is best for how they feel. Noise per option would make
      // nineteen near-equal lengths beat one day off just by being many (the red bus / blue bus problem, McFadden 1974)
      const feel = Math.exp(a.temp * gauss(r));
      const v = Array.from({ length: n + 1 }, (_, j) => payWorth(a, (earn * j) / n) - feel * body(s0, H(j)) + Math.max(0, o - feel * body(s0 + H(j), tripOf(a))));
      // two steps (nested choice): whether to work at all stays a noisy pick, so sellers keep trying the square; the length
      // is then the best one for how they feel
      let j = 1; for (let q = 2; q <= n; q++) if (v[q] > v[j]) j = q;
      if (pickFirst(v[0] - v[j], a.temp, r.next())) j = 0; hrs[i] = H(j); rest[i] = j ? 0 : 1; a.paid += j / n;
      k += rest[i]; if (a.sells) { sOn += j / n; sHere += j > 0; }
      if (a.purse) a.purse.m += (earn * j) / n;
    }
    const S = sellers ? sOn / sellers : 0;
    for (let i = 0; i < m; i++) {                                     // afternoon: who goes to the square
      const a = A[i], strain = (a.ill ? Math.max(a.strain, BODY.weekHours) : a.strain) + hrs[i];
      pickPlace(a, at, strain);
      const v1 = outing(a, at) - body(strain, tripOf(a)), v2 = sitOut(a, at) - body(strain, a.nearTrip), best = v2 > v1 ? 2 : 1;
      go[i] = pickFirst(Math.max(v1, v2), a.temp, r.next()) ? best : 0;
      out += go[i] === 1; if (go[i] === 1 && a.house && (!plan || a.pick?.shop)) bOn++;
    }
    const B = H.length ? bOn / H.length : 0;
    // the square's goods: what the sellers present brought, against what the buyers present lack; everyone who came
    // gets the same share of their shortfall (L5 exchange: no fill is written in, it is goods over wants)
    let lack = 0; for (let i = 0; i < m; i++) if (go[i] === 1 && A[i].house && (!plan || A[i].pick?.shop)) lack += Math.max(0, A[i].house.K - A[i].house.stock) * A[i].house.kg;
    if (mkt && sHere > stalls) stalls = Math.min(room, sHere);
    const goods = Math.min(sOn, stalls) * STALL.kgPerDay + Math.max(0, sOn - stalls) * CARRY.kg;
    // on the plan a shop opened because its buyers' food pays (found.js), so it holds what they come for on any day its
    // keeper opens it; buyers come in its hours, so what counts is the share of the town's sellers who opened today
    const fill = plan ? 0 : lack > 0 ? Math.min(1, goods / lack) : 1, open = new Map(), p0 = sellers ? sHere / sellers : 0;
    const opened = sq => { if (!open.has(sq)) { const ks = keeps.get(sq); open.set(sq, ks ? ks.some(j => !rest[j]) : r.next() < p0); } return open.get(sq); };
    // a shopper who finds their shop shut may walk on to another shop they know, if the food it is expected to bring is
    // worth the extra walk to the body (L1, L2); they learn whether each shop they reach was open (L6)
    const on = new Map();
    if (plan) for (let i = 0; i < m; i++) { const a = A[i], h = a.house; if (go[i] !== 1 || !h || !a.pick?.shop || opened(a.pick.sq)) continue;
      const x0 = Math.max(0, h.stock - 1), def = x => 1 - x / h.K, strain = a.strain + hrs[i] + tripOf(a); let best = 0, to = null;
      for (const c of a.cands) if (c.shop && c !== a.pick) { const v = DRIVE_WEIGHTS.hunger * (cost(def(x0)) - cost(def(x0 + clamp(predict(c.F, at2)) * (h.K - x0)))) - body(strain, c.trip); if (v > best) { best = v; to = c; } }
      if (to) on.set(i, to); }
    const shopOf = i => on.get(i) || A[i].pick;
    const fillOf = a => (plan ? +opened(shopOf(a.i).sq) : fill);
    if (kept && d >= K0) for (let i = 0; i < m; i++) kept[i][d - K0] = rest[i] | ((go[i] === 1) << 1) | ((go[i] === 2) << 8) | (Math.round((hrs[i] && hrs[i] - 2 * A[i].commute) / DAY_STEP) << 2);   // bits 3-8: hours worked, in steps
    share[d] = n ? k / n : 0; Sd[d] = S; Bd[d] = B; Od[d] = out / m;
    for (const P of purses.values()) {                               // the day's bills: paid from the purse, or not (the shortfall is felt)
      const bill = P.need / YEAR; P.m += P.pension / YEAR; P.short = Math.max(0, 1 - P.m / bill); P.m = Math.max(0, P.m - bill);
    }
    for (let i = 0; i < m; i++) {
      const a = A[i], b = a.belong + 1 / BELONG.daysToLonely;
      if (go[i]) {                                                    // only those who went see who came (L6), where they went
        let got = 0, all = 0;
        if (go[i] === 1) for (const [j, w] of a.link) { all += w; got += w * (go[j] === 1 && (plan ? A[j].pick?.sq === a.pick?.sq : A[j].sq === a.sq)); }
        else for (const [j, w] of a.link) { if (A[j].spot !== a.spot) continue; all += w; got += w * (go[j] === 2); }
        const met = all ? got / all : 0, sum = a.link.reduce((s, [, w]) => s + w, 0), metAll = sum ? (met * all) / sum : 0;
        if (go[i] === 1 && plan && a.pick) { a.pick.met += a.rate * (met - a.pick.met); a.seenMean += a.rate * (met - a.seenMean); if (a.pick.metM) a.pick.metM[at[0]] += a.rate * (met - a.pick.metM[at[0]]); }
        if (go[i] === 1 && plan && a.pick && !a.pick.shop && d >= days - YEAR) (a.gu ||= new Map()).set(a.pick.sq, (a.gu.get(a.pick.sq) || 0) + 1);   // plan 32 step 4: which ground, how often (meet.js credits it)
        if (go[i] === 1) { learn(a.seen, at, met, a.rate); if (a.house && (!plan || a.pick?.shop)) { if (on.has(i)) { learn(a.pick.F, at2, 0, a.rate); if (d >= days - YEAR) felt.sv++; } learn(plan ? shopOf(i).F : a.F, plan ? at2 : at, fillOf(a), a.rate); if (d >= days - YEAR) { felt.sv++; felt.so += fillOf(a); } } }
        else { learn(a.near, at, metAll, a.rate); a.near_++; }
        a.belong = b * (1 - metAll); a.out++;
        if (go[i] === 1 && a.house && (!plan || a.pick?.shop)) { a.house.stock += fillOf(a) * (a.house.K - a.house.stock); a.house.went++; }
      } else a.belong = b;
      if (a.sells && !rest[i]) { learn(a.S, at, S, a.rate); learn(a.B, at, B, a.rate); a.Sm += 0.01 * (S - a.Sm); a.Bm += 0.01 * (B - a.Bm); }
      if (a.work) { a.strain = strainAfter(a.strain + (go[i] ? tripOf(a) : 0) + (on.get(i)?.trip || 0), hrs[i]); a.worked += hrs[i] && hrs[i] - 2 * a.commute; }
      if (a.house) { a.house.stock = Math.max(0, a.house.stock - 1); if (!a.house.stock) a.house.empty++; }
      if (d >= days - YEAR && a.purse) { felt.money += cost(a.purse.short); felt.md++; }
      if (d >= days - YEAR) { a.fs = (a.fs || 0) + cost(Math.min(1, a.belong)); felt.social += cost(Math.min(1, a.belong)); felt.lonely += a.belong >= 1; felt.pd++; if (a.work) { { const L = Math.round(hrs[i] && hrs[i] - 2 * a.commute); felt.len[L] = (felt.len[L] || 0) + 1; } felt.energy += cost(Math.min(1, strainDeficit(a.strain))); if (a.ill) { felt.iw++; felt.iwk += !rest[i]; } felt.spent += strainDeficit(a.strain) >= 1; felt.wd++; }
        if (a.house) { felt.larder += cost(1 - a.house.stock / a.house.K); felt.hd++; } }
    }
  }
  const hoursPerWeek = n ? W.reduce((s, a) => s + a.worked, 0) / n / (days / 7) : 0;
  return { felt, A, stalls, stalls0, room, market: mkt, unbuilt: A.filter(a => a.unbuilt).length, share, kept, ids: P.map(p => p.id), sellers: Sd, buyers: Bd, out: Od, nSellers: sellers, households: H.length, people: m, workers: n, hoursPerWeek, day0, st: W, H };
}

// the town's year as its people chose it: four years to settle what they expect, then T.year kept day by day.
// day.js reads it (plan 31 T3): rest(T, id, day) and out(T, id, day) are true, false, or null for someone who does not
// choose (a child)
export function townRest(T) {
  if (T._rest?.year === T.year) return T._rest;
  const R = restDays(T, { years: 5, from: -4 * YEAR, keep: YEAR });
  const at = new Map(R.ids.map((id, i) => [id, R.kept[i]]));
  let mean = 0; for (let d = 0; d < YEAR; d++) mean += R.share[R.share.length - YEAR + d] / YEAR;
  return (T._rest = { year: T.year, at, mean, works: new Set(R.st.map(a => a.p.id)), stalls: R.market ? { [R.market + '']: R.stalls } : {} });
}
const bit = (T, id, day, b) => { const k = townRest(T).at.get(id); return k ? !!(k[((day % YEAR) + YEAR) % YEAR] & b) : null; };
export const restsOn = (T, id, day) => (townRest(T).works.has(id) ? bit(T, id, day, 1) : null);
export const outOn = (T, id, day) => bit(T, id, day, 2);
// sat out on their own street that afternoon (round 3)
export const sitsOutOn = (T, id, day) => bit(T, id, day, 256);
// how long they chose to work that day (hours at the place), or null for someone who does not choose
export const hoursOn = (T, id, day) => { const R = townRest(T), k = R.works.has(id) && R.at.get(id); return k ? (k[((day % YEAR) + YEAR) % YEAR] >> 2) * DAY_STEP : null; };
// step 8 (33 D): the shops the town's own sellers keep (each keeps the shop nearest their home, reach.js workplaceOf).
// restDays opens such a shop on the days one of its keepers works; the game reads the same days from the kept year
export function keptBy(T) {
  if (T._keptBy?.year === T.year && T._keptBy.plan === T._plan) return T._keptBy.m;
  const m = new Map();
  if (isPlan(T)) for (const p of T.people) if (isHere(p) && SELLS.has(p.occ)) { const L = marketOf(T, homeOf(T, p))?.lot; if (L) (m.get(L) || m.set(L, []).get(L)).push(p.id); }
  T._keptBy = { year: T.year, plan: T._plan, m }; return m;
}
export const shutOn = (T, lot, day) => { const ks = keptBy(T).get(lot); return !!ks && ks.every(id => restsOn(T, id, day) === true); };

