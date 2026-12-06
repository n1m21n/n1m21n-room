// The building gate (research/open-world/19-building-programme.md section 4, 0b): a type's 17-pillar score measured by
// a test, not by opinion. Builds the type headless on 3 seeds (geometry and declarations only, no Chrome) and scores
// every pillar it can measure from evidence. Pillars it cannot measure (3 look, 13 readability, 14 meaning,
// 16 references) are "needs review": a separate reviewer writes <type>.review.json next to the result and can only
// fill those four. A type passes with every pillar >= 2 and the average >= 2.5, never rounded up.
//
//   node tests/gate.mjs "town hall" [--seeds=1,2,3]
//   -> build-cache/review/buildings/<type>.json (score + evidence per pillar), a table on stdout, exit 1 unless it passes
//
// v0 (wave 0): measures what a building declares today (rooms, portals, lights, sign, seats, glow, geometry, the town
// plan). Each later system raises the cap it holds: S1 interiors runtime (time-sliced build, walk bot), S2 use and
// queue, S3 items, S4 hours and events, S5 people, S6 room tone per kind and foley per use, S7 signs and the map.
// Until a system lands, its pillars score from what exists, and the evidence names the system that would lift them.
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';

// headless stand-in for canvas textures: kits paint on a 2D canvas; the gate only reads geometry and userData
const ctx = new Proxy({}, { get: (t, k) => k in t ? t[k] : /^create(Linear|Radial)Gradient$|^createPattern$/.test(k) ? () => ({ addColorStop() {} })
  : k === 'getImageData' ? (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }) : k === 'measureText' ? s => ({ width: String(s).length * 8 }) : () => {},
  set: (t, k, v) => (t[k] = v, true) });
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => ctx }) };

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT = path.resolve(ROOT, '../build-cache/review/buildings');
const arg = (k, d) => (process.argv.find(a => a.startsWith(`--${k}=`)) || `--${k}=${d}`).split('=').slice(1).join('=');
const type = process.argv.slice(2).find(a => !a.startsWith('--')) || 'town hall';
const SEEDS = arg('seeds', '1,2,3').split(',').map(Number);

const { SPACE } = await import(ROOT + '/src/world/spaces.js');
const { bake } = await import(ROOT + '/src/world/parts.js');
const { makeTownPlan } = await import(ROOT + '/src/world/townplan.js');
const BEDS = JSON.parse(fs.readFileSync(ROOT + '/public/media/amb/places.json', 'utf8')).beds || {};
// v1 (wave 1): each system's own evidence. Headless where it can be (hours, signs, room tone, occupancy jobs); the
// browser / bot tests leave their results in build-cache/review and the gate reads them (stale = older than 7 days: not counted).
const H = await import(ROOT + '/src/world/hours.js');
const RT = await import(ROOT + '/src/world/roomtone.js');
const SG = await import(ROOT + '/src/world/signs.js');
const REV = path.resolve(ROOT, '../build-cache/review');
const fresh = f => { try { const st = fs.statSync(f); return Date.now() - st.mtimeMs < 7 * 864e5 ? JSON.parse(fs.readFileSync(f, 'utf8')) : null; } catch { return null; } };

// every type the gate knows: how to build it and which plan facility it is. Kits register their types here.
const TYPES = {
  'town hall': { facility: 'town hall', slug: 'town-hall', interiors: 'hall', build: async seed => { const { buildTownHall } = await import(ROOT + '/src/world/kits/townhall.js'); return buildTownHall(seed); } },
};
const T = TYPES[type];
if (!T) { console.error(`gate: unknown type "${type}". Known: ${Object.keys(TYPES).join(', ')}`); process.exit(2); }

