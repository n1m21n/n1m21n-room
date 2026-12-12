import { dm } from '../../pow.js';
// 34 W4 · the council of now: the ward rate (research/open-world/systems/politics.md).
// The places a ward's people founded and nobody pays for at the door (a public toilet, a waste point, a ward park,
// a phone booth) cost their keep every year: the lot's rent and the staff's pay (found.js yearlyPrice), the booth its
// line rent (PHONE.upkeep). The ward's people pay it, the same share each head, a little every day with the household's
// bills (together.js). It is the sum the ward weighed when it founded the place (found.js, meet.js: price over the ward's
// people); now it is paid. A clinic is paid at the door by the visit (clinic.js), so it is not on the rate.
// A household short that day pays nothing and owes it. How willingly the ward pays is its legitimacy: the share of its
// people's days they were not short (politics.js reads grievance the same way, over the history).
// 35 politics r1: the council's own office is kept too. Its roster (world/occupancy.js STAFF) at its trades' pay
// (kit.js OCCUPATIONS) and its lot's rent (SITE_RENT) is a town rate: the same share on every head in every ward.
//   wardRates(T)          -> Map ward -> { places, keep, town, pop, perHead }   (a year; perHead = (keep + town) / pop)
//   councilKeep(T)        -> the council office's year: rent and its staff's pay (0 off the plan)
//   rateOf(T, hhId)       -> what the household owes a day (0 off the plan)
//   addedRate(T, ward, price) -> what one more place of that yearly price adds per head a year (found.js weighs it)
//   councilYear(T, R)     -> { collected, owed, wards: Map ward -> { collected, owed, legit } } from a restDays run
//   fundedShare(T, ward)  -> the share of last year's rate that came in (upkeep.js keeps the places on it)
import { finesFor } from '../fines.js';
import { YEAR, nthSaturday } from '../../world/events.js';
import { isHere } from '../../social/town.js';

import { keepOf } from './upkeep.js';
import { notice } from './paper.js';
import { swing } from '../../settings.js';
import { knocksOn } from '../contact.js';
import { greenOf } from './green.js';
import { sickOn } from './clinic.js';
import { strays } from './strays.js';
import { takeContact } from './temper.js';
import { ties } from '../../social/graph.js';
import { SELL } from './found.js';
import { purse, gap } from './purse.js';
import { nearestPlace, walkHours, placesNow, homeOf } from './reach.js';
import { crowdOf, ROOMS, GATE } from '../../world/fabric.js';
import { STAFF } from '../../world/occupancy.js';
import { OCCUPATIONS, SITE_RENT } from '../../social/kit.js';
import { frontWalk, STAND_ALONG } from '../../world/frontage.js';
export { keepOf } from './upkeep.js';

