// S4 hours, states, events (research/open-world/19-building-programme.md sections 5 and 8): node tests/hours.mjs
//   H1 tables    every one of the 75 types at 03:00, 10:00 and 19:00 on a Tuesday in July 2026 (day 190), open or
//                shut as section 8's tables say (written out by hand below, not read from hours.js)
//   H2 lights    open and roofed -> on; shut by day -> off; shut after dark -> watch where a watchman is kept, else off
//   H3 events    for every type, jump the clock to the next event of each kind it hosts: the event is on, and the
//                building is in the state the event asks (show night: the hall open; fire alarm: everyone out ...)
//   H4 eras      the rules that change from 1966 to today (bank hours and the ATM, the grocer's afternoon shutter, two
//                school shifts in the old bands, the PCO booth, government Saturdays, the cinema's noon show)
//   H5 calendar  Sundays, public holidays, festivals, closing time, monsoon
//   H6 speed     a full stateAt sweep of every type every 15 minutes for a week
import { stateAt, hoursFor, simMinOf, nextEvent, TYPES, nextChange } from '../src/world/hours.js';
import { eventKindsOf, marketDayOf, festivalsOf } from '../src/world/events.js';

let fails = 0, checks = 0;
const ok = (c, msg) => { checks++; if (!c) { fails++; console.log('  FAIL', msg); } };
const at = (f, y, d, h, o) => stateAt(f, simMinOf(y, d, h), o);
const D = 190, Y = 2026;                         // Tuesday 9 July 2026 (econ calendar: day % 7 = 1)

// ---- H1: the tables, by hand. [03, 10, 19]: 1 open to the public, 0 shut; null: decided by an event (checked in H3)
const weekly = D % 7 === marketDayOf() ? [0, 1, 1] : [0, 0, 0];
const TABLE = {
  // kit A
  library: [0, 1, 1], 'ward reading room': [0, 1, 1], 'coaching centre': [0, 1, 1], dispensary: [0, 1, 1], 'health centre': [1, 1, 1],
  'nursing home': [1, 1, 1], hospital: [1, 1, 1], clinic: [0, 1, 1], 'vet clinic': [0, 1, 0], 'police outpost': [1, 1, 1],
  'police station': [1, 1, 1], 'court and sub-jail': [0, 0, 0], 'municipal council': [0, 1, 0], 'district office': [0, 1, 0],
  'utility offices': [0, 1, 0], 'post office': [0, 1, 0], bank: [1, 1, 1], 'co-op society': [0, 1, 0], offices: [0, 1, 0],
  'office block': [0, 1, 1], 'telephone exchange': [0, 1, 0], 'old age home': [0, 1, 0], orphanage: [0, 1, 0], "women's hostel": [0, 1, 1],
  // kit B
  childcare: [0, 1, 0], nursery: [0, 1, 0], 'primary school': [0, 1, 0], 'secondary school': [0, 1, 0], college: [0, 1, 0], ITI: [0, 1, 0],
  // kit C
  'community hall': [0, 1, null], cinema: [0, 0, 1], 'pool, gym and indoor hall': [0, 1, 1],
  // kit D
  'fire station': [1, 1, 1], 'bus depot': [1, 1, 1], 'tram depot': [1, 1, 1], 'goods yard': [0, 1, 1], 'wholesale market and cold storage': [0, 1, 0],
  slaughterhouse: [0, 0, 0], 'fish landing': [0, 0, 0], 'water works': [1, 1, 1], 'sewage pumping station': [1, 1, 1],
  'sewage treatment plant': [1, 1, 1], substation: [1, 1, 1], 'dump and recycling yard': [0, 1, 0], 'industrial estate': [0, 1, 1],
  'petrol pump': [0, 1, 1], 'bus stand': [0, 1, 1], 'interstate bus stand': [1, 1, 1], 'railway station': [1, 1, 1], 'jetty and boatyard': [0, 1, 0],
  // kit E
  'weekly market': weekly, 'covered market': [0, 1, 1], grocer: [0, 1, 1], chemist: [0, 1, 1], hotel: [1, 1, 1],
  // kit F
  'hill shrine': [0, 1, 1], 'place of worship': [0, 1, 1], 'cremation ground': [0, 1, 1], cemetery: [0, 1, 0], 'laundry yard': [0, 1, 0],
  // kit G
  'tot lot': [0, 1, 1], 'ward park': [0, 0, 1], 'playing field': [0, 1, 1], stadium: [0, 0, 0], common: [1, 1, 1], 'botanical garden': [0, 1, 0],
  parking: [0, 1, 1], 'taxi stand': [0, 1, 1], 'public toilet': [0, 1, 1], 'hill water tank': [1, 1, 1], 'ward water tank': [1, 1, 1],
  'waste collection point': [1, 1, 1], 'game room': [0, 0, 1],
  // the town hall: office 10-17:45, the music school 16-20 on weekdays
  'town hall': [0, 1, 1],
};
console.log(`H1 tables: ${TYPES.length} types`);
ok(TYPES.length === 75 && Object.keys(TABLE).length === 75, `75 types (hours ${TYPES.length}, table ${Object.keys(TABLE).length})`);
for (const t of Object.keys(TABLE)) ok(TYPES.includes(t), `hours.js has "${t}"`);
const rows = [];
for (const t of TYPES) {
  const exp = TABLE[t], got = [3, 10, 19].map(h => at(t, Y, D, h));
  got.forEach((s, k) => exp?.[k] != null && ok(s.open === !!exp[k], `${t} at ${[3, 10, 19][k]}:00 open ${s.open}, table says ${!!exp[k]} (${s.why})`));
  rows.push(`  ${t.padEnd(26)} ${got.map(s => (s.open ? 'open ' : 'shut ') + s.lights.padEnd(5)).join('  ')}`);
}
// ---- H2: lights
console.log('H2 lights');
for (const t of TYPES) { const H = hoursFor(t);
  for (const h of [3, 10, 13, 19, 22]) { const s = at(t, Y, D, h), why = `${t} at ${h}:00: open ${s.open}, lights ${s.lights}`;
    if (s.open && H.roofed) ok(s.lights === 'on', why);
    if (!s.open && !s.dark) ok(s.lights === 'off', why);
    if (!s.open && s.dark) ok(s.lights === (H.watch ? 'watch' : 'off'), why);
    if (s.open && !H.roofed && !s.dark) ok(s.lights === 'off', why);
  } }
