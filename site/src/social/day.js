import { dm } from '../pow.js';
// A day in town: one activity chain per person (sleep, home, school, work, shop, the street, an outing), built from
// who they are (archetype, temperament, household) and what kind of day it is. Nobody's day off is written here:
// each worker chose to rest or work, and each adult chose whether to go to the square, in open/agents/together.js
// (plan 31 T3). A household's rest day is a day all its workers chose to rest; outings take it to the beach, the
// jungle walk or the country.
// Pure: (T, p, day) -> chain, same inputs same day. The world reads crowdAt(T, day, hour) to know who is where.
//   chain item { t0, t1, act, where, chunk? }   where: home | work | school | shop | street | beach | jungle | country
//   day 0 = 1 January of T.year
import { rng, childSeed, hash32 } from '../world/seed.js';
import { ageOf, householdOf, isHere } from './town.js';
import { archetypeOf } from './profile.js';
import { townRest, restsOn, outOn, sitsOutOn, hoursOn, SELLS, shutOn, callsOn, ringsOn, postsOn, metOn, paperOn, umbrellaOn } from '../open/agents/together.js';
import { rainOn } from '../world/sky.js';
import { ties } from './graph.js';
import { MEET } from '../open/agents/found.js';
import { marketOf, walkHours, walkHoursOf, walkHoursOn, workplaceOf, homeOf, isPlan, nearestPlaceIf } from '../open/agents/reach.js';
import { restsAfterKnock } from '../open/contact.js';
import { strays } from '../open/agents/strays.js';
import { visitOn } from '../open/agents/meet.js';
import { seesDoctorOn, clinicOf, sittingOn, bittenOn, sickOn } from '../open/agents/clinic.js';
import { PAPER } from '../open/agents/paper.js';
import { clerkPost, officeOpen } from '../open/agents/council.js';
import { postOf } from '../open/agents/work.js';
import { venueOn } from '../open/agents/fun.js';
import { VENUES } from '../open/agents/venues.js';
import { stateAt as hoursAt, simMinOf, spansOn } from '../world/hours.js';
const postOpen = (fac, year, day) => { try { const d = ((day % 365) + 365) % 365; return [9, 11, 15].some(h => hoursAt({ name: fac }, simMinOf(year, d, h)).open); } catch { return null; } };
// a shop is only bought at while its keepers have it open (world/hours.js, the hours its kind keeps): the whole stay
// inside one of the day's open spans. Cached per place and day (the spans are the same all day). Off the plan, or a kind
// with no hours: open
function openFor(T, q, day, t0, t1) {
  const L = q?.lot; if (!L || !isPlan(T)) return true;
  const d = ((day % 365) + 365) % 365, k = `${L.use}/${Math.round(L.x)},${Math.round(L.z)}/${T.year}/${d}`;
  T._shopSpans ??= new Map(); let sp = T._shopSpans.get(k);
  if (sp === undefined) { if (T._shopSpans.size > 20000) T._shopSpans.clear();
    try { sp = spansOn({ type: L.use, x: L.x, z: L.z }, T.year, d, { T }).spans; } catch { sp = null; } T._shopSpans.set(k, sp); }
  return !sp || sp.some(([a, b]) => t0 >= a - 1e-9 && t1 <= b + 1e-9);
}
// the hour the place shuts after t (t itself if it is shut at t); Infinity off the plan or for a kind with no hours
function openUntil(T, q, day, t) {
  if (!q?.lot || !isPlan(T)) return Infinity;
  openFor(T, q, day, t, t);
  const L = q.lot, sp = T._shopSpans.get(`${L.use}/${Math.round(L.x)},${Math.round(L.z)}/${T.year}/${((day % 365) + 365) % 365}`);
  if (!sp) return Infinity; const s = sp.find(([a, b]) => t >= a - 1e-9 && t < b); return s ? s[1] : t;
}
import { schoolSpans } from '../world/events.js';
import { commuteOf } from './travel.js';
import { rushOf } from '../open/agents/crowded.js';
import { purse, gap, rainedOff } from '../open/agents/purse.js';
import { CHAINS } from '../sim/data/world.gen.js';
import { ACTIVITIES } from '../sim/data/activities.gen.js';