function wardPop(T) {
  const W = T._plan, pop = new Map(); if (!W) return pop;
  for (const L of W.plan.lots) if (L.era <= T.year && L.people > 0) pop.set(L.ward, (pop.get(L.ward) || 0) + L.people);
  return pop;
}
// a roster role with no pay row is paid as the trade it does: an officer as an accountant, a peon as a labourer (found.js
// pays a toilet's attendant a labourer's wage the same way)
// short on more than half its days: a home that could not pay most of the year is let off, not chased [S: a shape; the
// write-off itself is the one-time settlement councils run, its line is ours]
export const RELIEF = { deep: 0.5 };
// 35 politics r3 (References): whether a home that can pay the rate does. A home with the cash still puts the rate off,
// day by day, unless it means to pay: its own sense of duty (its grown-ups' conscientiousness), whether its ward paid
// last year (what the neighbours did), and whether it sees what the rate buys (the share of days the council's office
// was open). Compliance rising with trust in the council's services is the shape the IMPRI note on citizen
// participation and property tax argues; the weights are ours, set so a town lands near Karnal's 47% collection.
//   willOf(T, h, ms) -> the share of days a home with the cash pays
export const WILL = { base: 0.8, duty: 0.6, norm: 0.3, seen: 0.3 };   // settles at (base - norm - seen) / (1 - norm - seen) = 0.5 of days, before purses run short
export function willOf(T, h, ms) {
  const ad = ms.filter(q => q.traits), C = ad.length ? ad.reduce((s, q) => s + (q.traits.C ?? 0.5), 0) / ad.length : 0.5;
  // with no year behind it yet (a new game) a home goes by the share the town settles at, not by a perfect year
  const settle = (WILL.base - WILL.norm - WILL.seen) / (1 - WILL.norm - WILL.seen), w = wardOfHH(T, h.id);
  const paid = T._plan?.funded?.get(w) ?? settle, seen = T._plan?.townFunded != null ? officeFunded(T) : settle;
  return Math.max(0, Math.min(1, WILL.base + WILL.duty * (C - 0.5) + WILL.norm * (paid - 1) + WILL.seen * (seen - 1)));
}
export const ROLE_PAY = { officer: 'accountant', 'office helper': 'labourer' };
const midPay = o => { const r = OCCUPATIONS[ROLE_PAY[o] || o]?.inc; return r ? (r[0] + r[1]) / 2 : 0; };
export function councilKeep(T) {
  const W = T._plan; if (!W) return 0;
  const n = (W.plan.facilities || []).filter(f => f.name === 'municipal council').length;
  const staff = (STAFF['municipal council'] || []).reduce((s, [o, k]) => s + (Array.isArray(k) ? (k[0] + k[1]) / 2 : k) * midPay(o), 0);
  return n * (SITE_RENT + staff);
}
export function wardRates(T) {
  const W = T._plan; if (!W) return new Map();
  const sig = `${W.plan.founded?.length || 0}:${W.plan.booths?.length || 0}:${W.relief && W.relief.year < T.year ? Math.round(W.relief.sum) : 0}`;   // r2: and last year's write-off
  if (W.rates?.year === T.year && W.rates.sig === sig) return W.rates.m;
  const pop = wardPop(T), m = new Map();
  const add = (ward, use) => { const r = m.get(ward) || { places: 0, keep: 0, pop: pop.get(ward) || 0, perHead: 0 }; r.places++; r.keep += keepOf(use); m.set(ward, r); };
  for (const L of W.plan.lots) if (L.founded && keepOf(L.use) > 0) add(L.ward, L.use);
  for (const b of W.plan.booths || []) add(b.ward, 'booth');
  const rl = W.relief, all = [...pop.values()].reduce((s, n) => s + n, 0), town = councilKeep(T) + (rl && rl.year < T.year ? rl.sum : 0);   // r2: last year's write-off
  for (const [ward, n] of pop) { const r = m.get(ward) || { places: 0, keep: 0, pop: n, perHead: 0 }; r.town = all > 0 ? town * n / all : 0; m.set(ward, r); }
  for (const r of m.values()) { r.town ||= 0; r.perHead = r.pop > 0 ? (r.keep + r.town) / r.pop : 0; }
  W.rates = { year: T.year, sig, m };
  return m;
}
export const wardOfHH = (T, id) => T._plan?.E.H.get(id)?.lot?.ward ?? null;
export function rateOf(T, id) {
  const ward = wardOfHH(T, id); if (ward == null) return 0;
  const r = wardRates(T).get(ward); if (!r) return 0;
  const n = [...(T.hh.get(id)?.members || [])].filter(i => isHere(T.people[i])).length;
  return (r.perHead * n) / YEAR;
}
export const addedRate = (T, ward, price) => { const p = wardPop(T).get(ward) || 0; return p > 0 ? price / p : Infinity; };

