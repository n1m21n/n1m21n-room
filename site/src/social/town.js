import { dm } from '../pow.js';
// The town: about 300 people with family trees, households in real home units, jobs, businesses and money, grown
// by history. makeTown seeds founder families in 1966 and runs the same yearly life step to 2026, so every
// grandparent, marriage, child, shop and tha today has a past. Pure and seeded (no three.js): node and browser.
//
//   makeTown({ seed, world, until })   -> town at `until` (default 2026)
//   stepYear(T)                         one year: deaths, school and work, money, businesses, choices, marriages,
//                                       births, migration, then a ledger row
//   alive(T), ageOf(T, p), householdOf(T, p)
//
// Money moves only through pay(): every tha comes from or goes to a named outside account (wages, rent, shops,
// banks) or another account in town, so the books always balance (tests/town.mjs checks it to the tha).
import { rng, childSeed, toSeed } from '../world/seed.js';
import { lexicon, townName, regionW, beliefW } from './names.js';
import {
  START_YEAR, NOW_YEAR, eraOf, HOUSING, deathRisk, fertAge, MARRIED_SHARE, MIN_MARRY, OCCUPATIONS, PENSION,
  BUSINESSES, SITE_RENT, LOCAL_SHARE, LOAN, LIVING, PLOT, openBook, tha, wantShareOf, bufferOf, contribOf, debtDue,
} from './kit.js';
import { townMap, buildOnPlot } from './homes.js';
import { marriageBlocked, familiesLinked } from './kin.js';
import { travelYear } from './travel.js';
import { courtYear, bondYear, drawTo } from './bonds.js';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const sig = x => 1 / (1 + dm.exp(-x));

// ------------------------------------------------------------------------------------------------ money
export function pay(T, from, to, amt, why) {
  if (!(amt > 0)) return 0;
  amt = Math.round(amt);
  if (typeof from === 'string') T.ext[from] = (T.ext[from] || 0) + amt; else from.money -= amt;
  if (typeof to === 'string') T.ext[to] = (T.ext[to] || 0) - amt; else to.money += amt;
  T.flow[why] = (T.flow[why] || 0) + amt;
  T.onPay?.(from, to, amt, why);                                       // a ledger trace for tests (money-debt.mjs)
  return amt;
}
export const insideMoney = T => T.people.reduce((s, p) => s + p.money, 0) + [...T.hh.values()].reduce((s, h) => s + h.money, 0) + T.biz.reduce((s, b) => s + b.money, 0) + T.pool.money;
export const outsideNet = T => Object.values(T.ext).reduce((s, v) => s + v, 0);

// ------------------------------------------------------------------------------------------------ helpers
export const ageOf = (T, p) => T.year - p.born;
export const isHere = p => p.died == null && p.left == null;
export const alive = T => T.people.filter(isHere);
export const householdOf = (T, p) => T.hh.get(p.hh);
export const nameOf = p => `${p.given} ${p.wed || p.family}`;              // a wife usually takes her husband's family name
const R = (T, tag) => rng(childSeed(T.seed, `${T.year}/${tag}`));
const note = (T, p, e, x = {}) => p.life.push({ y: T.year, e, ...x });
const members = (T, h) => [...h.members].map(id => T.people[id]);
const incomeOf = (T, h) => members(T, h).reduce((s, p) => s + (p.earn ?? p.inc ?? 0), 0);   // what they earned (their own choice of hours)

function traitsFrom(r, a = null, b = null) {
  const keys = ['O', 'C', 'E', 'A', 'N', 'amb', 'ind', 'soc'], t = {};
  for (const k of keys) {
    const base = a && b ? (a[k] + b[k]) / 2 : 0.5;
    t[k] = +clamp(base * (a ? 0.6 : 0) + (a ? 0.2 : 0.5) + r.jitter(a ? 0.35 : 0.55), 0.02, 0.98).toFixed(3);
  }
  return t;
}
// names: Zipf draws from the nation's region lists (a few common, most rare), never a sibling's or parent's name
function nameFor(T, r, comm, sex, avoid = new Set()) {
  const L = T.lex.regions[comm][sex];
  for (let i = 0; i < 8; i++) { const n = r.weighted(L); if (!avoid.has(n)) return n; }
  return r.weighted(L);
}
const familyFor = (T, r, comm) => r.weighted(T.lex.regions[comm].family);
const faithOf = T => r => r.weighted(beliefW(T.lex));

function newPerson(T, o) {
  const r = R(T, 'new' + T.people.length);
  const p = {
    id: T.people.length, given: o.given, family: o.family, sex: o.sex, born: o.born, died: null, left: null,
    comm: o.comm, faith: o.faith ?? faithOf(T)(r), lang: T.lex.lang, nation: T.nation,
    mother: o.mother ?? null, father: o.father ?? null, spouse: null, exes: [], kids: [],
    hh: null, edu: o.edu ?? 0, eduDone: o.eduDone ?? false, occ: o.occ ?? null, inc: 0, lastInc: 0, care: 0,
    money: 0, biz: null, job: null, traits: o.traits || traitsFrom(r), health: +dm.exp(r.jitter(0.35)).toFixed(3),
    orient: r.chance(0.03) ? 'same' : 'straight', desired: null, compat: null, court: null, bond: null,
    origin: o.origin, arrived: T.year, life: [],
  };
  T.people.push(p);
  if (p.mother != null) T.people[p.mother].kids.push(p.id);
  if (p.father != null) T.people[p.father].kids.push(p.id);
  note(T, p, o.origin === 'born' ? 'born' : 'arrived', o.origin === 'born' ? {} : { from: o.origin });
  return p;
}

// ------------------------------------------------------------------------------------------------ households and homes
function newHousehold(T, ids, home) {
  const h = { id: T.nextHh++, members: new Set(), home: null, owns: false, money: 0, loan: 0, loanPay: 0, founded: T.year };
  T.hh.set(h.id, h);
  for (const id of ids) join(T, T.people[id], h);
  if (home) occupy(T, h, home);
  return h;
}
function join(T, p, h) {
  if (p.hh != null && T.hh.has(p.hh)) { const old = T.hh.get(p.hh); old.members.delete(p.id); if (!old.members.size) closeHousehold(T, old, h); }
  p.hh = h.id; h.members.add(p.id);
}
function leaveTown(T, p, why) {
  const h = T.hh.get(p.hh);
  if (h) { h.members.delete(p.id); if (!h.members.size) { T.leaving = true; closeHousehold(T, h, null); T.leaving = false; } }
  p.hh = null;
  if (p.biz != null) closeBiz(T, T.biz[p.biz], why);
  if (p.job != null) { T.biz[p.job].staff = T.biz[p.job].staff.filter(x => x !== p.id); p.job = null; }
}
function occupy(T, h, home) {
  if (h.home) { const old = T.map.byKey.get(h.home); old.hh = null; if (h.owns) sellHome(T, h, old); }
  home.hh = h.id; h.home = home.key; h.owns = home.owner === h.id;
}
function sellHome(T, h, home, to = h) {
  pay(T, 'ext:homes', to, home.price, 'home sale');
  if (h.loan) { pay(T, to, 'ext:bank', Math.min(h.loan, home.price), 'loan payoff'); h.loan = 0; h.loanPay = 0; }
  home.owner = null; h.owns = false;
}
// an emptied household: its purse and its owned home go to its heirs' household (or out of town)
function closeHousehold(T, h, heir) {
  T.onClose?.(T, h, heir);                                    // the economy moves the household's goods first (econ/econ.js)
  const home = h.home ? T.map.byKey.get(h.home) : null;
  if (home) { if (h.owns) sellHome(T, h, home); home.hh = null; }
  if (h.money > 0) pay(T, h, heir || 'ext:estate', h.money, 'household closed');
  else if (h.money < 0) pay(T, heir || 'ext:estate', h, -h.money, 'household closed');
  T.hh.delete(h.id);
}
const vacant = T => T.map.homes.filter(x => x.hh == null);
function findHome(T, r, need, budget) {
  const free = vacant(T).filter(x => x.cap >= need && x.rent <= budget);
  if (free.length) { const rr = r.int(0, 2); return free.sort((a, b) => a.rent - b.rent || (a.key < b.key ? -1 : 1))[Math.min(free.length - 1, rr)]; }
  const any = vacant(T).sort((a, b) => a.rent - b.rent || (a.key < b.key ? -1 : 1));
  return any[0] || null;
}

