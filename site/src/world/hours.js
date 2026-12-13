// S4 hours and states (research/open-world/19-building-programme.md section 5; the hours are section 8's tables).
// Pure data and functions, no Three.js: the world (open/hoursfx.js), the gate and S1/S2/S5 all read these.
//
//   hoursFor(type)                      -> the type's program: { type, kind, roofed, watch, shut, spec, eras, events }
//   spansOn(facility, year, doy, o)     -> { spans: [[h0, h1]...], parts: { name: [[h0, h1]...] } } for that day
//   stateAt(facility, simMin, o)        -> { open, busy, event, lights, parts, closing, wet, dark, why }
//       open     the public can come in (any public part open, or an event that opens it); a fire alarm empties it
//       busy     0..1, how full against its usual peak
//       event    the event on now ({ kind, name, t0, t1 }) or null
//       lights   'on' (working lights), 'watch' (shut for the night: one lamp, a watchman) or 'off'
//       closing  true in the last 15 minutes before it shuts (the player inside at closing time is told)
//   facility: a plan facility ({ name, x, z, band }) or a type name. o: { seed, T (day.js town, for its rest days), force }
//
// The calendar is the econ calendar (social/day.js): weekday = day % 7, 0 Monday .. 6 Sunday. Eras run 1966 to today:
// an era rule applies while year <= its `to`.
import { rainOn } from './sky.js';
import { simMinOf, clockOf, festivalOn, holidayOn, vacationOn, nthSaturday, sunrise, sunset, monsoon, typeOf, idOf,
  eventsOn, eventKindsOf, schoolSpans, SCHOOL, nextEvent } from './events.js';
export { simMinOf, clockOf, nextEvent };

const MON_FRI = [0, 1, 2, 3, 4], MON_SAT = [0, 1, 2, 3, 4, 5], ALL = [0, 1, 2, 3, 4, 5, 6];
const H24 = [[0, 24]];
// kinds: how busy it gets across the day and whether it is lit inside. shut: what closing looks like
//   shutter (rolling steel shutter), doors (doors shut, grille), gate (a compound gate), none (open ground)
const P = {};
const T = (type, kind, spec, x = {}) => (P[type] = { type, kind, roofed: x.roofed ?? kind !== 'open', watch: x.watch ?? (kind !== 'open' && kind !== 'shop'),
  shut: x.shut ?? (kind === 'shop' ? 'shutter' : kind === 'open' ? 'none' : 'doors'), lamps: x.lamps ?? false, eras: x.eras || [], band: x.band || null,
  holiday: x.holiday ?? (['office', 'school', 'gov'].includes(kind) ? 'shut' : 'open'), spec, events: eventKindsOf(type) });
// spec: { days, open, sat, sun, h24, gov (Saturday rule), dawnDusk, event (open only during it), parts: { name: spec + { pub } } }
const office = (open, x = {}) => ({ days: MON_SAT, open, gov: true, ...x });

// ---- Kit A, public building
T('library', 'office', { days: [1, 2, 3, 4, 5, 6], open: [[9, 20]] });
T('ward reading room', 'office', { days: ALL, open: [[7, 11], [16, 20]] }, { watch: false, holiday: 'open' });
T('coaching centre', 'shop', { days: MON_SAT, open: [[7, 21]], sun: [[8, 12]] }, { shut: 'shutter', holiday: 'shut' });
T('dispensary', 'care', { days: MON_SAT, open: [[9, 13], [17, 20]] }, { holiday: 'shut' });
T('health centre', 'care', { h24: true, parts: { opd: { days: MON_SAT, open: [[9, 13]] }, emergency: { h24: true } } });
T('nursing home', 'care', { h24: true });
T('hospital', 'care', { h24: true, parts: { opd: { days: MON_SAT, open: [[9, 14]] }, emergency: { h24: true }, wards: { h24: true } } });
T('clinic', 'care', { days: MON_SAT, open: [[10, 13], [18, 21]], sun: [[10, 13]] }, { shut: 'shutter', watch: false });
T('vet clinic', 'care', { days: MON_SAT, open: [[9, 17]] }, { holiday: 'shut' });
T('police outpost', 'gov', { h24: true }, { holiday: 'open' });
T('police station', 'gov', { h24: true, parts: { desk: { h24: true }, lockup: { h24: true, pub: false } } }, { holiday: 'open' });
T('court and sub-jail', 'gov', { h24: true, parts: { court: { days: MON_FRI, open: [[10.5, 17]], vac: 'court', holiday: 'shut' }, jail: { h24: true, pub: false } } }, { holiday: 'open' });
T('municipal council', 'gov', { parts: { office: office([[10, 17.75]], { holiday: 'shut' }), meeting: { event: 'meeting', pad: [-0.5, 0] } } }, { holiday: 'open' });
T('district office', 'gov', office([[10, 17.75]]));
T('utility offices', 'gov', office([[10, 17]]));
T('post office', 'gov', { days: MON_SAT, open: [[9, 17]], sat: [[9, 13]] });
T('bank', 'office', { days: MON_SAT, open: [[10, 16]], sat: [[10, 13]], bank: true, parts: { hall: { days: MON_SAT, open: [[10, 16]], sat: [[10, 13]], bank: true }, atm: { h24: true } } }, {
  eras: [{ to: 1989, spec: { days: MON_SAT, open: [[10, 14]], sat: [[10, 12]] } },                                  // [lit] banking hours 10-2, Saturday 10-12
    { to: 1994, spec: { days: MON_SAT, open: [[10, 16]], sat: [[10, 13]] } }] });                                     // before the ATMs
