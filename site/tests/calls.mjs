// START_HERE step 16: evening calls between ties, in the game, and the phone, the post and the paper. Node only.
//   rounds   the postman brings every letter due, the paper carrier every paper taken (rounds.js), at the door
//   days     the game's town on the plan: people whose sim chose a call that evening (together.js callsOn) walk to the
//            tie's home, are inside it for the call, and walk back (social/day.js dayOf)
//   inside   during a call the host's home counts the caller and the household members who are in (game.js agentsIn)
//   home     a walk-in home's ground floor is a live place for occupancy (towngen.js homeInsideSteps: facility 'home',
//            rooms, seats), and the lived home lots are places (game.js homePlaces)
//   node tests/calls.mjs [--days n]      exit 1 on any failure
const ctx = new Proxy({}, { get: (t, k) => typeof k === 'string' && /^[a-z]/.test(k) ? (t[k] ??= function () { return { addColorStop() {}, width: 10, data: new Uint8ClampedArray(4) }; }) : undefined });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
globalThis.location = { search: '' };
const { makeTownPlan } = await import('../src/world/townplan.js');
const { FOUNDED, BOOTHS } = await import('../src/world/founded.js');
const { toSeed, childSeed } = await import('../src/world/seed.js');
const { lotBuilding, homeInsideSteps, lotSiteId, HOME_OWNS } = await import('../src/open/towngen.js');
const { streetDoors } = await import('../src/world/kits/buildings.js');
const { makeTown, isHere } = await import('../src/social/town.js');
const { gameOnPlan, agentsIn, homePlaces, householdsAt } = await import('../src/open/agents/game.js');
const { dayOf } = await import('../src/social/day.js');
const { lettersOn, townRest } = await import('../src/open/agents/together.js');

const args = process.argv.slice(2), di = args.indexOf('--days'), DAYS = di >= 0 ? +args[di + 1] : 7;
const run = it => { let r; while (!(r = it.next()).done); return r.value; };
const fails = [];
const seed = 'n1m21n', world = toSeed(seed), P = makeTownPlan(world, { founded: FOUNDED[world >>> 0] }); P.booths = BOOTHS[world >>> 0] || [];
const T = makeTown({ seed });
if (!gameOnPlan(T, P, world)) { console.log('no households file'); process.exit(1); }

// ---- the places
const places = homePlaces(T), byLot = new Map(places.map(f => [f.src, f])), count = agentsIn(T);
console.log(`homes as places: ${places.length} lived home lots`);
if (!places.length) fails.push('no lived home lot is a place');

// ---- the days
let calls = 0, seen = 0, legs = 0, adults = 0;
for (let day = 180; day < 180 + DAYS; day++) for (const p of T.people) {
  if (!isHere(p)) continue; adults++;
  const ch = dayOf(T, p, day), i = ch.findIndex(s => s.act === 'calling on a friend'); if (i < 0) continue;
  calls++; const s = ch[i], f = byLot.get(s.chunk?.lot);
  if (ch[i - 1]?.act === "to a friend's" && ch[i + 1]?.act === 'home' && ch[i + 1].where === 'street') legs++;
  else if (fails.length < 8) fails.push(`person ${p.id} day ${day}: the call has no walk there and back`);
  if (!f) { if (fails.length < 8) fails.push(`person ${p.id} day ${day}: the call is not at a lived home lot`); continue; }
  const n = count(f, day * 1440 + ((s.t0 + s.t1) / 2) * 60); if (n >= 1) seen++;
  else if (fails.length < 8) fails.push(`person ${p.id} day ${day}: nobody counted inside the home they called at`);
}
console.log(`days ${DAYS} from day 180: ${calls} evening calls (${(7 * calls / DAYS / Math.max(1, adults / DAYS)).toFixed(2)} a week per person), ${legs} with the walk both ways, ${seen} counted inside the home`);
if (!calls) fails.push('nobody called on a tie');