// ---- build on each seed and collect the evidence
const walk = (o, f) => { f(o); for (const c of o.children || []) walk(c, f); };
function measure(b) {
  // drawn as the world draws it: each group baked (merged by material) the way towngen does
  let draws = 0, tris = 0, h = 0;
  for (const g0 of [b.solid, b.inside, b.glow].filter(Boolean)) {
    const w = console.warn; console.warn = m => { if (!String(m).includes('serialize Texture')) w(m); };   // bake keys materials by JSON; canvas maps can't serialise headless
    const g = g0.children.length ? bake(g0.clone(), g0 === b.glow ? { ground: true } : undefined) : g0;
    console.warn = w;
    g.updateWorldMatrix(true, true);
    walk(g, o => {
      if (!o.isMesh || !o.geometry) return;
      draws++;
      const n = o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count;
      tris += n / 3 * (o.isInstancedMesh ? o.count : 1);
      const e = o.matrixWorld.elements; h = (h * 31 + Math.round((e[12] * 7 + e[13] * 13 + e[14] * 17) * 100) + n) % 2147483647;
    });
  }
  return { draws, tris: Math.round(tris), hash: h };
}
const runs = [];
for (const seed of SEEDS) {
  const t0 = performance.now(); const b = await T.build(seed); const ms = performance.now() - t0;
  runs.push({ seed, ms: Math.round(ms), b, ...measure(b) });
}
const again = measure(await T.build(SEEDS[0]));
const B = runs[0].b, U = B.solid.userData;
const rooms = U.rooms || [], portals = U.portals || [];
const OUTDOOR = new Set(['square', 'street', 'main_street', 'lane', 'fields']);
const inRooms = rooms.filter(r => !OUTDOOR.has(r.space));

// ---- the pillars. score(rule) returns { s, ev, cap? }: s is 0-3, ev the evidence, cap the system that lifts it
const P = {};
const frac = (ok, all) => all ? ok / all : 0;