T('co-op society', 'shop', { days: MON_SAT, open: [[9, 13], [16, 19]] }, { holiday: 'shut' });
T('offices', 'office', { days: MON_SAT, open: [[9.5, 18.5]], sat: [[9.5, 14]] });
T('office block', 'office', { days: MON_SAT, open: [[8, 20]] }, { eras: [{ to: 1994, spec: { days: MON_SAT, open: [[9.5, 18.5]] } }] });
T('telephone exchange', 'works', { h24: true, parts: { counter: { days: MON_SAT, open: [[10, 17]], gov: true, holiday: 'shut' }, pco: { days: ALL, open: [[7, 23]], from: 1986, until: 2012 }, plant: { h24: true, pub: false } } });
T('old age home', 'care', { h24: true, parts: { visits: { days: ALL, open: [[10, 18]] }, home: { h24: true, pub: false } } });
T('orphanage', 'care', { h24: true, parts: { visits: { days: ALL, open: [[10, 17]] }, home: { h24: true, pub: false } } });
T('women\'s hostel', 'care', { h24: true, parts: { visits: { days: ALL, open: [[10, 21.5]] }, rooms: { h24: true, pub: false } } });
// ---- Kit B, school (hours from events.js SCHOOL, so the school day event and the hours agree)
for (const t of ['childcare', 'nursery', 'primary school', 'secondary school', 'college', 'ITI'])
  T(t, 'school', { school: true }, { watch: !['childcare', 'nursery'].includes(t), shut: ['childcare', 'nursery'].includes(t) ? 'doors' : 'gate' });