// outskirts land: the nearest open plots go first (a little chance in it), each a price by how far out it lies
const openPlots = T => T.map.plots.filter(x => !x.use);
function pickPlot(T, r) {
  const free = openPlots(T); if (!free.length) return null;
  return free.sort((a, b) => a.far - b.far || (a.key < b.key ? -1 : 1))[Math.min(free.length - 1, r.int(0, 5))];
}
const plotPrice = pl => Math.round(PLOT.price * pl.land);
// a builder (outside money) puts up a rental walk-up on open land when homes are worth more than building them costs
// (L9; DiPasquale & Wheaton 1992: construction starts when price is over replacement cost). The 1966 town is a market
// at rest, prices at cost (T.ix = 1). Builders are free to enter: one starts while prices are over cost and fewer
// homes stand empty than the natural rate (past it, a new home would only sit empty)
function buildRentals(T, r) {
  if (!((T.ix ?? 1) > 1) || vacant(T).length >= HOUSING.vacancy * T.map.homes.length) return 0;
  const pl = pickPlot(T, r); if (!pl) return 0;
  const u = buildOnPlot(T.map, pl, 'rental', T.year);
  T.row.built = (T.row.built || 0) + 1;
  return u.homes.length;
}

// ------------------------------------------------------------------------------------------------ work
function pickOcc(T, r, p) {
  const par = [p.father, p.mother].map(x => (x != null ? T.people[x] : null)).filter(Boolean);
  const ok = Object.entries(OCCUPATIONS).filter(([k, o]) => k !== 'staff' && o.edu <= p.edu && (!o.from || T.year >= o.from) && (!o.until || T.year < o.until));
  const t = p.traits, w = {};
  for (const [k, o] of ok) {
    let v = (o.share ?? 1) * (1 + (o.edu === p.edu ? 2.5 : 0)) * (k === 'software' ? clamp((T.year - 1995) / 20, 0.1, 1.6) : 1);
    if (par.some(q => q.occ === k || q.lastOcc === k)) v *= 3;
    if (k === 'artist') v *= 0.3 + 1.6 * t.O;
    if (k === 'police' || k === 'guard') v *= 0.5 + t.C;
    if (k === 'vendor' || k === 'driver') v *= 0.6 + t.ind;
    if (k === 'domestic' || k === 'cook') v *= 0.8;
    w[k] = v;
  }
  return r.weighted(w);
}
function startJob(T, r, p, occ) {
  const o = OCCUPATIONS[occ];
  p.occ = occ; p.lastOcc = occ;
  const q = clamp(0.5 + 0.35 * (p.traits.C - 0.5) + 0.3 * (p.traits.amb - 0.5) + r.jitter(0.25));
  p.inc = Math.round(o.inc[0] + (o.inc[1] - o.inc[0]) * q);
  note(T, p, 'job', { occ });
}
function lose(T, p, why) { note(T, p, why, { occ: p.occ }); p.occ = null; p.inc = 0; }

function schoolAndWork(T) {
  for (const p of alive(T)) {
    const a = ageOf(T, p), r = R(T, 'work' + p.id), t = p.traits;
    if (!p.eduDone && a > 25) { p.eduDone = true; p.edu = Math.max(p.edu, 1); }
    if (!p.eduDone) {
      if (a === 15) {                                                     // leaves school early or finishes
        const h = householdOf(T, p), rich = h ? clamp((h.money + incomeOf(T, h)) / (members(T, h).length * tha(670))) : 0.3;
        const drop = clamp(0.35 * (1 - (T.year - 1966) / 70) + 0.15 * (1 - rich) - 0.2 * t.C, 0.02, 0.6);
        if (r.chance(drop)) { p.eduDone = true; p.edu = 0; note(T, p, 'left school'); }
      } else if (a === 18) {
        p.edu = 1;
        if (p.faith !== 'none' && r.chance(eraOf('secular', T.year) * (0.6 + 0.8 * t.O))) { p.faith = 'none'; note(T, p, 'left the belief'); }
        const par = [p.father, p.mother].map(x => (x != null ? T.people[x] : null)).filter(Boolean);
        const parEdu = par.length ? Math.max(...par.map(q => q.edu)) : 1;
        const h = householdOf(T, p), rich = h ? clamp((h.money + incomeOf(T, h)) / (members(T, h).length * tha(670))) : 0.3;
        const pc = clamp(eraOf('college', T.year) * (0.6 + 0.5 * t.C + 0.3 * t.O + 0.25 * (parEdu - 1) + 0.4 * rich - 0.3), 0.02, 0.95);
        if (r.chance(pc)) note(T, p, 'college'); else { p.eduDone = true; note(T, p, 'finished school'); }
      } else if (a === 22 && p.edu === 1) {
        p.edu = 2;
        if (r.chance(clamp(0.12 + 0.3 * (t.C - 0.5) + 0.2 * (t.amb - 0.5), 0.03, 0.5))) note(T, p, 'professional course'); else { p.eduDone = true; note(T, p, 'graduated'); }
      } else if (a === 25 && p.edu === 2) { p.edu = 3; p.eduDone = true; note(T, p, 'qualified'); }
      continue;
    }
    const retireAt = p.occ && OCCUPATIONS[p.occ]?.formal ? 60 : 65;
    if (p.occ && p.occ !== 'retired' && a >= retireAt) {               // retire: formal jobs keep a pension
      const pen = OCCUPATIONS[p.occ]?.formal ? Math.round(p.inc * PENSION) : 0;
      note(T, p, 'retired', { occ: p.occ }); p.occ = 'retired'; p.inc = pen;
      if (p.job != null) { const b = T.biz[p.job]; b.staff = b.staff.filter(x => x !== p.id); p.job = null; }
      continue;
    }
    if (p.study) {                                                      // an adult back at study: done this year?
      if (p.study > T.year) continue;
      p.study = null; p.edu = Math.min(3, p.edu + 1); note(T, p, 'finished study', { edu: p.edu });
    }
    if (p.occ === 'retired' || p.occ === 'owner') continue;
    if (p.care > T.year) continue;
    if (a >= 26 && a <= 50 && p.edu < 3 && p.biz == null && r.chance(eraOf('restudy', T.year) * (0.5 + t.O + t.amb))) {
      if (p.job != null) { const b = T.biz[p.job]; b.staff = b.staff.filter(x => x !== p.id); p.job = null; }
      if (p.occ) lose(T, p, 'back to study');
      p.study = T.year + r.int(1, 3); note(T, p, 'back to study'); continue;
    }                                      // at home with a small child
    if (p.occ) {
      const o = OCCUPATIONS[p.occ];
      if (o?.until && T.year >= o.until) { lose(T, p, 'laid off'); continue; }
      if (p.job == null && r.chance(o?.formal ? 0.012 : 0.035)) { lose(T, p, 'lost job'); continue; }
      p.inc = Math.round(Math.min(p.inc * 1.015, (o?.inc[1] || p.inc) * 1.35));   // experience
      continue;
    }
    if (a >= 18 && a < 58) {                                            // looking for work
      const seek = p.care ? 0.55 : 0.85;
      if (r.chance(seek)) startJob(T, r, p, pickOcc(T, r, p));
    }
  }
}