// [lit-ish] time-use shape (urban time-use surveys): work 8-9 h from 8-10, school 8-14, most errands 10-12 and 17-19,
// evening walks 17-20, outings on rest days 9-17. [knob] the outing rates below
export const DAY = {
  workStart: [8, 10],
  // 35 A (society -> animals): a child is walked to school by a grown-up where DOGS_ROAD.n or more street dogs lie up
  // within DOGS_ROAD.m m of home [est]
  dogsRoad: { m: 50, n: 2 }, workLen: [8, 9.5], commute: 0.4, schoolT: [8, 14],
  stroll: 0.45, nightOut: 0.12,                              // chance per workday, scaled by temperament
  outing: { rest: 0.2, vacation: 0.85 },                                 // chance a household goes out on a free day
  hours: { beach: [10, 17.5], jungle: [8, 14], country: [9, 16] },
  call: { start: [19, 20.5], stay: [0.75, 2] },
  ring: [0.05, 0.25],                                        // step 16: a local call from the street phone, 3-15 minutes
  meet: { at: [17, 19], gather: 0.5 },                      // step 17 (D8): ties who met at a place come in the evening errand hours, the hour one per group and day, each within `gather` of it
  post: 0.05,                                                // dropping a letter in the box              // step 16: an evening call on a tie, after supper; how long it lasts
};
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const chunkOfKey = k => k ? k.split(':')[0].split(',').map(Number) : null;

// the season: 0 cold .. 1 warm, a smooth year with its peak in mid July (the town's coast; weather refines it)
export const warmth = day => 0.5 - 0.5 * dm.cos(((day % 365) - 15) / 365 * 2 * Math.PI);

// a household's holiday week: the better off take one most years, warm months preferred
export function vacationOf(T, h) {
  const r = rng(childSeed(T.seed, `vac/${h.id}/${T.year}`));
  const ms = [...h.members].map(id => T.people[id]), perHead = (h.money + ms.reduce((s, p) => s + (p.inc || 0), 0)) / Math.max(1, ms.length);
  if (!r.chance(clamp((perHead - 15e3) / 90e3, 0.06, 0.8))) return null;
  const start = r.chance(0.7) ? r.int(150, 240) : r.int(0, 358);
  return [start, start + 7];
}
// a household's day: its holiday week, a rest day (every worker in it chose to rest; a house with no workers is free
// every day), or a workday. Without a household: the person's own choice
export function kindOfDay(T, day, h = null, p = null) {
  if (h) { const v = vacationOf(T, h); if (v && day >= v[0] && day < v[1]) return 'vacation'; }
  const ids = h ? [...h.members] : p ? [p.id] : [];
  const rests = ids.map(id => restsOn(T, id, day)).filter(x => x !== null);
  return rests.every(Boolean) ? 'rest' : 'workday';
}
// a house with no workers is free every day; it goes out as often a year as a working house does
const freeRate = (T, h) => ([...h.members].some(id => restsOn(T, id, 0) !== null) ? 1 : townRest(T).mean);
const dogsNear = (T, home) => { if (!isPlan(T) || !home) return 0; let n = 0; for (const g of strays(T)) if (dm.hypot(g.x - home.x, g.z - home.z) < DAY.dogsRoad.m) n++; return n; };
const schoolDay = (T, type, day) => schoolSpans(type, T.year, ((day % 365) + 365) % 365).length > 0;

// where a household goes when it goes out: kids pull to the beach, the young and curious to the jungle, elders to the country
const shortOf = (T, h) => { if (!isPlan(T)) return 0; if (T._short?.year !== T.year) T._short = { year: T.year, m: new Map() };
  const M = T._short.m; if (!M.has(h.id)) { const P = purse(T, h); M.set(h.id, P ? gap(P.have, P.need) : 0); } return M.get(h.id); };
export function outingOf(T, h, day, wet = false) {
  if (!h || wet) return null;
  const kind = kindOfDay(T, day, h); if (kind === 'workday') return null;
  const r = rng(childSeed(T.seed, `out/${h.id}/${day}`)), ms = [...h.members].map(id => T.people[id]);
  // 35 A (society -> money): a day out costs (fares, food out); a household short of what it needs goes out less, in
  // the share it is short (purse.js gap: 0 has enough .. 1 has nothing), the first spending cut when money is short
  const warm = warmth(day), p = DAY.outing[kind] * (kind === 'rest' ? freeRate(T, h) : 1) * (0.45 + 0.55 * warm) * (1 - shortOf(T, h));
  if (!r.chance(p)) return null;
  const kids = ms.filter(q => ageOf(T, q) < 15).length, young = ms.filter(q => { const a = ageOf(T, q); return a >= 15 && a < 35; }), old = ms.filter(q => ageOf(T, q) >= 60).length;
  const curious = young.reduce((s, q) => s + q.traits.O, 0);
  const w = { beach: (0.6 + kids * 0.8 + young.length * 0.3) * (0.3 + warm), jungle: 0.25 + curious * 0.7, country: 0.35 + old * 0.7 + (1 - warm) * 0.4 };
  const where = r.weighted(w), [a, b] = DAY.hours[where], t0 = a + r.range(0, 1.5), t1 = Math.min(b + r.range(-1, 1), 20);
  return { where, t0, t1 };
}

