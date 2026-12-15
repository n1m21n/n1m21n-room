// Plan 21 C6: the edge cases, checked in node (no browser, no game). This list is the gate.
//   lot      a full pay-and-park lot (world/parkinglot.js, towngen): at the weekday evening peak a car is refused and a
//            scooter is fine; at 10:00 bays are free; the lot's parked cars sit in its bays, inside it, never two in one bay,
//            as many as the hour fills; a lot chunk builds with one booth per lot
//   warden   the women's hostel (towngen wardenDoors): every door from the entry, waiting room and toilets into the rest
//            is a shut panel with the warden's line; the street door and the visitor rooms stay open; staff may pass
//   traffic  a car blocked by him (world/traffic.js stepLane pass): honks, pulls out and goes by; stuck at most 8 s,
//            never through him, the gap to the car ahead never below 0
//   closed   the errand's way picks an open place when one is open; a rush is never in shut hours
//   night    shut with him inside: the staff warn him at closing, the watchman lets him out (the doorway stays free),
//            the watch lamp gate is on and kit A's room lamps carry no gate (never black)
//   counter  a full line, a taken seat and a missing paper are each refused with words; short of money, or leaving the
//            line, nothing is paid and nothing is taken
//   node tests/edge-cases.mjs        exit 1 on any failure
const ctx = new Proxy({}, { get: (t, k) => typeof k === 'string' && /^[a-z]/.test(k) ? (t[k] ??= function () { return { addColorStop() {}, width: 10, data: new Uint8ClampedArray(4) }; }) : undefined, set: () => true });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
globalThis.location = { search: '' };
const THREE = await import('three');
const C = await import('../src/open/citygen.js');
const { makeTownWorld, PUBLIC_SITES, wardenDoors, publicInsideSteps, floorFrame, VISITOR_KINDS, WARDEN_SAYS } = await import('../src/open/towngen.js');
const { toSeed, childSeed } = await import('../src/world/seed.js');
const { PUBLIC, publicSize } = await import('../src/world/kits/public.js');
const { planBuildingSteps, floorInsideSteps } = await import('../src/world/kits/buildings.js');
const { stateAt, simMinOf, TYPES } = await import('../src/world/hours.js');
const { planLot, fillOf, mayPark, lotAt, inLot, buildLot, BAY_W, BAY_D } = await import('../src/world/parkinglot.js');
const { stepLane, driverOf } = await import('../src/world/traffic.js');
const { checkUse, setUseYear } = await import('../src/open/use.js');
const { mountHours, hoursSolids, HOURS_PARTS, CLOSING_SAYS, LET_OUT_SAYS } = await import('../src/open/hoursfx.js');
const { makeErrands, ERRANDS } = await import('../src/open/errands.js');
const { realState } = await import('../src/open/use.js');

const run = gen => { let r; while (!(r = gen.next()).done); return r.value; };
const fails = [], fail = m => fails.length < 40 ? fails.push(m) : fails.length++;
const SEED = 'n1m21n', world = toSeed(SEED);
const T0 = makeTownWorld(world, { PX: C.PX, PZ: C.PZ, beachZ0: C.BEACH_Z0, farMat: c => c });
const YEAR = 1990;
const st = (f, d, h) => stateAt(f, simMinOf(YEAR, d, h), { seed: SEED });
// a weekday (the post office open at 11:00, d > 2) of the hours calendar
let wd = null; for (let d = 3; d < 30 && wd == null; d++) if (st({ name: 'post office', type: 'post office', x: 0, z: 0 }, d, 11).open && st({ name: 'post office', type: 'post office', x: 0, z: 0 }, d, 16).open) wd = d;

