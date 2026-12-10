// 35 physics round 2 (Life, Society, Persistence, Interaction, links): what a knock leaves on the street, checked in node
// (no browser, no game) on the real town (marks.js).
//   sweep    pieces and a knocked bin stay till the ward's sweeper comes: next day in a fully funded ward, later as
//            its funding falls (council.js fundedShare), never past SWEEP.most; a two-wheeler's owner stands it up next day
//   scuff    a crash marks the road; it wears off in SCUFF_DAYS
//   heap     one knock is one heap: frames of the same scrape add nothing
//   walk     fresh pieces (today, yesterday) are spots walkers keep off; older ones are not
//   save     the marks, the wary roads and what is owed come back the same from the save
//   stall    a ride into a market stall spills it: the nearest vendor's household loses half a day's takings, paid
//            from your purse; what you can't pay they hold, and say it's for the stall (talk.js)
//   frame    every point goes in as the game's (world) and is kept in the plan's frame (contact.js planAt)
//   node tests/physics-marks.mjs [seed]     exit 1 on any failure
const ctx = new Proxy({}, { get: (t, k) => typeof k === 'string' && /^[a-z]/.test(k) ? (t[k] ??= function () { return { addColorStop() {}, width: 10, data: new Uint8ClampedArray(4) }; }) : undefined });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
globalThis.location = { search: '' };
const { makeTownPlan } = await import('../src/world/townplan.js');
const { FOUNDED, BOOTHS } = await import('../src/world/founded.js');
const { toSeed } = await import('../src/world/seed.js');
const { makeTown, isHere, ageOf } = await import('../src/social/town.js');
const { gameOnPlan } = await import('../src/open/agents/game.js');
const MK = await import('../src/open/marks.js');
const CO = await import('../src/open/contact.js');
const TK = await import('../src/social/talk.js');
const seed = process.argv[2] || 'n1m21n', world = toSeed(seed), P = makeTownPlan(world, { founded: FOUNDED[world >>> 0] }); P.booths = BOOTHS[world >>> 0] || [];
const T = makeTown({ seed });
if (!gameOnPlan(T, P, world)) { console.log('no households file'); process.exit(1); }
const fails = [], fail = (k, ok) => { if (!ok) fails.push(k); };
const DZ = -930; T._dz = DZ;
const W = (x, z) => ({ x, z: z + DZ });                       // a plan point as the game hands it in
// sweep
const ward = 1; T._plan.funded ||= new Map();
const days = [1, 0.6, 0.3, 0.1, 0].map(f => { T._plan.funded.set(ward, f); return MK.sweepDays(T, ward); });
T._plan.funded.delete(ward);
console.log(`sweep    funded 1 / 0.6 / 0.3 / 0.1 / 0: the sweeper comes after ${days.join(' / ')} days (most ${MK.SWEEP.most})`);
fail('sweep: later as funding falls, never past most', days[0] === MK.SWEEP.days && days.every((d, i) => !i || d >= days[i - 1]) && days.at(-1) === MK.SWEEP.most && days[2] > days[0]);
const E = T._plan.E, [, H0] = [...E.H].find(([, H]) => H.lot), lot = H0.lot, wd = P.wardOf(lot.x, lot.z);
T._plan.funded.set(wd, 0.3); const sd = MK.sweepDays(T, wd);
MK.laidDown(T, { id: 'c:bin0', type: 'bin', at: W(lot.x, lot.z), day: 10 });
MK.laidDown(T, { id: 'c:two1', type: 'two', at: W(lot.x + 3, lot.z), day: 10 });
const d1 = MK.struck(T, { at: W(lot.x + 10, lot.z), band: 'hit', day: 10, seed: 3 });
const day = d => { const S = MK.onStreet(T, d); return `${S.down.map(m => m.type).join('+') || '-'} / ${S.debris.length} heaps / ${S.scuffs.length} scuffs`; };
const seen = [10, 11, 10 + sd - 1, 10 + sd].map(d => [d, day(d)]);
console.log(`         ward ${wd} at 0.3 funded (sweep ${sd} days): ${seen.map(([d, s]) => `day ${d}: ${s}`).join('; ')}`);
fail('sweep: a two-wheeler is up next day, a bin and pieces wait for the sweeper', seen[0][1].startsWith('bin+two / 1') && seen[1][1].startsWith('bin / 1') && seen[2][1].startsWith('bin / 1') && seen[3][1].startsWith('- / 0'));
fail('frame: kept in the plan frame', Math.abs(d1.z - lot.z) < 1e-9 && d1.ward === wd);
T._plan.funded.delete(wd);
// scuff, heap
MK.struck(T, { at: W(lot.x + 20, lot.z), band: 'crash', day: 20, seed: 5 });
const again = MK.struck(T, { at: W(lot.x + 20.3, lot.z), band: 'hit', day: 20, seed: 6 });
const h20 = MK.onStreet(T, 20).debris.length;
const sc = [20, 20 + MK.SCUFF_DAYS - 1, 20 + MK.SCUFF_DAYS].map(d => MK.onStreet(T, d).scuffs.length);
console.log(`scuff    a crash on day 20: heaps that day ${h20} (a second blow there adds none); scuffs on days 20 / ${19 + MK.SCUFF_DAYS} / ${20 + MK.SCUFF_DAYS}: ${sc.join(' / ')}`);
fail('heap: one knock one heap', h20 === 1 && again.band === 'crash');
fail('scuff: wears off in SCUFF_DAYS', sc[0] === 1 && sc[1] === 1 && sc[2] === 0);
// walk
MK.struck(T, { at: W(lot.x + 30, lot.z), band: 'crash', day: 100, seed: 9 });
const f = [100, 101, 102].map(d => MK.freshSpots(T, d).length);
console.log(`walk     a crash on day 100: spots walkers keep off on days 100 / 101 / 102: ${f.join(' / ')} (r ${MK.DEBRIS.r.crash} m)`);
fail('walk: fresh only', f[0] === 1 && f[1] === 1 && f[2] === 0);
// save
MK.laidDown(T, { id: 'c:bin3', type: 'bin', at: W(lot.x, lot.z + 4), ry: 0.7, dx: 0.6, dz: 0.8, day: 100 });
CO.knocked(T, 'crash', 100, { at: W(lot.x + 30, lot.z) });
const J = JSON.parse(JSON.stringify(MK.saveOf(T)));
const T2 = makeTown({ seed }); gameOnPlan(T2, P, world); T2._dz = DZ;
MK.restore(T2, J);
const a = JSON.stringify(MK.onStreet(T, 100)), b = JSON.stringify(MK.onStreet(T2, 100));
const w1 = [...CO.waryRoads(T, 101)].sort().join(), w2 = [...CO.waryRoads(T2, 101)].sort().join();
console.log(`save     ${J.down.length} lying, ${J.debris.length} heaps, ${J.scuffs.length} scuffs, ${J.roads.length} days of wary roads saved; back the same: street ${a === b}, wary roads [${w2}] ${w1 === w2}`);
fail('save: round trip', a === b && w1 === w2 && w1.length > 0);
// stall
const vend = [...E.H].filter(([id, H]) => H.lot && [...(T.hh.get(id)?.members || [])].some(i => T.people[i]?.occ === 'vendor'));
const [vid, VH] = vend[0] || [], vh = T.hh.get(vid), m0 = vh?.money || 0;
let purse = 3;
const r = vh && MK.spilled(T, { at: W(VH.lot.x + 1, VH.lot.z), band: 'crash', day: 120, id: 's0', seed: 4, pay: n => { const k = Math.min(n, purse); purse -= k; return k; } });
const twice = MK.spilled(T, { at: W(VH.lot.x + 1, VH.lot.z), band: 'crash', day: 120, id: 's0' });
const bump = MK.spilled(T, { at: W(VH.lot.x + 1, VH.lot.z), band: 'bump', day: 121, id: 's0' });
const who = vh && [...vh.members].map(i => T.people[i]).find(p => p && isHere(p) && ageOf(T, p) >= 12), said = who ? TK.talkOf(T, who, 120, 11)?.line || '' : '';
console.log(`stall    ${vend.length} households sell; a crash into the stall by lot ${vid}: hh ${r?.hh}, bill ${r?.bill} (half a day's takings), paid ${r?.paid}, short ${r?.short}; purse ${m0} -> ${vh?.money}; owed ${CO.owedTo(T, vid)}; they say: "${said}"; again that day: ${twice ? 'spills' : 'nothing'}; a bump: ${bump ? 'spills' : 'nothing'}`);
fail('stall: the vendor is paid, the rest held', r && r.hh === vid && r.bill > 3 && r.paid === 3 && r.short === r.bill - 3 && vh.money === m0 + 3 && CO.owedTo(T, vid) === r.short && !twice && !bump);
fail('stall: goods lie on the road', MK.onStreet(T, 120).debris.some(d => d.stall === 's0' && d.mat === 'produce'));
fail('stall: they say so', /stall/.test(said));
console.log(fails.length ? `FAIL ${fails.length}:\n  ` + fails.join('\n  ') : 'PASS physics marks: the street keeps what a knock leaves till it is swept, and the save keeps it');
process.exit(fails.length ? 1 : 0);
