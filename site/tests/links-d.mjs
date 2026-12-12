const ctx = new Proxy({}, { get: (t, k) => typeof k === 'string' && /^[a-z]/.test(k) ? (t[k] ??= function () { return { addColorStop() {}, width: 10, data: new Uint8ClampedArray(4) }; }) : undefined });
// links batch 4, 2026-12-12: bonds -> markets, space. A household knows a place a tied household goes to (known.js "told"),
// so who is tied to whom changes where people shop and take the sick.   node tests/links-d.mjs   exit 1 on any failure
const { makeTownPlan } = await import('../src/world/townplan.js');
const { FOUNDED, BOOTHS } = await import('../src/world/founded.js');
const { toSeed } = await import('../src/world/seed.js');
const { makeTown, isHere } = await import('../src/social/town.js');
const { gameOnPlan } = await import('../src/open/agents/game.js');
const K = await import('../src/open/agents/known.js');
const TO = await import('../src/open/agents/together.js');
const CL = await import('../src/open/agents/clinic.js');
const { ties } = await import('../src/social/graph.js');
const seed = 'n1m21n', world = toSeed(seed), P = makeTownPlan(world, { founded: FOUNDED[world >>> 0] }); P.booths = BOOTHS[world >>> 0] || [];
const T = makeTown({ seed }); if (!gameOnPlan(T, P, world)) { console.log('no households file'); process.exit(1); }
TO.townRest(T); CL.townSick(T); T._ties = { year: T.year, G: ties(T) };
const here = T.people.filter(p => isHere(p)), fails = [];
for (const use of ['grocer', 'clinic']) {
  const how = {}; let n = 0;
  for (const p of here.filter((_, i) => i % 3 === 0)) { const k = K.knownPlaces(T, use, p); for (const q of k) { how[q.how] = (how[q.how] || 0) + 1; n++; } }
  const told = how.told || 0;
  console.log(`known ${use.padEnd(7)} ${n} places known: ${Object.entries(how).map(([h, c]) => h + ' ' + c).join(', ')}`);
  if (!(told > 0)) fails.push(use);
}

// bonds -> mind: how alone a person feels over the year, by how many close ties they have (together.js moodOn)
{ const G = T._ties.G, adults = here.filter(p => T.year - p.born >= 18);
  const closeN = p => { let n = 0; for (const v of G.get(p.id)?.values() || []) if (v >= 0.6) n++; return n; };
  const alone = p => { let s = 0, c = 0; for (let d = 0; d < 365; d += 5) { const m = TO.moodOn(T, p.id, d); if (m) { s += m.alone; c++; } } return c ? s / c : null; };
  const few = [], many = [];
  for (const p of adults) { const a = alone(p); if (a == null) continue; (closeN(p) >= 3 ? many : few).push(a); }
  const mean = a => a.reduce((x, y) => x + y, 0) / (a.length || 1);
  console.log(`mood     alone over the year: ${few.length} with under 3 close ties ${mean(few).toFixed(3)}, ${many.length} with 3 or more ${mean(many).toFixed(3)}`);
  if (!(few.length > 20 && many.length > 20 && mean(many) < mean(few))) fails.push('bonds-mind'); }

// physics -> work: a crash keeps a working adult from work the next day (contact.js knocked, day.js)
{ const CO = await import('../src/open/contact.js'), D = await import('../src/social/day.js'), R = await import('../src/open/agents/reach.js');
  const worker = here.find(p => p.inc > 0 && T.year - p.born >= 25 && T.year - p.born < 55 && T._plan.E.H.get(p.hh)?.lot && D.dayOf(T, p, 121).some(c => /work|shift|at the|stall|shop/i.test(c.act) && !/rest/i.test(c.act)));
  if (!worker) { fails.push('physics-work: no worker found'); } else {
    const before = D.dayOf(T, worker, 121).map(c => c.act), lot = T._plan.E.H.get(worker.hh).lot;
    CO.knocked(T, 'crash', 120, { pid: worker.id, at: { x: lot.x, z: lot.z } }); delete T._days;
    const after = D.dayOf(T, worker, 121).map(c => c.act);
    console.log(`knock    worker's day 121 before: ${before.slice(0, 4).join(' / ')}; after a crash: ${after.slice(0, 4).join(' / ')}`);
    if (!after.some(a => /resting after the knock/.test(a))) fails.push('physics-work'); } }

// animals -> work: a worker bitten by a stray has a trip to the clinic in their day, in place of some of the work (clinic.js bites, day.js)
{ const CLm = await import('../src/open/agents/clinic.js'), D = await import('../src/social/day.js');
  const B = CLm.bites(T); let n = 0, hit = 0, ex = null;
  for (const [id, d0] of B || []) { const p = T.people[id]; if (!p || !isHere(p) || !(p.inc > 0)) continue; n++;
    const dd = d0 + CLm.BITE.doses[0], act = D.dayOf(T, p, dd).map(c => c.act); if (act.some(a => /clinic/i.test(a))) { hit++; ex ??= act.slice(0, 6).join(' / '); } }
  console.log(`bites    ${n} working people bitten this year; ${hit} have the clinic in their day on a dose day${ex ? ': ' + ex : ''}`);
  if (!(n > 0 && hit > 0)) fails.push('animals-work'); }

// bonds -> money, buildings: a couple's bond is held back by a short purse and moves with the lot and shop they share (bonds.js)
{ const BO = await import('../src/social/bonds.js'), { householdOf } = await import('../src/social/town.js');
  const debt = [], clear = []; let shared = 0, pairs = 0;
  for (const p of here) { if (p.spouse == null || p.spouse < p.id) continue; const q = T.people[p.spouse]; if (!q || !isHere(q) || p.bond == null) continue;
    const h = householdOf(T, p); (h && h.money < 0 ? debt : clear).push(p.bond);
    pairs++; if (p.hh !== q.hh && BO.seenOf(T, p, q) > 0) shared++; }
  const mean = a => a.reduce((x, y) => x + y, 0) / (a.length || 1);
  console.log(`bond     ${pairs} couples: bond ${mean(debt).toFixed(3)} in debt (${debt.length}), ${mean(clear).toFixed(3)} clear (${clear.length}); ${shared} living apart still share a lot, shop or post`);
  if (!(debt.length > 5 && clear.length > 5 && mean(debt) < mean(clear))) fails.push('bonds-money'); }
console.log(fails.length ? `FAIL ${fails.join(', ')}` : 'PASS');
process.exit(fails.length ? 1 : 0);