// ------------------------------------------------------------------------------------------------ money each year
// p.inc is a trade's pay for a full year at the body's sustainable week (laws BODY: more than that piles up strain no
// night clears). How much of it anyone earns is their choice: pay is worth what it does for the household's bills this
// year (floor of living per head, rent, the loan due) against what the purse and the others' pay already cover, so each
// earner works the share the bills still need (best earners first), none past the body's week. Savings, and the hours
// a census counts, are what that leaves; nothing is written in to match a survey.
function billsOf(T, h, ms) {
  return ms.reduce((s, q) => s + LIVING.floor * (ageOf(T, q) < 18 ? LIVING.child : 1), 0)
    + (h.owns ? 0 : T.map.byKey.get(h.home)?.rent || 0) + (h.loan > 0 ? Math.min(h.loan * (1 + LOAN.rate), h.loanPay) : 0);
}
// 35 money r3: what a home would spend above the floor this year: a share (its own, wantShareOf) of what its trades pay a head,
// for each head (a child counts LIVING.child). incomes works for it, and the day sim's purse (together.js) aims at it
// a home's full pay: each earner's trade at the body's full week (staff, owners and pensioners what they were paid)
const fullPay = (T, ms) => ms.reduce((s, q) => s + (q.occ && q.occ !== 'retired' && q.job == null && q.occ !== 'owner' ? q.inc || 0 : q.earn ?? 0), 0);
export function wantsOf(T, h, ms) {
  const heads = ms.reduce((s, q) => s + (ageOf(T, q) < 18 ? LIVING.child : 1), 0);
  return ms.length ? wantShareOf(T, ms) * fullPay(T, ms) / ms.length * heads : 0;
}
function incomes(T) {
  for (const p of alive(T)) {
    if (p.job == null && p.occ !== 'owner') p.earn = 0;                 // 35 money r1: last year's pay is not this year's (it was kept, and read as income)
    if (!p.inc || p.job != null || p.occ === 'owner') continue;         // shop staff are paid by their shop, owners by it
    if (p.occ === 'retired') { pay(T, 'ext:pension', p, p.inc, 'pension'); p.earn = p.inc; }
  }
  for (const h of T.hh.values()) {
    const ms = members(T, h); if (!ms.length) continue;
    const bills = billsOf(T, h, ms) + (h.trav || 0);                     // 35 money r1: and some weeks of them kept in hand (bufferOf), a debt worked down out of what pay leaves over them (debtDue)
    // 35 money r2: and what they would spend above the floor, a share of what their trades pay a head: with
    // the floor alone nine in ten spent exactly the floor
    const wants = wantsOf(T, h, ms);
    let gap = (bills + wants) * (1 + bufferOf(T, ms)) + debtDue(T, h, ms, fullPay(T, ms), bills) - Math.max(0, h.money) - ms.reduce((s, q) => s + Math.max(0, q.money) + (q.occ === 'retired' || q.job != null || q.occ === 'owner' ? q.earn ?? q.inc ?? 0 : 0), 0);
    for (const q of ms.filter(q => q.inc && q.occ && q.occ !== 'retired' && q.job == null && q.occ !== 'owner').sort((a, b) => b.inc - a.inc)) {
      const share = Math.max(0, Math.min(1, gap / q.inc)); q.share = share; q.earn = Math.round(q.inc * share); gap -= q.earn;
      if (q.earn) pay(T, 'ext:wages', q, q.earn, 'wage');
    }
  }
}
function households(T) {
  for (const h of [...T.hh.values()]) {
    const ms = members(T, h), r = R(T, 'hh' + h.id);
    for (const p of ms) if (p.money > 0 && p.inc > 0) pay(T, p, h, p.money * contribOf(p), 'to household');
    const perHead = incomeOf(T, h) / ms.length;
    let floor = 0, extra = 0;
    const share = wantShareOf(T, ms), buffer = bufferOf(T, ms);
    for (const p of ms) { const k = ageOf(T, p) < 18 ? LIVING.child : 1; floor += LIVING.floor * k; extra += share * perHead * k; }
    const home = T.map.byKey.get(h.home);
    const rent = home && !h.owns ? home.rent : 0;
    const loanDue = h.loan > 0 ? Math.min(h.loan * (1 + LOAN.rate), h.loanPay) : 0;
    // 35 money r1: above the floor a household spends its share of income only out of what the bills leave (it was spent
    // whatever the purse held, so nine homes in ten ran deeper into debt every year and the purse clipped it to 0)
    const held = h.money + ms.reduce((s, p) => s + Math.max(0, p.money), 0);
    const cost = floor + Math.max(0, Math.min(extra * (0.9 + 0.2 * r.f()), held - (floor + rent + loanDue + (h.trav || 0)) * (1 + buffer)));   // the floor is the floor; taste moves what is above it
    const need = cost + rent + loanDue;
    const due = need + (h.trav || 0);                                    // 35 money r1: members' savings clear the family's debt and its travel too
    if (h.money < due) for (const p of ms.slice().sort((a, b) => b.money - a.money)) if (p.money > 0 && h.money < due) pay(T, p, h, Math.min(p.money, due - h.money), 'to household');
    pay(T, h, T.pool, cost * LOCAL_SHARE, 'spend in town');
    pay(T, h, 'ext:spend', cost * (1 - LOCAL_SHARE), 'spend outside');
    if (rent) pay(T, h, 'ext:landlords', rent, 'rent');
    if (loanDue) { pay(T, h, 'ext:bank', loanDue, 'loan'); h.loan = Math.max(0, Math.round(h.loan * (1 + LOAN.rate) - loanDue)); if (!h.loan) h.loanPay = 0; }
  }
}

