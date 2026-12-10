// 35 A, links batch 2, 2026-12-10. Each new link between systems does something measurable on the plan town:
//   body -> animals   clinic.js bites: bites follow the ward's dogs (~0.7 a dog a year); each bitten goes for the doses
//   space -> mind     reach.js marketOf: a shopper goes to the grocer they know (known.js), not always the nearest
//   society -> media  day.js: a reader reads the paper at home after it comes
//   mind -> buildings temper.js crowdSeen: a household over three to a room (rooms from its flat's area) says so
//   money -> nature   purse.js rainedOff: a labourer loses a heavy-rain day's pay, and stays home that day (day.js)
//   node tests/links-a.mjs [seed]     exit 1 on any failure
const ctx = new Proxy({}, { get: (t, k) => typeof k === 'string' && /^[a-z]/.test(k) ? (t[k] ??= function () { return { addColorStop() {}, width: 10, data: new Uint8ClampedArray(4) }; }) : undefined });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
globalThis.location = { search: '' };
const { makeTownPlan } = await import('../src/world/townplan.js');
const { FOUNDED, BOOTHS } = await import('../src/world/founded.js');
const { toSeed } = await import('../src/world/seed.js');
const { makeTown, isHere, ageOf, householdOf } = await import('../src/social/town.js');
const { gameOnPlan } = await import('../src/open/agents/game.js');
const CL = await import('../src/open/agents/clinic.js');
const D = await import('../src/social/day.js');
const R = await import('../src/open/agents/reach.js');
const PU = await import('../src/open/agents/purse.js');
const TE = await import('../src/open/agents/temper.js');
const TO = await import('../src/open/agents/together.js');
const { rainOn } = await import('../src/world/sky.js');
const seed = process.argv[2] || 'n1m21n', world = toSeed(seed), P = makeTownPlan(world, { founded: FOUNDED[world >>> 0] }); P.booths = BOOTHS[world >>> 0] || [];
const T = makeTown({ seed });
if (!gameOnPlan(T, P, world)) { console.log('no households file'); process.exit(1); }
const fails = [];
TO.townRest(T);
const hs = [...T.hh.values()].filter(h => [...h.members].some(i => isHere(T.people[i])));
const ST = await import('../src/open/agents/strays.js');
const K = await import('../src/open/agents/known.js');
const { PAPER } = await import('../src/open/agents/paper.js');
// bites: the count against 0.7 a dog a year over each ward's share of people here, and the doses kept
const B = CL.bites(T), dogs = new Map(), pop = new Map(), here = new Map();
for (const d of ST.strays(T)) dogs.set(d.ward, (dogs.get(d.ward) || 0) + 1);
for (const L of P.lots) if (L.era <= T.year && L.people > 0) pop.set(L.ward, (pop.get(L.ward) || 0) + L.people);
for (const p of T.people) { if (!isHere(p)) continue; const w = T._plan.E.H.get(p.hh)?.lot?.ward; if (w != null) here.set(w, (here.get(w) || 0) + 1); }
let want = 0; for (const [w, n] of here) want += n * CL.BITE.perDog * (dogs.get(w) || 0) / (pop.get(w) || Infinity);
let went = 0, doses = 0;
for (const [id, d0] of B) for (const k of CL.BITE.doses) { const d = d0 + k; if (d >= 365) continue; doses++;
  const p = T.people[id]; if (D.dayOf(T, p, d).some(s => s.act === 'to the clinic')) went++; }
console.log(`bites    ${B.size} bitten this year (expected ${want.toFixed(1)} from the dogs); ${went} of ${doses} dose days a trip to the clinic (the rest fall off its sitting days)`);
if (!B.size || Math.abs(B.size - want) > 3 * Math.sqrt(want) + 1 || !went) fails.push('bites');
// market: the shop a household's shopper goes to is the one they know
let n = 0, notNear = 0, match = 0;
for (const h of hs) { const p = [...h.members].map(i => T.people[i]).find(q => isHere(q) && ageOf(T, q) >= 15); if (!p) continue; const home = R.homeOf(T, p); if (!home) continue;
  const m = R.marketOf(T, home, p), k = K.placeOf(T, 'grocer', p)?.place, nr = R.nearestPlace(T, 'grocer', home); if (!m) continue; n++;
  if (m === k) match++; if (nr && m !== nr) notNear++; }