// ---------------------------------------------------------------------------------------------- 1. a full lot
{
  const lots = T0.lots, byLot = new Map(); for (const L of lots) (byLot.get(L.lot) || byLot.set(L.lot, []).get(L.lot)).push(L);
  console.log(`lot: ${byLot.size} lots, ${lots.length} pieces, weekday = day ${wd}`);
  if (byLot.size < 1) fail('lot: the town has no pay-and-park lot');
  for (const [id, ps] of byLot) {
    const whole = ps[0].whole, total = ps[0].total;
    if (ps.filter(L => L.booth).length !== 1) fail(`lot ${id}: ${ps.filter(L => L.booth).length} booths`);
    if (total !== ps.reduce((n, L) => n + planLot(L).bays.length, 0)) fail(`lot ${id}: total bays off`);
    // its peak: the evening hour the lot is fullest
    let peak = 0, ph = 0; for (let h = 16; h <= 21; h += 0.25) { const f = fillOf(st(whole, wd, h)); if (f > peak) { peak = f; ph = h; } }
    const sPeak = st(whole, wd, 18.5), s10 = st(whole, wd, 10);
    const car = mayPark(ps[0], sPeak, 'car'), scoot = mayPark(ps[0], sPeak, 'scooter'), am = mayPark(ps[0], s10, 'car');
    console.log(`  ${id}: ${total} bays · 18:30 fill ${fillOf(sPeak).toFixed(2)} car ${car.ok ? 'ok' : 'refused'} ("${car.say}") · scooter ${scoot.ok ? 'ok' : 'refused'} · 10:00 ${am.free} free · fullest ${peak.toFixed(2)} at ${ph}`);
    if (car.ok) fail(`lot ${id}: a car finds a bay at 18:30`);
    if (!scoot.ok) fail(`lot ${id}: a scooter is refused`);
    if (!am.ok || am.free <= 0) fail(`lot ${id}: no bay free at 10:00`);
    // lotAt finds the lot from a bay's world point, and not from 5 m outside it
    const L = ps[0], b = planLot(L).bays[0], [bx, bz] = [L.x + Math.cos(L.a) * b.x - Math.sin(L.a) * b.z, L.z + Math.sin(L.a) * b.x + Math.cos(L.a) * b.z];
    if (lotAt(lots, bx, bz)?.lot !== id) fail(`lot ${id}: lotAt misses its own bay`);
    const ox = L.x + Math.cos(L.a) * (L.w / 2 + 5), oz = L.z + Math.sin(L.a) * (L.w / 2 + 5);
    if (inLot(L, ox, oz)) fail(`lot ${id}: a point 5 m outside counts as in the lot`);
  }
  // the parked cars, with a world whose clock says 18:30 and one that says 10:00
  for (const [h, label] of [[18.5, 'evening'], [10, 'morning']]) {
    const W = makeTownWorld(world, { PX: C.PX, PZ: C.PZ, beachZ0: C.BEACH_Z0, farMat: c => c, lotState: f => st(f, wd, h) });
    const cars = [], seen = new Set();
    for (const L of W.lots) for (let i = W.ci(L.x) - 1; i <= W.ci(L.x) + 1; i++) for (let j = W.cj(L.z) - 1; j <= W.cj(L.z) + 1; j++) {
      const k = i + ',' + j; if (seen.has(k)) continue; seen.add(k); for (const v of W.parked(i, j)) if (v.lot) cars.push(v); }
    const want = [...new Set(W.lots.map(L => L.lot))].reduce((n, id) => { const ps = W.lots.filter(L => L.lot === id); return n + ps.reduce((m, L) => m + Math.round(fillOf(st(L.whole, wd, h)) * planLot(L).bays.length), 0); }, 0);
    let out = 0, close = 0;
    for (const v of cars) if (!W.lots.some(L => L.lot === v.lot && inLot(L, v.x, v.z))) out++;
    for (let a = 0; a < cars.length; a++) for (let b = a + 1; b < cars.length; b++) if (Math.hypot(cars[a].x - cars[b].x, cars[a].z - cars[b].z) < BAY_W - 0.1) close++;
    console.log(`  ${label}: ${cars.length} lot cars (want ${want}), ${out} outside their lot, ${close} pairs closer than a bay`);
    if (cars.length !== want) fail(`lot ${label}: ${cars.length} cars, want ${want}`);
    if (out) fail(`lot ${label}: ${out} cars outside their lot`);
    if (close) fail(`lot ${label}: ${close} pairs of cars share a bay`);
    if (new Set(cars.map(v => v.id)).size !== cars.length) fail(`lot ${label}: duplicate car ids`);
  }
  // a lot builds: ground, lines, one booth on the booth piece
  const L = T0.lots.find(q => q.booth), g = buildLot(L, { booth: true }), g2 = buildLot(L, { booth: false });   // the same lot, so only the booth differs
  if (g.children.length <= g2.children.length) fail('lot: the booth piece has no booth');
  // and a chunk holding one builds without a block where the lot is
  { const i = T0.ci(L.x), j = T0.cj(L.z), p = C.planChunk(world, i, j); C.setTownWorld(T0); const ch = run(T0.build(p, 'full')); let lotG = 0; ch.traverse(o => { if (o.name === 'parking') lotG++; });
    console.log(`  chunk ${i},${j}: ${lotG} lot piece(s) built`); if (!lotG) fail('lot: its chunk built no lot'); }
}

