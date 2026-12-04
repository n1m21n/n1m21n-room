// A day in town: one activity chain per person (sleep, home, school, work, shop, the street, an outing), built from
// who they are (archetype, temperament, household) and what kind of day it is (workday, weekend, holiday, a
// household's holiday week). Outings take whole households to the beach, the jungle walk or the country.
// Pure: (T, p, day) -> chain, same inputs same day. The world reads crowdAt(T, day, hour) to know who is where.
//   chain item { t0, t1, act, where, chunk? }   where: home | work | school | shop | street | beach | jungle | country
//   day 0 = 1 January of T.year; weekday = day % 7, 5 and 6 are the weekend
import { rng, childSeed, hash32 } from '../world/seed.js';
import { ageOf, householdOf } from './town.js';
import { archetypeOf } from './profile.js';

// [lit-ish] time-use shape (urban time-use surveys): work 8-9 h from 8-10, school 8-14, most errands 10-12 and 17-19,
// evening walks 17-20, outings on rest days 9-17. [knob] the outing rates below
export const DAY = {
  workStart: [8, 10], workLen: [8, 9.5], commute: 0.4, schoolT: [8, 14],
  errand: 0.35, stroll: 0.45, nightOut: 0.12,                              // chance per workday, scaled by temperament
  outing: { weekend: 0.2, holiday: 0.32, vacation: 0.85 },                // chance a household goes out that day
  hours: { beach: [10, 17.5], jungle: [8, 14], country: [9, 16] },
  holidays: 9,                                                            // town rest days a year besides weekends
};
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const chunkOfKey = k => k ? k.split(':')[0].split(',').map(Number) : null;

// the season: 0 cold .. 1 warm, a smooth year with its peak in mid July (the town's coast; weather refines it)
export const warmth = day => 0.5 - 0.5 * Math.cos(((day % 365) - 15) / 365 * 2 * Math.PI);

export function holidaysOf(T) {
  if (T._hol) return T._hol;
  const r = rng(childSeed(T.seed, 'holidays')), s = new Set();
  while (s.size < DAY.holidays) s.add(r.int(0, 364));
  return (T._hol = s);
}
// a household's holiday week: the better off take one most years, warm months preferred
export function vacationOf(T, h) {
  const r = rng(childSeed(T.seed, `vac/${h.id}/${T.year}`));
  const ms = [...h.members].map(id => T.people[id]), perHead = (h.money + ms.reduce((s, p) => s + (p.inc || 0), 0)) / Math.max(1, ms.length);
  if (!r.chance(clamp((perHead - 15e3) / 90e3, 0.06, 0.8))) return null;
  const start = r.chance(0.7) ? r.int(150, 240) : r.int(0, 358);
  return [start, start + 7];
}
export function kindOfDay(T, day, h = null) {
  if (h) { const v = vacationOf(T, h); if (v && day >= v[0] && day < v[1]) return 'vacation'; }
  if (holidaysOf(T).has(day % 365)) return 'holiday';
  return day % 7 >= 5 ? 'weekend' : 'workday';
}

// where a household goes when it goes out: kids pull to the beach, the young and curious to the jungle, elders to the country
export function outingOf(T, h, day, wet = false) {
  if (!h || wet) return null;
  const kind = kindOfDay(T, day, h); if (kind === 'workday') return null;
  const r = rng(childSeed(T.seed, `out/${h.id}/${day}`)), ms = [...h.members].map(id => T.people[id]);
  const warm = warmth(day), p = DAY.outing[kind] * (0.45 + 0.55 * warm);
  if (!r.chance(p)) return null;
  const kids = ms.filter(q => ageOf(T, q) < 15).length, young = ms.filter(q => { const a = ageOf(T, q); return a >= 15 && a < 35; }), old = ms.filter(q => ageOf(T, q) >= 60).length;
  const curious = young.reduce((s, q) => s + q.traits.O, 0);
  const w = { beach: (0.6 + kids * 0.8 + young.length * 0.3) * (0.3 + warm), jungle: 0.25 + curious * 0.7, country: 0.35 + old * 0.7 + (1 - warm) * 0.4 };
  const where = r.weighted(w), [a, b] = DAY.hours[where], t0 = a + r.range(0, 1.5), t1 = Math.min(b + r.range(-1, 1), 20);
  return { where, t0, t1 };
}