ok(at('town hall', Y, D, 3).lights === 'watch', 'the town hall at 03:00: the watchman\'s lamp');
ok(at('grocer', Y, D, 3).lights === 'off', 'a grocer at 03:00: shutter down, dark');
ok(at('hospital', Y, D, 3).lights === 'on', 'the hospital at 03:00: lit');
ok(at('ward park', Y, D, 20.5).lights === 'on', 'a ward park at 20:30: its lamps on');
// ---- H3: events
console.log('H3 events');
const ev = [];
const want = {
  'show night': (s, t) => t !== 'town hall' || s.open && s.parts.show,
  'court session': s => s.open && s.parts.court,
  'market day': s => s.open && s.busy >= (s.wet ? 0.5 : 0.9),
  'school day': s => s.open && s.busy === 1,
  exam: s => s.open && s.busy === 1,
  festival: s => s.open,
  'wedding booking': s => s.open && s.parts.hall,
  'fire alarm': (s, t) => t === 'fire station' ? s.open : !s.open && s.lights === 'on',
  show: s => s.open, meeting: s => s.open, match: s => s.open, rite: s => s.open,
  rush: s => s.open && (s.busy === 1 || (s.wet && s.busy >= 0.5)),   // rain keeps people from open ground and the market (hours.js wet x0.6)                         // plan 21 C5: a queue is only ever in open hours
};
const from = simMinOf(Y, D, 3);
for (const t of TYPES) for (const k of eventKindsOf(t)) {
  const f = { name: t, x: 120, z: -40, band: 3 }, e = nextEvent(f, from, k, { days: k === 'fire alarm' ? 4000 : 800 });
  ok(!!e, `${t}: a ${k} within ${k === 'fire alarm' ? 4000 : 800} days`); if (!e) continue;
  const s = stateAt(f, e.simMin + 6, {}), on = s.events.some(x => x.kind === k);
  ok(on, `${t}: ${k} on at ${e.year}/${e.doy} ${e.t0}h`);
  ok(want[k](s, t), `${t}: ${k} state (open ${s.open}, lights ${s.lights}, busy ${s.busy}, parts ${JSON.stringify(s.parts)})`);
  ev.push(`${k}`);
}
console.log(`  ${ev.length} event jumps over ${TYPES.length} types; kinds: ${[...new Set(ev)].join(', ')}`);
for (const k of ['show night', 'court session', 'market day', 'school day', 'exam', 'festival', 'wedding booking', 'fire alarm']) ok(ev.includes(k), `event kind ${k} exercised`);
// the town hall on a show night at 21:00: open, show on, lit; 23:00: shut, the watchman
{ const e = nextEvent('town hall', from, 'show night'); const d = e.doy;
  const s21 = at('town hall', e.year, d, 21), s23 = at('town hall', e.year, d, 23);
  ok(s21.open && s21.parts.show && s21.lights === 'on' && s21.busy === 1, `town hall show night 21:00 ${JSON.stringify(s21)}`);
  ok(!s23.open && s23.lights === 'watch', `town hall after the show 23:00 ${s23.why} ${s23.lights}`); }