// ---------------------------------------------------------------------------------------------- 2. the warden
{
  const name = "women's hostel", { W, D } = publicSize(name, 40, 30);
  const b = run(planBuildingSteps(childSeed(world, 'use:' + name), { kind: 'public', program: name, unitW: W, D }));
  const fac = { id: 'test:hostel', type: name, name }, g = run(floorInsideSteps(b, 0, { detail: false })), fr = floorFrame(g, b, 0), n0 = g.children.length;
  const pts = wardenDoors(g, fr, fac), kind = new Map(fr.rooms.map(r => [r.space, r.kind]));
  const inner = fr.portals.filter(P => P.a !== 'street' && P.b !== 'street' && VISITOR_KINDS.has(kind.get(P.a)) !== VISITOR_KINDS.has(kind.get(P.b)));
  const street = fr.portals.filter(P => P.a === 'street' || P.b === 'street');
  console.log(`\nwarden: ${fr.rooms.length} rooms (${[...new Set(fr.rooms.map(r => r.kind))].join(', ')}), ${inner.length} inner doors, ${pts.length} panels, ${street.length} street door(s)`);
  if (!inner.length) fail('warden: the hostel has no door from the visitor rooms inward');
  if (pts.length !== inner.length) fail(`warden: ${pts.length} panels for ${inner.length} inner doors`);
  for (const P of inner) if (!pts.some(q => Math.hypot(q.warden[0] - P.at[0], q.warden[1] - P.at[2]) < 0.05)) fail(`warden: the door ${P.a}|${P.b} has no panel`);
  for (const P of street) if (pts.some(q => Math.hypot(q.warden[0] - P.at[0], q.warden[1] - P.at[2]) < 0.5)) fail('warden: the street door is shut');
  if (g.children.length - n0 !== pts.length) fail('warden: panels not added to the floor');
  // visitors reach the visitor rooms from the street, and nothing else, with the panels shut
  const shut = new Set(inner.map(P => P.a + '|' + P.b)), reach = new Set(['street']);
  for (let grow = true; grow;) { grow = false; for (const P of fr.portals) { if (shut.has(P.a + '|' + P.b)) continue; for (const [x, y] of [[P.a, P.b], [P.b, P.a]]) if (reach.has(x) && !reach.has(y)) { reach.add(y); grow = true; } } }
  const past = [...reach].filter(s => s !== 'street' && !VISITOR_KINDS.has(kind.get(s)));
  console.log(`  from the street a visitor reaches: ${[...reach].filter(s => s !== 'street').map(s => kind.get(s)).join(', ')}`);
  if (past.length) fail(`warden: a visitor walks into ${past.map(s => kind.get(s)).join(', ')}`);
  if (![...reach].some(s => VISITOR_KINDS.has(kind.get(s)))) fail('warden: the street door leads nowhere a visitor may stand');
  setUseYear(YEAR);
  for (const q of pts) { const r = checkUse(q, {}), s = checkUse(q, { staff: true });
    if (r.ok || r.say !== WARDEN_SAYS) fail(`warden: the panel says "${r.say}"`); if (s.why === 'staff') fail('warden: staff refused'); }
  // in the real path (publicInsideSteps), the panels' use points reach the baked floor
  const ib = run(publicInsideSteps(b, 0, fac)), wu = (ib.userData.use || []).filter(u => u.staffOnly && u.refuse === WARDEN_SAYS).length;
  const wo = (ib.userData.occUses || []).filter(u => u.refuse === WARDEN_SAYS).length;
  console.log(`  baked entry floor: ${wu} warden point(s), ${wo} handed to the occupancy walkers (they are his, not theirs)`);
  if (wo) fail('warden: the occupancy walkers were handed the warden doors as things to use');
  if (wu !== pts.length) fail(`warden: the baked floor has ${wu} warden points, want ${pts.length}`);
  let gated = 0; ib.traverse(o => { for (const l of o.userData?.lights || []) if (l.gate) gated++; });
  if (gated) fail(`night: ${gated} kit A room lamps carry a gate`);
}