// ------------------------------------------------------------------------------------------------ businesses
function bizYear(T) {
  const open = T.biz.filter(b => b.open);
  const skill = b => { const o = T.people[b.owner].traits; return 0.6 + 0.5 * o.C + 0.3 * o.amb + 0.2 * o.E; };
  const wOf = b => skill(b) * (b.site ? (T.map.siteByKey.get(b.site).market ? 1.35 : 1) : 0.5) * (BUSINESSES[b.kind].rev / BUSINESSES.grocery.rev);
  const W = open.reduce((s, b) => s + wOf(b), 0), WOUT = 6 + W;         // the city's other shops take most of it
  const pool = T.pool.money;
  for (const b of open) {
    const r = R(T, 'biz' + b.id), K = BUSINESSES[b.kind];
    const local = pool * wOf(b) / WOUT;
    pay(T, T.pool, b, local, 'sales in town');
    const outside = K.rev * 0.55 * skill(b) * (0.75 + 0.5 * r.f()) * (b.site && T.map.siteByKey.get(b.site).market ? 1.2 : 1);
    pay(T, 'ext:customers', b, outside, 'sales outside');
    const rev = local + outside;
    pay(T, b, 'ext:suppliers', rev * (1 - K.margin), 'stock');
    if (b.site && !b.ownSite) pay(T, b, 'ext:landlords', SITE_RENT, 'shop rent');
    for (const s of b.staff) { const p = T.people[s]; pay(T, b, p, p.inc, 'wage'); }
    const profit = rev * K.margin - (b.site && !b.ownSite ? SITE_RENT : 0) - b.staff.reduce((s, x) => s + T.people[x].inc, 0);
    b.last = Math.round(profit); b.years++;
    b.losses = profit < 0 ? b.losses + 1 : 0;
    if (b.debt > 0) { const due = Math.min(b.debt * (1 + LOAN.rate), Math.max(b.debt / 5, 0) * 1.4); pay(T, b, 'ext:bank', due, 'business loan'); b.debt = Math.max(0, Math.round(b.debt * (1 + LOAN.rate) - due)); }
    if (profit > 0 && b.money > 0) pay(T, b, T.people[b.owner], Math.min(b.money, profit * 0.8), 'owner draw');
    if (b.losses >= 3 || b.money < -K.capital * 0.6) { closeBiz(T, b, 'losses'); continue; }
    // grow: a busy shop hires someone from town who is looking for work
    if (b.site && profit > tha(500) && b.staff.length < 2 && r.chance(0.5)) {
      const seeker = alive(T).find(p => p.eduDone && !p.occ && !p.care && ageOf(T, p) >= 18 && ageOf(T, p) < 50 && p.id !== b.owner);
      if (seeker) { startJob(T, r, seeker, 'staff'); seeker.job = b.id; b.staff.push(seeker.id); }
    }
  }
  pay(T, T.pool, 'ext:spend', T.pool.money, 'spend outside');            // what town shops didn't catch leaves town
}
function closeBiz(T, b, why) {
  if (!b.open) return;
  b.open = false; b.closed = T.year;
  const o = T.people[b.owner];
  if (b.debt > 0) { pay(T, b, 'ext:bank', b.debt, 'business loan'); b.debt = 0; }     // the owner carries what's left
  if (b.money > 0) pay(T, b, o, b.money, 'shop closed'); else if (b.money < 0) pay(T, o, b, -b.money, 'shop closed');
  for (const s of b.staff) { const p = T.people[s]; p.job = null; if (isHere(p)) lose(T, p, 'shop closed'); }
  b.staff = [];
  if (b.site) T.map.siteByKey.get(b.site).biz = null;
  o.biz = null;
  if (o.occ === 'owner') { o.occ = null; o.inc = 0; }
  note(T, o, 'closed business', { kind: b.kind, why });
}
const SHOP_NAMES = {
  grocery: ['{F} Grocers', '{F} & Family', 'New {F} Stores', '{G} Provisions'], kiosk: ['{G} Corner', '{F} Kiosk', 'Corner {G}'],
  clothes: ['{F} Clothing', '{G} Collection', '{F} Drapers'], cafe: ["{G}'s Cafe", 'Cafe {F}', '{G} Coffee House'],
  records: ['{G} Music House', '{F} Records', '{G} Sound Shop'], kitchen: ["{G}'s Kitchen", '{F} Home Meals'],
  tuition: ['{G} Classes', '{F} Tutoring'], tailoring: ['{G} Tailors', '{F} Alterations'],
};
const shopName = (r, kind, p) => r.pick(SHOP_NAMES[kind]).replace('{F}', p.wed || p.family).replace('{G}', p.given);
function startBiz(T, r, p, kind, site) {
  const K = BUSINESSES[kind], h = householdOf(T, p);
  let need = K.capital;
  const fromMe = Math.min(Math.max(p.money, 0), need); need -= fromMe;
  const b = { id: T.biz.length, kind, owner: p.id, site: site?.key || null, name: shopName(r, kind, p), money: 0, debt: 0, open: true, opened: T.year, years: 0, last: 0, losses: 0, staff: [] };
  T.biz.push(b);
  pay(T, p, b, fromMe, 'capital');
  if (need > 0 && h) need -= pay(T, h, b, Math.min(Math.max(h.money, 0), need), 'family capital');
  if (need > 0) { pay(T, 'ext:bank', b, need, 'business loan'); b.debt = Math.round(need); }   // borrowed: repaid from profit
  if (site) site.biz = b.id;
  p.biz = b.id;
  if (K.site) { if (p.job != null) { const j = T.biz[p.job]; j.staff = j.staff.filter(x => x !== p.id); p.job = null; } p.occ = 'owner'; p.inc = 0; }
  note(T, p, 'started business', { kind, site: b.site });
  return b;
}

// ------------------------------------------------------------------------------------------------ life events
function die(T, p) {
  p.died = T.year; note(T, p, 'died', { age: ageOf(T, p) });
  const sp = p.spouse != null ? T.people[p.spouse] : null;
  if (sp) { sp.spouse = null; sp.exes.push(p.id); p.exes.push(sp.id); p.spouse = null; note(T, sp, 'widowed', { of: p.id }); }
  if (p.biz != null) passBiz(T, p, 'owner died');
  if (p.job != null) { const b = T.biz[p.job]; b.staff = b.staff.filter(x => x !== p.id); p.job = null; }
  // money: spouse first, else the children equally (those who left town take theirs with them), else the household
  if (p.money !== 0) {
    const kids = p.kids.map(k => T.people[k]).filter(k => k.died == null);
    if (sp && isHere(sp)) pay(T, p, sp, p.money, 'inheritance');
    else if (kids.length && p.money > 0) { const share = p.money / kids.length; for (const k of kids) pay(T, p, isHere(k) ? k : 'ext:heirs', share, 'inheritance'); }
    else if (p.hh != null && T.hh.has(p.hh)) { if (p.money > 0) pay(T, p, T.hh.get(p.hh), p.money, 'inheritance'); else pay(T, T.hh.get(p.hh), p, -p.money, 'debts settled'); }
    else if (p.money > 0) pay(T, p, 'ext:estate', p.money, 'inheritance'); else pay(T, 'ext:estate', p, -p.money, 'debts written off');
  }
  const h = T.hh.get(p.hh);
  if (h) {
    h.members.delete(p.id);
    if (!h.members.size) {
      const heir = p.kids.map(k => T.people[k]).find(k => isHere(k) && k.hh != null);
      closeHousehold(T, h, heir ? T.hh.get(heir.hh) : null);
    }
  }
  p.hh = null;
}

// the business passes to a family member who can run it (the most driven), else it closes
function passBiz(T, p, why) {
  const b = T.biz[p.biz], sp = p.spouse != null ? T.people[p.spouse] : null;
  const heirs = [sp, ...p.kids.map(k => T.people[k])].filter(q => q && isHere(q) && ageOf(T, q) >= 20 && ageOf(T, q) < 62 && q.biz == null);
  if (!heirs.length) return closeBiz(T, b, why);
  const h = heirs.sort((a, c) => c.traits.amb - a.traits.amb)[0];
  b.owner = h.id; h.biz = b.id; p.biz = null;
  if (p.occ === 'owner') { p.occ = 'retired'; p.inc = 0; }
  if (BUSINESSES[b.kind].site) { if (h.job != null) { const j = T.biz[h.job]; j.staff = j.staff.filter(x => x !== h.id); h.job = null; } h.occ = 'owner'; h.inc = 0; }
  note(T, h, 'took over business', { kind: b.kind, from: p.id });
}

function deaths(T) {
  for (const p of alive(T)) {
    const a = ageOf(T, p);
    if (a < 1) continue;
    if (R(T, 'die' + p.id).chance(deathRisk(a, T.year, p.health))) die(T, p);
  }
}