// the year the council saw, from what together.js kept on each purse (rate due, paid, owed)
export function councilYear(T, R) {
  const wards = new Map(), debts = new Map(), relieved = new Map(); let collected = 0, owed = 0, relief = 0;
  for (const [id, P] of R.purses || []) {
    if (!P.rate) continue; const ward = wardOfHH(T, id), w = wards.get(ward) || { collected: 0, owed: 0, days: 0, short: 0 };
    w.collected += P.paid; w.owed += P.owes; w.days += P.days; w.short += P.shortDays; wards.set(ward, w);
    collected += P.paid; owed += P.owes;
    // 35 politics r2 (Life): the general body's last meeting of the year writes off what a home short on most of its days
    // owes (more than RELIEF.deep of its days): the town carries it on next year's rate, and the paper prints it
    if (P.owes > 0 && P.days > 0 && P.shortDays > RELIEF.deep * P.days) { relief += P.owes; let n = relieved.get(ward) || 0; relieved.set(ward, n + 1); }
    else if (P.owes > 0) debts.set(id, P.owes);
  }
  if (T._plan) T._plan.relief = { year: T.year, sum: relief, homes: [...relieved.values()].reduce((s, n) => s + n, 0), wards: relieved };
  for (const w of wards.values()) w.legit = w.days ? 1 - w.short / w.days : 1;
  return { collected, owed, wards, debts, relief, relieved };
}
// what a household still owes the ward from last year's rate (0 when paid up, or before the year has been run)
// 34 W15: the rate a household of n is due a day from the ward's last worked rates (no recount: purse.js asks per home)
export function rateDue(T, hid, n) { const w = wardOfHH(T, hid), r = w != null && T._plan?.rates?.m?.get(w); return r ? r.perHead * n / YEAR : 0; }
export const owesRate = (T, hid) => T._rest?.council?.debts?.get(hid) || 0;

// 34 W4b · what the rate pays for. The guard's pay and the booth's line are paid from what came in: the share of the
// year's rate the ward's purses paid is the share of days its kept places are staffed the next year (a park's gate
// stays shut, a booth's line is cut, on the other days). townRest sets it from each year's council (together.js).
// 35 A (politics -> play): how far a ward's funding swings from paid-in-full follows the politics slider (settings.js)
export const fundedShare = (T, ward) => { const f = T._plan?.funded?.get(ward); return f == null ? 1 : Math.max(0, Math.min(1, swing('politics', f, 1))); };
export function setFunded(T, C) {
  if (!T._plan) return; const f = new Map();
  for (const [ward, w] of C.wards) { const due = w.collected + w.owed; f.set(ward, due > 0 ? Math.min(1, (w.collected + finesFor(T, ward)) / due) : 1); }   // 35 physics r3: the year's fines count with the rate (fines.js)
  T._plan.funded = f;
  const due = C.collected + C.owed; T._plan.townFunded = due > 0 ? Math.min(1, C.collected / due) : 1;   // 35 politics r1: the office's year
  // 34 W15 (politics -> media): the council puts the ward that paid least in the paper, when it fell short
  let worst = null; for (const [ward, s] of f) if (s < SHORT && (!worst || s < worst[1])) worst = [ward, s];
  if (worst && !T._plan.plan.notices?.some(n => n.rates != null && n.year === T.year)) notice(T._plan.plan, { year: T.year, use: 'ward rates', ward: worst[0], rates: worst[1] });
}
// 35 politics r1 (Life): the council office pays its clerks out of what the whole town's rate brought in last year. On
// the share of days it fell short nobody sits at the counter (which days: the day's hash, so a day is shut or open alike
// for everyone who asks). The politics slider swings it like a ward's places.
export const officeFunded = T => Math.max(0, Math.min(1, swing('politics', T._plan?.townFunded ?? 1, 1)));
export const officeOpen = (T, day) => (Math.imul((day | 0) + 1, 2654435761) >>> 0) / 4294967296 < officeFunded(T);
// the counter's line: the ward's rate, what of it keeps this office, and how the town paid last year
export function officeDay(T, ward, day) {
  const pct = Math.round(100 * officeFunded(T));
  if (!officeOpen(T, day)) return `Nobody at the window today. The town paid ${pct}% of its rate last year, so the council pays its clerks ${pct}% of days.`;
  const r = ward != null ? wardRates(T).get(ward) : null, C = T._rest?.council;
  const owe = C ? [...C.debts.values()].filter(v => v > 0).length : 0;
  const rate = r ? `Ward ${ward}: ${Math.round(r.perHead)} a head a year, ${Math.round(r.town / r.pop)} of it for this office. ` : '';
  return `${rate}The town paid ${pct}% of its rate last year${owe ? `; ${owe} homes still owe` : ''}. Yes?`;
}
// the general body's write-off, as the paper prints it after the meeting (null when nobody was let off)
export function reliefLine(T) {
  const r = T._plan?.relief; if (!r || !r.homes) return null;
  const top = [...r.wards].sort((a, b) => b[1] - a[1])[0];
  return `General body: rate arrears of ${r.homes} home${r.homes > 1 ? 's' : ''} short most of the year written off, ${Math.round(r.sum)} in all, most in ward ${top[0]}; next year's rate carries it`;
}
export const SHORT = 0.9;   // a ward that paid under nine tenths of its rate is news