// step 17 (D8): the hour a group of ties who met at a place that day are there: the ties at the place that day joined up
// (anyone linked through a tie also there), one hour per group from its least id, within the evening errand hours
function meetHour(T, place, day, id) {
  T._meet ??= new Map(); let M = T._meet.get(day);
  if (!M) {
    if (T._meet.size > 8) T._meet.clear(); M = new Map(); const by = new Map(), G = ties(T);
    for (const p of T.people) { const q = isHere(p) && metOn(T, p.id, day); if (q) (by.get(q) || by.set(q, []).get(q)).push(p.id); }
    for (const ids of by.values()) { const set = new Set(ids);
      for (const s of ids) { if (M.has(s)) continue; const comp = [s]; M.set(s, s);
        for (let k = 0; k < comp.length; k++) for (const [o] of G.get(comp[k]) || []) if (set.has(o) && !M.has(o)) { M.set(o, s); comp.push(o); }
        const lo = Math.min(...comp); for (const c of comp) M.set(c, lo); } }
    T._meet.set(day, M);
  }
  return DAY.meet.at[0] + (DAY.meet.at[1] - DAY.meet.at[0]) * hash32(`meet/${Math.round(place.x)},${Math.round(place.z)}/${day}/${M.get(id) ?? id}`) / 4294967296;
}

// 35 A (society -> room): getting up and ready takes anyone in town as long as it takes the man in his own sim: the steps
// of his wake_up chain, his wash (shower chain) and breakfast (meal chain), each at its usual minutes (activities.gen.js
// baseMinutes; a step he may skip at half). About an hour; in-game they are 'getting ready' at home first thing (talk.js).
export const READY = ['wake_up', 'shower', 'meal'].reduce((a, c) => a + CHAINS[c].steps.reduce((b, s) => b + (ACTIVITIES[s.act]?.baseMinutes || 0) * (s.optional ? 0.5 : 1), 0), 0) / 60;