// ---- H4 eras
console.log('H4 eras');
const TUE = 190, SAT = 194, SUN = 195;
ok(!at('bank', 1975, TUE, 15).open && at('bank', 2026, TUE, 15).open, 'bank: 10-14 in 1975, 10-16 today');
ok(!at('bank', 1990, TUE, 3).open && at('bank', 2026, TUE, 3).open, 'bank: no ATM in 1990, ATM 24 h today');
ok(!at('grocer', 1980, TUE, 14).open && at('grocer', 2026, TUE, 14).open, 'grocer: afternoon shutter in 1980, open through today');
ok(at({ name: 'primary school', band: 1 }, 2026, TUE, 15).open && !at({ name: 'primary school', band: 5 }, 2026, TUE, 15).open, 'primary school: two shifts in an old band');
ok(at('telephone exchange', 1995, TUE, 21).open && !at('telephone exchange', 2026, TUE, 21).open, 'telephone exchange: PCO booth 1986-2012');
ok(at('district office', 1980, SAT, 11).open && !at('district office', 2026, SAT, 11).open, 'government Saturday: worked in 1980, off today');
{ const sat1 = [1, 2, 3, 4, 5, 6, 7].map(k => 181 + k).find(d => d % 7 === 5), sat2 = sat1 + 7;   // July 2000's 1st and 2nd Saturdays
  ok(at('district office', 2000, sat1, 11).open && !at('district office', 2000, sat2, 11).open, `2000: 1st Saturday worked (${sat1}), 2nd off (${sat2})`); }
ok(!at('cinema', 1975, TUE, 12.5).open && at('cinema', 2026, TUE, 12.5).open, 'cinema: no noon show in 1975');
ok(!at('office block', 1980, TUE, 19).open && at('office block', 2026, TUE, 19).open, 'office block: 9:30-18:30 then 8-20');
// ---- H5 calendar
console.log('H5 calendar');
ok(!at('district office', Y, SUN, 11).open && at('grocer', Y, SUN, 11).open, 'Sunday: offices shut, the grocer open');
ok(!at('library', Y, 189, 11).open && at('library', Y, 190, 11).open, 'library: shut on Monday');
ok(at({ name: 'place of worship', faith: 'weekly' }, Y, SUN, 11).open && !at({ name: 'place of worship', faith: 'weekly' }, Y, TUE, 11).open, 'weekly: Sunday morning');
ok(at({ name: 'place of worship', faith: 'daylong' }, Y, TUE, 14).open && !at({ name: 'place of worship' }, Y, TUE, 14).open, 'daylong open through the afternoon, dawn shut');
ok(!at('district office', Y, 226, 11).open && at('district office', Y, 227, 11).open, 'founding day: offices shut');
{ const g = festivalsOf(Y).find(f => f.name === 'harvest fair'); ok(at('place of worship', Y, g.d0 + 3, 22).open && !at('place of worship', Y, TUE, 22).open, 'harvest fair: places of worship open till 23'); }
ok(!at('primary school', Y, 130, 10).open, 'primary school: summer vacation in May');
ok(at('library', Y, D, 19.8).closing && !at('library', Y, D, 19).closing, 'library: last call at 19:45');
ok(at('tot lot', Y, D, 12).wet && !at('tot lot', Y, 20, 12).wet, 'monsoon wet in July, dry in January');
ok(!at('cremation ground', Y, 355, 18.75).open && at('cremation ground', Y, D, 18.75).open, 'dawn to dusk: shut at 18:45 in December, open in July');
ok(nextChange('library', simMinOf(Y, D, 10)) === 600, `library at 10:00 shuts in 10 h (${nextChange('library', simMinOf(Y, D, 10))} min)`);
// ---- H6 speed
{ const t0 = performance.now(); let n = 0;
  for (const t of TYPES) for (let m = 0; m < 7 * 1440; m += 15) { stateAt(t, simMinOf(Y, D, 0) + m); n++; }
  const ms = performance.now() - t0; console.log(`H6 speed: ${n} states in ${ms.toFixed(0)} ms (${(ms / n * 1000).toFixed(1)} us each)`);
  ok(ms / n < 0.2, 'under 0.2 ms a state'); }

console.log('the day, Tuesday 9 July 2026 (03:00 / 10:00 / 19:00):'); console.log(rows.join('\n'));
console.log(`${checks - fails}/${checks} checks pass${fails ? `, ${fails} FAIL` : ''}`);
process.exit(fails ? 1 : 0);