// 35 A · what each ward asks the council about. Every ward is weighed the same way: for each thing that troubles it, the
// share of its people or homes it touches; the ward raises the one that touches most. How loud it is heard is that
// share times the share of its grown-ups whose temper makes them speak up rather than shrug (temper.js), carried
// further by how many close ties each has (social/graph.js: word passed on). What it can raise:
//   knocks   people knocked down or hit in the street this week (contact.js)        physics
//   sick     down sick today (clinic.js)                                            body
//   dogs     homes with a street dog lying up at the gate (strays.js, world/fabric.js GATE)   animals
//   bare     how bare its verges and park run (green.js)                             nature
//   short    households short of the year (purse.js)                                money
//   crowded  homes over ROOMS.over to a room (world/fabric.js)                       buildings
//   clinic   homes over ASK.far hours' walk from a clinic (reach.js)                 space
//   grocer   homes over ASK.far hours' walk from a grocer (found.js SELL)            markets
// ASK.far: [lit] WHO and the Lancet Commission on Global Surgery take two hours' travel as the access line for care;
// for an everyday errand on foot half an hour is the felt limit [est]. ASK.week: the knocks of the last seven days
export const ASK = { far: 0.5, week: 7 };
export const ASK_WORDS = { knocks: 'people knocked down in its streets', sick: 'the sickness', dogs: 'the street dogs', bare: 'its bare verges', short: 'the cost of the year', crowded: 'crowded homes', clinic: 'how far the clinic is', grocer: 'how far the grocer is' };
function asksYear(T) {
  const W = T._plan; if (!W) return null;
  if (W.asks?.year === T.year) return W.asks.m;
  if (T._ties?.year !== T.year) T._ties = { year: T.year, G: ties(T) };
  const m = new Map(), at = w => m.get(w) || m.set(w, { pop: 0, adults: 0, voices: 0, tied: 0, homes: 0, short: 0, crowded: 0, clinic: 0, grocer: 0, dogs: 0 }).get(w);
  for (const p of T.people) {
    if (!isHere(p)) continue; const w = wardOfHH(T, p.hh); if (w == null) continue;
    const o = at(w); o.pop++; if (T.year - p.born < 18) continue; o.adults++;
    if (takeContact(p.traits || {}, 'hit', 0) !== 'shrug') { o.voices++; let n = 0; for (const v of T._ties.G.get(p.id)?.values() || []) if (v >= 0.6) n++; o.tied += n; }
  }
  const dogs = strays(T);
  for (const [id, H] of W.E.H) {
    const h = T.hh.get(id), L = H.lot; if (!h || !L) continue;
    const P = purse(T, h); if (!P) continue;
    const o = at(L.ward), home = { x: L.x, z: L.z, W }; o.homes++;
    if (gap(P.have, P.need) > 0) o.short++;
    const c = crowdOf(T, h); if (c && c.n / c.rooms > ROOMS.over) o.crowded++;
    const far = use => { const q = nearestPlace(T, use, home); const hr = q ? walkHours(home, { x: q.x, z: q.z, W }) : null; return hr == null || hr > ASK.far; };
    if (far('clinic')) o.clinic++; if (far(SELL.use)) o.grocer++;
    if (dogs.some(g => dm.hypot(g.x - L.x, g.z - L.z) < GATE)) o.dogs++;
  }
  W.asks = { year: T.year, m }; return m;
}
// -> [{ ward, about, share, heard }] loudest first
export function asksOn(T, day) {
  const Y = asksYear(T); if (!Y) return [];
  const knocked = new Map(), sick = new Map();
  for (let d = day - ASK.week; d < day; d++) for (const id of knocksOn(T, d)?.who || []) { const w = wardOfHH(T, T.people[id]?.hh); if (w != null) knocked.set(w, (knocked.get(w) || 0) + 1); }
  for (const p of T.people) if (isHere(p) && sickOn(T, p.id, day)) { const w = wardOfHH(T, p.hh); if (w != null) sick.set(w, (sick.get(w) || 0) + 1); }
  const out = [];
  for (const [ward, o] of Y) {
    if (!o.pop || !o.homes) continue;
    const g = greenOf(T, ward), share = { knocks: (knocked.get(ward) || 0) / o.pop, sick: (sick.get(ward) || 0) / o.pop, dogs: o.dogs / o.homes, bare: g == null ? 0 : 1 - g,
      short: o.short / o.homes, crowded: o.crowded / o.homes, clinic: o.clinic / o.homes, grocer: o.grocer / o.homes };
    const [about, s] = Object.entries(share).sort((a, b) => b[1] - a[1])[0];
    const voice = o.adults ? o.voices / o.adults : 0, carry = o.voices ? 1 + o.tied / o.voices / 10 : 1;
    if (s > 0) out.push({ ward, about, share: s, heard: s * voice * carry });
  }
  return out.sort((a, b) => b.heard - a.heard);
}