// ---------------------------------------------------------------------------------------------- 3. blocked in traffic
for (const [w, label] of [[0.8, 'on foot'], [2.2, 'on a scooter']]) {
  const span = 180, lat = -1.8, dir = 1, cars = [];
  for (let k = 0; k < 6; k++) cars.push({ x: -80 + k * 22, v: 8, len: 4.2, wid: 1.8, lat, d: driverOf(childSeed(world, 'edge' + k), 'car') });
  const ob = { x: 40, w, lat }, dt = 1 / 30;
  let honks = 0, minGap = Infinity, through = 0, maxStuck = 0, passed = 0; const still = new Map(), was = cars.map(c => c.x);
  for (let t = 0; t < 150; t += dt) {
    const L = stepLane(cars, dir, -90, 90, dt, { obstacles: [ob], pass: true });
    honks += L.honks; if (t > 2) minGap = Math.min(minGap, L.minGap);
    for (const c of cars) {
      const s = c.v < 0.3 ? (still.get(c) || 0) + dt : 0; still.set(c, s); maxStuck = Math.max(maxStuck, s);
      if (Math.abs(c.x - ob.x) < (c.len + w) / 2 && Math.abs(c.lat + (c.pass || 0) - ob.lat) < (w + c.wid) / 2) through++;
    }
    cars.forEach((c, k) => { if (((was[k] - ob.x) * dir < 0) && ((c.x - ob.x) * dir >= 0) && Math.abs(c.x - was[k]) < 10) passed++; was[k] = c.x; });
  }
  console.log(`\ntraffic ${label}: ${honks} honks, ${passed} cars went by, stuck at most ${maxStuck.toFixed(1)} s, ${through} frames through him, min gap ${minGap.toFixed(2)} m, back in lane ${cars.filter(c => !c.pass).length}/6`);
  if (!honks) fail(`traffic ${label}: nobody honked`);
  if (passed < 6) fail(`traffic ${label}: only ${passed} cars went by in 150 s`);
  if (maxStuck > 8) fail(`traffic ${label}: a car stuck ${maxStuck.toFixed(1)} s`);
  if (through) fail(`traffic ${label}: a car drove through him (${through} frames)`);
  if (!(minGap > 0)) fail(`traffic ${label}: gap fell to ${minGap.toFixed(2)}`);
}
{ // without pass (main.js's old street lanes) a car still waits behind him, as before
  const cars = [{ x: 0, v: 8, len: 4, d: driverOf(1, 'car') }]; for (let t = 0; t < 30; t += 1 / 30) stepLane(cars, 1, -90, 90, 1 / 30, { obstacles: [{ x: 30, w: 0.8 }] });
  if (cars[0].x > 30 - 0.4 - 2 || cars[0].pass) fail('traffic: without pass a car went past him');
}