function marry(T, r, a, b) {
  a.spouse = b.id; b.spouse = a.id;
  const compat = 1 - (Math.abs(a.traits.A - b.traits.A) + Math.abs(a.traits.C - b.traits.C) + Math.abs(a.traits.E - b.traits.E)) / 3;
  a.compat = b.compat = +compat.toFixed(3);
  a.bond = b.bond = a.court === b.id && a.bond != null ? a.bond : +Math.min(drawTo(T, a, b), drawTo(T, b, a)).toFixed(3) || a.compat;   // Bonds r1: what they courted to, or what each was drawn to at the match
  a.court = b.court = null;
  const tfr = eraOf('tfr', T.year), want = Math.round(clamp(tfr * (0.7 + 0.5 * (a.traits.A + b.traits.A) / 2) + r.jitter(1.2), 0, 6));
  a.desired = b.desired = want;
  note(T, a, 'married', { to: b.id }); note(T, b, 'married', { to: a.id });
  if (a.sex !== b.sex) { const w = a.sex === 'f' ? a : b, m = w === a ? b : a; if (r.chance(0.85)) w.wed = m.family; }
  // where they live: the wife joins the husband's household (joint family) if it has room, else a home of their own
  const [stay, move] = a.sex === b.sex ? (ageOf(T, a) >= ageOf(T, b) ? [a, b] : [b, a]) : (a.sex === 'm' ? [a, b] : [b, a]);
  const hs = householdOf(T, stay), hm = householdOf(T, move);
  const room = hs && T.map.byKey.get(hs.home) && hs.members.size + 1 <= T.map.byKey.get(hs.home).cap + 1;
  const ownWish = clamp(1 - eraOf('joint', T.year) + 0.3 * ((a.traits.ind + b.traits.ind) / 2 - 0.5));
  const budget = 0.35 * (a.inc + b.inc) + 0.1 * (Math.max(a.money, 0) + Math.max(b.money, 0));
  if (hs && room && !r.chance(ownWish)) { join(T, move, hs); return; }
  if (!hs && hm && !r.chance(ownWish)) { join(T, stay, hm); return; }       // he arrived from outside: they live with hers
  const home = findHome(T, r, 2, Math.max(budget, tha(300)));
  if (!home) { if (hs) join(T, move, hs); else if (hm) join(T, stay, hm); return; }
  const h = newHousehold(T, [stay.id, move.id], home);
  for (const p of [stay, move]) if (p.money > 0) pay(T, p, h, p.money * 0.6, 'new home');
  note(T, stay, 'moved', { home: home.key }); note(T, move, 'moved', { home: home.key });
}

function makeOutsider(T, r, forP) {
  const sex = forP.orient === 'same' ? forP.sex : forP.sex === 'm' ? 'f' : 'm';
  const comm = r.chance(eraOf('inter', T.year)) ? r.weighted(regionW(T.lex)) : forP.comm;
  const a = ageOf(T, forP), gap = sex === 'f' ? -r.int(0, 6) : r.int(0, 6);
  const age = Math.max(MIN_MARRY[sex], a + gap);
  const edu = clamp(forP.edu + r.int(-1, 1), 0, 3);
  const q = newPerson(T, { given: nameFor(T, r, comm, sex), family: familyFor(T, r, comm), sex, born: T.year - age, comm, edu, eduDone: true, origin: 'spouse' });
  q.orient = forP.orient;
  pay(T, 'ext:origin', q, Math.round(tha(80) + r.f() * tha(330) * (1 + edu)), 'savings brought');
  return q;
}

function marriages(T) {
  const r = R(T, 'marry'), inter = eraOf('inter', T.year);
  const single = alive(T).filter(p => p.spouse == null && (p.eduDone || ageOf(T, p) >= 23));
  const seekers = [];
  for (const p of single) {
    const a = ageOf(T, p); if (a < MIN_MARRY[p.sex] || a > 55 || p.spouse != null) continue;
    const mean = eraOf(p.sex === 'f' ? 'marryF' : 'marryM', T.year) + (p.exes.length ? 6 : 0);
    const s = (a < 42 ? 0.55 * sig((a - mean) / 1.6) : 0.04) * (p.exes.length ? 0.4 : 1);
    if (r.chance(s)) seekers.push(p);
  }
  for (const p of r.shuffle(seekers)) {
    if (p.spouse != null || !isHere(p)) continue;
    const a = ageOf(T, p), wantSex = p.orient === 'same' ? p.sex : p.sex === 'm' ? 'f' : 'm';
    { const c = p.court != null ? T.people[p.court] : null; if (c && isHere(c) && c.spouse == null && c.court === p.id) { marry(T, r, p, c); T.row.marriages++; T.row.love = (T.row.love || 0) + 1; continue; } }   // Bonds r1: the one they court
    const sameComm = !r.chance(inter);
    const pool = single.filter(q => q !== p && q.spouse == null && isHere(q) && q.sex === wantSex && q.orient === p.orient && ageOf(T, q) >= MIN_MARRY[q.sex] && (!sameComm || q.comm === p.comm));
    let best = null, bestS = -1;
    for (const q of r.shuffle(pool).slice(0, 14)) {
      if (marriageBlocked(T.people, p.id, q.id)) continue;
      const gap = (p.sex === 'm' ? a - ageOf(T, q) : ageOf(T, q) - a);              // man's age minus woman's
      const ageFit = p.sex === q.sex ? 1 - Math.abs(a - ageOf(T, q)) / 10 : 1 - Math.abs(gap - 3.5) / 7;
      if (ageFit <= 0) continue;
      let s = ageFit + 0.6 * (1 - Math.abs(p.edu - q.edu) / 3) + 0.4 * (1 - (Math.abs(p.traits.A - q.traits.A) + Math.abs(p.traits.C - q.traits.C)) / 2) + 0.3 * (p.faith === q.faith) + 0.4 * r.f();
      if (familiesLinked(T.people, p.id, q.id)) s *= 0.25;                          // rare: two families already joined
      if (s > bestS) { bestS = s; best = q; }
    }
    if (best && bestS > 1.25) { marry(T, r, p, best); T.row.marriages++; }
    else if (r.chance(eraOf('outsideSpouse', T.year) * 0.6)) { const q = makeOutsider(T, r, p); marry(T, r, p, q); T.row.marriages++; }
  }
}

function divorces(T) {
  for (const p of alive(T)) {
    if (p.spouse == null || p.spouse < p.id) continue;
    const q = T.people[p.spouse], r = R(T, 'div' + p.id);
    if (!r.chance(eraOf('divorce', T.year) * (1.6 - (p.bond ?? p.compat ?? 0.6)))) continue;   // Bonds r1: the bond as it is now, not as it was at the wedding
    p.spouse = q.spouse = null; p.exes.push(q.id); q.exes.push(p.id);
    note(T, p, 'divorced', { from: q.id }); note(T, q, 'divorced', { from: p.id });
    // the one who moved in leaves: back to their parents' household if it's here, else a home of their own
    const leaver = p.sex === q.sex ? q : (p.sex === 'f' ? p : q);
    const par = [leaver.father, leaver.mother].map(x => (x != null ? T.people[x] : null)).find(x => x && isHere(x) && x.hh != null);
    const small = leaver.sex === 'f' ? leaver.kids.map(k => T.people[k]).filter(k => isHere(k) && ageOf(T, k) < 18 && k.hh === leaver.hh) : [];
    let dest = par ? T.hh.get(par.hh) : null;
    if (!dest) { const home = findHome(T, r, 1 + small.length, Math.max(leaver.inc * 0.4, tha(300))); if (home) { dest = newHousehold(T, [], home); if (leaver.money > 0) pay(T, leaver, dest, leaver.money * 0.5, 'new home'); } }
    if (dest) for (const x of [leaver, ...small]) join(T, x, dest);
    T.row.divorces++;
  }
}

function births(T) {
  const tfr = eraOf('tfr', T.year);
  for (const m of alive(T)) {
    if (m.sex !== 'f' || m.spouse == null || m.orient === 'same') continue;
    const a = ageOf(T, m), f = T.people[m.spouse];
    if (a < 18 || a > 45 || !isHere(f)) continue;
    const r = R(T, 'birth' + m.id), h = householdOf(T, m);
    const kids = m.kids.filter(k => T.people[k].father === f.id).length;
    const poor = h && h.money < 0 ? 0.7 : 1;
    const p = (tfr / MARRIED_SHARE) * fertAge(a) * (kids < (m.desired ?? 2) ? 1.3 : 0.1) * poor;
    if (!r.chance(p)) continue;
    const n = r.chance(0.012) ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const sex = r.chance(0.515) ? 'm' : 'f';
      const comm = m.comm === f.comm || r.chance(0.85) ? f.comm : m.comm;
      const sibs = new Set(m.kids.map(k => T.people[k].given).concat([m.given, f.given]));
      const c = newPerson(T, {
        given: nameFor(T, r, comm, sex, sibs), family: f.family, sex, born: T.year, comm, faith: r.chance(0.8) ? f.faith : m.faith,
        mother: m.id, father: f.id, traits: traitsFrom(r, m.traits, f.traits), origin: 'born',
      });
      if (h) join(T, c, h);
      note(T, m, 'child', { id: c.id }); note(T, f, 'child', { id: c.id });
      T.row.births++;
      if (r.chance(eraOf('infant', T.year))) { die(T, c); T.row.deaths++; }
    }
    // with a baby, one parent may step back from work: the lower earner, or by custom the mother when pay is close
    if (m.occ && f.occ && m.occ !== 'retired' && f.occ !== 'retired' && r.chance(0.5)) {
      const close = Math.abs(m.inc - f.inc) < 0.2 * Math.max(m.inc, f.inc);
      const carer = close ? (r.chance(eraOf('careNorm', T.year)) ? m : f) : (m.inc < f.inc ? m : f);
      if (carer.occ !== 'owner') { lose(T, carer, 'home with baby'); carer.care = T.year + 5; }
    }
  }
}