// ---- Kit C, hall
T('community hall', 'hall', { event: 'wedding booking', parts: { desk: { days: MON_SAT, open: [[10, 13]] }, hall: { event: 'wedding booking' }, festival: { event: 'festival' } } });
T('cinema', 'hall', { days: ALL, open: [[11.5, 24]] }, { eras: [{ to: 1989, spec: { days: ALL, open: [[14.5, 24]] } }] });
T('game room', 'hall', { days: ALL, open: [[16, 23]] });
T('pool, gym and indoor hall', 'hall', { days: ALL, open: [[6, 22]] });
// ---- Kit D, shed and yard
T('fire station', 'works', { h24: true });
T('bus depot', 'works', { h24: true });
T('tram depot', 'works', { h24: true });
T('goods yard', 'works', { days: ALL, open: [[6, 22]] }, { shut: 'gate' });
T('wholesale market and cold storage', 'market', { days: ALL, open: [[5, 13]] }, { shut: 'gate', watch: true });
T('slaughterhouse', 'works', { days: ALL, open: [[4, 10]] }, { shut: 'gate' });
T('fish landing', 'market', { days: ALL, open: [[4, 10]] }, { shut: 'gate', watch: true, lamps: true });
T('water works', 'works', { h24: true });
T('sewage pumping station', 'works', { h24: true });
T('sewage treatment plant', 'works', { h24: true });
T('substation', 'works', { h24: true });
T('dump and recycling yard', 'works', { days: ALL, open: [[6, 18]] }, { shut: 'gate' });
T('industrial estate', 'works', { days: MON_SAT, open: [[8, 20]] }, { shut: 'gate' });
T('petrol pump', 'shop', { days: ALL, open: [[6, 23]] }, { lamps: true });
T('bus stand', 'transport', { days: ALL, open: [[5, 23]] }, { lamps: true });
T('interstate bus stand', 'transport', { h24: true }, { lamps: true });
T('railway station', 'transport', { h24: true }, { lamps: true });
T('jetty and boatyard', 'works', { days: ALL, open: [[6, 18]] }, { shut: 'gate' });
// ---- Kit E, market
T('weekly market', 'market', { event: 'market day' }, { roofed: false, watch: false, shut: 'none', lamps: true });
T('covered market', 'market', { days: ALL, open: [[6, 21]] }, { shut: 'gate', watch: true });
T('grocer', 'shop', { days: ALL, open: [[7, 22]] }, { eras: [{ to: 1999, spec: { days: ALL, open: [[7, 13], [16, 22]] } }] });   // the afternoon shutter of the old market
T('chemist', 'shop', { days: ALL, open: [[8, 23]] });
T('hotel', 'shop', { h24: true }, { shut: 'doors' });
// ---- Kit F, worship and rites (place of worship: by its gatherings' pattern; dawn by default)
T('hill shrine', 'worship', { days: ALL, open: [[5, 12], [16, 21]] });
T('place of worship', 'worship', { faith: true, days: ALL, open: [[5, 12], [16, 21]] });
T('cremation ground', 'open', { dawnDusk: true, days: ALL }, { roofed: false });
T('cemetery', 'open', { days: ALL, open: [[6, 18]] }, { shut: 'gate' });
T('laundry yard', 'works', { days: ALL, open: [[6, 18]] }, { roofed: false, watch: false, shut: 'none' });
// ---- Kit G, open ground
T('tot lot', 'open', { dawnDusk: true, days: ALL });
T('ward park', 'open', { days: ALL, open: [[6, 10], [16, 21]] }, { shut: 'gate', lamps: true });
T('playing field', 'open', { dawnDusk: true, days: ALL });
T('stadium', 'hall', { event: 'match' }, { roofed: false, shut: 'gate' });
T('common', 'open', { h24: true }, { lamps: true });
T('botanical garden', 'open', { days: ALL, open: [[7, 18]] }, { shut: 'gate', watch: true });
T('parking', 'open', { days: ALL, open: [[7, 23]] }, { lamps: true });
T('taxi stand', 'transport', { days: ALL, open: [[5, 24]] }, { roofed: false, watch: false, shut: 'none', lamps: true });
T('public toilet', 'works', { days: ALL, open: [[5, 23]] }, { watch: false, lamps: true });
T('hill water tank', 'open', { h24: true });
T('ward water tank', 'open', { h24: true });
T('waste collection point', 'open', { h24: true });
// ---- the town hall (bespoke): office hours, the music and dance school after school, show nights; a watchman at night
T('town hall', 'hall', { parts: { office: { days: MON_SAT, open: [[10, 17.75]], gov: true, holiday: 'shut' }, school: { school: true, holiday: 'shut' }, show: { event: 'show night', pad: [-0.75, 0.5] } } });

export const TYPES = Object.keys(P);
// worship by the pattern of its gatherings [lit]: dawn to midday and the evening; through the day; mornings and evenings
// with a long weekly morning; from before dawn into the night
const FAITH = {
  dawn: { days: ALL, open: [[5, 12], [16, 21]] },
  daylong: { days: ALL, open: [[4.75, 21.5]] },
  weekly: { days: ALL, open: [[6.5, 9], [17, 19.5]], sun: [[6.5, 12.5], [17, 19.5]] },
  early: { days: ALL, open: [[4, 21]] },
};
export const faithOf = f => typeof f === 'object' && FAITH[f.faith] ? f.faith : 'dawn';

export function hoursFor(type) {
  const p = P[type]; if (!p) return null;
  return { ...p, h24: !!p.spec.h24 && !p.spec.parts || (p.spec.parts && Object.values(p.spec.parts).some(q => q.h24 && q.pub !== false)) };
}

