// 35 physics round 3 (Society, Seeds, Edge cases): running into people is booked, fined and paid into the ward; what a
// knock leaves is the same from the same seed and differs between seeds; a bad save is dropped, not half-read.
// Checked in node (no browser, no game) on real towns (open/fines.js, marks.js, council.js setFunded).
//   book     a hit seen by someone is booked, an unseen one is not, a crash always is; a brush or bump never
//   pay      the fine is the outpost's line times the band; paid oldest first, part pays leave it open; past
//            FINE.days it doubles; paid fines count with the ward's rate in its funding (council setFunded)
//   say      the struck one says it while the fine is unpaid (talk.js)
//   save     open cases come back from the save
//   seeds    the same knocks on the same seed give the same street, byte for byte; another seed's town differs (its
//            wards, its vendors, its prices), and the same knock with another seed scatters differently
//   edge     a save with the wrong shapes is dropped whole; one with a bad entry keeps the good ones
//   node tests/physics-fines.mjs     exit 1 on any failure
const ctx = new Proxy({}, { get: (t, k) => typeof k === 'string' && /^[a-z]/.test(k) ? (t[k] ??= function () { return { addColorStop() {}, width: 10, data: new Uint8ClampedArray(4) }; }) : undefined });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
globalThis.location = { search: '' };
const { makeTownPlan } = await import('../src/world/townplan.js');
const { FOUNDED, BOOTHS } = await import('../src/world/founded.js');
const { toSeed } = await import('../src/world/seed.js');
const { makeTown, isHere, ageOf } = await import('../src/social/town.js');
const { gameOnPlan } = await import('../src/open/agents/game.js');
const { setFunded } = await import('../src/open/agents/council.js');
const FI = await import('../src/open/fines.js');
const MK = await import('../src/open/marks.js');
const TK = await import('../src/social/talk.js');
const { FEES, priceLevel } = await import('../src/open/till.js');
const fails = [], fail = (k, ok) => { if (!ok) fails.push(k); };
const town = seed => { const world = toSeed(seed), P = makeTownPlan(world, { founded: FOUNDED[world >>> 0] }); P.booths = BOOTHS[world >>> 0] || []; const T = makeTown({ seed }); return gameOnPlan(T, P, world) ? [T, P] : [null, P]; };
const [T, P] = town('n1m21n'); if (!T) { console.log('no households file'); process.exit(1); }
const E = T._plan.E, H0 = [...E.H.values()].find(H => H.lot), at = { x: H0.lot.x, z: H0.lot.z }, wd = P.wardOf(at.x, at.z);
// book
const victim = T.people.find(p => isHere(p) && ageOf(T, p) >= 18);
const seenHit = FI.booked(T, { band: 'hit', day: 50, at, seen: 2, pid: victim.id });
const unseen = FI.booked(T, { band: 'hit', day: 50, at, seen: 0 }), crash = FI.booked(T, { band: 'crash', day: 51, at, seen: 0 }), bump = FI.booked(T, { band: 'bump', day: 51, at, seen: 5 });
const line = FEES['police outpost'].find(g => g.id === 'fine').price, pl = priceLevel(T);
console.log(`book     hit seen by 2: ${seenHit ? 'booked ' + seenHit.base : 'no'}; hit unseen: ${unseen ? 'booked' : 'no'}; crash unseen: ${crash ? 'booked ' + crash.base : 'no'}; bump seen: ${bump ? 'booked' : 'no'} (line ${line} x price level ${pl.toFixed(2)})`);
fail('book', seenHit && !unseen && crash && !bump && seenHit.base === Math.round(line * FI.FINE.band.hit * pl) && crash.base === Math.round(line * FI.FINE.band.crash * pl));
// say
const said = TK.talkOf(T, victim, 52, 11)?.line || '';
fail('say: the struck one says the fine is unpaid', /fine is still not paid/.test(said));
// pay
const total0 = FI.due(T, 52).reduce((s, c) => s + c.amount, 0), late = FI.due(T, 51 + FI.FINE.days + 1).find(c => c.id === crash.id).amount;
let purse = seenHit.base + 5; const p1 = FI.settle(T, 52, a => { const k = Math.min(a, purse); purse -= k; return k; });
const left = FI.due(T, 52);
console.log(`pay      owed ${total0}; past ${FI.FINE.days} days the crash's ${crash.base} is ${late}; with ${seenHit.base + 5} in hand: paid ${p1.paid}, closed [${p1.cases}], open ${left.map(c => c.amount).join(',')}; ward ${wd} took ${FI.finesFor(T, crash.ward)}`);
fail('pay: oldest first, part pays leave it open, late doubles', p1.paid === seenHit.base + 5 && p1.cases.join() === String(seenHit.id) && left.length === 1 && left[0].amount === crash.base - 5 && late === crash.base * FI.FINE.late);
fail('say: paid, they stop saying it', !/fine is still not paid/.test(TK.talkOf(T, victim, 53, 11)?.line || ''));
const C = { wards: new Map([[crash.ward, { collected: 100, owed: 100 }]]) }; T._fines.ward.set(crash.ward, 0); setFunded(T, C); const f0 = T._plan.funded.get(crash.ward);
T._fines.ward.set(crash.ward, 50); setFunded(T, C); const f1 = T._plan.funded.get(crash.ward);
console.log(`         a ward due 200 that took 100 in rate is funded ${f0}; with 50 in fines ${f1}: the sweeper comes after ${MK.sweepDays(T, crash.ward)} days`);
fail('pay: fines fund the ward', f0 === 0.5 && f1 === 0.75);
T._plan.funded.delete(crash.ward);
// save
const J = JSON.parse(JSON.stringify(FI.finesSave(T))); const T2 = town('n1m21n')[0]; FI.finesRestore(T2, J);
fail('save: open cases back', JSON.stringify(FI.due(T2, 60)) === JSON.stringify(FI.due(T, 60)) && FI.due(T2, 60).length === 1);
// seeds
const knocks = (T, dz) => { T._dz = dz; MK.struck(T, { at: { x: at.x, z: at.z + dz }, band: 'crash', day: 5, seed: 11 }); MK.laidDown(T, { id: 'k:bin1', type: 'bin', at: { x: at.x + 2, z: at.z + dz }, day: 5 }); return JSON.stringify(MK.saveOf(T)); };
const s1 = knocks(T2, -930), s2 = knocks(town('n1m21n')[0], -930);
const [Tb, Pb] = town('another'), vend = TT => [...TT._plan.E.H].filter(([id]) => [...(TT.hh.get(id)?.members || [])].some(i => TT.people[i]?.occ === 'vendor')).length;
const a1 = MK.struck(T2, { at: { x: at.x + 50, z: at.z - 930 }, band: 'crash', day: 6, seed: 11 }).bits[0], a2 = MK.struck(T2, { at: { x: at.x + 80, z: at.z - 930 }, band: 'crash', day: 6, seed: 12 }).bits[0];
console.log(`seeds    same seed, same knocks: same save ${s1 === s2}; seed 'another': ${Pb.wards?.length ?? '?'} wards vs ${P.wards?.length ?? '?'}, ${Tb ? vend(Tb) : '?'} vendor homes vs ${vend(T)}, price level ${Tb ? priceLevel(Tb).toFixed(2) : '?'} vs ${pl.toFixed(2)}; another knock seed scatters elsewhere: ${a1[0] - at.x - 50 !== a2[0] - at.x - 80}`);
fail('seeds: same in, same out', s1 === s2);
const rd = PP => JSON.stringify((PP.roads || []).map(r => r.pts?.length + ":" + (r.pts?.at(-1) || []).map(v => Math.round(v))));
console.log(`         seed 'another' plan: ${Pb.roads?.length} roads vs ${P.roads?.length}, road ends differ: ${rd(Pb) !== rd(P)}`);
fail('seeds: another town differs', rd(Pb) !== rd(P));
fail('seeds: scatter follows the knock seed', Math.abs((a1[0] - at.x - 50) - (a2[0] - at.x - 80)) > 1e-6);
// edge
const T3 = town('n1m21n')[0];
const bad = [MK.restore(T3, { down: 'x', debris: [], scuffs: [] }), MK.restore(T3, null), MK.restore(T3, 7)];
const mixed = MK.restore(T3, { year: T3.year, down: [{ id: 'a', type: 'bin', x: 1, z: 2, day: 3 }, { id: 'b', type: 'car', x: 1, z: 2, day: 3 }, { id: 'c', type: 'bin', x: 'q', z: 2, day: 3 }], debris: [{ x: 1, z: 1, day: 3, bits: [] }, { x: 1 }], scuffs: [{ x: 1, z: 1, day: 3 }, null] });
const K = T3._marks;
console.log(`edge     wrong shapes dropped: ${bad.every(b => b === false)}; mixed save kept ${K.down.size} lying of 3, ${K.debris.length} heaps of 2, ${K.scuffs.length} scuffs of 2; fines save of nothing: ${FI.finesRestore(T3, { cases: 'x' })}`);
fail('edge: bad saves dropped, good entries kept', bad.every(b => b === false) && mixed && K.down.size === 1 && K.debris.length === 1 && K.scuffs.length === 1 && !FI.finesRestore(T3, { cases: 'x' }));
console.log(fails.length ? `FAIL ${fails.length}:\n  ` + fails.join('\n  ') : 'PASS physics fines: booked when seen, paid into the ward, said till paid; seeded; a bad save is dropped');
process.exit(fails.length ? 1 : 0);