// ---------------------------------------------------------------------------------------------- 4. closed means closed
{
  C.setTownWorld(T0); setUseYear(YEAR);
  const places = [...new Map([...T0.index.values()].flatMap(e => e.fac.map(q => q.whole || q)).map(f => [f, { name: f.name, x: f.x, z: f.z, id: f.id }])).values()];
  let checked = 0, shutPicked = 0, rushShut = 0;
  for (const tm of [2 * 1440 + 11 * 60, 2 * 1440 + 22 * 60]) {
    const ER = makeErrands({ places: () => places, wallet: { get: () => 100, set() {} }, satchel: { have: () => 0, add() {}, remove: () => true, total: () => 0 }, simMin: () => tm, seed: world });
    for (const e of ERRANDS) { if (!e.steps.every(([type]) => places.some(p => p.name === type))) continue;
      for (let s = 0; s < e.steps.length; s++) { Object.assign(ER.state, { errand: e, step: s, spent: 0 });
        const way = ER.way({ x: 0, z: 0 }), type = e.steps[s][0], anyOpen = places.some(p => p.name === type && realState({ type, name: type, id: p.id }, tm).open !== false);
        checked++; if (anyOpen && realState({ type, name: type, id: way.place.id }, tm).open === false) shutPicked++;
        if (!anyOpen && !/shut now/.test(way.say)) fail(`closed: ${type} all shut but the way does not say so`); } }
  }
  for (const type of TYPES) for (let d = 0; d < 21; d++) for (let h = 0; h < 24; h += 0.5) { const s = st({ type, name: type, x: 0, z: 0 }, d, h); if (s.event?.kind === 'rush' && !s.open) rushShut++; }
  console.log(`\nclosed: ${checked} errand ways, ${shutPicked} led to a shut place while one was open; ${rushShut} rushes in shut hours`);
  if (shutPicked) fail(`closed: ${shutPicked} ways led to a shut place`);
  if (rushShut) fail(`closed: ${rushShut} rushes in shut hours`);
}