// free will: each adult weighs moving out, buying or building a home, starting a business, leaving the city
function choices(T) {
  for (const p of alive(T)) {
    const a = ageOf(T, p), t = p.traits, r = R(T, 'choose' + p.id), h = householdOf(T, p);
    if (!h || a < 20) continue;
    const home = T.map.byKey.get(h.home), size = h.members.size;
    const crowd = home ? clamp((size - home.cap) / 3) : 1;
    const elders = members(T, h).some(q => q.id !== p.id && q.id !== p.spouse && ageOf(T, q) > a + 15 && !p.kids.includes(q.id));
    // move out of a joint household into a rented home of their own
    if (elders && (p.spouse != null || a >= 28) && (p.spouse == null || p.spouse > p.id || !isHere(T.people[p.spouse]))) {
      const sp = p.spouse != null ? T.people[p.spouse] : null;
      const inc = p.inc + (sp ? sp.inc : 0);
      const want = (sp ? 1 : 0.3 * (t.ind > 0.6)) * (0.01 + 0.18 * crowd + 0.05 * (t.ind - 0.5)) * 2 * (1 - eraOf('joint', T.year) + 0.2);
      const nh = findHome(T, r, sp ? 2 + p.kids.filter(k => T.people[k].hh === h.id && ageOf(T, T.people[k]) < 18).length : 1, inc * 0.35);
      if (nh && nh.rent <= inc * 0.35 && r.chance(want)) {
        const go = [p.id, ...(sp ? [sp.id] : []), ...p.kids.filter(k => T.people[k].hh === h.id && ageOf(T, T.people[k]) < 18)];
        const nhh = newHousehold(T, go, nh);
        for (const id of go) { const q = T.people[id]; if (q.money > 0) pay(T, q, nhh, q.money * 0.5, 'new home'); note(T, q, 'moved', { home: nh.key }); }
        continue;
      }
    }
    const head = members(T, h).sort((x, y) => (y.inc - x.inc) || (x.id - y.id))[0];
    // build a house of their own on outskirts land: room to grow, a garden, cheaper land further out
    if (head === p && (!h.owns || crowd > 0.3) && a >= 26 && a <= 60) {
      const pl = openPlots(T).length ? pickPlot(T, r) : null;
      if (pl) {
        const savings = h.money + members(T, h).reduce((s, q) => s + Math.max(q.money, 0) * 0.5, 0), inc = incomeOf(T, h);
        const cost = plotPrice(pl) + PLOT.house * pl.land, deposit = cost * LOAN.down, payYear = (cost - deposit) / LOAN.years * 1.5;
        const wish = (0.025 + 0.1 * crowd + 0.04 * (t.ind - 0.5) + 0.03 * (t.amb - 0.5)) * (h.owns ? 0.3 : 1);
        if (savings > deposit + tha(200) && payYear < inc * 0.35 && r.chance(wish)) {
          for (const q of members(T, h)) if (q.money > 0 && h.money < deposit + tha(130)) pay(T, q, h, Math.min(q.money * 0.6, deposit + tha(130) - h.money), 'home deposit');
          if (h.money >= deposit) {
            pay(T, h, 'ext:land', plotPrice(pl), 'bought land');
            const paid = Math.max(0, Math.min(h.money - tha(130), cost - plotPrice(pl)));
            pay(T, h, 'ext:builders', paid, 'built house');
            const rest = cost - plotPrice(pl) - paid; if (rest > 0) { h.loan += Math.round(rest); h.loanPay = Math.round(h.loan / LOAN.years * 1.55); }
            const nh = buildOnPlot(T.map, pl, 'house', T.year).homes.sort((x, y) => y.cap - x.cap)[0];
            nh.price = Math.round(cost); pl.owner = h.id;
            if (h.owns) sellHome(T, h, T.map.byKey.get(h.home));
            nh.owner = h.id; occupy(T, h, nh); h.owns = true;
            for (const q of members(T, h)) note(T, q, 'built house', { home: nh.key, land: pl.key });
            T.row.built = (T.row.built || 0) + 1;
            continue;
          }
        }
      }
    }
    // buy (or build) the family home: the main earner decides, once the savings cover the deposit
    if (head === p && !h.owns && home) {
      const savings = h.money + members(T, h).reduce((s, q) => s + Math.max(q.money, 0) * 0.5, 0);
      const inc = incomeOf(T, h);
      const target = crowd > 0.3 ? vacant(T).filter(x => x.cap >= size && x.price < inc * 9).sort((x, y) => x.price - y.price)[0] || home : home;
      const build = target.whole && savings > target.price * 1.3 && t.amb > 0.5;
      const cost = target.price * (build ? 1.3 : 1);
      const deposit = cost * LOAN.down, payYear = (cost - deposit) / LOAN.years * 1.5;
      if (savings > deposit + tha(330) && payYear < inc * 0.4 && r.chance(0.12 + 0.2 * t.C)) {
        for (const q of members(T, h)) if (q.money > 0 && h.money < deposit) pay(T, q, h, Math.min(q.money * 0.5, deposit - h.money), 'home deposit');
        if (h.money >= deposit * 0.95) {
          if (target !== home) { occupy(T, h, target); }
          const paid = Math.min(h.money - tha(160), cost);
          pay(T, h, 'ext:homes', paid, build ? 'built house' : 'bought home');
          const rest = cost - paid;
          if (rest > 0) { h.loan = Math.round(rest); h.loanPay = Math.round(rest / LOAN.years * 1.55); }
          target.owner = h.id; h.owns = true;
          if (build) target.rebuilt = T.year;
          for (const q of members(T, h)) note(T, q, build ? 'built house' : 'bought home', { home: target.key });
          continue;
        }
      }
    }
    if (p.biz != null && a >= 66 && r.chance(0.25)) { passBiz(T, p, 'retired'); continue; }
    // an old parent living alone moves in with a child (a son by custom, else a daughter)
    if (size === 1 && a >= 65 && r.chance(0.5)) {
      const kids = p.kids.map(k => T.people[k]).filter(k => isHere(k) && k.hh != null && k.hh !== h.id).sort((x, y) => (x.sex === 'm' ? 0 : 1) - (y.sex === 'm' ? 0 : 1) || x.id - y.id);
      if (kids.length) { join(T, p, T.hh.get(kids[0].hh)); note(T, p, 'moved in with', { id: kids[0].id }); continue; }
    }
    // the whole household moves to another part of the city (renters more than owners, crowded homes most)
    if (members(T, h).sort((x, y) => x.id - y.id)[0] === p && r.chance((h.owns ? 0.003 : 0.01) * (1 + crowd))) {
      for (const q of members(T, h)) { emigrate(T, q, 'moved away'); }
      continue;
    }
    // start a business: ambition, openness and calm nerves, with money in hand (own or family)
    if (p.biz == null && a >= 22 && a <= 58 && p.eduDone && p.occ !== 'retired') {
      const purse = Math.max(p.money, 0) + Math.max(h.money, 0) * 0.5;
      const drive = 0.5 * t.amb + 0.25 * t.O + 0.25 * (1 - t.N);
      if (r.chance(0.035 * sig((drive - 0.62) * 9) * 2)) {
        const sites = T.map.sites.filter(s => s.biz == null), land = openPlots(T).length > 0;
        const siteFor = k => sites.some(s => s.kind === k);
        const opts = Object.entries(BUSINESSES).filter(([k, K]) => (!K.edu || p.edu >= K.edu) && (!K.occ || p.occ === K.occ || p.lastOcc === K.occ) && (K.site ? siteFor(k) || land : true) && purse >= K.capital * (K.site && !siteFor(k) ? 0.8 : 0.5));
        // demand: a kind opens only while the town has fewer of it than its people keep busy
        const count = k => T.biz.filter(b => b.open && b.kind === k).length, pop = alive(T).length;
        const room = opts.filter(([k, K]) => count(k) < pop * K.perK / 1000);
        if (room.length) {
          const w = room.map(([k, K]) => [k, (K.site ? 1 : 0.5) * (1 - count(k) / (pop * K.perK / 1000))]);
          const kind = r.weighted(w), K = BUSINESSES[kind];
          let site = K.site ? sites.filter(s => s.kind === kind) : [];
          if (K.site && !site.length) {                                    // no shop to rent: buy land, build a shop on it
            const pl = pickPlot(T, r), cost = plotPrice(pl) + PLOT.shop * pl.land;
            pay(T, 'ext:bank', p, cost, 'business loan'); pay(T, p, 'ext:land', plotPrice(pl), 'bought land'); pay(T, p, 'ext:builders', cost - plotPrice(pl), 'built shop');
            site = buildOnPlot(T.map, pl, 'shop', T.year, kind).sites; pl.owner = -1 - p.id; site[0].owned = true;
            T.row.built = (T.row.built || 0) + 1;
            const b = startBiz(T, r, p, kind, site[0]); b.debt += cost; b.ownSite = true;
            continue;
          }
          startBiz(T, r, p, kind, site.length ? r.pick(site) : null);
          continue;
        }
      }
    }
    // leave the city: young, restless, few prospects
    if (a >= 20 && a <= 35 && p.spouse == null && p.biz == null) {
      const pr = eraOf('emigrate', T.year) * (0.6 + 1.2 * t.O) * (p.occ ? 1 : 2.2);
      if (r.chance(pr)) { emigrate(T, p); continue; }
    }
  }
}
function emigrate(T, p, why = 'left town') {
  leaveTown(T, p, why);
  if (p.money > 0) pay(T, p, 'ext:origin', p.money, 'left with savings'); else if (p.money < 0) pay(T, 'ext:origin', p, -p.money, 'left with debts');
  p.left = T.year; note(T, p, why);
  T.row.left++;
}

