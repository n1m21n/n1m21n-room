import { dm } from '../../pow.js';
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
import { isHere, householdOf, wantsOf } from '../../social/town.js';
import { billsOf } from './purse.js';
import { DAY } from '../../social/day.js';
import { DRIVE_WEIGHTS } from '../../sim/reward.js';
import { rngFor } from '../../sim/rng.js';
import { strainAfter, strainDeficit, cost, relief, pickFirst, choose, predict, learn, moonDay, MOON_DAYS, FULL_MOON, BODY } from './laws.js';
import { sickOn } from './clinic.js';
import { YEAR, Y0 } from '../../world/events.js';
import { MODES, wantShareOf, bufferOf } from '../../social/kit.js';
import { walkHours, workplaceOf, homeOf, marketOf, stallsAt, seatsAt, isPlan, nearestPlace } from './reach.js';
import { MEET, SELLS } from './found.js';
import { stallRoom } from '../citygen.js';
import { rainOn } from '../../world/sky.js';
import { rateOf as wardRate, councilYear, setFunded, willOf } from './council.js';
import { keptOn } from './upkeep.js';
import { strays } from './strays.js';
import { swing } from '../../settings.js';
import { PAPER, RADIO } from './paper.js';
import { VENUES } from './venues.js';
import { BASE_DECAY } from '../../sim/utility.js';
import { STAFF } from '../../world/occupancy.js';
import { tradeOfPost } from '../../social/trades.js';
import { popScale } from './work.js';
import { stateAt as hoursAt, simMinOf } from '../../world/hours.js';
import { settledBase, settledLoad } from './settled.js';
const ENV = typeof process !== 'undefined' ? process.env : {};   // lab switches (node A/B runs); none in the browser

// how the need to belong builds: a deficit of 1 after two weeks without seeing friends and kin outside the house
export const BELONG = { daysToLonely: 14 };
// Entertainment r1: the days from a good time to fully bored: belonging's days, in the ratio of the mind's own decay of
// fun to that of company (sim/utility.js BASE_DECAY), so the two wants keep the pace they keep in one person's head
export const PLAY = { daysToBored: BELONG.daysToLonely * BASE_DECAY.social / BASE_DECAY.fun };
// step 16 (communication): a street phone. A local call costs a few coins; a talk on the phone is felt as part of a
// meeting (voice contact eases loneliness less than meeting in person: Teo et al. 2015, Hunt et al. 2018); the booth
// has a line rent a year, paid by the ward that keeps one (meet.js boothRounds)
export const PHONE = { fee: 2, talk: 0.5, upkeep: 3000 };
export function keepRows() { return [['booth', PHONE.upkeep]]; }
// 35 A (shared -> animals): a pack lying up in the ward park (PARK_DOGS.n or more within PARK_DOGS.near m of its gate) and
// ties meet elsewhere [est: a pack is three or more; the park's gate area]
export const PARK_DOGS = { n: 3, near: 20 };    // the ward rate pays the booth's line (council.js)
// a letter: posted at the post office's box for a stamp, the postman brings it in a few days (local mail, 1-3 days);
// read, it is a smaller part of a meeting than a talk, felt at both ends the day it arrives
export const LETTER = { stamp: 5, read: 0.3, days: 3 };
// word of mouth: ties who meet, talk or write tell each other what they found at the place they go; hearsay is learned
// at half the weight of going and seeing (people discount second-hand reports: Mobius et al. 2015 on information passed
// through social networks)
export const WORD = { trust: 0.5 };
// the morning paper and the radio live with the town's media (paper.js)
export { PAPER, RADIO };
// step 17 (plan 26 D5): rain. Someone out in it gets wet and cold: felt as a warmth deficit of how hard it rains that
// day (sky.js), weighed as the census weighs warmth (1: reward.js has no warmth drive). An umbrella keeps most of it
// off (not the wind-blown spray at the legs), costs a few days of the town's floor of living and lasts a few years;
// whoever reckons it worth the price buys one, as a household reckons a radio
export const RAIN = { weight: 1 };
export const UMBRELLA = { price: 100, years: 3, cover: 0.8 };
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
// step 15: a shop's shelf is real stock (kg). Each morning it opens, its keeper tops the shelf up to what they expect
// their buyers to ask for that day, plus a cushion against a busy day; buyers take what is there and no more. How big a
// cushion is the newsvendor's choice (Arrow, Harris & Marschak 1951): stock to the quantile margin / (margin + loss),
// where margin is what the grocer earns on a kg sold and loss is what a kg left on the shelf a day costs (spoilt or tied
// up). What the buyers ask for is learned from the days the shop is open (L6), not told
export const GROCER = { margin: 0.15, lossPerDay: 0.02 };
// the standard normal quantile (Abramowitz & Stegun 26.2.23, error under 4.5e-4)
const probit = q => { q = Math.min(1 - 3e-5, Math.max(3e-5, q)); const t = Math.sqrt(-2 * dm.log(Math.min(q, 1 - q))), z = t - (2.515517 + 0.802853 * t + 0.010328 * t * t) / (1 + 1.432788 * t + 0.189269 * t * t + 0.001308 * t * t * t); return q < 0.5 ? -z : z; };
export const CUSHION = probit(GROCER.margin / (GROCER.margin + GROCER.lossPerDay));
// who sells to the public (by trade)
// how finely a worker can cut their day: in half hours
const DAY_STEP = 0.5;
export { SELLS };                                                                            // found.js holds it

const works = p => isHere(p) && p.occ && p.occ !== 'retired';
const adult = T => p => isHere(p) && T.year - p.born >= 15;
const gauss = r => Math.sqrt(-2 * dm.log(1 - r.next())) * dm.cos(2 * Math.PI * r.next());
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);