{ // 1 dimensions: ceilings, door widths and clear heights, stair rise and going (S1 door and stair data), and the walk bot measured them
  const ceil = inRooms.filter(r => r.box[4] - r.box[1] >= 2.4).length;
  const doors = portals.filter(p => p.w >= 0.9).length;
  const D = U.doors || [], S = U.stairs || [];
  const dh = D.filter(d => d.h >= 2.1 && d.w >= 0.9).length, st = S.filter(f => f.rise >= 0.1 && f.rise <= 0.18 && f.going >= 0.28).length;
  const W = fresh(path.join(REV, 'buildings', (T.slug || type) + '.walk.json')), wd = W ? [...(W.doors || []), ...(W.stairs || [])] : [], wok = wd.length && wd.every(x => x.ok);
  const ok = ceil + doors + dh + st, all = inRooms.length + portals.length + D.length + S.length, f = frac(ok, all);
  P[1] = { s: f === 1 && D.length && S.length && wok ? 3 : f === 1 ? 2 : f >= 0.9 ? 1 : 0, ev: `ceilings >= 2.4 m ${ceil}/${inRooms.length}; portals >= 0.9 m ${doors}/${portals.length}; doors >= 0.9 x 2.1 m ${dh}/${D.length}; flights rise 0.10-0.18 going >= 0.28 ${st}/${S.length}; walk bot measured as declared ${W ? `${wd.filter(x => x.ok).length}/${wd.length}` : 'no fresh run'}`, cap: 'counter heights come with S2 counters' };
}
{ // 2 location: placed by the town plan on every seed; the entrance opens on outdoor ground, a second way out (service / school side)
  const placed = SEEDS.filter(s => makeTownPlan(s).facilities.some(f => f.name === T.facility)).length;
  const outs = (U.doors || []).filter(d => OUTDOOR.has(d.a) || OUTDOOR.has(d.b)), entry = outs.some(d => d.entry), second = new Set(outs.map(d => OUTDOOR.has(d.a) ? d.b : d.a)).size >= 2;
  P[2] = { s: placed < SEEDS.length ? 0 : entry && second ? 3 : entry ? 2 : 2, ev: `in the town plan on ${placed}/${SEEDS.length} seeds; entrance on outdoor ground ${entry ? 'yes' : 'no'}; outdoor doors ${outs.length} into ${new Set(outs.map(d => OUTDOOR.has(d.a) ? d.b : d.a)).size} rooms` };
}
P[3] = { s: null, ev: 'needs review' };
{ // 4 interaction: >= 1 use per room (seats count; a passage such as a corridor or a stair needs none), every S2 verb a known
  // one, and the hero uses them in the game (tests/use-world.mjs: the line, the card, a sale, a refusal, a closed counter)
  const pts = [...(U.use || []).map(u => [u.x, u.y, u.z, u.kind]), ...(B.seats || []).map(s => [s[0], s[1], s[2], 'sit'])];
  const PASSAGE = /corridor|stair|lift|passage/;
  const inBox = (b, q) => q[0] >= b[0] - 0.3 && q[0] <= b[3] + 0.3 && q[2] >= b[2] - 0.3 && q[2] <= b[5] + 0.3 && q[1] >= b[1] - 0.6 && q[1] <= b[4];
  const need = inRooms.filter(r => !PASSAGE.test(r.space) && r.box), served = need.filter(r => pts.some(q => inBox(r.box, q)));
  const verbs = new Set((U.use || []).map(u => u.kind)), Wg = fresh(path.join(REV, 'use', 'world.json'));
  const inGame = Wg?.ok && Wg.steps.length >= 10;
  P[4] = { s: served.length === need.length && verbs.size >= 3 && inGame ? 3 : (U.use || []).length && inGame ? 2 : pts.length ? 1 : 0,
    ev: `uses in ${served.length}/${need.length} rooms (passages excluded${served.length < need.length ? '; none in ' + need.filter(r => !served.includes(r)).map(r => r.space).join(', ') : ''}); ${(U.use || []).length} use points (${[...verbs].join(', ')}) + ${(B.seats || []).length} seats`,
    ev2: Wg ? `in the game: ${Wg.steps.filter(x => x.ok).length}/${Wg.steps.length} use steps ok (line, counter card, sale, staff refusal, shut at night)` : 'no fresh use-world run', cap: 'S2 use and queue: >= 1 use per room, a bot fires each prompt' };
}
{ // 5 sound: every room an acoustic space with a room tone bed and a tone kind (S6); every portal joins known spaces; foley per use verb
  const known = rooms.filter(r => SPACE[r.space] || OUTDOOR.has(r.space)).length;
  const toned = inRooms.filter(r => BEDS['space_' + r.space]).length, kinds = inRooms.filter(r => RT.roomKind(r)).length;
  const ports = portals.filter(p => [p.a, p.b].every(s => rooms.some(r => r.space === s))).length;
  const foley = RT.VERBS.length;
  const all = known === rooms.length && toned === inRooms.length && ports === portals.length;
  P[5] = { s: all && kinds === inRooms.length && foley >= 12 ? 3 : all ? 2 : known === rooms.length ? 1 : 0, ev: `acoustic space ${known}/${rooms.length}; room tone ${toned}/${inRooms.length}; tone kind ${kinds}/${inRooms.length}; portals joined ${ports}/${portals.length}; foley verbs ${foley}; crowd bed from occupancy (roomsense)` };
}
{ // 6 society: staff from the econ jobs (S5) and prices at a till (S3), a sale rung in the game
  const O = fresh(path.join(REV, 'occupancy', 'occupancy.json')), jobs = O?.jobs, staff = O?.greybox?.staffMax || 0;
  const tills = new Set((U.use || []).filter(u => u.till).map(u => u.till)), Wg = fresh(path.join(REV, 'use', 'world.json'));
  const sold = Wg?.steps?.some(x => /^buy a ticket/.test(x.name) && x.ok);
  const base = jobs && !jobs.vacant && staff;
  P[6] = { s: base && tills.size >= 2 && sold ? 3 : base && tills.size ? 2 : base ? 1 : 0, ev: jobs ? `jobs: ${jobs.posts} posts in ${jobs.facilities} facilities, ${jobs.vacant} vacant; staff on shift up to ${staff}; tills ${[...tills].join(', ') || 'none'}${sold ? '; a ticket sold in the game (wallet down, paper in the satchel, the town\'s books)' : ''}` : 'no fresh occupancy run', cap: 'S2/S3 ticket counter and office till (wave 2)' };
}
{ // 7 seeds: same seed = same building; different seeds differ
  const same = again.hash === runs[0].hash, differ = new Set(runs.map(r => r.hash)).size;
  P[7] = { s: same && differ === runs.length ? 3 : same && differ > 1 ? 2 : same ? 1 : 0, ev: `same seed same hash: ${same}; distinct across ${runs.length} seeds: ${differ}` };
}
{ // 8 time and state: S4 hours over a week, events, and the state parts the shell swaps (shut, watch, show, wet)
  const f = { type: T.facility, name: T.facility, x: 0, z: 0 }; let flips = 0, last = null; const ev = new Set(), lights = new Set();
  for (let m = H.simMinOf(1990, 30, 0); m < H.simMinOf(1990, 37, 0); m += 30) { const st = H.stateAt(f, m); if (last != null && st.open !== last) flips++; last = st.open; for (const e of st.events) ev.add(e.kind); lights.add(st.lights); }
  const parts = new Set((B.states || []).map(x => x.part)), glow = B.glow ? B.glow.children.length : 0;
  const ok = flips >= 6 && ev.size >= 1 && parts.size >= 3 && glow;
  P[8] = { s: ok ? 3 : flips ? 2 : glow ? 1 : 0, ev: `a week: ${flips} open/shut changes, events ${[...ev].join(', ') || 'none'}, lights ${[...lights].join('/')}; state parts ${[...parts].join(', ')}; glow parts ${glow}` };
}
{ // 9 life: S5 people in the building: staff and visitors come and go without sticking, a seated house for shows
  const O = fresh(path.join(REV, 'occupancy', 'occupancy.json'))?.greybox, house = (U.house || []).length;
  const ok = O && O.arrived > 0 && O.arrived === O.left && !O.stuck && !O.ghosted && !O.outAtClose;
  const Bw = fresh(path.join(REV, 'occupancy', 'browser.json'))?.hall || [], show = Bw.filter(x => x.event), seated = Math.max(0, ...show.map(x => x.seated || 0)), bstuck = Bw.some(x => x.stats?.stuck);
  const Tw = fresh(path.join(REV, 'occupancy', 'browser.json'))?.world?.on?.occ, town = Tw?.building === 'town hall' ? Tw.seated || 0 : 0;   // the open world itself, not only the lab page
  const inGame = show.length && seated >= 100 && !bstuck && Bw.some(x => x.staff > 0) && town >= 100;
  P[9] = { s: ok && house && inGame ? 3 : ok && house ? 2 : ok ? 1 : 0, ev2: Bw.length ? `in the game on a show night: up to ${seated} seated (lab), ${town} seated in the town, staff ${Math.max(0, ...Bw.map(x => x.staff || 0))}, stuck ${bstuck ? 'yes' : 0}` : 'no fresh hall run in the game', ev: O ? `grey box day: ${O.arrived} arrived, ${O.left} left, stuck ${O.stuck}, ghosted ${O.ghosted}, left inside at close ${O.outAtClose}, staff up to ${O.staffMax}; house seats ${house}` : 'no fresh occupancy run', cap: 'the town hall itself peopled in the world (occupancy-browser on the hall, wave 2)' };
}
{ // 10 systems: one declaration gives collision, light, acoustics, sign (map icon and uses wait on S2/S7)
  const has = { rooms: rooms.length > 0, portals: portals.length > 0, lights: (U.lights || []).length > 0, sign: !!U.sign, hours: H.TYPES.includes(T.facility), people: (U.house || []).length > 0 || !!U.facility, uses: (U.use || []).length > 0 };
  const n = Object.values(has).filter(Boolean).length;
  P[10] = { s: n === 7 ? 3 : n >= 4 ? 2 : n >= 2 ? 1 : 0, ev: Object.entries(has).map(([k, v]) => `${k} ${v ? 'yes' : 'no'}`).join(', '), cap: '' };
}
{ // 11 collision: every room reachable through portals from outdoors (graph); the walk bot is S1
  const seen = new Set([...OUTDOOR].filter(s => rooms.some(r => r.space === s))), q = [...seen];
  while (q.length) { const s = q.pop(); for (const p of portals) for (const [a, b] of [[p.a, p.b], [p.b, p.a]]) if (a === s && !seen.has(b)) { seen.add(b); q.push(b); } }
  const spaces = [...new Set(inRooms.map(r => r.space))], reached = spaces.filter(s => seen.has(s));
  const W = fresh(path.join(REV, 'buildings', (T.slug || type) + '.walk.json')), bot = W && !W.unreached.length && !W.stuck && !W.falls;
  P[11] = { s: reached.length === spaces.length ? (bot ? 3 : 2) : 1, ev2: W ? `walk bot: ${W.spacesReached}/${W.spaces} reached on foot, stuck ${W.stuck}, falls ${W.falls}` : 'no fresh walk bot run', ev: `rooms reachable from outdoors by portals ${reached.length}/${spaces.length}${reached.length < spaces.length ? ' (unreached: ' + spaces.filter(s => !seen.has(s)).join(', ') + ')' : ''}`, cap: 'S1 walk bot: reach every room on foot, no stuck spot, no fall' };
}
{ // 12 performance: section 10 budget per interior on the low tier: <= 150 draws, <= 150k triangles
  const r = runs[0], ok = r.draws <= 150 && r.tris <= 150000;
  // the real game on the low tier (interiors-browser) rules; the node replay's p99 (interiors.mjs) is noisy under load
  const G = fresh(path.join(REV, 'interiors', 'interiors-browser-low.json')), I = fresh(path.join(REV, 'interiors', 'interiors.json'))?.[T.interiors];
  const sliced = G ? G.ok && G.slices?.over4 === 0 && G.away?.freed >= 1 : I && I.p99 <= 4;
  P[12] = { s: ok ? (sliced ? 3 : 2) : r.tris <= 150000 ? 1 : 0, ev2: G ? `in the game (low tier): inside built in ${G.slices.n} slices, worst ${G.slices.max} ms, ${G.slices.over4} over 4 ms, freed past 60 m ${G.away.freed ? 'yes' : 'no'}` : I ? `node replay: p99 frame ${I.p99} ms (budget 4)` : 'no fresh interiors run', ev: `draws ${r.draws} (budget 150), triangles ${r.tris} (budget 150k), build ${Math.max(...runs.map(x => x.ms))} ms in one go`, cap: 'S1 time-sliced build (<= 4 ms a frame) and frame time inside on the low tier' };
}
P[13] = { s: null, ev: 'needs review' };
P[14] = { s: null, ev: 'needs review' };
{ // 15 edge cases: closed (S4 shut part), night (watch lamp), event crowd (a seated house that refuses when full), a
  // fire alarm empties it, nobody left inside at closing (S5), staff-only rooms (S2), a blocked door (S1 doors re-route)
  const parts = new Set((B.states || []).map(x => x.part)), O = fresh(path.join(REV, 'occupancy', 'occupancy.json'))?.greybox;
  const f = { type: T.facility, name: T.facility, x: 0, z: 0 }; let fire = false;
  for (let d = 0; d < 120 && !fire; d++) for (const e of (H.stateAt(f, H.simMinOf(1990, d, 12)).events || [])) if (e.kind === 'fire alarm') fire = true;
  const fireKinds = (await import(ROOT + '/src/world/events.js')).eventKindsOf(T.facility).includes('fire alarm');
  const cases = { closed: parts.has('shut'), night: parts.has('watch'), crowd: (U.house || []).length > 0 && O && O.refusedFull != null, 'fire alarm': fireKinds, 'out at closing': O && O.outAtClose === 0,
    'staff only': (U.use || []).some(u => u.staffOnly) || rooms.some(r => r.staffOnly), 'blocked door': (b => !!b && b.rerouted > 0 && b.through === 0 && b.audienceLeft === 0 && b.end === 0)(fresh(path.join(REV, 'occupancy', 'occupancy.json'))?.blocked) };
  const n = Object.values(cases).filter(Boolean).length;
  P[15] = { s: n >= 7 ? 3 : n >= 5 ? 2 : n >= 2 ? 1 : 0, ev: Object.entries(cases).map(([k, v]) => `${k} ${v ? 'yes' : 'no'}`).join(', '), cap: '' };
}
P[16] = { s: null, ev: 'needs review' };
{ // 17 UI/UX: S7 door signs and the floor plan on the map from the same rooms; S2 prompts (44 px touch targets) need use points
  const o = B.solid; o.updateMatrixWorld?.(true); let signs = { doors: 0, exits: 0 }, plan = null;
  try { signs = SG.signsFor(o).userData.count; plan = SG.planOf(o); } catch (e) { signs.err = String(e.message).slice(0, 80); }
  const uses = (U.use || []).length;
  const Dv = fresh(path.join(REV, 'use', 'devices.json')), devs = Dv ? Object.entries(Dv.devices).filter(([, d]) => d.steps.every(x => x.ok)).map(([k]) => k) : [];
  const allDev = Dv?.ok && ['laptop', 'ipad', 'phone'].every(k => devs.includes(k)), shown = fresh(path.join(REV, 'use', 'world.json'))?.ok;
  P[17] = { s: uses && signs.doors && plan?.rooms.length ? (allDev && shown ? 3 : 2) : signs.doors || plan?.rooms.length ? 1 : 0, ev: `door signs ${signs.doors}, exit signs ${signs.exits}; floor plan rooms ${plan?.rooms.length ?? 0}; prompts ${uses}${shown ? ' (shown in the game)' : ''}`,
    ev2: Dv ? `devices clean: ${devs.join(', ') || 'none'} (prompt on screen and clear, 44 px touch targets, no HUD overlaps, card whole on screen, a ticket bought by click / tap)` : 'no fresh use-devices run', cap: 'the laptop / iPad / phone check (tests/use-devices.mjs)' };
}