// ---- the phone and the post: who walked to the booth or the box, and the letters the postman brings
let rang = 0, posted = 0, postLegs = 0, letters = 0;
for (let day = 180; day < 180 + DAYS; day++) {
  letters += lettersOn(T, day).length;
  for (const p of T.people) { if (!isHere(p)) continue; const ch = dayOf(T, p, day);
    const i = ch.findIndex(s => s.act === 'posting a letter'), k = ch.findIndex(s => s.act === 'on the phone'); rang += k >= 0;
    if (i < 0) continue; posted++; if (ch[i - 1]?.act === 'to the post box' && ch[i + 1]?.act === 'home') postLegs++;
    else if (fails.length < 8) fails.push(`person ${p.id} day ${day}: the letter has no walk to the box and back`); }
}
const F = townRest(T);
console.log(`phone and post: ${P.booths.length} booths, ${rang} calls from the booth, ${posted} letters posted (${postLegs} with the walk to the box and back), ${letters} letters brought; ${F.box.size} people with a post box in reach`);
if (!F.box.size) fails.push('nobody has a post office within reach');

// ---- the rounds: the postman brings the day's letters and the paper carrier the papers, door to door on the streets
const { roundsOn, walkerAt } = await import('../src/open/agents/rounds.js');
const { paperOn } = await import('../src/open/agents/together.js');
let doors = 0, papers = 0, took = 0, walkers = 0, off = 0, hrs = 0;
for (let day = 180; day < 180 + DAYS; day++) {
  for (const p of T.people) took += !!paperOn(T, p.id, day);
  const want = new Set(lettersOn(T, day));
  for (const R of roundsOn(T, day)) { walkers++; hrs += R.t1 - R.t0;
    for (const s of R.stops) { if (R.kind === 'post') { doors++; for (const id of s.ids) want.delete(id); } else papers++;
      const w = walkerAt(R, s.t - 1e-4); if (!w || Math.hypot(w.x - s.x, w.z - s.z) > 1) off++; } }
  if (want.size && fails.length < 8) fails.push(`day ${day}: ${want.size} letters with no round to bring them`);
}
console.log(`rounds: ${walkers} rounds (${(hrs / Math.max(1, walkers)).toFixed(1)} h each), ${doors} doors with letters, ${papers} doors with the paper (${took} papers taken), ${off} stops where the walker is not at the door`);
if (off) fails.push(`${off} round stops where the walker is not at the door`);

// ---- the radio: the households that keep a set, and who had it on in the evening
const { radioIn, radioOn } = await import('../src/open/agents/together.js');
let sets = 0, homes = 0, on = 0, onNoSet = 0;
for (const h of T.hh.values()) { if (!h.members.size) continue; homes++; sets += radioIn(T, h.id); }
for (let day = 180; day < 180 + DAYS; day++) for (const h of T.hh.values()) for (const id of h.members) if (radioOn(T, id, day)) { on++; if (!radioIn(T, h.id)) onNoSet++; }
console.log(`radio: ${sets} of ${homes} homes keep a set; ${on} evenings with it on (${(on / DAYS).toFixed(0)} a day)`);
if (onNoSet) fails.push(`${onNoSet} evenings with the radio on in a home with no set`);
HOME_OWNS.radio = id => householdsAt(T, id).some(h => radioIn(T, h));

// ---- one walk-in home is a live place
{ let ok = 0, tried = 0, owns = 0, built = 0; const hasLiving = ib => (ib.userData.rooms || []).some(r => r.type === 'living' || r.name === 'living');
  for (const f of places) { if (tried >= 20) break; const L = f.src;
    const b = lotBuilding(L, childSeed(world, `lot${Math.round(L.x)},${Math.round(L.z)}`)); if (!b || !streetDoors(b).length) continue; tried++;
    const id = lotSiteId(L), ib = run(homeInsideSteps(b, 0, id)); if (ib.userData.facility === 'home' && ib.userData.rooms?.length) ok++;
    const set = ib.children.find(o => o.userData.radio === id); owns += HOME_OWNS.radio(id); built += !!set;
    if (!!set !== HOME_OWNS.radio(id) && hasLiving(ib) && fails.length < 8) fails.push(`${id}: radio ${HOME_OWNS.radio(id) ? 'owned but not built' : 'built but not owned'}`); }
  console.log(`live insides: ${ok} of ${tried} walk-in homes carry a room frame for occupancy; ${built} radio sets stand of ${owns} owned`);
  if (!tried || ok < tried) fails.push(`${tried - ok} of ${tried} walk-in homes have no room frame`); }

if (fails.length) { console.log('FAIL\n  ' + fails.join('\n  ')); process.exit(1); }
console.log('calls: pass');