// Round 2 (the square): friends outside the house are not met for free. They are met where people turn up, and the
// one place everyone can turn up is the market square. Going out costs a trip (L1); it can fill the larder (if you
// shop for the house) and meets whichever of your ties are there, so its worth rises with turnout (L5, together).
// Each person expects their ties' turnout from the sky (L7) and learns it only when they go and see (L6).
// Round 3 (the street): the square is not the only place ties turn up. Anyone whose own street has somewhere to sit out
// of doors can go there instead, a short walk; there they meet only the ties who live on that street and came out too.
// Which one is worth more is the person's own guess of who will be there (learned, as at the square).
//   near: 'built' (the street plan's seats), 'all' (every home street has one), 'none' (lab ablations)
const hashKey = id => { const t = String(id); let k = 2166136261; for (let i = 0; i < t.length; i++) k = Math.imul(k ^ t.charCodeAt(i), 16777619); return k >>> 0; };
export function restDays(T, { years = 5, social = 1, market = true, seed = 'rest', from = 0, keep = 0, ahead = 7, near = 'built' } = {}) {
  const G = ties(T), P = T.people.filter(adult(T)), at0 = new Map(P.map((p, i) => [p.id, i]));
  const m = P.length, day0 = (T.year - Y0) * YEAR + from, days = years * YEAR;
  const kept = keep ? P.map(() => new Uint16Array(keep)) : null, K0 = days - keep; let visits = null;   // the last `keep` days: bit 1 rest, bit 2 out, bit 9 out on the street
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
    const mk = marketOf(T, homeOf(T, shopper), shopper), trip = 2 * (walkHours(homeOf(T, shopper), mk) ?? 0);
    // step 15: a household that owns a vehicle brings the shop home on it, so one trip fills more of the larder (kit.js
    // MODES load); without one, what the shopper carries on foot
    const load = Math.max(CARRY.kg, ...(h.fleet || []).map(v => MODES[v.mode]?.load || 0));
    const hh = { id: h.id, a: at0.get(shopper.id), trip, load, K: Math.max(1, load / (CARRY.foodKgPerDay * h.members.size)), kg: CARRY.foodKgPerDay * h.members.size, went: 0, empty: 0 };
    hh.stock = hh.K * r.next(); A[hh.a].house = hh;
    return hh;
  }).filter(Boolean) : [];
  // each household's purse: what it holds now and what a year of its needs costs (as the census reckons it)
  const purses = new Map();
  for (const h of T.hh.values()) {
    const ms = [...h.members].map(i => T.people[i]).filter(isHere); if (!ms.length) continue;
    const need = billsOf(T, h, ms);                                      // 35 A (society -> money): the purse's own sum
    const pension = ms.filter(q => q.occ === 'retired').reduce((s, q) => s + (q.inc || 0), 0);
    // 35 money r3 (Life): and what the home would spend above the floor (town.js wantsOf, the same wants incomes works
    // for): a home that wants more works more days for it, and spends it only out of what the bills and a month leave
    purses.set(h.id, { m: Math.max(0, h.money) + ms.reduce((s, q) => s + Math.max(0, q.money || 0), 0), need: Math.max(1, need), want: globalThis.process?.env?.WANTS === '0' ? 0 : wantsOf(T, h, ms), share: wantShareOf(T, ms), buffer: bufferOf(T, ms), spent: 0, pension,
      rate: isPlan(T) ? wardRate(T, h.id) : 0, will: isPlan(T) ? willOf(T, h, ms) : 1, key: hashKey(h.id), paid: 0, owes: 0, days: 0, shortDays: 0, putOff: 0 });   // 34 W4: the ward rate a day (council.js)
  }
  for (const a of A) a.purse = purses.get(a.p.hh) || null;
  // the person's own street, if there is somewhere on it to sit out; the walk is the in-street walk there and back
  for (const a of A) { const c = homeOf(T, a.p); a.spot = c && near !== 'none' && (near === 'all' || seatsAt(T, c) > 0) ? (isPlan(T) ? 'road ' + T._plan.E.H.get(a.p.hh).lot.road : c + '') : null; a.nearTrip = a.spot ? 2 * walkHours(c, c) : 0; a.near_ = 0; }
  // where each goes to buy and meet: on the street town everyone shares the one square; on the plan (plan 32) each goes to
  // the shop nearest their home and meets there only the ties who use the same shop
  const plan = isPlan(T);
  for (const a of A) a.sq = plan ? marketOf(T, homeOf(T, a.p), a.p) : 0;   // the grocer they know (known.js)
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
    a.cands = [...at.values()]; a.candBy = at; a.pick = at.get(a.sq) || a.cands[0] || null; a.seenMean = 0.5;
    if (a.house && a.pick) a.house.trip = a.pick.trip;
  }
  // 35 money r3 (Life): two tiers. The floor (bills) is felt first, as before; what is left over the week's bills goes to
  // the week's wants, felt at the home's own want share of the floor (a coin short of food weighs more than a coin short of a want)
  const owed = (P, x = 0) => Math.max(0, 1 - (P.m + x) / (P.need * ahead / YEAR));
  const wanted = (P, x = 0) => (P.want > 0 ? Math.max(0, 1 - Math.max(0, P.m + x - P.need * ahead / YEAR) / (P.want * ahead / YEAR)) : 0);
  const payWorth = (a, x) => { const P = a.purse; if (!P) return 0;
    if (P._k !== P.m) { P._k = P.m; P._o = owed(P); P._w = wanted(P); }   // what the purse owes as it stands, kept until the purse changes
    return relief(P._o, owed(P, x)) + P.share * relief(P._w, wanted(P, x)); };
  const W = A.filter(a => a.work), n = W.length, sellers = A.filter(a => a.sells).length, mkt = plan ? null : marketOf(T, null), stalls0 = mkt ? stallsAt(T, mkt) : 0;
  // a seller who comes and finds no stall free puts one up (kept from then on), while the street has kerb free for one
  let stalls = stalls0; const room = mkt ? Math.max(stalls0, stallRoom(T.world, mkt[0], mkt[1])) : 0;
  // step 8 (33 D): a shop is open on the days its keeper opens it. A seller keeps the shop nearest their home; a shop
  // none of the town's sellers keeps is kept by someone outside the sample, who opens like the sellers of the town did today
  const keeps = new Map(); if (plan) for (let i = 0; i < m; i++) if (A[i].sells && A[i].sq) (keeps.get(A[i].sq) || keeps.set(A[i].sq, []).get(A[i].sq)).push(i);
  // each shop's shelf (step 15). The keeper's first guess of a day's asking is what the households nearest it eat in a
  // day; they learn at their own rate (an outside keeper at an average mind's)
  const shelf = new Map(), shelfOf = sq => { let s = shelf.get(sq); if (s) return s;
    const dem = H.reduce((t, h) => t + (A[h.a].sq === sq ? h.kg : 0), 0), ks = keeps.get(sq);
    s = { kg: dem, dem, dv: 0, rate: ks ? ks.reduce((t, j) => t + A[j].rate, 0) / ks.length : rateOf({}), sold: 0, asked: 0, days: 0 }; shelf.set(sq, s); return s; };
  const share = new Float32Array(days), Sd = new Float32Array(days), Bd = new Float32Array(days), Od = new Float32Array(days);
  const rest = new Uint8Array(m), umb = new Uint8Array(m), go = new Uint8Array(m), hrs = new Float32Array(m), paper = new Uint8Array(m);   // go: 0 home, 1 the square, 2 their street
  // step 16 (belonging): the evening, when the day's work and errands are done and people are home. A tie's home is a
  // place both already know, so a call needs no cue to bring them together: the caller walks over and meets them if
  // they are in, that is, not out calling on someone themselves. Each person keeps, per tie, the walk to that home and
  // whether they found them in (L6, learned by calling; the prior is a coin), and what staying in brought them (the
  // ties who called, learned on the evenings they stay in). The host feels the call as much as the caller
  const host = new Int32Array(m).fill(-1), ce = new Float32Array(m), callers = new Map();
  // Entertainment r1: the places to go out to (the plan's), each run by its staff: its fee is their pay over the visits
  // it has (learned day by day at the agents' own pace), the town's whole share of them (the sample is popScale short)
  const fun = new Int16Array(m).fill(-1), scale = plan ? popScale(T) : 1;
  const earn = new Map(); if (plan) { const by = new Map(); for (const p of T.people) if (isHere(p) && p.occ && p.inc > 0) { const e = by.get(p.occ) || [0, 0]; e[0] += p.inc; e[1]++; by.set(p.occ, e); } for (const [k, [x, n]] of by) earn.set(k, x / n); }
  const openByKind = new Map();
  const VEN = !plan ? [] : [...(T._plan.plan.facilities || []), ...(T._plan.plan.lots || []).filter(L => L.founded && VENUES[L.use] && L.era <= T.year).map(L => ({ name: L.use, x: L.x, z: L.z, ward: L.ward, area: L.w * L.d, lot: L }))].filter(f => VENUES[f.name]).map((f, k) => {
    const pay = (STAFF[f.name] || []).reduce((s, [role, n]) => s + n * (earn.get(tradeOfPost(role)) || 0), 0) / YEAR;
    // the evening hours it is open (from the end of the working day, DAY.call.start, to midnight), a quarter at a time
    // (a kind's hours are the same for every place of it: worked out once a kind)
    const v = VENUES[f.name], q = 0.25, open = openByKind.get(f.name) || (() => { const o = new Float32Array(YEAR); for (let y = 0; y < YEAR; y++) for (let h = DAY.call.start[0] - 3; h < 24; h += q) { try { if (hoursAt({ name: f.name }, simMinOf(T.year, y, h)).open) o[y] += q; } catch { /* no hours: shut */ } } openByKind.set(f.name, o); return o; })();
    // what it holds an evening: its floor over a visitor's room, a sitting (a show, or a stay) at a time; in the sample's
    // people (the sample is popScale short of the town)
    const stay = v.show || (DAY.call.stay[0] + DAY.call.stay[1]) / 2;
    return { k, f, v, pay, open, cap: y => (f.area / v.m2) * Math.max(1, open[y] / stay) / scale, n: 0, seen: 0, turn: 0, mark: 1 };
  });
  // each agent's places within a walk: the walk there and back, and the share of their ties they expect to find there
  // (learned by going, as at the grounds; nothing until they go); their fun want starts where their belonging does
  for (const a of A) { a.play = a.belong; a.ven = [];
    if (plan) { const home = homeOf(T, a.p); for (const V of VEN) { const w = walkHours(home, V.f); if (w != null) a.ven.push({ V, trip: 2 * w, met: 0 }); } } }
  // the visits a place expects a day before it has any: everyone in reach, a visit each time they grow fully bored,
  // shared among the places they reach (the operator's first guess; then what comes)
  for (const a of A) for (const c of a.ven) c.V.seen += 1 / PLAY.daysToBored / a.ven.length;
  const feeOf = V => (V.v.council ? 0 : V.mark * V.pay / Math.max(1e-6, V.seen * scale));   // a visit pays its share of the staff's day (the council's grounds are paid from the rates: free at the gate)
  if (plan) for (const a of A) { const h = homeOf(T, a.p); a.ties = a.link.map(([j, w]) => { const t = walkHours(h, homeOf(T, A[j].p)); return t == null ? null : { j, w, trip: 2 * t, in: 0.5 }; }).filter(Boolean); a.wOf = new Map(a.link); a.wSum = a.link.reduce((x, [, w]) => x + w, 0) || 1; }
  // 35 A (shared -> play): how unequal a person's ties are (one close friend over the rest) follows the social slider (settings.js)
  if (plan) for (const a of A) if (a.ties?.length > 1) { const m = a.ties.reduce((x, t) => x + t.w, 0) / a.ties.length; for (const t of a.ties) t.w = Math.max(0, swing('social', t.w, m)); }
  // the booth nearest home, there and back (step 16): plan.booths are the ones the wards put up and kept
  const booths = plan ? (T._plan.plan.booths || []).map(q => ({ x: q.x, z: q.z, ward: q.ward, W: T._plan })) : [];
  if (booths.length) for (const a of A) { const h = homeOf(T, a.p); let best = Infinity, at = null; for (const q of booths) { const t = walkHours(h, q); if (t != null && t < best) { best = t; at = q; } } if (at) a.ring = { trip: 2 * best, at }; }
  const meetV = (a, t, b) => social * DRIVE_WEIGHTS.social * relief(b, b * (1 - t.w / a.wSum)), talkV = (a, t, b) => social * DRIVE_WEIGHTS.social * relief(b, b * (1 - PHONE.talk * t.w / a.wSum));
  // ring a tie first: the walk to the booth and the fee; if they are in, walk over or just talk, whichever is worth more
  const ringFirst = (a, strain) => { let best = -Infinity, to = null; if (!a.ring || !a.ties?.length || !keptOn(T, a.ring.at.ward, today, 'booth')) return [best, to];   /* W4b: the line is cut on the days the rate did not pay */ const b = a.belong + 1 / BELONG.daysToLonely, s1 = strain + a.ring.trip, fee = -payWorth(a, -PHONE.fee);
    for (const t of a.ties) { const v = t.in * Math.max(meetV(a, t, b) - body(s1, t.trip), talkV(a, t, b)) - body(strain, a.ring.trip) - fee; if (v > best) { best = v; to = t; } } return [best, to]; };
  const ring = new Int32Array(m).fill(-1), talked = new Map(), heard = new Uint8Array(m);
  // the households, for their radio: the members of each, the one who pays (the first adult), whether a set stands and till when
  const hhOf = new Array(m).fill(null), homesR = [];
  if (plan) for (const h of T.hh.values()) { const is = [...h.members].map(id => at0.get(id)).filter(i => i != null); if (!is.length) continue;
    const hh = { id: h.id, buyer: is[0], set: -1, w: 0 }; homesR.push(hh); for (const i of is) hhOf[i] = hh; }
  // the post office nearest home, there and back to its box; a letter written tonight is read LETTER.days later
  if (plan) for (const a of A) { const h = homeOf(T, a.p), po = nearestPlace(T, 'post office', h), t = po && walkHours(h, po); if (t != null && po) a.post = { trip: 2 * t, at: { x: po.x, z: po.z } }; }
  const readV = (a, t, b) => social * DRIVE_WEIGHTS.social * relief(b, b * (1 - LETTER.read * t.w / a.wSum));
  const write = (a, strain) => { let best = -Infinity, to = null; if (!a.post || !a.ties?.length) return [best, to]; const b = a.belong + 1 / BELONG.daysToLonely, fee = -payWorth(a, -LETTER.stamp);
    for (const t of a.ties) { const v = readV(a, t, b) - body(strain, a.post.trip) - fee; if (v > best) { best = v; to = t; } } return [best, to]; };
  // a hears from o about o's own place: whether ties turn up there, and for a shop whether it opens on a day like today
  const hear = (a, o, at2) => { const co = o.pick, c = co && a.candBy?.get(co.sq); if (!c) return; const k = a.rate * WORD.trust;
    c.met += k * (co.met - c.met); if (c.shop && c.F && co.F) learn(c.F, at2, clamp(predict(co.F, at2)), k); if (d_ >= days - YEAR) felt.heard++; };
  const tell = (i, j, at2) => { hear(A[i], A[j], at2); hear(A[j], A[i], at2); };
  let d_ = 0;
  const wrote = new Int32Array(m).fill(-1), mail = [];               // mail: [day due, writer, reader]
  let posted = null, grounds = null, funs = null;   // posted: the kept days' deliveries, day -> [reader index]; grounds: the kept days' meetings with ties, i * keep + day -> the place
  const visit = (a, strain) => { let best = -Infinity, to = null; if (!a.ties?.length || ENV.VIS === '0') return [best, to]; const b = a.belong + 1 / BELONG.daysToLonely;
    for (const t of a.ties) { const v = social * DRIVE_WEIGHTS.social * relief(b, b * (1 - t.in * t.w / a.wSum)) - body(strain, t.trip); if (v > best) { best = v; to = t; } } return [best, to]; };
  const felt = { fun: 0, fee: 0, play: 0, turned: 0, chill: 0, wetOut: 0, wetN: 0, dryOut: 0, dryN: 0, umbOut: 0, wetAll: 0, umbs: 0, money: 0, md: 0, energy: 0, social: 0, larder: 0, wd: 0, pd: 0, hd: 0, lonely: 0, vis: 0, visIn: 0, ring: 0, ringUp: 0, talk: 0, wrote: 0, read: 0, heard: 0, board: 0, paper: 0, saved: 0, radio: 0, sets: 0, spent: 0, len: [], sv: 0, so: 0, op: 0, iw: 0, iwk: 0 };   // felt cost (L2, deficit² capped at 1 = fully deprived), per person-day, last year
  // the trip to the square: a shopper walks from their home to the market and back; anyone else goes from the street
  // they are on (their home's), the same walk
  const tripOf = a => plan ? (a.pick ? a.pick.trip : 0) : a.house ? a.house.trip : (a.trip ??= 2 * (walkHours(homeOf(T, a.p), marketOf(T, homeOf(T, a.p))) ?? 0));
  let bodyFor = NaN, bodyBase = 0;                                   // the cost of the strain left as it is, kept for the strain asked about last
  const body = (strain, add) => { if (strain !== bodyFor) { bodyFor = strain; bodyBase = cost(strainDeficit(strainAfter(strain, 0))); } return DRIVE_WEIGHTS.energy * (cost(strainDeficit(strainAfter(strain, add))) - bodyBase); };
  const takings = (a, b, sv) => a.pay * Math.min(3, (b / Math.max(0.05, a.Bm)) / Math.max(0.05, sv / Math.max(0.05, a.Sm)));
  // what going to the square is worth today, before the trip: friends met + food brought home
  // on the plan, what share of their ties they expect at a place today: what they found there before, scaled by how
  // today's sky cue compares with their usual day
  const metAt = (a, at, c) => (plan ? (c ? clamp((c.metM ? c.metM[at[0]] : c.met) * clamp(predict(a.seen, at)) / Math.max(0.05, a.seenMean)) : 0) : clamp(predict(a.seen, at)));
  const outing = (a, at, c = a.pick) => {
    const b = a.belong + 1 / BELONG.daysToLonely;
    let v = social * DRIVE_WEIGHTS.social * relief(b, b * (1 - metAt(a, at, c)));
    const h = a.house;
    if (h && (!plan || c?.shop)) { const x0 = Math.max(0, h.stock - 1), x1 = x0 + clamp(predict(plan ? c.F : a.F, plan ? (at === atNow ? atNow2 : [...at, ...at]) : at)) * (h.K - x0), def = x => 1 - x / h.K;
      v += DRIVE_WEIGHTS.hunger * (cost(def(x0)) - cost(def(x1))); }
    return v;
  };
  // where to go out today, for how the body feels now: the place worth most after the walk there and back
  const pd = new Map(), parkDogs = L => { if (!pd.has(L)) { let n = 0; for (const g of strays(T)) if (dm.hypot(g.x - L.x, g.z - L.z) < PARK_DOGS.near) n++; pd.set(L, n); } return pd.get(L); };
  const pickPlace = (a, at, strain) => { if (!plan || !a.cands?.length) return; let best = -Infinity; for (const c of a.cands) { if (!c.shop && c.sq.lot && !keptOn(T, c.sq.lot.ward, today, c.sq.lot.use)) continue; /* W4b: a gate shut today */ if (c.sq.lot?.use === MEET.use && parkDogs(c.sq.lot) >= PARK_DOGS.n) continue; /* 35 A (shared -> animals): dogs hold the park */ const v = outing(a, at, c) - body(strain, c.trip); if (v > best) { best = v; a.pick = c; } } };
  // what sitting out on their own street is worth today: only the ties from that street, and no shopping
  // step 17: the cold of going out in today's rain, less what their umbrella keeps off
  const chill = (a, wet, d) => (wet ? RAIN.weight * cost(wet * (a.umb > d ? 1 - UMBRELLA.cover : 1)) : 0);
  const sitOut = (a, at) => { if (!a.spot) return -Infinity; const b = a.belong + 1 / BELONG.daysToLonely; return social * DRIVE_WEIGHTS.social * relief(b, b * (1 - clamp(predict(a.near, at)))); };
  let atNow = null, atNow2 = null;                                    // today's two-cue index and its doubled form, built once a day
  let today = 0;                                                       // W4b: the day the kept places are asked about
  for (let d = 0; d < days; d++) {
    today = d;
    const at = [moonDay(day0 + d), (day0 + d) % YEAR], at2 = [...at, ...at]; atNow = at; atNow2 = at2;
    const wet = plan && ENV.RAIN !== '0' ? rainOn(T.seed, Y0 + Math.floor((day0 + d) / YEAR), (day0 + d) % YEAR) : 0;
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
      const feel = dm.exp(a.temp * gauss(r));
      // the same sum for every length, with what does not change between lengths worked out once (the strain left as it is,
      // the purse as it stands, the walk to the square)
      const v = new Array(n + 1), trip = tripOf(a), W = DRIVE_WEIGHTS.energy, base0 = cost(strainDeficit(strainAfter(s0, 0))), P = a.purse;
      const o0 = P ? owed(P) : 0, w0 = P ? wanted(P) : 0;
      for (let j = 0; j <= n; j++) {
        const Hj = H(j), x = (earn * j) / n;
        const pw = P ? relief(o0, owed(P, x)) + P.share * relief(w0, wanted(P, x)) : 0;
        v[j] = pw - feel * (W * (cost(strainDeficit(strainAfter(s0, Hj))) - base0)) + Math.max(0, o - feel * body(s0 + Hj, trip));
      }
      // two steps (nested choice): whether to work at all stays a noisy pick, so sellers keep trying the square; the length
      // is then the best one for how they feel
      let j = 1; for (let q = 2; q <= n; q++) if (v[q] > v[j]) j = q;
      if (pickFirst(v[0] - v[j], a.temp, r.next())) j = 0; hrs[i] = H(j); rest[i] = j ? 0 : 1; a.paid += j / n;
      k += rest[i]; if (a.sells) { sOn += j / n; sHere += j > 0; }
      if (a.purse) a.purse.m += (earn * j) / n;
    }
    const S = sellers ? sOn / sellers : 0;
    umb.fill(0);
    for (let i = 0; i < m; i++) {                                     // afternoon: who goes to the square
      const a = A[i], strain = (a.ill ? Math.max(a.strain, BODY.weekHours) : a.strain) + hrs[i];
      pickPlace(a, at, strain);
      const ch = chill(a, wet, d), v1 = outing(a, at) - body(strain, tripOf(a)) - ch, v2 = sitOut(a, at) - body(strain, a.nearTrip) - ch, best = v2 > v1 ? 2 : 1;
      go[i] = pickFirst(Math.max(v1, v2), a.temp, r.next()) ? best : 0;
      if (go[i] && wet && a.umb > d) umb[i] = 1;
      if (d >= days - YEAR) { if (go[i]) felt.chill += ch / RAIN.weight; if (wet) { felt.wetOut += go[i] === 1; felt.wetN++; felt.umbOut += umb[i]; felt.wetAll += !!go[i]; } else { felt.dryOut += go[i] === 1; felt.dryN++; } }
      // what an umbrella would be worth to them: the wet kept off, on the share of days they go out; bought when that,
      // over its years, beats the price
      if (plan) { const v = wet ? RAIN.weight * (cost(wet) - cost(wet * (1 - UMBRELLA.cover))) * (a.out + 1) / (d + 2) : 0; a.uv = (a.uv || 0) + a.rate * (v - (a.uv || 0));
        if (a.purse && !(a.umb > d) && a.uv * UMBRELLA.years * YEAR > -payWorth(a, -UMBRELLA.price)) { a.umb = d + UMBRELLA.years * YEAR; if (a.purse) a.purse.m -= UMBRELLA.price; if (d >= days - YEAR) felt.umbs++; } }
      out += go[i] === 1; if (go[i] === 1 && a.house && (!plan || a.pick?.shop)) bOn++;
    }
    const B = H.length ? bOn / H.length : 0;
    // evening: call on a tie, or stay in for whoever calls (worth the ties they expect, a.callIn)
    callers.clear(); host.fill(-1); fun.fill(-1); ring.fill(-1); wrote.fill(-1); talked.clear(); heard.fill(0); d_ = d;
    // the post: letters due today are read at both ends
    if (plan) while (mail.length && mail[0][0] <= d) { const [, w, j] = mail.shift(), a = A[w], q = A[j];
      talked.set(w, (talked.get(w) || 0) + LETTER.read * (a.wOf.get(j) || 0) / a.wSum); talked.set(j, (talked.get(j) || 0) + LETTER.read * (q.wOf.get(w) || 0) / q.wSum);
      tell(w, j, at2); if (d >= days - YEAR) felt.read++; if (kept && d >= K0) ((posted ||= new Map()).get(d - K0) || posted.set(d - K0, []).get(d - K0)).push(j); }
    if (plan) for (let k = 0; k < m; k++) {   // a different first-comer each evening, so a full house is nobody's by index
      const i = (k + d * 7919) % m, a = A[i], strain = (a.ill ? Math.max(a.strain, BODY.weekHours) : a.strain) + hrs[i] + (go[i] === 1 ? tripOf(a) : go[i] === 2 ? a.nearTrip : 0);
      const [v3, to] = visit(a, strain), b = a.belong + 1 / BELONG.daysToLonely, v0 = social * DRIVE_WEIGHTS.social * relief(b, b * (1 - (a.callIn ?? 0)));
      const [v4, rt] = ringFirst(a, strain), [v5, wt] = write(a, strain), top = Math.max(v3, v4, v5), how = top === v5 ? 2 : top === v4 ? 1 : 0, tie = [to, rt, wt][how];
      // Entertainment r1: or out to a place: the fun want it ends, the ties expected there, against the walk, the rain on
      // an open ground and what the fee costs their household; the best place open tonight
      a.play = Math.min(1, a.play + 1 / PLAY.daysToBored);
      let v6 = -Infinity, vk = null, vf = -Infinity, kf = null; const chillA = a.ven.length ? chill(a, wet, d) : 0; for (const c of a.ven) { if (!c.V.open[d % YEAR]) continue;   // shut tonight
        const x = DRIVE_WEIGHTS.fun * relief(a.play, 0) + social * DRIVE_WEIGHTS.social * relief(b, b * (1 - c.met)) - body(strain, c.trip) - (c.V.v.roof ? 0 : chillA) + payWorth(a, -feeOf(c.V));
        if (c.V.n >= c.V.cap(d % YEAR)) { if (x > vf) { vf = x; kf = c; } continue; }   // full: the one they wanted, turned away
        if (x > v6) { v6 = x; vk = c; } }
      if (kf && vf > Math.max(v6, top) && vf > v0) kf.V.turn++;
      if (vk && v6 > top && pickFirst(v6 - v0, a.temp, r.next())) { fun[i] = vk.V.k; a.play = 0; vk.V.n++; const fee = feeOf(vk.V); if (a.purse) a.purse.m -= fee; if (a.work) a.strain = strainAfter(a.strain, vk.trip); if (d >= days - YEAR) { felt.fun++; felt.fee += fee; } }
      else if (tie && pickFirst(top - v0, a.temp, r.next())) {
        if (how === 1) ring[i] = tie.j;
        else if (how === 2) { wrote[i] = tie.j; mail.push([d + LETTER.days, i, tie.j]); if (a.purse) a.purse.m -= LETTER.stamp; if (a.work) a.strain = strainAfter(a.strain, a.post.trip); if (d >= days - YEAR) felt.wrote++; }
        else { host[i] = tie.j; const q = callers.get(tie.j); if (q) q.push(i); else callers.set(tie.j, [i]); } }
    }
    // the rings: whoever is not out calling picks up; the caller then walks over or talks on the line
    if (plan) for (let i = 0; i < m; i++) {
      if (ring[i] < 0) continue; const a = A[i], t = a.ties.find(q => q.j === ring[i]), j = ring[i], up = host[j] < 0 && fun[j] < 0 ? 1 : 0, b = a.belong + 1 / BELONG.daysToLonely;
      t.in += a.rate * (up - t.in); if (a.purse) a.purse.m -= PHONE.fee; if (a.work) a.strain = strainAfter(a.strain, a.ring.trip);
      if (d >= days - YEAR) { felt.ring++; felt.ringUp += up; }
      if (!up) continue;
      const strain = (a.ill ? Math.max(a.strain, BODY.weekHours) : a.strain) + hrs[i] + a.ring.trip;
      if (meetV(a, t, b) - body(strain, t.trip) > talkV(a, t, b)) { host[i] = j; const q = callers.get(j); if (q) q.push(i); else callers.set(j, [i]); }
      else { tell(i, j, at2); talked.set(i, (talked.get(i) || 0) + PHONE.talk * t.w / a.wSum); talked.set(j, (talked.get(j) || 0) + PHONE.talk * (A[j].wOf.get(i) || 0) / A[j].wSum); if (d >= days - YEAR) felt.talk++; }
    }
    for (let i = 0; i < m; i++) {
      const a = A[i]; ce[i] = 0; if (!plan) continue;
      if (host[i] >= 0) { const t = a.ties.find(q => q.j === host[i]), home = host[host[i]] < 0 && fun[host[i]] < 0 ? 1 : 0; if (ring[i] < 0) t.in += a.rate * (home - t.in); ce[i] = home * t.w / a.wSum; if (home) tell(i, host[i], at2);
        if (a.work) a.strain = strainAfter(a.strain, t.trip); if (d >= days - YEAR) { felt.vis++; felt.visIn += home; } }
      else if (fun[i] >= 0) { const k = fun[i], c = a.ven.find(q => q.V.k === k), met = Math.min(1, a.ties.reduce((x, t) => x + (fun[t.j] === k ? t.w : 0), 0) / a.wSum);   // Entertainment r1: the ties who chose the same place tonight
        ce[i] = met; c.met += a.rate * (met - c.met); if (kept && d >= K0) (funs ||= new Map()).set(i * keep + d - K0, k); }
      else { const c = callers.has(i) ? Math.min(1, callers.get(i).reduce((x, j) => x + (a.wOf.get(j) || 0), 0) / a.wSum) : 0; ce[i] = c; a.callIn = (a.callIn ?? 0) + a.rate * (c - (a.callIn ?? 0)); }
    }
    // the places learn their visits a day (the agents' own mean pace), so the fee follows who comes
    if (plan) { const lr = A.length ? A.reduce((x, a) => x + a.rate, 0) / A.length : 0; for (const V of VEN) { V.seen += lr * (V.n - V.seen);
      // a house that turns people away asks more (by the share it turned away), one with room comes back toward its cost
      // (L5 exchange: the fee clears the seats; no fee is written in)
      if (!V.v.council) V.mark = Math.max(1, V.mark * (1 + lr * (V.turn / Math.max(1, V.n) - (V.turn ? 0 : 1 - V.n / Math.max(1, V.cap(d % YEAR))))));
      if (d >= days - YEAR) felt.turned += V.turn; V.n = 0; V.turn = 0; } }
    // the radio: who stayed in this evening hears it if their household has a set; everyone weighs what one would give
    if (plan) { for (const hh of homesR) hh.w = 0;
      for (let i = 0; i < m; i++) { const hh = hhOf[i]; if (!hh) continue; const a = A[i], home = host[i] < 0, b = a.belong + 1 / BELONG.daysToLonely;
        const v = home ? social * DRIVE_WEIGHTS.social * (relief(b, b * (1 - Math.min(1, ce[i] + RADIO.company))) - relief(b, b * (1 - ce[i]))) : 0;
        a.rv = (a.rv || 0) + a.rate * (v - (a.rv || 0)); hh.w += a.rv;
        if (home && hh.set > d) { talked.set(i, (talked.get(i) || 0) + RADIO.company); heard[i] = 1; if (d >= days - YEAR) felt.radio++; } }
      for (const hh of homesR) if (!(hh.set > d)) { const a = A[hh.buyer]; if (hh.w * RADIO.years * YEAR > -payWorth(a, -RADIO.price)) { hh.set = d + RADIO.years * YEAR; if (a.purse) a.purse.m -= RADIO.price; if (d >= days - YEAR) felt.sets++; } } }
    for (const [i, x] of talked) ce[i] = Math.min(1, ce[i] + x);     // a talk on the line: part of a meeting, both ends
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
    // the paper: who takes it today, and what it saved them (a reader whose shop is shut knows before setting out)
    if (plan) for (let i = 0; i < m; i++) { const a = A[i]; if (!a.post) continue; const took = (a.pv || 0) > -payWorth(a, -PAPER.price);
      paper[i] = took; if (took) { if (a.purse) a.purse.m -= PAPER.price; for (const c of a.cands) if (c.shop && c.F) learn(c.F, at2, opened(c.sq) ? 1 : 0, a.rate); if (d >= days - YEAR) felt.paper++; }
      const shut = go[i] === 1 && a.house && a.pick?.shop && !opened(a.pick.sq), v = shut ? body(a.strain + hrs[i], tripOf(a)) : 0;
      a.pv = (a.pv || 0) + a.rate * (v - (a.pv || 0)); if (took && shut && d >= days - YEAR) felt.saved++; }
    if (plan) for (let i = 0; i < m; i++) { const a = A[i], h = a.house; if (go[i] !== 1 || !h || !a.pick?.shop || opened(a.pick.sq)) continue;
      const x0 = Math.max(0, h.stock - 1), def = x => 1 - x / h.K, strain = a.strain + hrs[i] + (paper[i] ? 0 : tripOf(a)); let best = 0, to = null;
      for (const c of a.cands) if (c.shop && c !== a.pick) { const v = DRIVE_WEIGHTS.hunger * (cost(def(x0)) - cost(def(x0 + clamp(predict(c.F, at2)) * (h.K - x0)))) - body(strain, c.trip); if (v > best) { best = v; to = c; } }
      if (to) on.set(i, to); else if (paper[i]) go[i] = 0; }   // the paper said shut and no other shop is worth it: home
    const shopOf = i => on.get(i) || A[i].pick;
    // step 15: the day's sales from each open shop's shelf (above): what its buyers ask for against what is on it
    const ask = new Map(), got = new Map();
    if (plan) { for (let i = 0; i < m; i++) { const a = A[i], h = a.house; if (go[i] !== 1 || !h || !a.pick?.shop) continue; const sq = shopOf(i).sq; if (opened(sq)) ask.set(sq, (ask.get(sq) || 0) + Math.max(0, h.K - h.stock) * h.kg); }
      for (const [sq, isOpen] of open) { if (!isOpen) continue; const s = shelfOf(sq), want = ask.get(sq) || 0;
        s.kg = Math.max(s.kg, s.dem + CUSHION * Math.sqrt(s.dv)); if (kept && d >= K0) (s.am ||= new Float32Array(keep).fill(-1))[d - K0] = s.kg; const f = want > 0 ? Math.min(1, s.kg / want) : 1; s.kg -= f * want; got.set(sq, f);
        s.sold += f * want; s.asked += want; s.days++; const e = want - s.dem; s.dem += s.rate * e; s.dv += s.rate * (e * e - s.dv); } }
    const fillOf = a => (plan ? (opened(shopOf(a.i).sq) ? got.get(shopOf(a.i).sq) ?? 1 : 0) : fill);
    if (kept && d >= K0) for (let i = 0; i < m; i++) kept[i][d - K0] = rest[i] | ((go[i] === 1) << 1) | ((go[i] === 2) << 8) | (Math.round((hrs[i] && hrs[i] - 2 * A[i].commute) / DAY_STEP) << 2) | ((host[i] >= 0) << 9) | ((ring[i] >= 0) << 10) | ((wrote[i] >= 0) << 11) | (paper[i] << 12) | (heard[i] << 13) | ((umb[i] & (go[i] > 0)) << 14);   // bit 9: called on a tie in the evening
    if (kept && d >= K0) for (let i = 0; i < m; i++) if (host[i] >= 0) (visits ||= new Map()).set(i * keep + d - K0, host[i]);   // whose home   // bits 3-8: hours worked, in steps
    share[d] = n ? k / n : 0; Sd[d] = S; Bd[d] = B; Od[d] = out / m;
    for (const P of purses.values()) {                               // the day's bills: paid from the purse, or not (the shortfall is felt)
      const bill = P.need / YEAR; P.m += P.pension / YEAR; P.short = Math.max(0, 1 - P.m / bill); P.m = Math.max(0, P.m - bill);
      { const w = Math.min(P.want / YEAR, Math.max(0, P.m - P.need * P.buffer)); P.m -= w; if (d >= days - YEAR) P.spent += w; }   // 35 money r3: the wants, out of what is left over what the home keeps in hand
      // 34 W4: then the ward rate, if the purse still holds it; if not it is owed (the council's year, council.js)
      if (P.rate) { const last = d >= days - YEAR, means = (Math.imul(P.key ^ (d + 1), 2654435761) >>> 0) / 4294967296 < P.will;   // 35 politics r3: a home that can pay may put it off (council.js willOf)
        if (P.m >= P.rate && means) { P.m -= P.rate; if (last) P.paid += P.rate; } else if (last) { P.owes += P.rate; if (P.m >= P.rate) P.putOff++; else P.shortDays++; } if (last) P.days++; }
    }
    for (let i = 0; i < m; i++) {
      const a = A[i], b = a.belong + 1 / BELONG.daysToLonely;
      if (go[i]) {                                                    // only those who went see who came (L6), where they went
        let got = 0, all = 0;
        if (go[i] === 1) for (const [j, w] of a.link) { all += w; got += w * (go[j] === 1 && (plan ? A[j].pick?.sq === a.pick?.sq : A[j].sq === a.sq)); }
        else for (const [j, w] of a.link) { if (A[j].spot !== a.spot) continue; all += w; got += w * (go[j] === 2); }
        // step 17 (D8): where they found ties today, a shop or a ground, for the kept days (bit 15; day.js has them meet there)
        if (go[i] === 1 && plan && got > 0 && kept && d >= K0 && a.pick) { kept[i][d - K0] |= 1 << 15; (grounds ||= new Map()).set(i * keep + d - K0, a.pick.sq); }
        const met = all ? got / all : 0, sum = a.link.reduce((s, [, w]) => s + w, 0), metAll = sum ? (met * all) / sum : 0;
        if (go[i] === 1 && plan && a.pick) { a.pick.met += a.rate * (met - a.pick.met); a.seenMean += a.rate * (met - a.seenMean); if (a.pick.metM) a.pick.metM[at[0]] += a.rate * (met - a.pick.metM[at[0]]); }
        // step 16: a ground's notice board, where the ward's shops pin whether they open today: whoever came reads it
        if (go[i] === 1 && plan && a.pick && !a.pick.shop && a.pick.sq.use === MEET.use) { for (const c of a.cands) if (c.shop && c.F) learn(c.F, at2, opened(c.sq) ? 1 : 0, a.rate * WORD.trust); if (d >= days - YEAR) felt.board++; }
        if (go[i] === 1 && plan && a.pick && !a.pick.shop && d >= days - YEAR) (a.gu ||= new Map()).set(a.pick.sq, (a.gu.get(a.pick.sq) || 0) + 1);   // plan 32 step 4: which ground, how often (meet.js credits it)
        if (go[i] === 1) { learn(a.seen, at, met, a.rate); if (a.house && (!plan || a.pick?.shop)) { if (on.has(i)) { learn(a.pick.F, at2, 0, a.rate); if (d >= days - YEAR) felt.sv++; } learn(plan ? shopOf(i).F : a.F, plan ? at2 : at, fillOf(a), a.rate); if (d >= days - YEAR) { felt.sv++; felt.so += fillOf(a); felt.op += plan ? +opened(shopOf(i).sq) : 1; } } }
        else { learn(a.near, at, metAll, a.rate); a.near_++; }
        a.belong = b * (1 - metAll) * (1 - ce[i]); a.play *= (1 - metAll) * (1 - ce[i]); a.out++;   // company is a good time too (Entertainment r1)
        if (go[i] === 1 && a.house && (!plan || a.pick?.shop)) { a.house.stock += fillOf(a) * (a.house.K - a.house.stock); a.house.went++; }
      } else { a.belong = b * (1 - ce[i]); a.play *= 1 - ce[i]; }                              // home all day: only the evening
      if (a.sells && !rest[i]) { learn(a.S, at, S, a.rate); learn(a.B, at, B, a.rate); a.Sm += 0.01 * (S - a.Sm); a.Bm += 0.01 * (B - a.Bm); }
      if (a.work) { a.strain = strainAfter(a.strain + (go[i] ? tripOf(a) : 0) + (on.get(i)?.trip || 0), hrs[i]); a.worked += hrs[i] && hrs[i] - 2 * a.commute; }
      if (a.house) { a.house.stock = Math.max(0, a.house.stock - 1); if (!a.house.stock) a.house.empty++; if (kept && d >= K0) (a.house.days ||= new Float32Array(keep))[d - K0] = a.house.stock; }
      // step 17 (D8): how they feel at the day's end, for the kept days (what they say when spoken to, social/talk.js):
      // alone (belong), short of money, worn out (strain against a full week's work)
      if (kept && d >= K0) { const o = (a.mood ||= new Uint8Array(keep * 3)), k = (d - K0) * 3, f = x => Math.round(255 * Math.max(0, Math.min(1, x || 0)));
        o[k] = f(a.belong); o[k + 1] = f(a.purse?.short); o[k + 2] = f(a.strain / BODY.weekHours); }
      if (d >= days - YEAR && a.purse) { felt.money += cost(a.purse.short); felt.md++; }
      if (d >= days - YEAR) { a.fs = (a.fs || 0) + cost(Math.min(1, a.belong)); felt.social += cost(Math.min(1, a.belong)); felt.play += cost(Math.min(1, a.play || 0)); felt.lonely += a.belong >= 1; felt.pd++; if (a.work) { { const L = Math.round(hrs[i] && hrs[i] - 2 * a.commute); felt.len[L] = (felt.len[L] || 0) + 1; } felt.energy += cost(Math.min(1, strainDeficit(a.strain))); if (a.ill) { felt.iw++; felt.iwk += !rest[i]; } felt.spent += strainDeficit(a.strain) >= 1; felt.wd++; }
        if (a.house) { felt.larder += cost(1 - a.house.stock / a.house.K); felt.hd++; } }
    }
  }
  const hoursPerWeek = n ? W.reduce((s, a) => s + a.worked, 0) / n / (days / 7) : 0;
  return { felt, A, purses, shelf, visits, posted, grounds, funs, venues: VEN.map(V => ({ f: V.f, fee: feeOf(V), pay: V.pay, seen: V.seen, cap: V.cap(days % YEAR), mark: V.mark })), radios: homesR.filter(h => h.set >= days).map(h => h.id), umbrellas: A.filter(a => a.umb >= days).map(a => a.p.id), stalls, stalls0, room, market: mkt, unbuilt: A.filter(a => a.unbuilt).length, share, kept, ids: P.map(p => p.id), sellers: Sd, buyers: Bd, out: Od, nSellers: sellers, households: H.length, people: m, workers: n, hoursPerWeek, day0, st: W, H };
}