// 35 politics r2 (Readability): the notice board at the council office's door, pinned up the way the paper is at the post
// office (paper.js standsOf): the rate, how the town paid, who is behind, what the general body wrote off, the week's
// loudest ask and when the general body next sits (events.js: the 1st and 3rd Wednesday evening). E beside it reads it.
//   councilStands(T)      -> [{ key, x, z, ry }] one a council office, on its street side
//   noticeLines(T, day)   -> [['en', text]]
export function councilStands(T) {
  const W = T._plan; if (!W) return [];
  if (W.noticeStands?.year === T.year && W.noticeStands.sig === W.sig) return W.noticeStands.list;
  return (W.noticeStands = { year: T.year, list: placesNow(T, 'municipal council').map(q => {
    const f = q.fac || q.lot, w = frontWalk(W.plan.roads, { x: q.x, z: q.z, a: f.a, d: f.d }, { along: STAND_ALONG }); if (!w) return null;
    return { key: `council:${Math.round(q.x)},${Math.round(q.z)}`, x: w.x, z: w.z, ry: w.ry };
  }).filter(Boolean) }, W.noticeStands.sig = W.sig, W.noticeStands).list;
}
const meets = d => { const doy = ((d % YEAR) + YEAR) % YEAR; return d % 7 === 2 && [1, 3].includes(nthSaturday(doy)); };
export function noticeLines(T, day) {
  const R = wardRates(T); if (!R.size) return [];
  let pop = 0, sum = 0; for (const r of R.values()) { pop += r.pop; sum += r.keep + r.town; }
  const C = T._rest?.council, fw = [...(T._plan.funded || new Map())].sort((p, q) => p[1] - q[1] || p[0] - q[0]);
  const out = [['en', 'MUNICIPAL COUNCIL · NOTICES'], ['en', `Rate this year: ${Math.round(sum / Math.max(1, pop))} a head, ${Math.round(councilKeep(T) / Math.max(1, pop))} of it this office`]];
  out.push(['en', `Last year the town paid ${Math.round(100 * officeFunded(T))}% of its rate${fw.length ? `; lowest ward ${fw[0][0]}, ${Math.round(100 * fw[0][1])}%` : ''}`]);
  if (C) out.push(['en', `${[...C.debts.values()].filter(v => v > 0).length} homes behind on the rate`]);
  const rel = reliefLine(T); if (rel) out.push(['en', rel]);
  const ask = asksOn(T, day)[0]; if (ask) out.push(['en', `Ward ${ask.ward} asks about ${ASK_WORDS[ask.about]}`]);
  let n = 0; while (n < 40 && !meets(day + n)) n++;
  out.push(['en', n === 0 ? 'General body meets tonight, 6 pm. Open to the public' : n < 40 ? `General body meets in ${n} day${n > 1 ? 's' : ''}, 6 pm. Open to the public` : 'General body: 1st and 3rd Wednesday, 6 pm']);
  return out;
}

