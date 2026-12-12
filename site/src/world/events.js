// S4 events (research/open-world/19-building-programme.md section 5): the town's calendar of things that happen at a
// facility on a day. Pure and deterministic: (facility, year, day of year, seed) -> the same list every time.
//
// The calendar is the econ calendar (src/social/day.js): day 0 = 1 January, 365 days a year, weekday = day % 7 with
// 0 Monday .. 5 Saturday, 6 Sunday. simMin counts minutes from 1 January 1966 00:00 on that calendar.
//
// Event kinds: show night, court session, market day, school day, exam, festival, wedding booking, fire alarm; and
// show (a cinema slot), meeting (council nights), match (stadium), rite (cremation ground).
//   eventsOn(facility, year, doy, o) -> [{ kind, name, t0, t1 }]   t0, t1 in hours of that day (t1 may reach 24)
import { hash32 } from './seed.js';

export const Y0 = 1966, YEAR = 365, DAYMIN = 1440;
export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MONTH0 = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];

// the sim clock <-> calendar
export const simMinOf = (year, doy, hour = 0) => ((year - Y0) * YEAR + doy) * DAYMIN + Math.round(hour * 60);
export function clockOf(simMin) {
  const d = Math.floor(simMin / DAYMIN), year = Y0 + Math.floor(d / YEAR), doy = ((d % YEAR) + YEAR) % YEAR, hour = (simMin - d * DAYMIN) / 60;
  const month = MONTH0.findLastIndex(m => m <= doy), dom = doy - MONTH0[month] + 1;
  return { year, doy, hour, wd: doy % 7, month, dom };
}
// [lit] sunrise and sunset at ~19 N (local time): ~06:00 / 19:15 in late June, ~07:05 / 18:05 in late December
export const sunrise = doy => 6.55 - 0.55 * Math.cos(2 * Math.PI * (doy - 172) / YEAR);
export const sunset = doy => 18.65 + 0.55 * Math.cos(2 * Math.PI * (doy - 172) / YEAR);
// [lit] the south-west monsoon on the Konkan coast: early June to the end of September
export const monsoon = doy => doy >= 152 && doy <= 273;

// a facility's identity: plan facility objects carry name, x, z; a bare string is the type itself
export const typeOf = f => typeof f === 'string' ? f : f.type || f.name;
export const idOf = f => typeof f === 'string' ? f : f.id ?? `${typeOf(f)}@${Math.round(f.x || 0)},${Math.round(f.z || 0)}`;
const fmix = h => { h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); return (h ^ (h >>> 16)) >>> 0; };
const h01 = (...k) => fmix(hash32(k.join('/'))) / 4294967296;   // FNV then a finaliser: nearby keys (day 190, 191) spread

// ---- festivals: fixed dates (solar), lunisolar ones drift 11 days a year and jump back a month (base: their 2026 dates)
const luni = y => { let o = ((-11 * (y - 2026)) % 30 + 30) % 30; if (o >= 15) o -= 30; return o; };
const hijri = (y, base) => ((Math.round(base - 10.875 * (y - 2026)) % YEAR) + YEAR) % YEAR;
// { name, d0, days, off: [day offsets that are public holidays] }
export function festivalsOf(year) {
  const L = luni(year), F = [
    { name: 'kite day', d0: 13, days: 1, off: [] },
    { name: 'charter day', d0: 25, days: 1, off: [0] },
    { name: 'spring festival', d0: 62 + L, days: 2, off: [1] },
    { name: 'new year', d0: 77 + L, days: 1, off: [0] },
    { name: 'moon feast', d0: hijri(year, 78), days: 2, off: [0] },
    { name: 'founding day', d0: 226, days: 1, off: [0] },
    { name: 'harvest fair', d0: 256 + L, days: 11, off: [0, 10] },
    { name: 'remembrance day', d0: 274, days: 1, off: [0] },
    { name: 'nine nights', d0: 283 + L, days: 10, off: [9] },        // nine nights, then a tenth day off
    { name: 'lights festival', d0: 309 + L, days: 5, off: [2, 3] },
    { name: 'midwinter', d0: 358, days: 1, off: [0] },
  ];
  if (year < 1950) return [];
  return F.map(f => ({ ...f, d0: ((f.d0 % YEAR) + YEAR) % YEAR }));
}
const FEST = new Map();
const fests = y => FEST.get(y) || (FEST.set(y, festivalsOf(y)), FEST.get(y));
export function festivalOn(year, doy) {
  for (const f of fests(year)) { const k = doy - f.d0; if (k >= 0 && k < f.days) return { ...f, k, off: f.off.includes(k) }; }
  return null;
}
// a public holiday: a festival's day off (the town's own rest days are its people's choice: open/agents/together.js)
export function holidayOn(year, doy, T = null) {
  const f = festivalOn(year, doy); if (f?.off) return f.name;
  return null;
}
// school and college breaks: summer (late April to mid June) and the lights festival; courts take May off
export function vacationOn(kind, year, doy) {
  const dw = fests(year).find(f => f.name === 'lights festival').d0;
  if (kind === 'school') return (doy >= 115 && doy < 166) || (doy >= dw - 2 && doy < dw + 12);
  if (kind === 'college') return (doy >= 120 && doy < 170) || (doy >= dw - 2 && doy < dw + 10);
  if (kind === 'court') return doy >= 121 && doy < 152;
  return false;
}
const satOfMonth = doy => { const m = MONTH0.findLastIndex(x => x <= doy); return Math.floor((doy - MONTH0[m]) / 7) + 1; };
export const nthSaturday = satOfMonth;