// one person's day
// wet: the day's rain from the one sky (world/sky.js) on the plan, so a family outing is not taken in the rain
// freeFrom: answer only the hour this person's day is done with them, before any date (a date asks it of the partner)
export function dayOf(T, p, day, { wet = isPlan(T) && rainOn(T.seed, T.year, ((day % 365) + 365) % 365) > 0, freeFrom = false } = {}) {
  if (!isHere(p)) return [];   // someone who has died or moved away has no day
  const key = `${p.id}/${day}/${wet ? 1 : 0}`; T._days ??= new Map();
  if (!freeFrom && T._days.has(key)) return T._days.get(key);
  if (T._days.size > 4000) T._days.clear();
  const r = rng(childSeed(T.seed, `day/${p.id}/${day}`)), a = ageOf(T, p), h = householdOf(T, p), t = p.traits;
  const arch = archetypeOf(T, p), kind = kindOfDay(T, day, h), home = isPlan(T) ? homeOf(T, p) : h ? chunkOfKey(h.home) : null;   // on the plan: their lot
  const site = p.biz != null ? T.biz[p.biz] : null, market = marketOf(T, homeOf(T, p), p);   // 35 A: the grocer they know (known.js)   // on the plan: the shop nearest their lot (homeOf; the same street chunk off it)
  const stall = !site?.site && SELLS.has(p.occ) ? market : null;               // a seller with no shop of their own sells in the market
  const post = isPlan(T) && !site?.site && !stall ? clerkPost(T, p) ?? postOf(T, p) : null;   // a post at the council office (council.js clerksOf), else at any building of their trade (Work r1: work.js postsOf)
  const work = site?.site ? chunkOfKey(site.site) : post ? post.at : stall;
  // a shop its keepers left shut today: the shopper walks on to the nearest one open (together.js restDays, step 8)
  const shop = isPlan(T) && market && shutOn(T, market.lot, day) ? nearestPlaceIf(T, market.use, home, q => !shutOn(T, q.lot, day)) : market;
  // the shop for a stay from t0 to t1: theirs if it is open then, else the nearest of its kind open then; null if none is
  // (they leave the errand: nobody buys at a shut shop). Off the plan there is no shop: the errand is on their own street
  const shopAt = (t0, t1) => !shop ? home : openFor(T, shop, day, t0, t1) ? shop
    : nearestPlaceIf(T, shop.use, home, q => !shutOn(T, q.lot, day) && openFor(T, q, day, t0, t1));
  // the walk to work is the walk between the two real places (reach.js), the same one the rest-day choice paid for
  const commute = commuteOf(T, p), mode = p.mode || 'walk';   // the way to work they chose this year (travel.js)
  const out = [], add = (t0, t1, act, where, chunk = null, how = null) => { if (t1 > t0) out.push(how ? { t0, t1, act, where, chunk, mode: how } : { t0, t1, act, where, chunk }); };
  let wake = arch === 'night shift' ? 14 : arch === 'retired' ? 5.5 + r.range(0, 1) : arch === 'shopkeeper' ? 6.5 : a < 25 ? 7.5 + r.range(0, 1) : 6.5 + r.range(0, 1);
  // a rider who learned to leave early gets up for it: the time to get ready (READY) before they go (35 B, T4.2)
  const ru = isPlan(T) && (arch === 'worker') ? rushOf(T, p) : null; if (ru) wake = Math.min(wake, ru.leave - READY);
  const bed = a < 12 ? 20.5 : a < 25 ? 23 + r.range(0, 1) : 22 + r.range(0, 1);
  const hurt = isPlan(T) && restsAfterKnock(T, p.id, day);
  // Work r1: one who holds a post works the building's days (its hours: a school shuts on Sunday and in the holidays, a
  // station never), not the rest-day choice the town's own-account workers make (together.js restDays)
  const opens = post?.fac ? postOpen(post.fac, T.year, day) : null;
  const rests = opens != null ? !opens : restsOn(T, p.id, day), went = outOn(T, p.id, day), sits = sitsOutOn(T, p.id, day);
  const trip = outingOf(T, h, day, wet), works = (arch === 'shopkeeper' || arch === 'night shift' || arch === 'worker') && rests === false && !(isPlan(T) && rainedOff(T, p, day)) && !hurt && !(post && !post.fac && !officeOpen(T, ((day % 365) + 365) % 365));   // 35 A: a site rained off; down after a crash
  let now = wake;
  // step 17 (D8): where they found ties today in the sim (together.js metOn, a shop or a ground): the walk there in the
  // evening, the time with them, the walk back. The hour is one per group of ties at that place, so they are there together
  const gd = isPlan(T) && a >= 15 ? metOn(T, p.id, day) : null;
  let met = false;
  // Entertainment r1: the place they chose to go out to this evening (together.js): the walk there, the next show (a
  // cinema runs its feature back to back from opening) or their stay, and home before the place shuts
  // Bonds r1/r2: two courting, or a couple whose bond still draws them out of the house together, have an evening on as
  // many days as the bond is strong (married: and as the two are outgoing). One draw for the two (the couple's own
  // seed), so both come out at the one hour; the hour is the evening errand hours (DAY.meet). If either of them chose a
  // night out (venueOn), the two go there together; otherwise they walk
  let date = null;
  { const m = a >= 16 && !hurt ? (p.court != null ? T.people[p.court] : p.spouse != null ? T.people[p.spouse] : null) : null;
    if (m && isHere(m) && (m.court === p.id || m.spouse === p.id) && p.bond != null && !(isPlan(T) && (restsAfterKnock(T, m.id, day) || sickOn(T, m.id, day) || bittenOn(T, m.id, day)))) {   // body, physics, animals -> bonds: a partner down sick, knocked or at a dose is not out for a stroll
      const rc = rng(childSeed(T.seed, `date/${Math.min(p.id, m.id)}/${day}`)), t0 = rc.range(...DAY.meet.at), len = rc.range(0.4, 1.2);   // the stroll's own length
      const lo = Math.min(p.id, m.id), hi = Math.max(p.id, m.id);
      if (rc.chance((p.bond + (m.bond ?? p.bond)) / 2 * (p.court != null ? 1 : (t.E + m.traits.E) / 2))) date = { m, t0, len, f: isPlan(T) ? venueOn(T, lo, day) ?? venueOn(T, hi, day) : null };
    } }
  const fun = isPlan(T) && !hurt && !date?.f ? venueOn(T, p.id, day) : null;
  const goOut = (f, from = now, stay = 0) => { const v = VENUES[f.name], at = { x: f.x, z: f.z }, dw = walkHoursOn(T, p, home, at, day) ?? 0.2, d = ((day % 365) + 365) % 365;
    const open = h => { try { return hoursAt({ name: f.name }, simMinOf(T.year, d, h)).open; } catch { return false; } };
    let t0 = Math.max(from, 16) + (stay ? 0 : dw); if (v.show) { let o = 6; while (o < 24 && !open(o)) o += 0.25; t0 = o + Math.ceil(Math.max(0, t0 - o) / v.show) * v.show; }
    let t1 = t0 + (v.show || stay || r.range(...DAY.call.stay)); while (t1 > t0 && !open(t1 - 0.05)) t1 -= 0.25;
    if (t1 <= t0 + 0.25 || t1 + dw > 24 || (stay && now > t0 - dw)) return false;
    at_(t0 - dw); street(dw, `to the ${f.name}`, home); street(t1 - t0, v.act, at); street(dw, 'coming home', home); return true; };
  const at_ = t => at(Math.max(now, t), 'home', 'home');
  const meet = () => { met = true; const dw = walkHoursOn(T, p, home, gd, day) ?? 0.2, park = gd.use === MEET.use;   // 35 A: the day's walk (reach.js)
    at(Math.max(now, meetHour(T, gd, day, p.id) + r.range(0, DAY.meet.gather) - dw), 'home', 'home'); street(dw, park ? 'to the park' : 'to the shops', home);
    if (!park) { const b = r.range(0.2, 0.5); if (openFor(T, gd, day, now, now + b)) street(b, 'buying', gd); }
    // at a shop, inside while it is open; when it shuts on them they talk on out front (a shut shop holds nobody)
    const stay = r.range(...DAY.call.stay), inside = park ? stay : Math.max(0, Math.min(stay, openUntil(T, gd, day, now) - now));
    if (inside > 0) street(inside, 'meeting friends', gd); if (stay - inside > 1e-9) street(stay - inside, 'talking outside the shop', gd);
    street(dw, park ? 'home from the park' : 'coming home', home); };
  add(0, wake, 'sleep', 'home', home);
  const street = (dur, act, chunk = home, how = null) => { add(now, now + dur, act, 'street', chunk, how); now += dur; };
  const at = (t1, act, where, chunk = home) => { add(now, t1, act, where, chunk); now = Math.max(now, t1); };
  // ill, and they (or a grown-up for a child) chose care today (agents/clinic.js): home, the clinic in its sitting, home
  const doc = isPlan(T) && (seesDoctorOn(T, p.id, day) || bittenOn(T, p.id, day)) ? clinicOf(T, p) : null, sit = doc && sittingOn(T, doc, day);
  const dw = doc ? walkHoursOn(T, p, homeOf(T, p), doc, day) ?? 0 : 0, stay = r.range(0.3, 0.8), seen = sit && Math.max(sit[0] + r.range(0, sit[1] - sit[0] - stay), now + dw);
  if (sit && seen + stay <= sit[1]) {
    at(seen - dw, 'home', 'home'); street(dw, 'to the clinic', home); street(stay, 'seeing the doctor', doc); street(dw, 'home from the clinic', home);
  } else if (hurt) {                                                        // 35 A (society -> physics): down after a crash (contact.js)
    at(Math.max(now, 21), 'resting after the knock', 'home');
  } else if (trip && !(works && arch !== 'worker')) {                            // the household's outing (shopkeepers keep the shop)
    at(trip.t0 - 0.3, 'home', 'home'); street(0.3, 'setting out');
    at(trip.t1, 'outing', trip.where, null); street(0.3, 'coming home');
  } else if (arch === 'school' && schoolDay(T, 'primary school', day)) {
    at(DAY.schoolT[0] - 0.4, 'home', 'home'); street(0.4, dogsNear(T, home) >= DAY.dogsRoad.n ? 'walked to school, past the dogs' : 'to school');
    at(DAY.schoolT[1] + r.range(0, 1), 'school', 'school', null); street(0.4, 'from school');
    if (r.chance(0.3 + 0.4 * t.E)) street(r.range(0.6, 1.8), 'playing out');
  } else if (arch === 'college' && schoolDay(T, 'college', day)) {
    const s = 9 + r.range(0, 1.5); at(s - DAY.commute, 'home', 'home'); street(DAY.commute, 'to college');
    at(s + r.range(5, 7), 'college', 'school', null); street(DAY.commute, 'from college');
    if (r.chance(0.25 + 0.5 * t.E)) { at(18.5 + r.range(0, 1.5), 'home', 'home'); street(r.range(1, 2.5), 'out with friends'); }
  } else if (arch === 'shopkeeper' && works) {
    const s = 7 + r.range(0, 1.5); at(s - 0.25, 'home', 'home'); street(0.25, 'to the shop', home);
    at(20.5 + r.range(-1, 0.5), 'keeping shop', 'work', work); street(0.25, 'home', home);
  } else if (arch === 'night shift' && works) {
    at(19, 'home', 'home'); if (gd) meet(); else if (went) { const sh = shopAt(now + 0.3, now + 0.7); if (sh) { street(0.3, 'errand'); street(0.4, 'buying', sh); street(0.3, 'errand'); } }
    street(commute, 'to the night shift', home, mode); add(now, 24, 'night shift', 'work', work); now = 24;
  } else if (works) {
    // 35 B (T4.2): a rider to a job out of town keeps their employer's start, and leaves when they learned to (crowded.js
    // townRush: the queue at their way out is in the ride); everyone else, today's start
    const clerk = post && !post.fac, s = clerk ? 10 - r.range(0.1, 0.5) : ru ? ru.want : r.range(...DAY.workStart), len = clerk ? 18 - s : hoursOn(T, p.id, day) || r.range(...DAY.workLen);   // a clerk is at the window before it opens (10:00) and leaves after it shuts (17:45)   // the length they chose (plan 31)
    if (ru) { at(ru.leave, 'home', 'home'); street(ru.free + ru.delay, 'to work', work || home, mode); }
    else { at(s - commute, 'home', 'home'); street(commute, 'to work', work || home, mode); }
    if (stall) street(len, 'selling', stall); else at(s + len, 'work', 'work', work); street(commute, 'from work', work || home, mode);
    if (sits && now < 18) street(18 - now, 'sitting out');                    // they chose their own street over the square this afternoon (together.js round 3)
    if (gd) meet(); else if (went) { const len = r.range(0.2, 0.5), sh = shopAt(now + 0.2, now + 0.2 + len); if (sh) { street(0.2, 'errand'); street(len, 'buying', sh); street(0.2, 'errand'); } }
    if (r.chance(DAY.stroll * t.E)) { at(Math.max(now, 18.5) + r.range(0, 1), 'home', 'home'); street(r.range(0.4, 1.2), 'evening walk'); }
    if (fun && goOut(fun)) {}                                              // Entertainment r1: their evening out (together.js)
    else if (a < 40 && r.chance(DAY.nightOut * (0.5 + t.E) * (kind === 'rest' ? 1.6 : 0.6))) { at(20.5 + r.range(0, 1), 'home', 'home'); street(r.range(1.5, 3), 'night out'); }
  } else if (a >= 5) {                                                     // retired, carers, those looking, rest days
    if (arch === 'retired' && r.chance(0.6)) { at(wake + 0.4, 'home', 'home'); street(r.range(0.6, 1.4), 'morning walk'); }
    // a child does not choose (together.js): they go along on a day a grown-up of their household chose to go out
    if (!gd && (went ?? [...h.members].some(id => id !== p.id && outOn(T, id, day) === true && ageOf(T, T.people[id]) >= 15))) { const go = Math.max(now, 9.5 + r.range(0, 2)), len = r.range(0.3, 0.8), sh = shopAt(go + 0.25, go + 0.25 + len), mk = 0.25 + r.range(0, 0.6);
      if (sh) { at(go, 'home', 'home'); street(0.25, 'to the shops'); street(len, 'buying', sh); street(mk, 'market'); } }
    // someone who chose to sit out on their own street this afternoon (together.js round 3)
    if (sits && a >= 15) { at(13 + r.range(0, 2.5), 'home', 'home'); street(r.range(1.5, 3.5), 'sitting out'); }
    else if (!gd && fun && goOut(fun, 16 + r.range(0, 2))) {}            // Entertainment r1: their evening out (together.js)
    else if (!gd && (kind !== 'workday' || rests) && r.chance(0.3 + 0.4 * t.E)) { at(13 + r.range(0, 2.5), 'home', 'home'); street(r.range(0.8, 2.2), a < 15 ? 'playing out' : 'out in town'); }
    if (!gd && r.chance(0.35 + 0.4 * t.E)) { at(16.5 + r.range(0, 2), 'home', 'home'); street(r.range(0.6, 1.8), arch === 'carer' ? 'out with the kids' : 'evening walk'); }
  }
  if (freeFrom) return now;
  if (date) { const n = out.length, theirs = dayOf(T, date.m, day, { wet, freeFrom: true });
    // it is on only if each is free in time to walk there
    const reach = (q, f) => walkHoursOn(T, q, homeOf(T, q), f, day) ?? 0.2, there = date.f && now + reach(p, date.f) <= date.t0 && theirs + reach(date.m, date.f) <= date.t0;
    const dry = !wet || umbrellaOn(T, p.id, day) || umbrellaOn(T, date.m.id, day);   // nature -> bonds: rain calls off a walk unless one of them has an umbrella
    if (!(there && goOut(date.f, date.t0, date.len)) && dry && Math.max(now, theirs) <= date.t0) { at(date.t0, 'home', 'home'); street(date.len, p.court != null ? 'out courting' : 'out together'); }
    for (const q of out.slice(n)) if (q.where === 'street') q.with = date.m.id; }
  if (gd && !met) meet();   // the evening out with ties they chose in the sim stands in for the chance outings above
  // 35 A (shared -> physics, animals): a close tie knocked down or bitten yesterday: they go round this evening (meet.js visitOn)
  const vo = isPlan(T) && a >= 15 && !hurt ? visitOn(T, p, day) : null, vis = vo?.q, vh = vis && homeOf(T, vis);
  if (vh) { const vw = walkHoursOn(T, p, home, vh, day) ?? 0.2; at(Math.max(now, 18 + r.range(0, 1)), 'home', 'home'); street(vw, 'to see a friend', home); street(r.range(0.5, 1), `visiting ${vis.name?.split(' ')[0] || 'a friend'}, ${vo.why}`, vh); street(vw, 'coming home', home); }
  // step 16: the evening they chose to call on a tie (together.js): the walk to that home, the call inside, the walk back
  const hid = isPlan(T) && a >= 15 ? callsOn(T, p.id, day) : null, host = hid != null ? T.people[hid] : null, hh = host && homeOf(T, host);
  // step 16: rang ahead from the street phone, or posted a letter (together.js): the walk there, the call or the box, then
  // on to the friend's if they were in and asked over, else home
  const bo = isPlan(T) && a >= 15 ? ringsOn(T, p.id, day) : null, po = !bo && isPlan(T) && a >= 15 ? postsOn(T, p.id, day) : null, q = bo || po;
  let rang = false;
  if (q && now < bed - 1) {
    const Q = { x: q.x, z: q.z, W: T._plan }, dq = walkHours(home, Q) ?? 0.15;
    at(Math.max(now, r.range(...DAY.call.start) - dq), 'home', 'home'); street(dq, bo ? 'to the phone' : 'to the post box', home);
    street(bo ? r.range(...DAY.ring) : DAY.post, bo ? 'on the phone' : 'posting a letter', Q);
    if (bo && hh) rang = true; else street(dq, 'home', home);
  }
  if (hh && now < bed - 1) {
    const H = T._plan.E.H.get(host.hh), dw = walkHours(home, hh) ?? 0.2, t0 = Math.max(now, r.range(...DAY.call.start));
    if (!rang) at(t0, 'home', 'home'); street(dw, "to a friend's", home);
    add(now, now + r.range(...DAY.call.stay), 'calling on a friend', 'home', { x: hh.x, z: hh.z, W: hh.W, lot: H.lot }); now = out.at(-1).t1;
    street(dw, 'home', home);
  }
  if (now < bed) add(now, bed, 'home', 'home', home);
  add(Math.max(now, bed), 24, 'sleep', 'home', home);
  // 35 A (society -> room): the first time at home after waking goes on getting ready (READY), or what there is of it
  { const i = out.findIndex(q => q.act === 'home' && q.t0 >= wake - 1e-9);
    if (i >= 0 && out[i].t0 - wake < 0.25) { const q = out[i], t1 = Math.min(q.t1, q.t0 + READY);
      out.splice(i, 1, ...[{ ...q, t1, act: 'getting ready' }, { ...q, t0: t1 }].filter(x => x.t1 - x.t0 > 1e-9)); } }
  // 35 A (society -> media): the paper came this morning (together.js paperOn): they read it at home in the first time at
  // home after it comes (paper.js PAPER.round), for PAPER.read or what is left of that time at home
  if (isPlan(T) && a >= 15 && paperOn(T, p.id, ((day % 365) + 365) % 365)) {
    const i = out.findIndex(q => q.act === 'home' && q.t1 > PAPER.round + 0.05);
    if (i >= 0) { const q = out[i], t0 = Math.max(q.t0, PAPER.round), t1 = Math.min(q.t1, t0 + PAPER.read);
      out.splice(i, 1, ...[{ ...q, t1: t0 }, { ...q, t0, t1, act: 'reading the paper' }, { ...q, t0: t1 }].filter(x => x.t1 - x.t0 > 1e-9)); }
  }
  T._days.set(key, out);
  return out;
}