// the town's year as its people chose it: four years to settle what they expect, then T.year kept day by day.
// day.js reads it (plan 31 T3): rest(T, id, day) and out(T, id, day) are true, false, or null for someone who does not
// choose (a child)
// the town's first five years may come saved (settled.js, tools/settle.mjs): useSettled(bytes, stamp) before the first
// townRest, and what the run would have left on the town is put there instead. A file for another town or other sources
// is not used; the years are run as before
let SETTLED = null;
export const useSettled = (buf, stamp) => { SETTLED = buf ? { buf, stamp } : null; };
export function townRest(T) {
  if (T._rest?.year === T.year) return T._rest;
  if (SETTLED && !T._rest) { const S = SETTLED; SETTLED = null; try { if (settledLoad(settledBase(T), S.buf, S.stamp) && T._rest?.year === T.year) { Object.defineProperty(T, '_settledUsed', { value: true }); return T._rest; } Object.defineProperty(T, '_settledWhy', { value: settledLoad.why }); console.info('settled town not used: ' + settledLoad.why); } catch (e) { console.warn('settled town not used:', e); } }
  const R = restDays(T, { years: 5, from: -4 * YEAR, keep: YEAR });
  const at = new Map(R.ids.map((id, i) => [id, R.kept[i]]));
  let mean = 0; for (let d = 0; d < YEAR; d++) mean += R.share[R.share.length - YEAR + d] / YEAR;
  const larders = new Map(); for (const h of R.H || []) if (h.days) larders.set(h.id, { days: h.days, K: h.K, kg: h.kg, load: h.load });
  const shelves = new Map(); for (const [sq, s] of R.shelf || []) if (sq.lot && s.am) shelves.set(`lot:${Math.round(sq.lot.x)},${Math.round(sq.lot.z)}`, s.am);
  // step 16: whom each called on, by day of the year (the evening call, bit 9)
  const calls = new Map(); for (const [k, j] of R.visits || []) { const i = Math.floor(k / YEAR), id = R.ids[i]; (calls.get(id) || calls.set(id, new Map()).get(id)).set(k % YEAR, R.ids[j]); }
  const moods = new Map(); R.A.forEach((a, i) => { if (a.mood) moods.set(R.ids[i], a.mood); });   // step 17 (D8)
  const booth = new Map(), box = new Map(); R.A.forEach((a, i) => { if (a.ring) booth.set(R.ids[i], { x: a.ring.at.x, z: a.ring.at.z }); if (a.post) box.set(R.ids[i], a.post.at); });
  const post = new Map(); for (const [d, js] of R.posted || []) post.set(d, js.map(j => R.ids[j]));
  // step 17 (D8): where each met ties, by day of the year
  const meets = new Map(); for (const [k, sq] of R.grounds || []) { const id = R.ids[Math.floor(k / YEAR)]; (meets.get(id) || meets.set(id, new Map()).get(id)).set(k % YEAR, sq); }
  const funs = new Map(); for (const [k, v] of R.funs || []) { const id = R.ids[Math.floor(k / YEAR)]; (funs.get(id) || funs.set(id, new Map()).get(id)).set(k % YEAR, R.venues[v].f); }   // Entertainment r1
  const council = councilYear(T, R);                                   // 34 W4: the ward rate collected and owed
  setFunded(T, council);                                               // W4b: next year's kept days run on it
  const wants = new Map(); for (const [id, Pu] of R.purses || []) if (Pu.want > 0) wants.set(id, { want: Pu.want, spent: Pu.spent });   // 35 money r3
  const payers = new Map(); for (const [id, Pu] of R.purses || []) if (Pu.rate && Pu.days) payers.set(id, Pu.paid / Math.max(1e-9, Pu.paid + Pu.owes));   // 35 physical: who comes to the council counter
  return (T._rest = { felt: R.felt, year: T.year, council, wants, payers, at, mean, shelves, larders, calls, booth, box, post, meets, funs, venues: R.venues, moods, radios: new Set(R.radios || []), umbrellas: new Set(R.umbrellas || []), works: new Set(R.st.map(a => a.p.id)), stalls: R.market ? { [R.market + '']: R.stalls } : {} });
}
const bit = (T, id, day, b) => { const k = townRest(T).at.get(id); return k ? !!(k[((day % YEAR) + YEAR) % YEAR] & b) : null; };
// step 16: the tie they called on that evening (a person id), or null
export const callsOn = (T, id, day) => townRest(T).calls.get(id)?.get(((day % YEAR) + YEAR) % YEAR) ?? null;
// step 16: the booth they rang from that evening ({ x, z } on the plan), or null: bit 10 of the kept day, at their nearest booth
// step 16: the post office whose box they posted a letter in that evening ({ x, z } on the plan), or null (bit 11)
export const postsOn = (T, id, day) => (bit(T, id, day, 1 << 11) ? townRest(T).box.get(id) ?? null : null);
// step 16: whom the postman brings a letter to that day (person ids)
export const lettersOn = (T, day) => townRest(T).post.get(((day % YEAR) + YEAR) % YEAR) || [];
export const radioIn = (T, hhId) => townRest(T).radios.has(hhId);   // step 16: a set stands in that home
export const radioOn = (T, id, day) => bit(T, id, day, 1 << 13);   // step 16: they had the radio on this evening
export const metOn = (T, id, day) => (bit(T, id, day, 1 << 15) ? townRest(T).meets.get(id)?.get(((day % YEAR) + YEAR) % YEAR) ?? null : null);   // step 17 (D8): the place (shop or ground) where they found ties that day
// step 17 (D8): how they felt at the end of that day: { alone, broke, worn } each 0-1, or null for someone not kept
export const moodOn = (T, id, day) => { const o = townRest(T).moods.get(id); if (!o) return null; const k = (((day % YEAR) + YEAR) % YEAR) * 3; return { alone: o[k] / 255, broke: o[k + 1] / 255, worn: o[k + 2] / 255 }; };
// 35 money r3 (Life): what the home wanted above the floor this year and what it spent of it ({ want, spent } tha), or null
export const wantsKept = (T, hhId) => townRest(T).wants?.get(hhId) || null;
export const umbrellaOf = (T, id) => townRest(T).umbrellas.has(id);   // step 17: they own an umbrella
export const umbrellaOn = (T, id, day) => bit(T, id, day, 1 << 14);  // step 17: out in the rain under it that day
export const paperOn = (T, id, day) => bit(T, id, day, 1 << 12);   // step 16: the morning paper came to their door
// 35 A (money -> media): the days a household had the paper in the last worked year (read from what was worked, never
// works it: the purse reads it, and the year's run reads the purse)
export function papersKnown(T, h) {
  const R = T._rest; if (!R || !h) return 0;
  if (!R.papers) { R.papers = new Map(); for (const [hid, hh] of T.hh) { let n = 0; for (let d = 0; d < YEAR; d++) for (const i of hh.members) { const k = R.at.get(i); if (k && k[d] & (1 << 12)) { n++; break; } } if (n) R.papers.set(hid, n); } }
  return R.papers.get(h.id) || 0;
}
export const ringsOn = (T, id, day) => (bit(T, id, day, 1 << 10) ? townRest(T).booth.get(id) ?? null : null);
export const restsOn = (T, id, day) => (townRest(T).works.has(id) ? bit(T, id, day, 1) : null);
export const outOn = (T, id, day) => bit(T, id, day, 2);
// sat out on their own street that afternoon (round 3)
export const sitsOutOn = (T, id, day) => bit(T, id, day, 256);
// how long they chose to work that day (hours at the place), or null for someone who does not choose
export const hoursOn = (T, id, day) => { const R = townRest(T), k = R.works.has(id) && R.at.get(id); return k ? ((k[((day % YEAR) + YEAR) % YEAR] >> 2) & 63) * DAY_STEP : null; };   // bits 2-7 only (the flags above them are other choices)
// step 8 (33 D): the shops the town's own sellers keep (each keeps the shop nearest their home, reach.js workplaceOf).
// restDays opens such a shop on the days one of its keepers works; the game reads the same days from the kept year
export function keptBy(T) {
  if (T._keptBy?.year === T.year && T._keptBy.plan === T._plan) return T._keptBy.m;
  const m = new Map();
  if (isPlan(T)) for (const p of T.people) if (isHere(p) && SELLS.has(p.occ)) { const L = marketOf(T, homeOf(T, p))?.lot; if (L) (m.get(L) || m.set(L, []).get(L)).push(p.id); }
  T._keptBy = { year: T.year, plan: T._plan, m }; return m;
}
// step 15: kg of food on a shop's shelf the morning it opened that day (its keeper's restock, above), or null when it
// was shut or is no shop of the plan. lotKey: 'lot:x,z' as towngen.js lotSiteId names a lot
// a shop the shelf record has shut that day but whose keeper still came in to sell (game.js keeperOf reads the people's
// own day, the shelf the restock sim's): what is still on it, the stock of the last morning it was filled
export const shelfLeft = (T, lotKey, day) => { const a = townRest(T).shelves?.get(lotKey); if (!a) return null; const n = a.length;
  for (let k = 0; k < n; k++) { const v = a[((((day - k) % n) + n) % n)]; if (v >= 0) return v; } return null; };
export const shelfOn = (T, lotKey, day) => { const a = townRest(T).shelves?.get(lotKey); if (!a) return null; const v = a[((day % YEAR) + YEAR) % YEAR]; return v < 0 ? null : v; };
// step 15: a household's larder that evening: { days of food left, kg, holds (days one trip fills), load (kg a trip brings) }
export const larderOn = (T, hhId, day) => { const L = townRest(T).larders?.get(hhId); if (!L) return null; const d = L.days[((day % YEAR) + YEAR) % YEAR]; return { days: d, kg: d * L.kg, holds: L.K, load: L.load }; };
export const shutOn = (T, lot, day) => { const ks = keptBy(T).get(lot); return !!ks && ks.every(id => restsOn(T, id, day) === true); };