// the weekly market's day: one weekday a town, never Sunday's twin (fixed by the seed)
export const marketDayOf = (seed = 'n1m21n') => Math.floor(h01('weekly market', seed) * 6);

// ---- what each type hosts. Every roofed public type can have a fire alarm; the list adds the type's own events
export const EVENTS_BY_TYPE = {
  'town hall': ['show night', 'school day'],                // festival nights are show nights
  'community hall': ['wedding booking', 'festival'],
  'court and sub-jail': ['court session'],
  'weekly market': ['market day'],
  childcare: ['school day'], nursery: ['school day'], 'primary school': ['school day'],
  'secondary school': ['school day', 'exam'], college: ['school day', 'exam'], ITI: ['school day', 'exam'],
  'place of worship': ['festival'], 'hill shrine': ['festival'], common: ['festival'],
  cinema: ['show'], 'municipal council': ['meeting'], stadium: ['match'], 'cremation ground': ['rite'],
  'fire station': ['fire alarm'],
};
// plan 21 C5: kit A's busy hours, a reason to go and a queue to stand in (all inside the open hours, hours.js):
// [name, t0, t1, when(wd, dom, doy)]; wd 0 Monday, dom the day of the month
const wk = wd => wd < 5, RUSH = {
  'post office': [['money order queue', 10, 11.5, wk]],
  'utility offices': [['bill queue', 10.5, 13, (wd, dom) => wd < 6 && dom <= 10]],
  'district office': [['public hearing', 11, 14, wd => wd === 0]],
  'telephone exchange': [['phone bill queue', 11, 13, (wd, dom) => wd < 6 && dom <= 7]],
  library: [['after-school hour', 16, 18, wk], ['story hour', 11, 12, wd => wd === 5]],
  'office block': [['walk-in interviews', 10, 13, wd => wd === 1]],
  dispensary: [['morning OPD', 9, 11, wd => wd < 6]],
  'health centre': [['vaccination day', 9, 13, wd => wd === 2]],
  'nursing home': [['visiting hours', 17, 19, () => true]],
  hospital: [['OPD rush', 9, 12, wd => wd < 6]],
  'vet clinic': [['morning clinic', 9, 10.5, wd => wd < 6], ['rabies camp', 9, 13, (wd, dom) => wd === 5 && dom <= 7]],
  'police outpost': [['traffic drive', 17, 20, wd => wd === 4]],
  'police station': [['verification day', 11, 14, wd => wd === 3]],
  'court and sub-jail': [['cause list at the gate', 10.5, 11.5, wk]],
  'municipal council': [['property tax rush', 10, 17, (wd, dom, doy) => wd < 5 && doy >= 59 && doy < 90]],
  'old age home': [['sing-along evening', 17, 18, wd => wd === 3], ['Sunday visits', 10, 13, wd => wd === 6]],
  orphanage: [['Sunday visits', 10, 13, wd => wd === 6]],
  "women's hostel": [['visiting hours', 17, 19, () => true]],
  // 2026-12-12 (reasons.mjs): the rest of the places, each a daily or weekly crowd inside its own open hours (hours.js)
  'ward reading room': [['paper hour', 7, 9, () => true]],
  'coaching centre': [['evening batch', 17, 20, wd => wd < 6]],
  bank: [['first-of-month queue', 10, 13, (wd, dom) => wd < 5 && dom <= 5]],
  hotel: [['evening dining', 19, 21.5, () => true]],
  'pool, gym and indoor hall': [['morning laps', 6, 8, () => true], ['after-work hour', 17, 19, wd => wd < 6]],
  'playing field': [['morning match', 7, 9.5, wd => wd >= 5], ['evening practice', 16.5, 18.5, wd => wd < 5]],
  'botanical garden': [['weekend walk', 8, 11, wd => wd >= 5]],
  'fire station': [['drill hour', 7, 8, wd => wd === 2]],
  'railway station': [['morning mail train', 6, 8, () => true], ['evening express', 17, 19, () => true]],
  'bus stand': [['morning rush', 7, 9.5, wd => wd < 6], ['evening rush', 17, 19.5, wd => wd < 6]],
  'interstate bus stand': [['night coaches', 19, 22, () => true]],
  'bus depot': [['shift change', 5, 6.5, () => true]],
  'tram depot': [['shift change', 5, 6.5, () => true]],
  'goods yard': [['wagon unloading', 7, 10, wd => wd < 6]],
  'jetty and boatyard': [['launch hour', 6.5, 9, () => true]],
  'industrial estate': [['shift change', 8, 9, wd => wd < 6], ['shift end', 17, 18.5, wd => wd < 6]],
  'wholesale market and cold storage': [['morning auction', 5, 8, () => true]],
  slaughterhouse: [['morning kill', 4.5, 8, () => true]],
  'fish landing': [['catch comes in', 5.5, 8, () => true]],
  'laundry yard': [['morning wash', 6.5, 10, () => true]],
  'dump and recycling yard': [['scrap day', 8, 12, wd => wd === 5]],
  'water works': [['bill week', 10, 16, (wd, dom) => wd < 5 && dom <= 7]],
  'sewage pumping station': [['monsoon inspection', 8, 11, (wd, dom) => wd === 1 && dom <= 7]],
  'sewage treatment plant': [['compost day', 8, 12, wd => wd === 5]],
  substation: [['meter test day', 10, 14, wd => wd === 4]],
  'petrol pump': [['morning fill-up', 7, 9, wd => wd < 6], ['evening fill-up', 17, 19, wd => wd < 6]],
  cemetery: [['Sunday flowers', 8, 11, wd => wd === 6]],
};
export const rushOf = type => RUSH[type] || [];
for (const t of Object.keys(RUSH)) EVENTS_BY_TYPE[t] = [...(EVENTS_BY_TYPE[t] || []), 'rush'];
const NO_ALARM = new Set(['tot lot', 'ward park', 'playing field', 'common', 'parking', 'taxi stand', 'hill water tank', 'ward water tank',
  'waste collection point', 'cremation ground', 'cemetery', 'weekly market', 'botanical garden', 'stadium']);