// one person's day
export function dayOf(T, p, day, { wet = false } = {}) {
  const key = `${p.id}/${day}/${wet ? 1 : 0}`; T._days ??= new Map();
  if (T._days.has(key)) return T._days.get(key);
  if (T._days.size > 4000) T._days.clear();
  const r = rng(childSeed(T.seed, `day/${p.id}/${day}`)), a = ageOf(T, p), h = householdOf(T, p), t = p.traits;
  const arch = archetypeOf(T, p), kind = kindOfDay(T, day, h), home = h ? chunkOfKey(h.home) : null;
  const site = p.biz != null ? T.biz[p.biz] : null, work = site?.site ? chunkOfKey(site.site) : null;
  const out = [], add = (t0, t1, act, where, chunk = null) => { if (t1 > t0) out.push({ t0, t1, act, where, chunk }); };
  const wake = arch === 'night shift' ? 14 : arch === 'retired' ? 5.5 + r.range(0, 1) : arch === 'shopkeeper' ? 6.5 : a < 25 ? 7.5 + r.range(0, 1) : 6.5 + r.range(0, 1);
  const bed = a < 12 ? 20.5 : a < 25 ? 23 + r.range(0, 1) : 22 + r.range(0, 1);
  const trip = outingOf(T, h, day, wet), works = arch === 'shopkeeper' || arch === 'night shift' || (arch === 'worker' && kind === 'workday');
  let now = wake;
  add(0, wake, 'sleep', 'home', home);
  const street = (dur, act, chunk = home) => { add(now, now + dur, act, 'street', chunk); now += dur; };
  const at = (t1, act, where, chunk = home) => { add(now, t1, act, where, chunk); now = Math.max(now, t1); };
  if (trip && !(works && arch !== 'worker')) {                            // the household's outing (shopkeepers keep the shop)
    at(trip.t0 - 0.3, 'home', 'home'); street(0.3, 'setting out');
    at(trip.t1, 'outing', trip.where, null); street(0.3, 'coming home');
  } else if (arch === 'school' && kind === 'workday') {
    at(DAY.schoolT[0] - 0.4, 'home', 'home'); street(0.4, 'to school');
    at(DAY.schoolT[1] + r.range(0, 1), 'school', 'school', null); street(0.4, 'from school');
    if (r.chance(0.3 + 0.4 * t.E)) street(r.range(0.6, 1.8), 'playing out');
  } else if (arch === 'college' && kind === 'workday') {
    const s = 9 + r.range(0, 1.5); at(s - DAY.commute, 'home', 'home'); street(DAY.commute, 'to college');
    at(s + r.range(5, 7), 'college', 'school', null); street(DAY.commute, 'from college');
    if (r.chance(0.25 + 0.5 * t.E)) { at(18.5 + r.range(0, 1.5), 'home', 'home'); street(r.range(1, 2.5), 'out with friends'); }
  } else if (arch === 'shopkeeper') {
    const s = 7 + r.range(0, 1.5); at(s - 0.25, 'home', 'home'); street(0.25, 'to the shop', home);
    at(20.5 + r.range(-1, 0.5), 'keeping shop', 'work', work); street(0.25, 'home', home);
  } else if (arch === 'night shift') {
    at(19, 'home', 'home'); if (r.chance(DAY.errand)) { street(0.3, 'errand'); at(now + 0.4, 'shopping', 'shop'); street(0.3, 'errand'); }
    street(DAY.commute, 'to the night shift'); add(now, 24, 'night shift', 'work', work); now = 24;
  } else if (works) {
    const s = r.range(...DAY.workStart), len = r.range(...DAY.workLen);
    at(s - DAY.commute, 'home', 'home'); street(DAY.commute, 'to work', work || home);
    at(s + len, 'work', 'work', work); street(DAY.commute, 'from work', work || home);
    if (r.chance(DAY.errand * (0.6 + t.C))) { street(0.2, 'errand'); at(now + r.range(0.2, 0.5), 'shopping', 'shop'); street(0.2, 'errand'); }
    if (r.chance(DAY.stroll * t.E)) { at(Math.max(now, 18.5) + r.range(0, 1), 'home', 'home'); street(r.range(0.4, 1.2), 'evening walk'); }
    if (a < 40 && r.chance(DAY.nightOut * (0.5 + t.E) * (kind === 'workday' ? 0.6 : 1.6))) { at(20.5 + r.range(0, 1), 'home', 'home'); street(r.range(1.5, 3), 'night out'); }
  } else if (a >= 5) {                                                     // retired, carers, those looking, rest days
    if (arch === 'retired' && r.chance(0.6)) { at(wake + 0.4, 'home', 'home'); street(r.range(0.6, 1.4), 'morning walk'); }
    if (r.chance(0.55)) { at(9.5 + r.range(0, 2), 'home', 'home'); street(0.25, 'to the shops'); at(now + r.range(0.3, 0.8), 'shopping', 'shop'); street(0.25 + r.range(0, 0.6), 'market'); }
    if (kind !== 'workday' && r.chance(0.3 + 0.4 * t.E)) { at(13 + r.range(0, 2.5), 'home', 'home'); street(r.range(0.8, 2.2), a < 15 ? 'playing out' : 'out in town'); }
    if (r.chance(0.35 + 0.4 * t.E)) { at(16.5 + r.range(0, 2), 'home', 'home'); street(r.range(0.6, 1.8), arch === 'carer' ? 'out with the kids' : 'evening walk'); }
  }
  if (now < bed) add(now, bed, 'home', 'home', home);
  add(Math.max(now, bed), 24, 'sleep', 'home', home);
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
// the townspeople on one street now: those whose street leg is on it, then a seeded share of the rest (they cross
// town), so every street of the core sees the town in proportion to how many are out
export function streetPeople(T, crowd, i, j, cap = 9) {
  const here = crowd.street.filter(q => q.chunk && q.chunk[0] === i && q.chunk[1] === j);
  const passing = crowd.street.filter(q => !q.chunk || q.chunk[0] !== i || q.chunk[1] !== j).filter(q => hash32(`${q.id}/${i},${j}`) % 3 === 0);
  return [...here, ...passing].slice(0, cap);
}
// a person's look for the crowd kit: their own seed, sex and age band
export function lookOf(T, p) {
  const a = ageOf(T, p);
  return { seed: hash32(`person:${T.seed}:${p.id}`), fem: p.sex === 'f', age: a < 15 ? 'kid' : a < 35 ? 'young' : a < 60 ? 'mid' : 'old' };
}