export function whereAt(T, p, day, hour, o) {
  for (const s of dayOf(T, p, day, o)) if (hour >= s.t0 && hour < s.t1) return s;
  return null;
}
// everyone in town at an hour: where -> [{ id, act, chunk }]
export function crowdAt(T, day, hour, o = {}) {
  const out = { home: [], work: [], school: [], shop: [], street: [], beach: [], jungle: [], country: [] };
  for (const p of T.people) {
    if (p.died != null || p.left != null || ageOf(T, p) < 3) continue;
    const s = whereAt(T, p, day, hour, o); if (s) out[s.where].push({ id: p.id, act: s.act, chunk: s.chunk });
  }
  return out;
}
// step 12 (31 T4.2): the trips under way, the legs that take someone from one place to another (not those who stay out:
// sitting, selling, buying, walks and play). Person-hours of travel in the hour round \`hour\`; cached per day and quarter
export const TRAVEL = new Set(["to a friend's", 'to the park', 'home from the park', 'to the phone', 'to the post box', 'to work', 'from work', 'to school', 'from school', 'to college', 'from college', 'to the shop', 'home',
  'to the night shift', 'errand', 'to the shops', 'setting out', 'coming home', 'to the clinic', 'home from the clinic']);
export function tripsUnderway(T, day, hour, o = {}) {
  const k = `${day}/${Math.round(hour * 4)}`; T._trips ??= new Map(); if (T._trips.has(k)) return T._trips.get(k);
  if (T._trips.size > 400) T._trips.clear();
  let n = 0; const a = hour - 0.5, b = hour + 0.5;
  for (const p of T.people) {
    if (p.died != null || p.left != null || ageOf(T, p) < 3) continue;
    for (const s of dayOf(T, p, day, o)) if (s.where === 'street' && TRAVEL.has(s.act)) n += Math.max(0, Math.min(b, s.t1) - Math.max(a, s.t0));
  }
  T._trips.set(k, n); return n;
}
// the townspeople on one street now: those whose street leg is on it, then a seeded share of the rest (they cross
// town), so every street of the core sees the town in proportion to how many are out
const STAYS = new Set(['sitting out', 'selling', 'buying']);
export function streetPeople(T, crowd, i, j, cap = 9) {
  // everyone who chose to be on this street now stays (sitting out, selling, buying); only the walkers are capped
  const here = crowd.street.filter(q => q.chunk && q.chunk[0] === i && q.chunk[1] === j), stay = here.filter(q => STAYS.has(q.act));
  const passing = crowd.street.filter(q => !STAYS.has(q.act) && (!q.chunk || q.chunk[0] !== i || q.chunk[1] !== j)).filter(q => hash32(`${q.id}/${i},${j}`) % 3 === 0);
  return [...stay, ...[...here.filter(q => !STAYS.has(q.act)), ...passing].slice(0, cap)];
}
// a person's look for the crowd kit: their own seed, sex and age band
export function lookOf(T, p) {
  const a = ageOf(T, p);
  return { seed: hash32(`person:${T.seed}:${p.id}`), fem: p.sex === 'f', age: a < 15 ? 'kid' : a < 35 ? 'young' : a < 60 ? 'mid' : 'old' };
}
