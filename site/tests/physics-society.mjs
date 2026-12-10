// 35 physics, pillar 6 (Society) and the plan frame: knocking things over is a matter between people, checked in node
// (no browser, no game) on the real town.
//   owner    a parked two-wheeler knocked over hard belongs to the nearest household that owns one; the bill (repairBill,
//            a mechanic's hours) goes from what you carry into their purse; a brush or a bump costs nothing
//   owed     what you cannot pay they hold for the year, and its members say so when you talk to them (talk.js)
//   frame    the game's points are the world's (plan z + dz): with T._dz set, a crash at a world point is filed on the
//            ward, street and road of that plan point (contact.js planAt), as with no dz at the plan point itself
//   node tests/physics-society.mjs [seed]     exit 1 on any failure
const ctx = new Proxy({}, { get: (t, k) => typeof k === 'string' && /^[a-z]/.test(k) ? (t[k] ??= function () { return { addColorStop() {}, width: 10, data: new Uint8ClampedArray(4) }; }) : undefined });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
globalThis.location = { search: '' };
const { makeTownPlan } = await import('../src/world/townplan.js');
const { FOUNDED, BOOTHS } = await import('../src/world/founded.js');
const { toSeed } = await import('../src/world/seed.js');
const { makeTown, isHere, ageOf } = await import('../src/social/town.js');
const { gameOnPlan } = await import('../src/open/agents/game.js');
const CO = await import('../src/open/contact.js');
const TK = await import('../src/social/talk.js');
const seed = process.argv[2] || 'n1m21n', world = toSeed(seed), P = makeTownPlan(world, { founded: FOUNDED[world >>> 0] }); P.booths = BOOTHS[world >>> 0] || [];
const T = makeTown({ seed });
if (!gameOnPlan(T, P, world)) { console.log('no households file'); process.exit(1); }
const fails = [], fail = (k, ok) => { if (!ok) fails.push(k); };
const E = T._plan.E, owners = [...E.H].filter(([id, H]) => H.lot && (T.hh.get(id)?.fleet || []).some(v => v.mode !== 'car'));
const [oid, OH] = owners[0], spot = { x: OH.lot.x + 1, z: OH.lot.z + 1 }, oh = T.hh.get(oid);
// owner, paid in full
const m0 = oh.money || 0, light = CO.parkedKnocked(T, 'bump', { at: spot, pay: b => b });
const full = CO.parkedKnocked(T, 'hit', { at: spot, pay: b => b });
console.log(`owner    ${owners.length} households own a two-wheeler; one knocked over by lot ${oid}: hh ${full?.hh}, bill ${full?.bill}, paid ${full?.paid}; their purse ${m0} -> ${oh.money}; a bump: ${light ? 'billed' : 'nothing'}`);
fail('owner', full && full.hh === oid && full.bill > 0 && full.paid === full.bill && oh.money === m0 + full.bill && !light && CO.owedTo(T, oid) === 0);
// owed, paid in part; a member says so
const part = CO.parkedKnocked(T, 'crash', { at: spot, pay: b => Math.floor(b / 4) }), owe = CO.owedTo(T, oid);
const who = [...oh.members].map(i => T.people[i]).find(p => p && isHere(p) && ageOf(T, p) >= 12);
const said = who ? TK.talkOf(T, who, 120, 11)?.line || '' : '';
console.log(`owed     crash bill ${part.bill}, paid ${part.paid}, owed ${owe}; ${who ? 'a member says: "' + said + '"' : 'no member to ask'}`);
fail('owed', part.short > 0 && owe === part.short && /never paid/.test(said) && part.bill > full.bill);
// frame: the same crash, handed as a world point with dz, lands where the plan point does with none
const dz = -930, W = { x: OH.lot.x, z: OH.lot.z };
const plain = { ...T, _knocks: new Map(), _mend: null, _plan: T._plan, _dz: 0 };
const moved = { ...T, _knocks: new Map(), _mend: null, _plan: T._plan, _dz: dz };
CO.knocked(plain, 'crash', 5, { at: W }); CO.knocked(moved, 'crash', 5, { at: { x: W.x, z: W.z + dz } });
const a = plain._knocks.get(5), b = moved._knocks.get(5), wa = [...(plain._mend?.m.keys() || [])], wb = [...(moved._mend?.m.keys() || [])];
console.log(`frame    plan point: road ${a.roads}, ward ${wa}, street ${a.streets[0] || '-'} · world point with dz ${dz}: road ${b.roads}, ward ${wb}, street ${b.streets[0] || '-'}; grip same: ${CO.gripAt(plain, W.x, W.z, 0) === CO.gripAt(moved, W.x, W.z + dz, 0)}`);
fail('frame', a.roads.length && String(a.roads) === String(b.roads) && wa.length && String(wa) === String(wb) && CO.gripAt(plain, W.x, W.z, 0) === CO.gripAt(moved, W.x, W.z + dz, 0));
console.log(fails.length ? `FAIL ${fails.join(', ')}` : 'PASS physics society: a knocked two-wheeler is its owner\'s bill, an unpaid one is said to you, and the plan frame holds');
process.exit(fails.length ? 1 : 0);