export const eventKindsOf = type => [...(EVENTS_BY_TYPE[type] || []), ...(!NO_ALARM.has(type) && type !== 'fire station' ? ['fire alarm'] : [])];

// school sessions by type: [days open], spans; read by hours.js too so the school day and the hours agree
export const SCHOOL = {
  childcare: { wk: [[9, 13]], sat: [[9, 12]], vac: null },
  nursery: { wk: [[9, 13]], sat: null, vac: 'school' },
  'primary school': { wk: [[7.5, 13]], sat: [[7.5, 11]], vac: 'school', twoShift: [[7.5, 12], [12.5, 17.5]] },
  'secondary school': { wk: [[7.5, 17]], sat: [[7.5, 12]], vac: 'school' },
  college: { wk: [[8, 17]], sat: [[8, 13]], vac: 'college' },
  ITI: { wk: [[8, 16]], sat: [[8, 12]], vac: 'college' },
  'town hall': { wk: [[16, 20]], sat: [[9, 13], [15, 19]], vac: 'school' },   // the music and dance school, after school hours
};
// a school's sessions that day ([] when shut): older bands run two shifts (one building, two schools a day)
export function schoolSpans(type, year, doy, { band = 9, holiday = null } = {}) {
  const S = SCHOOL[type]; if (!S) return [];
  const wd = doy % 7;
  if (wd === 6 || holiday || (S.vac && vacationOn(S.vac, year, doy))) return [];
  if (wd === 5) return S.sat || [];
  return S.twoShift && band <= 2 ? S.twoShift : S.wk;
}

