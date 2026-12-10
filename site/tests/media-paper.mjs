// 35 media round 1 (Dimensions, Look, Interaction, Sound, Collision, Edge cases): the paper at its real size, bought,
// read and heard. Checked in node (no browser, no game) on the real town (open/agents/paper.js, till.js, solids3d.js).
//   size     two pages a broadsheet front page each (305 x 578 mm), split from the edition with the masthead first
//   buy      the post office counter sells the paper at PAPER.price into the satchel as a paper he can read
//   read     today's, yesterday's and an old paper say which; no plan or no post office prints nothing
//   radio    a home that had the set on is heard from its window in the evening only, near only, the nearest two
//   solid    the stand's box pushes him off; beside it he is free
//   node tests/media-paper.mjs     exit 1 on any failure
const ctx = new Proxy({}, { get: (t, k) => typeof k === 'string' && /^[a-z]/.test(k) ? (t[k] ??= function () { return { addColorStop() {}, width: 10, data: new Uint8ClampedArray(4) }; }) : undefined });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
globalThis.location = { search: '' };
const THREE = await import('three');
const { makeTownPlan } = await import('../src/world/townplan.js');
const { FOUNDED, BOOTHS } = await import('../src/world/founded.js');
const { toSeed } = await import('../src/world/seed.js');
const { makeTown, pay } = await import('../src/social/town.js');
const { gameOnPlan } = await import('../src/open/agents/game.js');
const PA = await import('../src/open/agents/paper.js');
const { radioOn } = await import('../src/open/agents/together.js');
const { FEES, makeTill } = await import('../src/open/till.js');
const { DOCS } = await import('../src/open/items.js');
const { makeSolids } = await import('../src/open/solids3d.js');
const fails = [], fail = (k, ok) => { if (!ok) fails.push(k); };
const world = toSeed('n1m21n'), P = makeTownPlan(world, { founded: FOUNDED[world >>> 0] }); P.booths = BOOTHS[world >>> 0] || [];
const T = makeTown({ seed: 'n1m21n' }); if (!gameOnPlan(T, P, world)) { console.log('no households file'); process.exit(1); }
// size
const day = 40, ed = PA.edition(T, day), pages = PA.pagesOf(ed);
console.log(`size     page ${PA.PAGE.w * 1000} x ${PA.PAGE.h * 1000} mm, eye ${PA.PAGE.eye} m; edition ${ed.length} lines on ${pages.length} pages (${pages.map(p => p.length).join(' + ')}), first: "${pages[0]?.[0]?.[1]}"`);
fail('size: broadsheet front page', PA.PAGE.w === 0.305 && PA.PAGE.h === 0.578);
fail('size: two pages, every line kept', pages.length === 2 && pages[0][0] === ed[0] && pages.flat().length === ed.length + 1 && PA.pagesOf([]).length === 0);
// buy
const line = FEES['post office'].find(g => g.id === 'paper'), bag = {}, purse = { m: 20 };
const sat = { have: id => bag[id] || 0, add: (id, n = 1) => { bag[id] = (bag[id] || 0) + n; }, remove: (id, n = 1) => { if ((bag[id] || 0) < n) return false; bag[id] -= n; return true; } };
const till = makeTill({ T, pay, facility: { id: 'po', type: 'post office' }, wallet: { get: () => purse.m, set: v => { purse.m = v; } }, satchel: sat });
const k = till.goods.findIndex(g => g.id === 'paper'), price = till.goods[k]?.price; const rung = k >= 0 && till.ring(k);
console.log(`buy      the counter's paper line: ${line?.label} at ${line?.price} (PAPER.price ${PA.PAPER.price}); rung at ${price}: purse 20 -> ${purse.m}, satchel paper ${bag.paper || 0}; a doc to ${DOCS.paper?.verb}`);
fail('buy', line?.price === PA.PAPER.price && rung && bag.paper === 1 && Math.abs(purse.m - (20 - price)) < 1e-9 && DOCS.paper?.verb === 'read');
// read
const r0 = PA.readPaper(T, day, day), r1 = PA.readPaper(T, day - 1, day), r5 = PA.readPaper(T, day - 5, day);
const keep = T._plan; T._plan = null; const rn = PA.readPaper(T, day, day); T._plan = keep;
const st = PA.standsOf(T), facs = P.facilities; T._plan.plan.facilities = facs.filter(f => f.name !== 'post office'); T._plan.uses.clear(); T._plan.sig = -1; const rp = PA.readPaper(T, day, day); T._plan.plan.facilities = facs; T._plan.uses.clear(); T._plan.sig = -1;
const G = T._plan.graph, sideOk = st.every(q => { const p = PA.standsOf(T).find(s => s.key === q.key); return p && isFinite(q.ry); });
console.log(`stands   ${st.length} post office stands (${st.map(q => `${q.x.toFixed(0)},${q.z.toFixed(0)}`).join('; ')})`);
fail('stands: one at each post office', st.length === P.facilities.filter(f => f.name === 'post office').length && st.length > 0 && sideOk);
console.log(`read     ${r0?.note} (${r0?.lines.length} lines), ${r1?.note}, ${r5?.note}; no plan: ${rn}; no post office: ${rp}`);
fail('read', r0?.note === "today's paper" && r1?.note === "yesterday's paper" && /5 days old/.test(r5?.note) && r1.lines[0][1] !== r0.lines[0][1] && rn === null && rp === null);
// edge
const rf = PA.readPaper(T, day + 9, day), rx = PA.readPaper(T, 'x', day), rnil = PA.readPaper(T, null, day);
console.log(`edge     a paper dated ahead of today reads as ${rf?.note} (${rf?.lines[0][1]}); a bad day ${rx?.note}; none ${rnil?.note}; radio at NaN h: ${PA.radiosHeard(T, 1, NaN, { x: 0, z: 0 }).length}, no place: ${PA.radiosHeard(T, 1, 20, null).length}`);
fail('edge', rf?.note === "today's paper" && rf.lines[0][1] === r0.lines[0][1] && rx?.note === "today's paper" && rnil?.note === "today's paper" && !PA.radiosHeard(T, 1, NaN, { x: 0, z: 0 }).length && !PA.radiosHeard(T, 1, 20, null).length);
// radio
let d0 = null, hh = null;
for (let d = 1; d < 120 && !hh; d++) for (const [id, H] of T._plan.E.H) { const h = T.hh.get(id); if (H.lot && h?.members?.size && [...h.members].some(p => radioOn(T, p, d))) { d0 = d; hh = { id, at: { x: H.lot.x, z: H.lot.z } }; break; } }
const eve = hh ? PA.radiosHeard(T, d0, 20, hh.at) : [], noon = hh ? PA.radiosHeard(T, d0, 12, hh.at) : [], far = hh ? PA.radiosHeard(T, d0, 20, { x: hh.at.x + 500, z: hh.at.z + 500 }) : [];
const again = hh ? PA.radiosHeard(T, d0, 20, hh.at) : [];
console.log(`radio    day ${d0}: at a home with the set on, 20 h: ${eve.length} heard (${eve.map(r => r.e.toFixed(1) + ' m').join(', ')}); 12 h: ${noon.length}; 500 m off: ${far.length}; same twice: ${JSON.stringify(eve) === JSON.stringify(again)}`);
fail('radio', hh && eve.some(r => r.hh === hh.id) && eve.length <= PA.WINDOW_RADIO.most && eve.every(r => r.e <= PA.WINDOW_RADIO.reach) && !noon.length && !far.some(r => r.hh === hh.id) &&   // 35 money r2: the set is not heard 500 m off (another home's may be)
   JSON.stringify(eve) === JSON.stringify(again));
// solid
const S3 = makeSolids(), g = new THREE.Group(), S = PA.PAGE.stand; g.position.set(10, 0, 10); g.rotation.y = 0.6;
g.boxes = [0, S.h / 2, -S.d / 2, S.w / 2, 0, 0, 0, S.h / 2, 0, 0, 0, S.d / 2 + 0.02, 0]; S3.add('paper:t', g);
const o1 = { x: 0, z: 0 }, o2 = { x: 0, z: 0 }, hit = S3.pushFlat(10, 10, 0.3, 1.4, 0.3, o1), free = S3.pushFlat(12, 12, 0.3, 1.4, 0.3, o2);
console.log(`solid    walking into the stand: pushed ${hit ? Math.hypot(o1.x, o1.z).toFixed(2) + ' m' : 'no'}; 2.8 m off: ${free ? 'pushed' : 'free'}`);
fail('solid', hit && !free);
console.log(fails.length ? `FAIL ${fails.length}:\n  ${fails.join('\n  ')}` : 'PASS media paper: a broadsheet-size paper on a solid stand, bought, read, and the radio heard from home windows of an evening');
process.exit(fails.length ? 1 : 0);