// rents move with the homes standing empty (Rosen & Smith 1983): over the natural rate they fall, under it they rise;
// a home's price follows its rent. Then the builder looks (buildRentals)
function housing(T) {
  const homes = T.map.homes, v = vacant(T).length / Math.max(1, homes.length), r = R(T, 'build');
  T.ix = Math.max(0.2, (T.ix ?? 1) * (1 - HOUSING.adjust * (v - HOUSING.vacancy)));
  for (const h of homes) { h.rent0 ??= h.rent; h.price0 ??= h.price; h.rent = Math.round(h.rent0 * T.ix); h.price = Math.round(h.price0 * T.ix); }
  T.row.ix = +T.ix.toFixed(3); T.row.vacant = +v.toFixed(3);
  while (buildRentals(T, r) > 0);
  // a renting household whose rent has grown past what town pay is worth over home's, and whose savings no longer
  // cover a year of it, leaves (the newcomer's rule the other way round)
  for (const h of [...T.hh.values()]) {
    const home = T.map.byKey.get(h.home); if (!home || h.owns) continue;
    // judged as they came: on what town work is worth to them (pay, or for one between jobs the expected pay)
    const ms = members(T, h), pay = ms.reduce((s, q) => s + (q.occ === 'retired' || ageOf(T, q) < 18 ? q.inc : Math.max(q.inc, q.care > T.year ? 0 : expectPay(T, q.edu))), 0);
    // 35 money r1: a home whose full week of pay cannot meet the floor of living and the rent moves to a cheaper one that fits
    const can = ms.reduce((s, q) => s + (q.inc || 0), 0), floor = ms.reduce((s, q) => s + LIVING.floor * (ageOf(T, q) < 18 ? LIVING.child : 1), 0);
    if (ms.length && can < floor + home.rent) { const nh = vacant(T).filter(x => x.cap >= ms.length && x.rent < home.rent && x.rent <= can - floor).sort((a, b) => a.rent - b.rent || (a.key < b.key ? -1 : 1))[0]; if (nh) { occupy(T, h, nh); T.row.downsized = (T.row.downsized || 0) + 1; continue; } }
    if (ms.length && home.rent > (1 - HOUSING.origin) * pay && h.money < home.rent && R(T, 'rentout' + h.id).chance(0.5)) { for (const q of ms) emigrate(T, q, 'priced out'); T.row.priced = (T.row.priced || 0) + 1; }
  }
}
// what a newcomer expects to earn in town: the mean pay of the work their schooling opens (Harris & Todaro 1970:
// they come on the expected wage, before they have the job)
function expectPay(T, edu) {
  let s = 0, w = 0;
  for (const [k, o] of Object.entries(OCCUPATIONS)) if (k !== 'staff' && o.edu <= edu && (!o.from || T.year >= o.from) && (!o.until || T.year < o.until)) { s += (o.share ?? 1) * (o.inc[0] + o.inc[1]) / 2; w += o.share ?? 1; }
  return w ? s / w : 0;
}
// newcomers: each free home is shown to would-be movers from outside (singles, couples, families); one takes it when
// what they would earn here, less its rent, beats what the same work earns where they are (HOUSING.origin)
function migration(T) {
  const r = R(T, 'migrate');
  for (const home of vacant(T).sort((a, b) => (a.key < b.key ? -1 : 1))) {
    let k = 0, take = null;
    for (; k < HOUSING.tries && !take; k++) {
      const kind = r.weighted({ single: 0.35, couple: 0.25, family: 0.4 });
      const edu = r.weighted({ 0: 0.3 * (1 - (T.year - 1966) / 90), 1: 0.45, 2: 0.2 + (T.year - 1966) / 200, 3: 0.05 }) | 0;
      const nc = kind === 'family' ? r.int(1, 3) : 0, size = (kind === 'single' ? 1 : 2) + nc, earners = kind === 'single' ? 1 : 2, pay = expectPay(T, edu) * earners;
      if (size <= home.cap && home.rent <= (1 - HOUSING.origin) * pay) take = { kind, edu, nc };
    }
    if (!take) continue;
    const { kind, edu, nc } = take, comm = r.weighted(regionW(T.lex));
    const fam = familyFor(T, r, comm);
    const sexA = r.chance(0.62) ? 'm' : 'f', ageA = r.int(19, kind === 'single' ? 30 : 36);
    const A = newPerson(T, { given: nameFor(T, r, comm, sexA), family: fam, sex: sexA, born: T.year - ageA, comm, edu: +edu, eduDone: true, origin: 'migrant' });
    const group = [A];
    if (kind !== 'single') {
      const sexB = sexA === 'm' ? 'f' : 'm';
      const B = newPerson(T, { given: nameFor(T, r, comm, sexB), family: fam, sex: sexB, born: T.year - Math.max(MIN_MARRY[sexB], ageA + (sexB === 'f' ? -r.int(1, 5) : r.int(1, 5))), comm, edu: clamp(+edu + r.int(-1, 0), 0, 3), eduDone: true, origin: 'migrant' });
      B.orient = A.orient = 'straight';
      A.spouse = B.id; B.spouse = A.id; A.compat = B.compat = 0.6; A.desired = B.desired = Math.round(eraOf('tfr', T.year));
      note(T, A, 'married', { to: B.id, before: true }); note(T, B, 'married', { to: A.id, before: true });
      group.push(B);
      if (kind === 'family') {
        const mom = sexA === 'f' ? A : B, dad = sexA === 'm' ? A : B;
        for (let c = 0; c < nc; c++) {
          const ca = r.int(0, Math.max(0, ageOf(T, mom) - 19)), cs = r.chance(0.515) ? 'm' : 'f';
          group.push(newPerson(T, { given: nameFor(T, r, comm, cs, new Set(group.map(g => g.given))), family: fam, sex: cs, born: T.year - ca, comm, faith: dad.faith, mother: mom.id, father: dad.id, traits: traitsFrom(r, mom.traits, dad.traits), origin: 'migrant' }));
        }
      }
    }
    for (const g of group) if (ageOf(T, g) >= 18) startJob(T, r, g, pickOcc(T, r, g));
    const inc = group.reduce((s, g) => s + g.inc, 0);
    const h = newHousehold(T, group.map(g => g.id), home);
    pay(T, 'ext:origin', h, Math.round(r.range(0.4, 1.6) * (tha(160) + 0.4 * inc)), 'savings brought');
    T.row.arrived += group.length;
  }
}

