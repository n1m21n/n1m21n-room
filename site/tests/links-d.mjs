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

// body, physics, animals -> bonds: a partner down sick, knocked or at a bite's dose is not out for a stroll with them (day.js date)
{ const CLm = await import('../src/open/agents/clinic.js'), D = await import('../src/social/day.js'), CO = await import('../src/open/contact.js');
  const out = (p, d) => D.dayOf(T, p, d).some(c => c.act === 'out together' || c.act === 'out courting');
  let well = 0, wellOut = 0, sick = 0, sickOut = 0, pairs = 0;
  for (const p of here) { if (p.spouse == null || p.spouse < p.id) continue; const q = T.people[p.spouse]; if (!q || !isHere(q)) continue; if (++pairs > 150) break;
    for (let d = 3; d < 365; d += 9) { const down = CLm.sickOn(T, q.id, d) || CLm.bittenOn(T, q.id, d); if (down) { sick++; if (out(p, d)) sickOut++; } else { well++; if (out(p, d)) wellOut++; } } }
  console.log(`stroll   couples out together: ${wellOut} of ${well} days when the partner is well, ${sickOut} of ${sick} when they are sick or at a dose`);
  if (!(well > 100 && sick > 0 && wellOut > 0 && sickOut === 0)) fails.push('body-bonds');
  const pr = here.find(p => p.spouse != null && T.people[p.spouse] && isHere(T.people[p.spouse]) && p.spouse > p.id), m = T.people[pr.spouse];
  let dd = -1; for (let d = 1; d < 365 && dd < 0; d++) if (out(pr, d) && !CLm.sickOn(T, m.id, d) && !CLm.bittenOn(T, m.id, d) && !CLm.sickOn(T, pr.id, d)) dd = d;
  if (dd < 0) fails.push('physics-bonds: no stroll found'); else {
    const at = T._plan.E.H.get(m.hh).lot; CO.knocked(T, 'crash', dd - 1, { pid: m.id, at: { x: at.x, z: at.z } }); delete T._days;
    const after = out(pr, dd); console.log(`stroll   day ${dd}: out together before the partner is knocked: true; after: ${after}`); if (after) fails.push('physics-bonds'); } }

// work, bonds -> media: the morning paper carries the week's wanted column and the household count (paper.js edition)
{ const PA = await import('../src/open/agents/paper.js');
  const w = PA.edition(T, 5).map(l => l[1]).find(t => /^Jobs in town/.test(t)), b = PA.edition(T, 6).map(l => l[1]).find(t => /married couples/.test(t));
  console.log(`paper    day 5: ${w || 'missing'}; day 6: ${b || 'missing'}`);
  if (!w) fails.push('work-media'); if (!b) fails.push('bonds-media'); }
console.log(fails.length ? `FAIL ${fails.join(', ')}` : 'PASS');
process.exit(fails.length ? 1 : 0);