// a reviewer's scores fill the four review pillars only
const NAME = type.replace(/\W+/g, '-');
const revFile = path.join(OUT, NAME + '.review.json');
if (fs.existsSync(revFile)) { const R = JSON.parse(fs.readFileSync(revFile, 'utf8')); for (const k of [3, 13, 14, 16]) if (R[k]) P[k] = { s: R[k].s, ev: 'review: ' + R[k].ev }; }

for (const p of Object.values(P)) if (p.ev2) { p.ev += '; ' + p.ev2; delete p.ev2; }
const PILLARS = ['', 'Dimensions', 'Location', 'Look', 'Interaction', 'Sound', 'Society', 'Seeds', 'Time/state', 'Life', 'Systems', 'Collision', 'Performance', 'Readability', 'Meaning', 'Edge cases', 'References', 'UI/UX'];
const scored = Object.values(P).filter(p => p.s != null), sum = scored.reduce((a, p) => a + p.s, 0);
const avg = sum / 17, pending = 17 - scored.length;
const pass = pending === 0 && scored.every(p => p.s >= 2) && avg >= 2.5;
console.log(`gate: ${type}, seeds ${SEEDS.join(',')}`);
for (let k = 1; k <= 17; k++) console.log(`${String(k).padStart(2)} ${PILLARS[k].padEnd(12)} ${P[k].s == null ? '?' : P[k].s}  ${P[k].ev}${P[k].cap && P[k].s < 3 ? '  [lifts with: ' + P[k].cap + ']' : ''}`);
console.log(`total ${sum} / 51 (avg over 17: ${avg.toFixed(2)}), ${pending} need review -> ${pass ? 'PASS' : 'FAIL'}`);
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, NAME + '.json'), JSON.stringify({ type, seeds: SEEDS, when: new Date().toISOString(), pass, sum, avg: +avg.toFixed(2), pending,
  runs: runs.map(({ b, ...r }) => r), pillars: Object.fromEntries(Object.entries(P).map(([k, v]) => [k, { name: PILLARS[k], ...v }])) }, null, 1));
process.exit(pass ? 0 : 1);