// Saturdays of government offices by era [lit]: all worked till 1987; 2nd and 4th off from 1988; 5-day week from 2020
function govSatShut(year, doy) {
  if (year < 1988) return false;
  if (year >= 2020) return true;
  return [2, 4].includes(nthSaturday(doy));
}
// one spec's spans that day
function specSpans(s, type, ctx) {
  const { year, doy, wd, holiday, events } = ctx;
  if (s.from && year < s.from || s.until && year > s.until) return [];
  if (s.event) { const e = events.filter(e => e.kind === s.event); const [a, b] = s.pad || [0, 0]; return e.map(e => [Math.max(0, e.t0 + a), Math.min(24, e.t1 + b)]); }
  if (s.h24) return H24;
  if (s.school) return schoolSpans(type, year, doy, { band: ctx.band, holiday });
  if (s.holiday === 'shut' && holiday) return [];
  if (s.vac && vacationOn(s.vac, year, doy)) return [];
  if (s.dawnDusk) return [[Math.round(sunrise(doy) * 4) / 4, Math.round(sunset(doy) * 4) / 4]];
  let sp = s.faith ? FAITH[ctx.faith] : s;
  if (wd === 6) return sp.sun || (sp.days || ALL).includes(6) && sp.open || [];
  if (!(sp.days || ALL).includes(wd)) return [];
  if (wd === 5) {
    if (s.gov && govSatShut(year, doy)) return [];
    if (s.bank && year >= 2015 && [2, 4].includes(nthSaturday(doy))) return [];   // [lit] RBI: banks shut on the 2nd and 4th Saturday since 2015
    return sp.sat || sp.open;
  }
  return sp.open;
}
// the type's spec for this era and band
function specOf(p, year, band) {
  let s = p.spec;
  for (const e of p.eras) if (year <= e.to) { s = { ...s, ...e.spec, parts: s.parts && e.spec.parts === undefined ? null : e.spec.parts }; break; }
  return s;
}

export function spansOn(f, year, doy, o = {}) {
  const type = typeOf(f), p = P[type]; if (!p) throw new Error(`hours: unknown type "${type}"`);
  // 34 W17 (municipal -> nature): an open-air place's match or market day is rained off on a downpour day of the town's
  // one sky (sky.js); a roofed one goes on
  const off = !p.roofed && o.T && rainOn(o.T.seed, year, doy) >= RAINED_OFF;
  const events = eventsOn(f, year, doy, o).filter(e => !off || e.kind === 'fire alarm'), hol = holidayOn(year, doy, o.T);
  const ctx = { year, doy, wd: doy % 7, holiday: p.holiday === 'shut' ? hol : null, events, band: typeof f === 'object' ? f.band ?? 9 : 9, faith: faithOf(f) };
  const s = specOf(p, year, ctx.band), parts = {};
  if (s.parts) for (const [k, q] of Object.entries(s.parts)) parts[k] = specSpans({ ...q, holiday: q.holiday ?? (p.holiday === 'shut' ? 'shut' : undefined) }, type, { ...ctx, holiday: q.holiday === 'shut' || p.holiday === 'shut' ? hol : null });
  const pub = s.parts ? Object.entries(s.parts).filter(([k, q]) => q.pub !== false).flatMap(([k]) => parts[k]) : specSpans({ ...s, holiday: p.holiday }, type, ctx);
  // plan 21 C6: a rush only on a day and at an hour it is open (the library's after-school hour on its weekly shut day was one)
  const spans = merge(pub), held = events.filter(e => e.kind !== 'rush' || spans.some(([a, b]) => e.t0 >= a && e.t1 <= b));
  return { spans, parts, events: held, holiday: hol };
}
export const RAINED_OFF = 0.8;   // sky.js rain 0.8 and up: the heaviest days of the town's sky
const merge = sp => { const a = [...sp].sort((x, y) => x[0] - y[0]), out = []; for (const s of a) { const l = out.at(-1); if (l && s[0] <= l[1]) l[1] = Math.max(l[1], s[1]); else out.push([...s]); } return out; };
const inSp = (sp, h) => sp.some(([a, b]) => h >= a && h < b);