// 35 physical (politics): who stands at the council counter. The rate is a bill a home pays at the counter in
// instalments (VISITS.year a year, half-yearly); a home comes for the share of them it means to and can pay (the
// purse's paid share, townRest .payers), so a town that puts its rate off has a short queue. VISITS.rush of the visits
// fall in the weeks before the year's end (events.js property tax rush, doy 59-89); the rest any open day. A visit is
// an hour of the open day; it stays VISITS.stay min (in line and at the window). The sampled homes stand for the town
// (scaled by the plan's census over the sample's people). Deterministic per home, visit and year.
//   counterAt(T, day, hour) -> people in the council office at that hour (occupancy's visitors: game.js agentsIn)
export const VISITS = { year: 2, rush: 0.4, stay: 18, open: [10, 17.75] };   // [S: a shape; half-yearly instalments are usual]
function counterYear(T) {
  const W = T._plan, R = T._rest; if (!W || !R?.payers) return null;
  if (W.counter?.year === T.year && W.counter.R === R) return W.counter;
  let people = 0;
  for (const [id] of R.payers) { const h = T.hh.get(id); people += h ? [...h.members].filter(i => isHere(T.people[i])).length : 0; }
  let pop = 0; for (const r of wardRates(T).values()) pop += r.pop;
  // a sampled home stands for `scale` homes of the town (the plan's census over the sample's people). Each of them keeps
  // its own day and hour, so the town's callers spread over the year instead of arriving `scale` at a time
  const scale = people > 0 && pop > 0 ? pop / people : 1, days = new Map();
  for (const [id, share] of R.payers) {
    const n = Math.round(share * VISITS.year), k0 = (Math.imul(String(id).split('').reduce((a, c) => Math.imul(a ^ c.charCodeAt(0), 16777619), 2166136261), 2654435761) >>> 0);
    const copies = Math.floor(scale) + ((k0 % 1000) / 1000 < scale - Math.floor(scale) ? 1 : 0);
    for (let c = 0; c < copies; c++) for (let v = 0; v < n; v++) {
      const r = j => (Math.imul(k0 ^ (T.year * 7919 + v * 104729 + j * 15485863 + c * 32452843), 2246822519) >>> 0) / 4294967296;
      let d = r(1) < VISITS.rush ? 59 + Math.floor(r(2) * 31) : Math.floor(r(2) * YEAR);
      for (let k = 0; k < 7 && (d % 7 === 6 || !officeOpen(T, d)); k++) d = (d + 1) % YEAR;   // Sunday, or a day nobody sits at the window: the next
      const at = VISITS.open[0] + r(3) * (VISITS.open[1] - VISITS.open[0] - VISITS.stay / 60);
      (days.get(d) || days.set(d, []).get(d)).push(at);
    }
  }
  return (W.counter = { year: T.year, R, days, scale: 1 });
}
export function counterAt(T, day, hour) {
  const C = counterYear(T); if (!C) return 0;
  const a = C.days.get(((day % YEAR) + YEAR) % YEAR); if (!a) return 0;
  let n = 0; for (const h of a) if (hour >= h && hour < h + VISITS.stay / 60) n++;
  return Math.round(n * C.scale);
}

// 35 physical (politics): the office's staff are townspeople. Each post (occupancy.js STAFF) goes to the town's people
// of its trade (ROLE_PAY, else the post's own name) with no shop of their own, nearest the office first; a person holds
// one post. They walk in from home on the days the rate paid for (officeOpen) and stay home on the others (day.js), and
// the office's staff inside are the ones of them at work now (staffAt, occupancy staffOf).
export function clerksOf(T) {
  const W = T._plan; if (!W) return new Map();
  if (W.clerks?.year === T.year && W.clerks.n === T.people.length) return W.clerks.map;
  const map = new Map();
  for (const q of placesNow(T, 'municipal council')) for (const [role, k] of STAFF['municipal council'] || []) {
    const occ = ROLE_PAY[role] || role, n = Array.isArray(k) ? Math.round((k[0] + k[1]) / 2) : k;
    const c = [];
    for (const p of T.people) { if (!isHere(p) || p.occ !== occ || p.biz != null || map.has(p.id)) continue; const h = homeOf(T, p); if (h) c.push([p.id, dm.hypot(h.x - q.x, h.z - q.z)]); }
    c.sort((a, b) => a[1] - b[1]); for (const [id] of c.slice(0, n)) map.set(id, { at: q, role });
  }
  W.clerks = { year: T.year, n: T.people.length, map }; return map;
}
export const clerkPost = (T, p) => clerksOf(T).get(p.id) ?? null;
