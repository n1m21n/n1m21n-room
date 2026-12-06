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

// every type the gate knows: how to build it and which plan facility it is. Kits register their types here.
const TYPES = {
  'town hall': { facility: 'town hall', build: async seed => { const { buildTownHall } = await import(ROOT + '/src/world/kits/townhall.js'); return buildTownHall(seed); } },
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

{ // 1 dimensions: ceilings, door widths, step seats (doors' clear height needs door data from S1)
  const ceil = inRooms.filter(r => r.box[4] - r.box[1] >= 2.4).length;
  const doors = portals.filter(p => p.w >= 0.9).length;
  const ok = ceil + doors, all = inRooms.length + portals.length, f = frac(ok, all);
  P[1] = { s: f === 1 ? 2 : f >= 0.9 ? 1 : 0, ev: `ceilings >= 2.4 m ${ceil}/${inRooms.length}; door widths >= 0.9 m ${doors}/${portals.length}`, cap: 'door clear height, stair rise/going, counter heights: S1 door data' };
}
{ // 2 location: placed by the town plan on every seed
  const placed = SEEDS.filter(s => makeTownPlan(s).facilities.some(f => f.name === T.facility)).length;
  P[2] = { s: placed === SEEDS.length ? 2 : 0, ev: `in the town plan on ${placed}/${SEEDS.length} seeds`, cap: 'entrance faces its road, service at the back: needs entrance data (S1)' };
}
P[3] = { s: null, ev: 'needs review' };
{ // 4 interaction: use points the building declares (seats today; S2 adds every use)
  const seats = (B.seats || []).length;
  P[4] = { s: seats ? 1 : 0, ev: `${seats} sit points; no other use points declared`, cap: 'S2 use and queue: >= 1 use per room, a bot fires each prompt' };
}
{ // 5 sound: every room an acoustic space with a room tone bed; every portal joins known spaces
  const known = rooms.filter(r => SPACE[r.space] || OUTDOOR.has(r.space)).length;
  const toned = inRooms.filter(r => BEDS['space_' + r.space]).length;
  const ports = portals.filter(p => [p.a, p.b].every(s => rooms.some(r => r.space === s))).length;
  const all = known === rooms.length && toned === inRooms.length && ports === portals.length;
  P[5] = { s: all ? 2 : known === rooms.length ? 1 : 0, ev: `acoustic space ${known}/${rooms.length}; room tone ${toned}/${inRooms.length}; portals joined ${ports}/${portals.length}`, cap: 'S6 foley per use and a crowd bed by occupancy' };
}
P[6] = { s: 0, ev: 'no staff roster, prices or needs declared', cap: 'S5 people (staff from econ jobs) and S3 till prices' };
{ // 7 seeds: same seed = same building; different seeds differ
  const same = again.hash === runs[0].hash, differ = new Set(runs.map(r => r.hash)).size;
  P[7] = { s: same && differ === runs.length ? 3 : same && differ > 1 ? 2 : same ? 1 : 0, ev: `same seed same hash: ${same}; distinct across ${runs.length} seeds: ${differ}` };
}
{ // 8 time and state: what the building can show by time (glow at night); hours and events come with S4
  const glow = B.glow ? B.glow.children.length : 0;
  P[8] = { s: glow ? 1 : 0, ev: `night glow parts ${glow}; no hours, open/closed or events declared`, cap: 'S4 hours, states, events; the gate jumps the clock' };
}
P[9] = { s: 0, ev: 'no staff or visitors inside', cap: 'S5 people in buildings, seated crowds' };
{ // 10 systems: one declaration gives collision, light, acoustics, sign (map icon and uses wait on S2/S7)
  const has = { rooms: rooms.length > 0, portals: portals.length > 0, lights: (U.lights || []).length > 0, sign: !!U.sign };
  const n = Object.values(has).filter(Boolean).length;
  P[10] = { s: n === 4 ? 2 : n >= 2 ? 1 : 0, ev: Object.entries(has).map(([k, v]) => `${k} ${v ? 'yes' : 'no'}`).join(', '), cap: 'uses (S2), hours (S4), map plan and icon (S7) from the same declaration' };
}
{ // 11 collision: every room reachable through portals from outdoors (graph); the walk bot is S1
  const seen = new Set([...OUTDOOR].filter(s => rooms.some(r => r.space === s))), q = [...seen];
  while (q.length) { const s = q.pop(); for (const p of portals) for (const [a, b] of [[p.a, p.b], [p.b, p.a]]) if (a === s && !seen.has(b)) { seen.add(b); q.push(b); } }
  const spaces = [...new Set(inRooms.map(r => r.space))], reached = spaces.filter(s => seen.has(s));
  P[11] = { s: reached.length === spaces.length ? 2 : 1, ev: `rooms reachable from outdoors by portals ${reached.length}/${spaces.length}${reached.length < spaces.length ? ' (unreached: ' + spaces.filter(s => !seen.has(s)).join(', ') + ')' : ''}`, cap: 'S1 walk bot: reach every room on foot, no stuck spot, no fall' };
}
{ // 12 performance: section 10 budget per interior on the low tier: <= 150 draws, <= 150k triangles
  const r = runs[0], ok = r.draws <= 150 && r.tris <= 150000;
  P[12] = { s: ok ? 2 : r.tris <= 150000 ? 1 : 0, ev: `draws ${r.draws} (budget 150), triangles ${r.tris} (budget 150k), build ${Math.max(...runs.map(x => x.ms))} ms in one go`, cap: 'S1 time-sliced build (<= 4 ms a frame) and frame time inside on the low tier' };
}
P[13] = { s: null, ev: 'needs review' };
P[14] = { s: null, ev: 'needs review' };
P[15] = { s: 0, ev: 'closed, night, crowded, blocked door, inside at closing, staff-only room: none handled yet', cap: 'S1 + S4 + S5' };
P[16] = { s: null, ev: 'needs review' };
P[17] = { s: 0, ev: 'no prompts declared to test on touch, keyboard and mouse', cap: 'S2 prompts (44 px touch targets), S7 floor plan on the map' };

// a reviewer's scores fill the four review pillars only
const NAME = type.replace(/\W+/g, '-');
const revFile = path.join(OUT, NAME + '.review.json');
if (fs.existsSync(revFile)) { const R = JSON.parse(fs.readFileSync(revFile, 'utf8')); for (const k of [3, 13, 14, 16]) if (R[k]) P[k] = { s: R[k].s, ev: 'review: ' + R[k].ev }; }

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