console.log(`market   ${n} shoppers: ${match} go to the grocer they know, ${notNear} of them not the nearest on the map`);
if (!n || match !== n || !notNear) fails.push('market');
// paper: readers have a reading spell at home after the round
let readers = 0, reading = 0, early = 0; const day = 100;
for (const p of T.people) { if (!isHere(p) || ageOf(T, p) < 15 || !TO.paperOn(T, p.id, day)) continue; readers++;
  const s = D.dayOf(T, p, day).find(q => q.act === 'reading the paper'); if (s) { reading++; if (s.t0 < PAPER.round - 1e-9 || s.t1 - s.t0 > PAPER.read + 1e-9) early++; } }
console.log(`paper    ${readers} readers on day ${day}; ${reading} read it at home, ${early} outside the round or past ${PAPER.read} h`);
if (!readers || reading < readers * 0.8 || early) fails.push('paper');
// rained off: heavy-rain days, a labourer's pay with and without them, and their day on one of them
const lab = T.people.filter(p => isHere(p) && p.occ === 'labourer' && p.inc > 0);
const heavy = []; for (let d = 0; d < 365; d++) if (rainOn(T.seed, T.year, d) >= PU.RAINED.wet) heavy.push(d);
let home = 0, out = 0;
for (const p of lab) { const d = heavy.find(d => D.dayOf(T, p, d) && !TO.restsOn(T, p.id, d)); if (d == null) continue;
  if (D.dayOf(T, p, d).some(s => s.act === 'to work')) out++; else home++; }
const h0 = lab.length && (() => { const p = lab[0], h = householdOf(T, p); const a = PU.purse(T, h).have, w = PU.RAINED.wet; PU.RAINED.wet = 2; delete T._rained; const b = PU.purse(T, h).have; PU.RAINED.wet = w; delete T._rained; return [a, b]; })();
console.log(`rained   ${heavy.length} heavy-rain days; ${lab.length} labourers; on such a day ${home} stay home, ${out} go to work; one household's year ${h0 ? Math.round(h0[0]) + ' against ' + Math.round(h0[1]) + ' without it' : '-'}`);
if (!heavy.length || !lab.length || out || !home || !(h0[0] < h0[1])) fails.push('rained');
// crowding: households over ROOMS.over to a room, by era, and their line
const TM = await import('../src/open/agents/temper.js');
const byBand = new Map(); let packed = 0, said = 0, wrongC = 0, eg = null;
for (const h of hs) { const ms = [...h.members].map(i => T.people[i]).filter(isHere); const r = TM.roomsOf(T, h); if (!r || !ms.length) continue;
  const n = [...h.members].filter(i => T.people[i] && T.people[i].died == null && T.people[i].left == null).length, over = n / r > TM.ROOMS.over;
  const band = T._plan.E.H.get(h.id).lot.band, e = byBand.get(band) || [0, 0]; e[0]++; if (over) e[1]++; byBand.set(band, e);
  const line = TM.crowdSeen(T, ms[0]); if (over) { packed++; if (line) { said++; eg = eg || line; } } else if (line) wrongC++; }
console.log(`crowd    ${packed} households over ${TM.ROOMS.over} to a room, ${said} say so (e.g. "${eg}"), ${wrongC} wrongly; by era ` + [...byBand].sort((a, b) => a[0] - b[0]).map(([b, [n, o]]) => `${b}:${o}/${n}`).join(' '));
const core = byBand.get(0), late = [...byBand].filter(([b]) => b >= 3).reduce((a, [, [n, o]]) => [a[0] + n, a[1] + o], [0, 0]);
if (!packed || said !== packed || wrongC || !(core && late[0] && core[1] / core[0] > late[1] / late[0])) fails.push('crowd');
console.log(fails.length ? 'FAIL ' + fails.join(', ') : 'PASS'); process.exit(fails.length ? 1 : 0);