// ---- the events at one facility on one day
export function eventsOn(f, year, doy, o = {}) {
  const type = typeOf(f), id = idOf(f), seed = o.seed ?? 'n1m21n', wd = doy % 7, out = [];
  const kinds = eventKindsOf(type), holiday = holidayOn(year, doy, o.T), fest = festivalOn(year, doy);
  const ev = (kind, name, t0, t1) => out.push({ kind, name, t0, t1 });
  for (const kind of kinds) {
    if (kind === 'show night') {   // Friday and Saturday all year, festival nights, and a seeded other night (never Monday)
      const extra = wd !== 0 && h01('show', seed, id, year, doy) < 0.18;
      if (wd === 4 || wd === 5 || fest && ['harvest fair', 'nine nights', 'lights festival'].includes(fest.name) || extra)
        ev('show night', fest ? `${fest.name} night` : wd === 5 ? 'Saturday show' : wd === 4 ? 'Friday show' : 'recital', 19, 22);
    } else if (kind === 'school day') {
      const sp = schoolSpans(type, year, doy, { band: f.band ?? 9, holiday });
      if (sp.length) ev('school day', 'school day', sp[0][0], sp.at(-1)[1]);
    } else if (kind === 'exam') {   // board and term exams (secondary: March and October; college: April; ITI: July practicals)
      const win = type === 'secondary school' ? [[59, 81], [275, 286]] : type === 'college' ? [[92, 112]] : [[182, 190]];
      if (wd !== 6 && !holiday && win.some(([a, b]) => doy >= a && doy < b)) ev('exam', type === 'secondary school' && doy < 90 ? 'board exam' : 'exam', 10.5, 13.5);
    } else if (kind === 'court session') {
      if (wd < 5 && !holiday && !vacationOn('court', year, doy)) { ev('court session', 'morning session', 11, 13.5); ev('court session', 'afternoon session', 14.5, 17); }
    } else if (kind === 'market day') {
      if (wd === marketDayOf(seed)) ev('market day', 'market day', 8, 20);
    } else if (kind === 'festival') {
      if (fest) ev('festival', fest.name, type === 'common' ? 16 : 5, 23);
    } else if (kind === 'wedding booking') {   // wedding seasons (Nov-Feb, mid April-May): most evenings booked
      const season = doy >= 305 || doy < 60 || (doy >= 105 && doy < 150), p = season ? (wd >= 4 ? 0.7 : 0.35) : 0.06;
      if (h01('wed', seed, id, year, doy) < p) { const morning = h01('wedam', seed, id, year, doy) < 0.3; ev('wedding booking', morning ? 'wedding (muhurat)' : 'wedding reception', morning ? 9 : 18, morning ? 15 : 23.5); }
    } else if (kind === 'show') {
      for (const t of (year < 1990 ? [15, 18, 21] : [12, 15, 18, 21])) ev('show', `${t}:00 show`, t, t + 2.75);
    } else if (kind === 'meeting') {   // the general body: the 1st and 3rd Wednesday evening
      if (wd === 2 && [1, 3].includes(satOfMonth(doy)) && !holiday) ev('meeting', 'general body meeting', 18, 21);
    } else if (kind === 'match') {     // Sunday matches, a few seeded weekday ones, none in the monsoon
      if (!monsoon(doy) && (wd === 6 || h01('match', seed, id, year, doy) < 0.06)) ev('match', 'match', 14, 18.5);
    } else if (kind === 'rite') {
      if (h01('rite', seed, id, year, doy) < 0.55) { const t = 7 + h01('ritet', seed, id, year, doy) * 9; ev('rite', 'last rites', t, t + 2.5); }
    } else if (kind === 'rush') {      // a queue, a camp, visiting hours: not on a holiday (visits and the hostel keep theirs)
      const dom = doy - MONTH0[MONTH0.findLastIndex(m => m <= doy)] + 1;
      const off = type === 'court and sub-jail' && vacationOn('court', year, doy);   // the courts' vacations shut the court part
      for (const [name, t0, t1, when] of off ? [] : RUSH[type] || []) if (when(wd, dom, doy) && (!holiday || /visit/.test(name))) ev('rush', name, t0, t1);
    } else if (kind === 'fire alarm') {   // rare: about one a facility every 16 months, in working hours; the fire station drills on Saturdays
      if (type === 'fire station') { if (wd === 5) ev('fire alarm', 'drill', 7, 8); if (h01('call', seed, id, year, doy) < 0.12) { const t = 8 + h01('callt', seed, id, year, doy) * 14; ev('fire alarm', 'callout', t, t + 1.5); } }
      else if (h01('fire', seed, id, year, doy) < 1 / 500) { const t = 10.5 + h01('firet', seed, id, year, doy) * 6; ev('fire alarm', 'fire alarm', t, t + 0.42); }
    }
  }
  if (o.force) ev(o.force.kind, o.force.name || o.force.kind, o.force.t0, o.force.t1);
  return out;
}

// the next event of a kind at a facility from simMin on (searching up to `days` ahead): { ...event, simMin, year, doy }
export function nextEvent(f, simMin, kind, o = {}) {
  const c = clockOf(simMin), days = o.days ?? 800;
  for (let k = 0; k < days; k++) {
    const d = Math.floor(simMin / DAYMIN) + k, year = Y0 + Math.floor(d / YEAR), doy = d % YEAR;
    for (const e of eventsOn(f, year, doy, o)) if ((!kind || e.kind === kind) && (k > 0 || e.t1 > c.hour))
      return { ...e, year, doy, simMin: d * DAYMIN + Math.round(Math.max(e.t0, k ? 0 : c.hour) * 60) };
  }
  return null;
}