// how full it is against its usual peak, by kind and hour (0..1) [knob]
const bump = (h, c, w) => Math.exp(-(((h - c) / w) ** 2));
const SHAPE = {
  office: h => 0.25 + 0.6 * Math.max(bump(h, 11.5, 1.3), 0.8 * bump(h, 15.5, 1.2)),
  gov: h => 0.25 + 0.65 * Math.max(bump(h, 11.5, 1.4), 0.7 * bump(h, 15, 1.2)),
  shop: h => 0.25 + 0.65 * Math.max(0.7 * bump(h, 11, 1.5), bump(h, 19.5, 1.6)),
  school: () => 1,
  care: h => h < 6 || h > 22 ? 0.12 : 0.3 + 0.6 * Math.max(bump(h, 10.5, 1.5), 0.6 * bump(h, 18.5, 1.3)),
  works: h => h < 6 || h > 22 ? 0.2 : 0.5,
  worship: h => 0.25 + 0.7 * Math.max(bump(h, 6.5, 1), bump(h, 19, 1)),
  open: h => 0.1 + 0.8 * Math.max(0.7 * bump(h, 6.8, 1), bump(h, 18.5, 1.6)),
  hall: () => 0.2,
  transport: h => h < 5 ? 0.08 : 0.3 + 0.65 * Math.max(bump(h, 8.5, 1.4), bump(h, 18.5, 1.6)),
  market: h => 0.3 + 0.65 * Math.max(bump(h, 9, 1.8), 0.8 * bump(h, 18.5, 1.5)),
};
const EVENT_BUSY = { 'show night': 1, show: 0.8, 'court session': 0.8, 'market day': 0.9, 'school day': 1, exam: 1, festival: 1, 'wedding booking': 1, meeting: 0.7, match: 1, rite: 0.5, 'fire alarm': 0, rush: 1 };

export function stateAt(f, simMin, o = {}) {
  const type = typeOf(f), p = P[type]; if (!p) throw new Error(`hours: unknown type "${type}"`);
  const c = clockOf(simMin), h = c.hour, day = spansOn(f, c.year, c.doy, o);
  const dark = h < sunrise(c.doy) || h >= sunset(c.doy), wet = monsoon(c.doy), fest = festivalOn(c.year, c.doy);
  // events on now; a festival keeps the places of worship open late
  const now = day.events.filter(e => h >= e.t0 && h < e.t1), fire = now.find(e => e.kind === 'fire alarm');
  let spans = day.spans;
  if (fest && p.kind === 'worship') spans = merge([...spans, [5, 23]]);
  let open = inSp(spans, h);
  const parts = Object.fromEntries(Object.entries(day.parts).map(([k, sp]) => [k, inSp(sp, h)]));
  const event = fire || now.find(e => e.kind !== 'school day') || now[0] || null;
  let why = open ? 'open' : day.holiday && p.holiday === 'shut' ? `shut: ${day.holiday}` : 'shut';
  if (fire && type !== 'fire station') { open = false; why = 'fire alarm: everyone out'; }
  // busy
  let busy = 0;
  if (open) {
    busy = (SHAPE[p.kind] || SHAPE.office)(h);
    if (event) busy = Math.max(busy, EVENT_BUSY[event.kind] ?? 0.6);
    if (c.wd >= 5 && ['shop', 'open', 'market', 'worship'].includes(p.kind)) busy *= 1.2;
    if (fest && ['worship', 'market', 'open'].includes(p.kind)) busy *= 1.4;
    if (wet && ['open', 'market'].includes(p.kind)) busy *= 0.6;
    busy = Math.min(1, Math.max(0.02, busy));
  }
  // lights: working lights while open (inside, or after dark on lit ground); shut at night: the watchman's lamp
  const lights = fire ? 'on' : open ? (p.roofed || dark && p.lamps ? 'on' : 'off') : dark && p.watch ? 'watch' : 'off';
  const end = spans.find(([a, b]) => h >= a && h < b), closing = !!(open && end && end[1] < 24 && end[1] - h <= 0.25);
  return { open, busy: +busy.toFixed(2), event, events: now, lights, parts, closing, wet, dark, why, holiday: day.holiday };
}
// minutes until it next opens / shuts (null if never within a week)
export function nextChange(f, simMin, o = {}) {
  const s0 = stateAt(f, simMin, o).open;
  for (let m = 15; m <= 7 * 1440; m += 15) if (stateAt(f, simMin + m, o).open !== s0) return m;
  return null;
}
// minutes until a shut place next opens, looking past the week a day at a time (a stadium with no match in the rains);
// null if it does not open within `days`
export function nextOpen(f, simMin, o = {}, days = 200) {
  const k = nextChange(f, simMin, o); if (k != null || stateAt(f, simMin, o).open) return k;
  const d0 = Math.floor(simMin / 1440);
  for (let d = 7; d <= days; d++) {
    const c = clockOf((d0 + d) * 1440 + 720); if (!spansOn(f, c.year, c.doy, o).spans.length && !spansOn(f, c.year, c.doy, o).events.length) continue;
    for (let m = 0; m < 1440; m += 15) { const t = (d0 + d) * 1440 + m; if (stateAt(f, t, o).open) return t - simMin; }
  }
  return null;
}