// ---------------------------------------------------------------------------------------------- 5. night inside
{
  C.setTownWorld(T0);
  const scene = new THREE.Scene(), added = new Map(), solids = { add: (k, o) => added.set(k, o), remove: k => added.delete(k) };
  let hero = { x: 1e6, z: 1e6 }; hoursSolids(solids, () => hero);
  let now = { year: YEAR, day: wd, hour: 11 }; const said = [];
  const H = mountHours({ scene, now: () => now, seed: SEED, say: t => said.push(t) });
  const shutsAt = f => { let c = null, s = null; for (let h = 12; h < 23.9; h += 1 / 60) { const q = st(f, wd, h); if (q.closing && c == null) c = h; if (!q.open && c != null) { s = h; break; } } return [c, s]; };
  const want = [...new Set([...T0.index.values()].flatMap(e => e.fac.map(q => q.whole || q)))].filter(f => PUBLIC[f.name] && shutsAt(f)[1] != null);
  let site = null, chunk = null;
  for (const f of want) {
    for (let i = T0.ci(f.x - f.w); i <= T0.ci(f.x + f.w) && !site; i++) for (let j = T0.cj(f.z - f.d); j <= T0.cj(f.z + f.d) && !site; j++) {
      const e = T0.index.get(i + ',' + j); if (!e || !e.fac.some(q => q.whole === f || q === f)) continue;
      const before = PUBLIC_SITES.size, p = C.planChunk(world, i, j), r = run(T0.build(p, 'full'));
      if (PUBLIC_SITES.size > before) { chunk = r; chunk.position.set(p.x, 0, p.z); scene.add(chunk); site = [...PUBLIC_SITES.values()].pop(); }
    }
    if (site) break;
  }
  if (!site) fail('night: no chunk built a kit A building that shuts');
  else {
    scene.updateMatrixWorld(true);
    const o = [...HOURS_PARTS].find(q => q.userData.hours.part === 'shut' && q.userData.hours.lock && q.userData.hours.facility === site.f), key = o.userData.hours.lock.key, ty = site.f.name;
    const inside = new THREE.Vector3((site.b.x0 + site.b.x1) / 2, 0, (site.b.z0 + site.b.z1) / 2).applyMatrix4(o.matrixWorld);
    const [c, s] = shutsAt(site.f), out = [];
    const look = (h, label) => { now = { year: YEAR, day: wd, hour: h }; H.apply(); out.push(`${label} (${h.toFixed(2)}): doorway ${added.has(key) ? 'locked' : 'free'}, watch lamp ${H.gates.get(ty + ':watch') ? 'on' : 'off'}, said "${said.at(-1) || ''}"`); };
    hero = { x: inside.x, z: inside.z };
    look(c - 0.5, 'open, he is inside'); if (said.length) fail('night: warned while open');
    look(c + 0.02, 'closing'); if (said.at(-1) !== CLOSING_SAYS) fail('night: no closing warning');
    look(c + 0.05, 'still closing'); if (said.filter(t => t === CLOSING_SAYS).length !== 1) fail('night: the warning repeats');
    look(s + 0.1, 'shut, he is still in'); if (said.at(-1) !== LET_OUT_SAYS) fail('night: the watchman says nothing');
    if (added.has(key)) fail('night: the doorway locked with him inside'); if (!H.gates.get(ty + ':watch')) fail('night: the watch lamp is off with him inside');
    hero = { x: inside.x + 200, z: inside.z }; look(s + 0.2, 'he has left'); if (!added.has(key)) fail('night: not locked once he is out');
    console.log(`\nnight: ${ty} closes ${c.toFixed(2)}, shut ${s.toFixed(2)}\n  ` + out.join('\n  '));
  }
}

// ---------------------------------------------------------------------------------------------- 6. at a counter
{
  const { makeQueue, HERO } = await import('../src/open/queue.js');
  const { makeTill } = await import('../src/open/till.js');
  const q = makeQueue({ id: 'c', cap: 2 }); q.join('a'); q.join('b');
  const full = checkUse({ kind: 'buy', queue: 'c' }, { queues: { c: q } });
  if (full.why !== 'full' || !full.say) fail('counter: a full line is not refused');
  const seat = checkUse({ kind: 'sit', who: 'a' }, {});
  if (seat.why !== 'full' || !seat.say) fail('counter: a taken seat is not refused');
  let money = 0; const bag = {}, satchel = { have: id => bag[id] || 0, add: (id, k = 1) => { bag[id] = (bag[id] || 0) + k; }, remove: (id, k = 1) => { bag[id] -= k; } };
  const till = makeTill({ T: null, pay: null, facility: { id: 'e', type: 'post office' }, wallet: { get: () => money, set: v => { money = v; } }, satchel });
  const poor = till.ring(0);
  if (poor.ok || poor.why !== 'money' || !poor.say || money !== 0 || Object.keys(bag).length) fail('counter: sold to an empty purse');
  money = 100; const paper = till.ring(2);                 // registering a letter needs the letter and the stamp
  if (paper.ok || paper.why !== 'item' || money !== 100) fail('counter: took money without the papers');
  q.leave('a'); q.join(HERO); q.leave(HERO);
  if (q.placeOf(HERO) >= 0 || money !== 100) fail('counter: leaving the line cost something');
  console.log(`\ncounter: full "${full.say}" · seat "${seat.say}" · purse "${poor.say}" · papers "${paper.say}"`);
}