// ------------------------------------------------------------------------------------------------ founders (1966)
function founders(T) {
  const r = rng(childSeed(T.seed, 'founders'));
  // the 1966 town: its built homes, let as a market at rest (the natural vacancy rate free)
  while (vacant(T).length > HOUSING.vacancy * T.map.homes.length) {
    const comm = r.weighted(regionW(T.lex)), fam = familyFor(T, r, comm);
    const ha = r.int(24, 46), wa = Math.max(18, ha - r.int(2, 8));
    const edu = () => +r.weighted({ 0: 0.45, 1: 0.4, 2: 0.12, 3: 0.03 });
    const he = newPerson(T, { given: nameFor(T, r, comm, 'm'), family: fam, sex: 'm', born: T.year - ha, comm, edu: edu(), eduDone: true, origin: 'founder' });
    const she = newPerson(T, { given: nameFor(T, r, comm, 'f'), family: r.chance(0.9) ? fam : familyFor(T, r, comm), sex: 'f', born: T.year - wa, comm, faith: he.faith, edu: Math.min(he.edu, edu()), eduDone: true, origin: 'founder' });
    he.orient = she.orient = 'straight';
    he.spouse = she.id; she.spouse = he.id; she.wed = fam; he.compat = she.compat = +(0.5 + r.f() * 0.4).toFixed(2); he.desired = she.desired = r.int(2, 5);
    note(T, he, 'married', { to: she.id, before: true }); note(T, she, 'married', { to: he.id, before: true });
    const group = [he, she];
    // his widowed parent lives with them (an older generation the trees start from)
    if (ha < 36 && r.chance(0.4)) {
      const gs = r.chance(0.65) ? 'f' : 'm', ga = ha + r.int(22, 32);
      const g = newPerson(T, { given: nameFor(T, r, comm, gs), family: fam, sex: gs, born: T.year - ga, comm, faith: he.faith, edu: 0, eduDone: true, origin: 'founder', occ: 'retired' });
      if (gs === 'f') he.mother = g.id; else he.father = g.id;
      g.kids.push(he.id); note(T, g, 'widowed');
      group.push(g);
    }
    const nk = Math.min(he.desired, Math.max(0, Math.floor((wa - 19) / 2.6)) + r.int(-1, 1));
    for (let c = 0; c < nk; c++) {
      const ca = wa - 19 - c * r.int(2, 3), cs = r.chance(0.515) ? 'm' : 'f';
      if (ca < 0) break;
      group.push(newPerson(T, { given: nameFor(T, r, comm, cs, new Set(group.map(g => g.given))), family: fam, sex: cs, born: T.year - ca, comm, faith: he.faith, mother: she.id, father: he.id, traits: traitsFrom(r, she.traits, he.traits), origin: 'founder', eduDone: ca >= 18, edu: ca >= 18 ? 1 : 0 }));
    }
    for (const g of group) {
      const a = ageOf(T, g);
      if (g.occ === 'retired') continue;
      if (a >= 18 && g.eduDone) { if (g === she && r.chance(0.7)) { g.care = T.year + r.int(0, 6); continue; } startJob(T, r, g, pickOcc(T, r, g)); g.inc = Math.round(g.inc * (1 + 0.015 * Math.max(0, a - 22))); }
    }
    const inc = group.reduce((s, g) => s + g.inc, 0);
    const home = findHome(T, r, group.length, inc * 0.45);
    if (!home) break;
    const h = newHousehold(T, group.map(g => g.id), home);
    if (r.chance(0.45)) { home.owner = h.id; h.owns = true; for (const g of group) note(T, g, 'owns home', { home: home.key }); }
    pay(T, 'ext:origin', h, Math.round(dm.exp(dm.log(tha(270) + 0.5 * inc) + r.jitter(0.8))), 'family savings');
    for (const g of group) if (ageOf(T, g) >= 18) pay(T, 'ext:origin', g, Math.round(r.range(0.1, 1) * tha(80)), 'own savings');
  }
  // a few shops already open in 1966
  for (const s of T.map.sites) {
    const have = T.biz.filter(b => b.open && b.kind === s.kind).length;
    if (have < alive(T).length * BUSINESSES[s.kind].perK / 1000 && r.chance(0.45)) {
      const owner = alive(T).filter(p => p.sex === 'm' && ageOf(T, p) >= 25 && ageOf(T, p) <= 55 && p.biz == null).sort((a, b) => b.traits.amb - a.traits.amb)[r.int(0, 6)];
      if (owner) startBiz(T, r, owner, s.kind, s);
    }
  }
}

// ------------------------------------------------------------------------------------------------ the step and the town
export function stepYear(T) {
  openBook(T.seed);
  T.year++;
  T.row = { year: T.year, births: 0, deaths: 0, marriages: 0, divorces: 0, arrived: 0, left: 0, built: 0 };
  const before = alive(T).length;
  deaths(T); T.row.deaths += before - alive(T).length;
  schoolAndWork(T);
  incomes(T);
  households(T);
  travelYear(T, pay);                                           // how each worker gets to work; vehicles bought (travel.js)
  bizYear(T);
  choices(T);
  bondYear(T);
  divorces(T);
  courtYear(T);
  marriages(T);
  births(T);
  housing(T);
  migration(T);
  const pop = alive(T);
  T.row.pop = pop.length;
  T.row.households = T.hh.size;
  T.row.shops = T.biz.filter(b => b.open).length;
  T.row.owners = [...T.hh.values()].filter(h => h.owns).length;
  T.row.plots = T.map.plots.filter(x => x.use).length;
  T.history.push(T.row);
  return T;
}

export function makeTown({ seed = 'n1m21n', world = null, until = NOW_YEAR, area, nation = 'ostrel' } = {}) {
  const s = toSeed(seed);
  const T = {
    seed: childSeed(s, 'town'), world: world ?? s, year: START_YEAR, people: [], hh: new Map(), nextHh: 0, biz: [],
    pool: { money: 0 }, ext: {}, flow: {}, history: [], row: null, nation,
  };
  T.lex = lexicon(nation);
  T.name = townName(nation, seed);
  openBook(T.seed);
  T.map = townMap(T.world, area);
  founders(T);
  while (T.year < until) stepYear(T);
  return T;
}
