const ctx = new Proxy({}, { get: (t, k) => typeof k === 'string' && /^[a-z]/.test(k) ? (t[k] ??= function () { return { addColorStop() {}, width: 10, data: new Uint8ClampedArray(4) }; }) : undefined });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
globalThis.location = { search: '' };
// Seedability of the town systems, 2026-12-12: the same seed makes the same town, a different seed a different one.
// For each system a hash of what it gives for the same people and days: society (who lives where, born), municipal (what
// each ward asks the council), space (walk hours between homes and the clinic), shared (who visits whom), mind (a day's
// plan for 40 people).   node tests/seed-systems.mjs   exit 1 on any failure
const { makeTownPlan } = await import('../src/world/townplan.js');
const { FOUNDED, BOOTHS } = await import('../src/world/founded.js');
const { toSeed } = await import('../src/world/seed.js');
const { makeTown, isHere } = await import('../src/social/town.js');
const { gameOnPlan } = await import('../src/open/agents/game.js');
const D = await import('../src/social/day.js');
const R = await import('../src/open/agents/reach.js');
const ME = await import('../src/open/agents/meet.js');
const CN = await import('../src/open/agents/council.js');
const TO = await import('../src/open/agents/together.js');
const CL = await import('../src/open/agents/clinic.js');
const { ties } = await import('../src/social/graph.js');
const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(16); };
function run(seed) {
  const world = toSeed(seed), P = makeTownPlan(world, { founded: FOUNDED[world >>> 0] }); P.booths = BOOTHS[world >>> 0] || [];
  const T = makeTown({ seed }); if (!gameOnPlan(T, P, world)) return null;
  TO.townRest(T); CL.townSick(T); T._ties = { year: T.year, G: ties(T) };
  const here = T.people.filter(p => isHere(p)), pick = here.filter((_, i) => i % Math.max(1, Math.floor(here.length / 40)) === 0).slice(0, 40), day = 120;
  const clinic = R.placesNow(T, 'clinic')[0];
  return {
    society: hash(here.map(p => [p.id, p.hh, p.born, p.sex].join(',')).join(';')),
    municipal: hash(JSON.stringify(CN.asksOn(T, day))),
    space: hash(pick.map(p => { const h = T._plan.E.H.get(p.hh)?.lot; return h && clinic ? R.walkHoursOn(T, p, h, clinic, day) : 0; }).join(',')),
    shared: hash(pick.map(p => ME.visitOn(T, p, day + 1)?.q?.id ?? '-').join(',')),
    mind: hash(pick.map(p => D.dayOf(T, p, day).map(c => c.act).join('|')).join(';')),
  };
}
const a = run('n1m21n'), b = run('n1m21n');
// only the one seed has a households file, so variation can be shown for who lives in the town only
const T2 = makeTown({ seed: 'other-seed' }), c = { society: hash(T2.people.filter(p => isHere(p)).map(p => [p.id, p.hh, p.born, p.sex].join(',')).join(';')) };
if (!a) { console.log('no households file'); process.exit(1); }
let bad = 0;
for (const k of Object.keys(a)) {
  const same = a[k] === b[k], diff = c[k] != null && a[k] !== c[k];
  console.log(`${k.padEnd(10)} same seed ${same ? 'same' : 'DIFFERENT'}; other seed ${c[k] == null ? 'not shown (one households file)' : diff ? 'differs' : 'SAME'}`);
  if (!same) bad++; if (c[k] != null && !diff) bad++;
}
console.log(bad ? `FAIL ${bad}` : 'PASS');
process.exit(bad ? 1 : 0);
