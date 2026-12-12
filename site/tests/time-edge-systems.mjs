const ctx = new Proxy({}, { get: (t, k) => typeof k === 'string' && /^[a-z]/.test(k) ? (t[k] ??= function () { return { addColorStop() {}, width: 10, data: new Uint8ClampedArray(4) }; }) : undefined });
// Time, life and edge cases of the town systems, 2026-12-12. society / municipal / space / shared / mind each answer:
//   time   do they change with the day (season, weather, weekday)?       life   do the people they cover have a day, and meet?
//   edge   does a bad input (nobody, a child, the dead, no clinic) give a safe answer, not a throw?
//   node tests/time-edge-systems.mjs   exit 1 on any failure
const { makeTownPlan } = await import('../src/world/townplan.js');
const { FOUNDED, BOOTHS } = await import('../src/world/founded.js');
const { toSeed } = await import('../src/world/seed.js');
const { makeTown, isHere, ageOf } = await import('../src/social/town.js');
const { gameOnPlan } = await import('../src/open/agents/game.js');
const D = await import('../src/social/day.js');
const R = await import('../src/open/agents/reach.js');
const ME = await import('../src/open/agents/meet.js');
const CN = await import('../src/open/agents/council.js');
const TO = await import('../src/open/agents/together.js');
const CL = await import('../src/open/agents/clinic.js');
const { ties } = await import('../src/social/graph.js');
const seed = 'n1m21n', world = toSeed(seed), P = makeTownPlan(world, { founded: FOUNDED[world >>> 0] }); P.booths = BOOTHS[world >>> 0] || [];
const T = makeTown({ seed }); if (!gameOnPlan(T, P, world)) { console.log('no households file'); process.exit(1); }
TO.townRest(T); CL.townSick(T); T._ties = { year: T.year, G: ties(T) };
const fails = [], chk = (k, ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${k.padEnd(18)} ${what}`); if (!ok) fails.push(k); };
const here = T.people.filter(p => isHere(p)), adults = here.filter(p => ageOf(T, p) >= 18), days = [20, 80, 140, 200, 260, 320];
const clinic = R.placesNow(T, 'clinic')[0], home = p => T._plan.E.H.get(p.hh)?.lot;

// time
const many = Array.from({ length: 60 }, (_, i) => i * 6), office = many.map(d => CN.officeOpen(T, d));
chk('time municipal', office.some(x => x) && office.some(x => !x) || CN.officeFunded(T) === 1, `council office open on ${office.filter(x => x).length} of ${many.length} sampled days at ${Math.round(100 * CN.officeFunded(T))}% funded`);
const pw = adults.filter(p => home(p)).slice(0, 60), wh = d => pw.map(p => R.walkHoursOn(T, p, home(p), clinic, d)).reduce((a, b) => a + (b || 0), 0).toFixed(3);
chk('time space', new Set(days.map(wh)).size > 1, `total walk hours to the clinic take ${new Set(days.map(wh)).size} values over ${days.length} days`);
const plan = d => pw.map(p => D.dayOf(T, p, d).map(c => c.act).join('|')).join(';');
chk('time mind', new Set(days.map(plan)).size > 1 && plan(21) !== plan(22), `day plans differ across days (${new Set(days.map(plan)).size} of ${days.length}) and from one day to the next`);
// life
const withDay = pw.filter(p => D.dayOf(T, p, 120).length > 0).length;
chk('life mind', withDay === pw.length, `${withDay} of ${pw.length} adults have a day with at least one thing in it`);
let met = 0; for (const p of adults) for (const d of [30, 90, 150, 210, 270]) if (TO.metOn(T, p.id, d)) met++;
chk('life shared', met > 0, `${met} meetings with a friend among ${adults.length} adults on 5 sampled days`);
chk('life society', here.length > 100 && new Set(here.map(p => p.hh)).size > 20, `${here.length} people in ${new Set(here.map(p => p.hh)).size} households`);
// edge
const kid = here.find(p => ageOf(T, p) < 5), gone = T.people.find(p => !isHere(p));
const safe = f => { try { f(); return true; } catch (e) { console.log('   threw:', e.message); return false; } };
chk('edge mind', safe(() => { if (kid) D.dayOf(T, kid, 120); if (gone) D.dayOf(T, gone, 120); }), `a ${kid ? 'small child' : 'no child'} and ${gone ? 'someone gone' : 'nobody gone'} give a day without a throw`);
chk('edge space', safe(() => { R.walkHoursOn(T, adults[0], null, clinic, 100); R.walkHoursOn(T, adults[0], home(adults[0]), null, 100); }), 'no home or no clinic gives a safe answer');
chk('edge shared', safe(() => { if (gone) ME.visitOn(T, gone, 121); if (kid) ME.visitOn(T, kid, 121); }), 'a visit for someone gone or small does not throw');
chk('edge municipal', safe(() => { CN.asksOn(T, -1); CN.asksOn(T, 4000); }), 'a day before or long after the town does not throw');
console.log(fails.length ? `FAIL ${fails.join(', ')}` : 'PASS');
process.exit(fails.length ? 1 : 0);