// ---------------------------------------------------------------------------------------------- 7. mid-sale
// the town moves while his card is open (the year's wages raise the price level; rain starts), and the game is saved:
// a price he did not see is refused with words and nothing moves; rain changes no price; whatever a sale moves (purse, bag,
// a grocer's slate) is in the save as soon as the sale ends, so a closed tab neither loses a wage nor pays a debt twice
{
  const { makeTill } = await import('../src/open/till.js');
  let money = 50, saved = null, books = null; const bag = {};
  const slips = [];
  const satchel = { have: id => bag[id] || 0, total: () => 0, add: (id, k = 1) => { bag[id] = (bag[id] || 0) + k; }, remove: (id, k = 1) => { bag[id] -= k; }, slip: t => slips.push(t),
    save: () => { saved = JSON.stringify({ money, bag }); } };
  const T = { people: [{ inc: 100 }, { inc: 100 }], pool: 'town' }, wallet = { get: () => money, set: v => { money = v; } };
  const till = makeTill({ T, pay: null, facility: { id: 'p', type: 'post office' }, wallet, satchel });
  const shown = till.goods.map(g => g.price), wet = { on: false };
  wet.on = true; if (till.goods.some((g, k) => g.price !== shown[k])) fail('mid-sale: rain moved a price');
  for (const p of T.people) p.inc = 130;                                 // the year turns over while the card is open
  const mk = till.goods.findIndex((g, k) => g.price > 0 && g.price !== shown[k] && !g.needs.length && !g.takes.length), gives = till.goods[mk]?.gives[0];
  if (mk < 0) fail('mid-sale: no price moved with the wages');
  const moved = till.ring(mk, shown[mk]);
  if (moved.ok || moved.why !== 'price' || !moved.say || money !== 50 || bag[gives] || bag.receipt) fail('mid-sale: sold at a price he was not shown');
  const fresh = till.goods.map(g => g.price), ok = till.ring(mk, fresh[mk]);
  if (!ok.ok || JSON.parse(saved).money !== money || !JSON.parse(saved).bag.receipt) fail('mid-sale: the sale is not in the save');
  const slip = slips.at(-1) || '';
  if (slips.length !== 1 || !slip.includes(till.goods[mk].label) || !slip.includes(String(fresh[mk]))) fail(`receipt: the slip does not say what he bought and for how much ("${slip}")`);
  const job = makeTill({ T, pay: null, facility: { id: 'w', type: 'laundry yard' }, wallet, satchel }), jk = job.goods.findIndex(g => g.price < 0);
  saved = null; const before = money, w = job.ring(jk);
  if (!w.ok || money <= before || !saved || JSON.parse(saved).money !== money) fail('mid-sale: a wage is not saved when it is paid');
  const book = {}, grocer = makeTill({ T, pay: null, facility: { id: 'g', type: 'grocer' }, wallet, satchel, book, onBook: () => { books = JSON.stringify(book); } });
  const gk = grocer.goods.findIndex(g => g.kg), gp = grocer.goods[gk].price;
  book.earned = 10 * gp; money = 0; const slate = grocer.ring(gk);       // on the slate
  money = 5 * gp; const paid = grocer.ring(gk);                          // pays for this and clears the slate
  const sv = JSON.parse(saved), bk = JSON.parse(books);
  if (!slate.ok || !paid.ok || bk.owed !== 0 || sv.money !== money || sv.money !== 3 * gp) fail(`mid-sale: the slate and the purse disagree in the save (owed ${bk.owed}, saved ${sv.money}, purse ${money})`);
  if (slips.length !== 2 || !/keeper/.test(slips[1])) fail(`receipt: a grocer's slip does not say the keeper's share (${slips.length} slips: "${slips[1]}")`);
  console.log(`receipt: "${slips[0]}" · "${slips[1]}"`);
  console.log(`\nmid-sale: rain moved no price · price moved: "${moved.say}" · wage saved ${JSON.parse(saved).money === money} · slate cleared and purse saved together`);
}

if (fails.length) { console.log(`\nFAIL ${fails.length}:\n  ` + fails.join('\n  ')); process.exit(1); }
console.log('\nPASS');
