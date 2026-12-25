// The work tracker sweep. Run from the repo root: node research/open-world/sweep.mjs
// Writes research/open-world/TRACKER.md (the single source) and site/public/worldprogress/index.html (the public page).
// Curated rows below cite a doc by a needle; the sweep turns the needle into file:line and fails if it is gone,
// so a cite never points at a line that moved. Automatic sweeps: the parity ledger, the 17-pillar register, the
// plan 23 pillar table, MASTER-PLAN Part A, doc 19's kits counted from the code, gate warns and fails, code comments.
// Re-run at every commit that moves a row, and in full at every plan close.
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const ROOT = process.cwd(), OW = 'research/open-world';
const MEM = path.join(process.env.HOME, '.claude/projects/-Users-namansoni-music-videos-n1m21n-room/memory');
const read = f => { const p = f.startsWith('memory/') ? path.join(MEM, f.slice(7)) : path.join(ROOT, f); return fs.existsSync(p) ? fs.readFileSync(p, 'utf8').split('\n') : []; };   // a Mac-only memory file may be missing on a cloud machine
const cache = {};
const lines = f => (cache[f] ??= read(f));
function at(f, needle) {
  const L = lines(f);
  if (!L.length && f.startsWith('memory/')) return `${f}:?`;   // the owner's Mac memory file: not here, keep the cite unresolved
  const i = L.findIndex(l => l.includes(needle));
  if (i < 0) throw new Error(`cite gone: ${f} has no "${needle}"`);
  return `${f}:${i + 1}`;
}
const sources = new Set();
const cite = (f, n) => { sources.add(f); return at(f, n); };
const today = new Date().toISOString().slice(0, 10);
const head = execSync('git log -1 --format=%h', { cwd: ROOT }).toString().trim();
const C7 = execSync('git log --format=%h -1 --grep="^C7"', { cwd: ROOT }).toString().trim() || 'uncommitted';

// status: done · part · open · owner (waits on the owner) · stale (the source's status is old; re-check in the audit)
const S = { done: '✅ done', part: '🟡 part', open: '⬜ open', owner: '🔶 owner', stale: '❔ stale', no: '✖ not doing' };
const sections = [];
const sec = (title, note, rows) => sections.push({ title, note, rows });
const R = (id, what, status, gate, commit, f, needle) => ({ id, what, status, gate: gate || '', commit: commit || '', cite: cite(f, needle) });

// ---------------------------------------------------------------- plan 26 · look and life
const P26 = `${OW}/26-look-and-life.md`;
sec('Plan 26 · Look and life', 'The town feels like a place. Ranked gate-first; speed budget on every block. Audit: 26-world-audit.md (town 1.38).', [
  R('D0', 'Speed budget: browser frame probe, laptop and phone, fix the top 3 costs (laptop passes; phone door, room and drive still over)', 'part', 'play/frames.mjs', '301aea1', P26, '| D0 |'),
  R('D1', 'Settings (music, sfx, ambience, camera shake, quality) and a first minute with no tutorial', 'done', 'play/settings.mjs 6/0', '972bb26', P26, '| D1 |'),
  R('D2', 'Light and grade: sun, sky, clouds and shadow by hour; one grade per hour (built c77d7bf, gate 66/0; owner scores the sheet)', 'part', 'look-spots 10 spots × 5 hours', '', P26, '| D2 |'),
  R('D3', 'Surfaces and dressing: wear, street dressing, variety, pop-in; car looks finish (24 V2)', 'part', 'mat-scan, play/popin.mjs', 'pop-in done c3797ba (0 visible swaps); materials tagged 6b15161; poles and wires in; signs, litter, plants, tanks, variety and car looks next', P26, '| D3 |'),
  R('D4', 'Music and ambience: jukebox on the car radio, in shops and public places, low and light', 'open', 'play/music-places.mjs (not written)', '', P26, '| D4 |'),
  R('D5', 'Weather: rain you see, puddles, umbrellas, clouds, storms', 'open', 'play/states.mjs (not written)', '', P26, '| D5 |'),
  R('D6', 'Interiors that work: each building its own actions, staff at work, interior look', 'open', 'play/npc-use.mjs (not written)', '', P26, '| D6 |'),
  R('D7', 'Bodies: gaits, foot IK on stairs, roof access (24 M1, M2)', 'open', 'play/gaits.mjs, play/stairs.mjs', '', P26, '| D7 |'),
  R('D8', 'Town life: schedules, haat, festivals, police, ambulance, talk to anyone (24 M3)', 'open', 'play/day-life.mjs, play/npc-talk.mjs', '', P26, '| D8 |'),
  R('D9', 'Animals: dogs, cows, goats, crows, pigeons, cats, egrets', 'open', 'play/animals.mjs (not written)', '', P26, '| D9 |'),
  R('D10', 'New vehicles and engine by rpm (24 V3, V4)', 'open', 'traffic-view, riders, ride-walls, drive-feel', '', P26, '| D10 |'),
  R('D11', 'Water and nature: flowing river, ghats, boats, fishing, a sloped road', 'open', 'play/river.mjs (not written)', '', P26, '| D11 |'),
  R('D12', 'Things to do: kites, street cricket, carrom, collectibles, phone, waypoints, small jobs', 'open', 'play/activities.mjs (not written)', '', P26, '| D12 |'),
  R('D13', 'Camera and HUD feel: lag and lean, pull-in indoors, HUD fade, tap bot', 'open', 'play/hud, tap-bot, camera', '', P26, '| D13 |'),
  R('D14', 'Rail: track, crossings, platforms, trains on a timetable (24 V5)', 'open', 'play/rail.mjs (not written)', '', P26, '| D14 |'),
  R('D15', 'Far town as models, windows that light by household; streaming with no hitch', 'open', 'play/frames.mjs hitch, horizon-probe', '', P26, '| D15 |'),
]);

// ---------------------------------------------------------------- plan 25 · contact
const P25 = `${OW}/25-contact.md`;
sec('Plan 25 · Contact', 'Every thing that can touch every other thing. Gate first; every gate measures per vertex.', [
  R('C1', 'Solid traffic: his car, traffic and parked cars are bodies', 'done', 'play/contact.mjs 125/0', '2ef03b4', P25, '| C1 Solid traffic'),
  R('C2', 'People: he and every walker are capsules', 'done', 'play/contact.mjs person', '0f18633', P25, '| C2 People'),
  R('C3', 'Car into person: stagger, knock down, thrown', 'done', 'play/contact.mjs', '1f55e3a', P25, '| C3 Car into person'),
  R('C4', 'Knock props: bins and parked bikes tip, slide, settle', 'done', 'play/contact.mjs', '2f93ed4', P25, '| C4 Knock props'),
  R('C5', 'Damage: dents, lamp out, cracked glass, smoke, stall', 'done', 'play/damage.mjs 52/0', '9872819', P25, '| C5 Damage'),
  R('C6', 'Two-wheelers throw the rider; falls from height', 'done', 'play/falls.mjs 45/0, falls-c 13/0', '98d2f8c', P25, '| C6 Two-wheelers'),
  R('C7', 'Ground: pitch and roll on kerbs, squat, dive, corner roll', 'done', 'play/drive-feel.mjs 18/0', C7, P25, '| C7 Ground'),
  R('C2+', 'Crowd reaction (witnesses look, a word); stagger stills at street level', 'open', 'rides on M3', '', P25, 'Still open in C2'),
  R('C3+', 'A real ragdoll (today a fall clip on the rig)', 'open', '', '', P25, 'Still open in C3'),
  R('C4+', 'Poles, signs, stall crates, cones; kicking a bin on foot', 'open', '', '', P25, 'Still open in C4'),
  R('C5+', 'Repair (garage or a new car); doors and bonnet that come loose', 'open', '', '', P25, 'Still open in C5'),
  R('C6+', 'Dents on two-wheelers; town riders with no clear 9 m run skipped (warn)', 'open', 'falls-c warn', '', P25, 'Still open in C6'),
  R('C7+', 'No sloped road in the spiral town to test pitch on (warn)', 'open', 'drive-feel warn', '', P25, 'Still open in C7'),
]);

// ---------------------------------------------------------------- plan 24 · bodies and vehicles
const P24 = `${OW}/24-bodies-and-vehicles.md`;
sec('Plan 24 · Bodies and vehicles', 'Move, sit, ride and drive like an AAA open world. Open blocks fold into plan 26.', [
  R('V1', 'Seats: cabin, glass, doors, get in and out, cockpit', 'done', 'play/seats.mjs 118/0', '5d7a083, 89555fc', P24, '| V1 Seats'),
  R('V2', 'Car looks: design families, paint, dirt. Paint by street share done; families, dirt and the line-up sheet open', 'part', 'look-spots + line-up sheet', '89555fc', P24, '| V2 Car looks'),
  R('V3', 'New kinds: autos, cycle rickshaw, tempo, lorry, tanker, tractor, buses', 'open', 'traffic-view, riders, ride-walls', '', P24, '| V3 New kinds'),
  R('V4', 'Driving feel. Done: dents (C5), roll, pitch, squat, dive (C7). Open: skids, gears, engine by rpm, stop distance and turning circle against real figures', 'part', 'play/drive-feel.mjs', 'C5, C7', P24, '| V4 Driving feel'),
  R('V5', 'Rail: track, crossings, platforms, trains on a timetable, board and ride', 'open', 'play/rail.mjs (not written)', '', P24, '| V5 Rail'),
  R('M1', 'Gaits: walk, jog, run, sprint, tired, with bags; start, stop, turn clips', 'open', 'play/gaits.mjs (not written)', '', P24, '| M1 Gaits'),
  R('M2', 'Stairs and falls. Done: stairs gate, falls by height (C6). Open: foot IK on treads, handrail hand, roof access', 'part', 'play/stairs.mjs, play/falls.mjs', '671ded0, 98d2f8c', P24, '| M2 Stairs and falls'),
  R('M3', 'People: talk to anyone, ask the way, follow, shove; NPCs on benches and as passengers', 'open', 'play/npc-talk.mjs (not written)', '', P24, '| M3 People'),
]);

// ---------------------------------------------------------------- plan 23 · score lift
const P23 = `${OW}/23-score-lift.md`;
sec('Plan 23 · Score lift', 'Every pillar at 2, the town at 2.5. Signed off; the owner scores Look.', [
  R('A0', '10 review spots shot day and night (look-spots gate exists; the full 10-spot baseline is not checked)', 'part', 'play/look-spots.mjs', 'ad2592f', P23, '| A0 |'),
  R('A1', 'References for the 10 spots: one sheet each, ours beside the reference', 'open', '', '', P23, '| A1 |'),
  R('A2', 'Look rebuild: containers, walls, junction apron, night lights', 'done', 'play/look-spots.mjs', 'ad2592f, 3b16e16, 96d507e', P23, '| A2 |'),
  R('A3', 'Reviewer pass on the 10 spots', 'open', '', '', P23, '| A3 |'),
  R('A4', 'Collision in the browser: stairs and physics suites', 'done', 'play/stairs.mjs', '671ded0', P23, '| A4 |'),
  R('A5', 'Hands on real furniture in 10 kit A rooms in town (use-verbs passes on boxes, not yet on town furniture)', 'part', 'play/use-verbs.mjs 76/76', 'b61f112', P23, '| A5 |'),
  R('A6', 'Score block 1, preview, owner looks', 'open', '', '', P23, '| A6 |'),
  R('B1', 'Browser frame-time probe, desktop and tablet; fix the top 3 costs', 'open', 'play/frames.mjs (not written)', '', P23, '| B1 |'),
  R('B2', 'Plan 21 A merged (done); edge-of-town shot and location audit open', 'part', 'play/location-audit.mjs (not written)', '4a1b008', P23, '| B2 |'),
  R('B3', 'Label-free read test: name 10 buildings from 30 m', 'open', 'play/read-30m.mjs (not written)', '', P23, '| B3 |'),
  R('B4', 'UI on phone, iPad, laptop: tap targets, thumb zones, tap bot', 'part', 'play/hud.mjs; tap-bot not written', '', P23, '| B4 |'),
  R('B5', 'Warden doors stop visitors; NPC staff play work clips; queues at 3 counters', 'part', 'play/life-solids.mjs; npc-use not written', '', P23, '| B5 |'),
  R('B6', 'Foley per use verb, listening walk, loudness', 'open', 'play/listen-walk.mjs (not written)', '', P23, '| B6 |'),
  R('B7', 'Monsoon and wet state: rain, puddles, umbrellas, day → night → rain → dry', 'open', 'play/states.mjs (not written)', '', P23, '| B7 |'),
  R('B8', 'Edge list: rain, can\'t afford, save mid-action, vehicle at a counter, two at one seat', 'open', 'edge-cases.mjs', '', P23, '| B8 |'),
  R('B9', 'Score block 2, preview, owner looks', 'open', '', '', P23, '| B9 |'),
  R('C1', 'Doors that swing (cars done in V1; buildings open), vertex probe on climb and riders, reach anticipation, water at basins', 'part', '', '5d7a083', P23, '| C1 | 4, 11'),
  R('C2', 'Second look pass to "no clear loss" at all 10 spots', 'open', '', '', P23, '| C2 | 3, 16'),
  R('C3', 'Far building models at plan heights, instanced', 'open', '', '', P23, '| C3 | 1'),
  R('C4', 'Save mid-errand; mandi → kirana stock chain live', 'open', '', '', P23, '| C4 | 10'),
  R('C5', 'Closing a place has a town effect: needs, rerouting, a news line', 'open', '', '', P23, '| C5 | 6'),
  R('C6', 'Final score, preview', 'open', '', '', P23, '| C6 | —'),
]);

// ---------------------------------------------------------------- older plans: what is still open in each
const P21 = `${OW}/21-pillar-lift.md`, P22 = `${OW}/22-first-principles.md`, W19 = `${OW}/19-wave-status.md`, P19 = `${OW}/19-building-programme.md`;
sec('Plans 08–22 · still open', 'Each row is a "next", "still open" or pending line in an older plan.', [
  R('22-R', 'Plan 22 roots R6, R1, R3, R4, R2 done', 'done', 'play gates', 'b8975de, 7c9029c, cf1dc57, f151a80, 3263a40', P22, 'R6 → R1 → R3 → R4 → R2 → R5'),
  R('22-R5', 'Plan 22 R5 look: folded into plan 23 A2 (done) and A3 (open)', 'part', '', 'ad2592f', P22, '- **R5: look.**'),
  R('21-A6', 'Plan 21 A6 look review in the browser (carried into plan 23 A3)', 'open', '', '', P21, 'A6 look review waits for a browser'),
  R('21-debt1', 'Occupancy visitors do not collide (could pass warden doors)', 'open', 'B5', '', P21, 'Occupancy visitors don\'t collide'),
  R('21-debt2', 'Floors above ground have no rooms; the warden is on floor 0 only', 'open', '', '', P21, 'Floors above ground have no rooms'),
  R('21-debt3', 'Lot cars fixed at chunk plan while mayPark reads the live hour', 'open', '', '', P21, 'Lot cars are fixed when a chunk'),
  R('21-debt4', 'Sign boards have one canvas each (cost)', 'open', '', '', P21, 'Sign boards have one canvas each'),
  R('21-carry1', 'Old chunk-build step hitches (townblocks up to 104 ms)', 'stale', '', '', P21, 'Remaining hitches from the old chunk-build step'),
  R('21-carry2', 'Pedestrian grow step up to 76 ms the first time: split the face step', 'stale', '', '', P21, 'The `grow` step in pedestrians'),
  R('21-merge', 'Merge into world/integrate (owner OK)', 'done', 'fast-forward from world/p23-a, not pushed', '849af72', P21, 'With the owner\'s OK, merge into `world/integrate`'),
  R('19-glitch1', 'One slow build step (~470 ms street or jungle piece)', 'stale', 'glitch', '', P19, '**One slow build step.**'),
  R('19-glitch2', 'Car detectors only run in planted-bug mode (no 6 m street)', 'stale', 'glitch', '', P19, '**No 6 m street.**'),
  R('19-hero', 'heroCore in main.js created but never ticked', 'stale', '', '', W19, 'heroCore in main.js is created but never ticked'),
  R('19-S1', 'S1 stage side steps: owner OK pending', 'open', 'owner OK 12-08', '', W19, 'Owner OK pending: S1 stage side steps'),
  R('20-era', 'Era ranges per kit (old and new stock in one room): owner\'s call', 'open', 'owner yes 12-08: in D3 building variety', '', `${OW}/20-detail-pass.md`, 'Era ranges per kit'),
  R('13-pick', 'Plan 13 light: owner picks on the PCSS sheet, rain reflections, the full sheet', 'open', 'owner 12-08: Claude picks the best', '', `${OW}/13-real-light-plan.md`, '| 8 | Full sheet beside the references'),
  R('13-MDN', 'Owner picks for blocks M, D, N sheets', 'open', 'owner 12-08: Claude picks', '', `${OW}/13-real-light-plan.md`, 'Owner picks for Blocks M, D, N sheets are still pending'),
  R('12-side', 'Outdoor bounce, wind probe on JS laundry, dense woods build cost', 'open', '', '', `${OW}/12-fundamentals-plan.md`, 'Small open items kept on the side'),
  R('10-stall', 'With the CPU slowed 4×, frames stall 100–500 ms while streets build', 'stale', 'walk-perf --slow', '', `${OW}/10-smooth-dense-plan.md`, 'Still open: with the CPU slowed'),
  R('11-P', 'Parity P1, P2, P3 blocks (the ledger rows below are their content)', 'part', 'parity/*.mjs', '', `${OW}/11-game-parity-plan.md`, '3. P1, then P2, then P3'),
  R('09-C1', 'Civilisation C1 one spine: water and energy as goods, disasters, the stylised-facts lab', 'open', 'S1, S2, S8, S9', '', `${OW}/09-civilisation.md`, '| **C1 · One spine**'),
  R('09-C2', 'Civilisation C2 the collective mind: lite minds for every citizen', 'open', 'S12, S13', '', `${OW}/09-civilisation.md`, '| **C2 · The collective mind**'),
  R('09-C3', 'Civilisation C3 the ratchet: know-how, teaching, invention, tech tree', 'open', 'S3, S4, S10', '', `${OW}/09-civilisation.md`, '| **C3 · The ratchet**'),
  R('09-C4', 'Civilisation C4 bodies and power: health, SEIR, conflict, a rival polity', 'open', 'S5, S6, S7, S11', '', `${OW}/09-civilisation.md`, '| **C4 · Bodies and power**'),
  R('08-E2', 'Economy E2 ideas, invention, sanctions, naming', 'open', 'M7', '', `${OW}/08-economy-first-principles.md`, '**E2** stage 3'),
  R('08-E3', 'Economy E3 regimes R1–R8 and sheets', 'open', 'M6, M9', '', `${OW}/08-economy-first-principles.md`, '**E3** stage 4'),
  R('08-E4', 'Economy E4 the social layer off tables (allowlist scanner first)', 'open', 'social-literals.mjs', '', `${OW}/08-economy-first-principles.md`, '**E4** the rest of the social layer'),
  R('06-gaps', 'Weather: Open-Meteo terms (owner), ERA5 tables, style talks, Kuwahara benchmark', 'open', '', '', `${OW}/06-weather-look-qa.md`, '## Gaps to close next'),
  R('HANDOVER', 'HANDOVER.md "CURRENT THREAD" is dated 12-06 (spiral town); refresh it to point at this tracker', 'stale', '', '', 'HANDOVER.md', '## CURRENT THREAD'),
]);

// ---------------------------------------------------------------- doc 19 · waves and kits (counted from the code)
const kitTypes = {
  A: ['library', 'ward reading room', 'coaching centre', 'dispensary', 'health centre', 'nursing home', 'hospital', 'clinic', 'vet clinic', 'police outpost', 'police station', 'court and sub-jail', 'municipal council', 'taluka office', 'utility offices', 'post office', 'bank', 'co-op society', 'offices', 'office block', 'telephone exchange', 'old age home', 'orphanage', "women's hostel"],
  B: ['anganwadi', 'nursery', 'primary school', 'secondary school', 'college', 'ITI'],
  C: ['community hall', 'cinema', 'pool, gym and indoor hall'],
  D: ['fire station', 'bus depot', 'tram depot', 'goods yard', 'mandi and cold storage', 'slaughterhouse', 'fish landing', 'water works', 'sewage pumping station', 'sewage treatment plant', 'substation', 'dump and recycling yard', 'industrial estate', 'petrol pump', 'bus stand', 'interstate bus stand', 'railway station', 'jetty and boatyard'],
  E: ['weekly market (haat)', 'covered market', 'kirana', 'chemist', 'hotel'],
  F: ['hill temple', 'place of worship', 'cremation ground', 'cemetery', 'dhobi ghat'],
  G: ['tot lot', 'ward park', 'playing field', 'stadium', 'maidan', 'botanical garden', 'parking', 'auto stand', 'public toilet', 'hill water tank', 'ward water tank', 'waste collection point'],
};
const kitName = { A: 'public', B: 'schools', C: 'halls', D: 'sheds and yards', E: 'markets', F: 'worship', G: 'open ground' };
const docCount = { A: 110, B: 92, C: 8, D: 21, E: 80, F: 31, G: 118 };
const { makeTownPlan } = await import(path.join(ROOT, 'site/src/world/townplan.js'));
const { PUBLIC } = await import(path.join(ROOT, 'site/src/world/kits/public.js'));
const plan = makeTownPlan(1), n = {};
for (const f of plan.facilities) n[f.name] = (n[f.name] || 0) + 1;
for (const l of plan.lots) if (!['home', 'tower', 'site', 'village'].includes(l.use)) n[l.use] = (n[l.use] || 0) + 1;
const built = new Set(Object.keys(PUBLIC)), homes = plan.lots.filter(l => l.use === 'home').length;
const kits = Object.entries(kitTypes).map(([k, types]) => {
  const count = types.reduce((s, t) => s + (n[t] || 0), 0);
  const done = types.filter(t => built.has(t)), doneB = done.reduce((s, t) => s + (n[t] || 0), 0);
  return { k, name: kitName[k], types: types.length, count, doc: docCount[k], typesBuilt: done.length, built: doneB, rest: types.filter(t => !built.has(t)), cite: cite(P19, `### Kit ${k},`) };
});
const hall = n['town hall'] || 0, total = kits.reduce((s, k) => s + k.count, 0) + hall;
const builtAll = kits.reduce((s, k) => s + k.built, 0) + hall;
sec('Doc 19 · Waves', 'The building programme: every one of the town\'s buildings fully enterable, kit by kit.', [
  R('W0', 'Integrate branches, townplan fix, gate.mjs', 'done', 'tests/gate.mjs', '18f3412', W19, '## Wave 0: done'),
  R('W1', 'Systems S1–S7 in grey-box rooms', 'done', '', '099feb4', W19, '## Wave 1: merged'),
  R('W2', 'Town hall to gate PASS (every pillar ≥ 2, avg ≥ 2.5); card plan 2.76', 'part', 'tests/gate.mjs', 'f3b24c5', W19, '- Wave 2: town hall vertical slice'),
  R('W3', 'Room packs P1–P8: 63 room kinds', 'done', 'detail-check.mjs, pack-p1..p8', '9ff9069, b315b85', W19, '## Earlier (2026-12-07): Wave 3, room packs'),
  R('W4a', `Kit A: ${kits[0].typesBuilt} of ${kits[0].types} types built (${kits[0].built} buildings + the town hall)`, 'part', 'kita-* gates', '3959b36', P19, '| 4a | kit A'),
  R('W4b', 'Kit F (hill temple first) and kit E (haat first)', 'open', '', '', P19, '| 4b | kit F'),
  R('W4c', 'Kits B, D, G, C', 'open', '', '', P19, '| 4c | kit B'),
  R('W5', 'Whole-town pass: every type at night, in monsoon, on a crowded day; low-tier perf', 'open', '', '', P19, '| 5 | whole-town pass'),
  R('Homes', 'Homes: 2,364 lots on a separate track (homes kit builds them)', 'part', '', '', P19, '| Homes (2,348 lots)'),
]);

// ---------------------------------------------------------------- owner's asks still open
const MEMF = 'memory/n1m21n-room-project.md';
sec('Owner asks for plan 26 (queued after plan 25)', 'From the owner, relayed 2026-12-08. Plan 26 is written at research/open-world/26-*.', [
  R('26-audit', 'Whole-world audit: every town part scored 0–3 on the 17 pillars, measured (town 1.38, 0 parts pass)', 'done', '26-audit.mjs', '', `${OW}/26-world-audit.md`, '**Town:'),
  R('26-look', 'Main ask: general look and feel. Light and shadow by time, materials, grade and post, pop-in and LOD, dressing and signage, variety, density, animation, camera, HUD', 'open', '', '', MEMF, 'Look-and-feel audit areas'),
  R('26-music', 'Music: the owner\'s tracks and the jukebox playlist on the car radio, in shops and public places, low and light', 'open', '', '', MEMF, 'music = owner'),
  R('26-tut', 'No first-minute tutorial', 'open', '', '', MEMF, 'NO first-minute tutorial'),
  R('26-set', 'Settings: quality, volume (music, sfx, ambience), camera shake off', 'open', '', '', MEMF, 'basic settings'),
  R('26-speed', 'A speed budget checked every block, on phone and laptop', 'open', '', '', MEMF, 'speed budget'),
  R('26-areas', 'New areas: weather and time, sound, interiors, town life, animals, things to do, water and nature, camera and HUD, performance and streaming', 'open', '', '', MEMF, 'New areas: weather'),
  R('26-int', 'Interiors: each building its own actions (counter, queue, check-up, borrow a book) with start, loop and end clips and props; staff working; an interior look pass. Today most use points are sit', 'open', '', '', MEMF, 'Plan 26 interiors'),
]);

// ---------------------------------------------------------------- MASTER-PLAN: owner picks and Part A (status as of 12-05)
const MP = `${OW}/MASTER-PLAN.md`;
const partA = [];
lines(MP).forEach((l, i) => {
  const m = l.match(/^\| (\d+) \| (.+?) \| (.+?) \| (.+?) \|$/);
  if (!m || i < 37) return;
  const st = m[3];
  if (!/⬜|🟡|🔁/.test(st)) return;
  sources.add(MP);
  partA.push({ id: 'A' + m[1], what: m[2].replace(/\s*\(12-0\d(, 12-0\d)?\)/, ''), status: 'stale', gate: st.replace(/\|/g, '/').slice(0, 90), commit: '', cite: `${MP}:${i + 1}` });
});
sec('MASTER-PLAN · Part A asks not closed', 'Status column as written on 12-05 (stale): many have moved since in plans 12–25. The audit re-checks each.', partA);
// the owner's answers in the tracker comments, 12-08
const PICKED = [['print vs paint', 'owner 12-08: Claude picks'], ['Material library', 'owner 12-08: a standard AAA texture library'], ['Café', 'owner 12-08: yes, needed'], ['Shops', 'owner 12-08: yes, needed']];
const picks = [];
lines(MP).forEach((l, i) => {
  if (i > 36 || !/pending/.test(l) || !l.startsWith('| 1')) return;
  const m = l.split('|');
  const said = PICKED.find(([k]) => m[1].includes(k));
  picks.push({ id: m[1].trim().split(' ')[0], what: m[1].trim(), status: said ? 'open' : 'owner', gate: said ? said[1] : 'owner pick', commit: '', cite: `${MP}:${i + 1}` });
});
sec('MASTER-PLAN · Block 1 owner picks pending', 'Picks the owner has not made, as of 12-05.', picks);

// ---------------------------------------------------------------- pillars: town scores (plan 23 §2) and the register
const pill = [];
lines(P23).forEach((l, i) => {
  const m = l.match(/^\| (\d+) \| (\w[\w /]*?) \| \**(\d)\** \| (.+) \|$/);
  if (!m || i > 40) return;
  sources.add(P23);
  if (+m[3] < 3) pill.push({ id: 'P' + m[1], what: `${m[2]} at ${m[3]}: ${m[4]}`, status: 'stale', gate: 'pillars/town.json', commit: '', cite: `${P23}:${i + 1}` });
});
sec('17 pillars · town scores under 3', 'Scored 2026-12-07 (sum 32/51, avg 1.88). Plans 23–25 have moved several since; the audit rescores, measured.', pill);
const QP = `${OW}/17-quality-pillars.md`, reg = [];
lines(QP).forEach((l, i) => {
  if (!/^\| [a-z(]/.test(l) || i < 80) return;
  const c = l.split('|').map(s => s.trim());
  const thing = c[1], group = c[2], scores = c.slice(4, 21);
  if (!group || /^(Thing|---)/.test(thing)) return;
  sources.add(QP);
  if (/acoustics/.test(thing)) scores.forEach((s, k) => { if (/^[0-2]$/.test(s)) reg.push({ id: `reg-ac-${k + 1}`, what: `Room acoustics: pillar ${k + 1} at ${s}`, status: 'open', gate: '', commit: '', cite: `${QP}:${i + 1}` }); });
  else if (/✗/.test(l)) reg.push({ id: 'reg-' + group, what: `${thing}: judged failing (✗), redo on the shared item system`, status: 'open', gate: 'card', commit: 'fb72d27', cite: `${QP}:${i + 1}` });
  else if (!/card\]/.test(l)) reg.push({ id: 'reg-' + group, what: `${thing}: no spec card yet${scores.some(s => s === '~') ? ' (parts there, not scored)' : ''}`, status: 'open', gate: 'card', commit: '', cite: `${QP}:${i + 1}` });
});
sec('17 pillars · register rows without a card', 'Every building, prop, item or action gets a card scored on 17 pillars before it is built.', reg);

// ---------------------------------------------------------------- parity ledger: every rule not ok / fixed / n/a
const LED = `${OW}/parity/ledger.md`;
const since = { 'D3.01': 'vault, 3263a40', 'D4.09': 'hand IK on bars, e6cbc4f', 'D5.12': 'lens jolt, 2ef03b4', 'D1.01': 'capsules, 0f18633', 'D2.01': 'one box world, b8975de', 'D11.': 'seats, 5d7a083', 'D14.': 'dents, 9872819', 'D4.06': '', 'D28.': '' };
const led = [];
lines(LED).forEach((l, i) => {
  const c = l.split('|').map(s => s.trim());
  if (!/^D\d+\.\d+$/.test(c[1] || '')) return;
  const st = (c[5] || '').split(' ')[0];
  if (!['miss', 'bug', 'part', 'new'].includes(st)) return;
  sources.add(LED);
  const hint = Object.entries(since).find(([k, v]) => v && c[1].startsWith(k));
  led.push({ id: c[1], what: c[2], status: hint ? 'stale' : st === 'part' ? 'part' : 'open', gate: `${st}${hint ? ' → likely moved (' + hint[1] + ')' : ''}`, commit: '', cite: `${LED}:${i + 1}` });
});
sec('Parity ledger · rules not closed', 'States as of round R2 (12-05). "new" rows have the owner\'s yes (R3). Rows plans 22–25 likely moved are marked to re-check.', led);

// ---------------------------------------------------------------- gates: fails and warns from the last runs
const GT = 'build-cache/review/tests', gates = [];
for (const f of fs.readdirSync(path.join(ROOT, GT)).filter(f => /^play-[a-z-]+\.json$/.test(f) && !/dbg|probe|cost|bones/.test(f)).sort()) {
  const j = JSON.parse(fs.readFileSync(path.join(ROOT, GT, f), 'utf8'));
  const seen = new Set();
  for (const r of j.rows || []) {
    if (r.kind !== 'warn' && r.kind !== 'fail') continue;
    const key = r.group.replace(/^[a-z]+:/, '*:');
    if (seen.has(r.kind + key)) continue; seen.add(r.kind + key);
    const spec = `site/tests/play/${f.slice(5, -5)}.mjs`;
    gates.push({ id: j.suite, what: `${r.group}: ${r.msg.slice(0, 140)}`, status: r.kind === 'fail' ? 'open' : 'part', gate: `${r.kind} (${String(j.when).slice(0, 10)})`, commit: '', cite: fs.existsSync(path.join(ROOT, spec)) ? (sources.add(spec), spec) : `${GT}/${f}` });
  }
}
gates.push({ ...R('flake', 'contact person>two:pass flaked once on 12-08 (rerun clean)', 'part', 'flaky', '', 'site/tests/play/contact.mjs', "'person>two:pass'") });
sec('Gates · fails, warns and flakes', 'From the last run of each play gate (build-cache/review/tests). A warn is a known limit, not a pass.', gates);

// ---------------------------------------------------------------- code: "later" and stub comments
const code = [];
const codeHits = execSync(`grep -rnE "\\blater\\b|stub (fallback|hours)|S4 stub|until S4 lands" site/src --include='*.js' || true`, { cwd: ROOT }).toString().trim().split('\n');
for (const h of codeHits) {
  const m = h.match(/^([^:]+):(\d+):(.*)$/); if (!m) continue;
  const t = m[3].trim();
  if (!/\/\/|\/\*|^\*/.test(t) || /thought|bank|lines first|patch for you|saving that/.test(t)) continue;      // only comments, not game text
  if (!/(sim later|lives here later|More nations later|S4 stub|until S4 lands)/.test(t)) continue;
  sources.add(m[1]);
  code.push({ id: path.basename(m[1]), what: t.replace(/^\/\/\s*|^\*\s*/, '').slice(0, 140), status: 'open', gate: '', commit: '', cite: `${m[1]}:${m[2]}` });
}
const todo = execSync(`grep -rnE "TODO|FIXME" site/src --include='*.js' | wc -l`, { cwd: ROOT }).toString().trim();
sec('Code · later and stub notes', `No TODO or FIXME in site/src (${todo} found). These comments name work left for later.`, code);


// ---------------------------------------------------------------- owner ask 2026-12-08: animals and transport, by where they live
// Each row names its place in the town so it makes sense there: the river (26 m, ghats, dhobi ghat), the creek and jetty,
// the sea and beach, the jungle hills, the market and streets. Small to very large. Today none of these is in the world.
const LIFE = [
  ['A1', 'Tiny: butterflies, dragonflies over the river, fireflies at night (most in the jungle; owner asked 12-08), ants on spilled sugar', 'D9 · near the hero only, cheap sprites'],
  ['A2', 'Small birds: sparrows, mynahs, pigeons that lift off as he walks, crows on wires and bins', 'D9 · streets, market, rooftops'],
  ['A3', 'Small ground life: squirrels on trees, geckos on lit walls at night, frogs at the ghat in rain, rats at the market bins', 'D9 + D5 rain'],
  ['A4', 'Street dogs: sleep in shade, follow food, bark at night, move out of the road', 'D9 · every ward; play/animals.mjs'],
  ['A5', 'Cats: on walls, shop counters and windows; run from dogs', 'D9 · lanes and shops'],
  ['A6', 'Hens and roosters in yards; a rooster at dawn', 'D9 · edge wards, by the hour'],
  ['A7', 'Monkeys (macaques) on roofs and wires, steal food from stalls', 'D9 · jungle edge and temples'],
  ['A8', 'Water birds: ducks on the river and tanks, egrets on the banks and behind cattle, a kingfisher at the jetty, gulls at the sea', 'D9 + D11'],
  ['A9', 'Birds in the sky: black kites circling, crows at dusk, a flock crossing the sun', 'D9 · sky, by the hour'],
  ['A10', 'Fish you can see: jumping in the river, in the fishing boats, on the market slab', 'D11 + gap-fish'],
  ['A11', 'Shore life: crabs on the sand, a turtle at the creek, dolphins far out at sea (rare)', 'D11 · beach and creek'],
  ['A12', 'Large: goats on the verge, cows lying in the road (cars slow and go round), pigs by the drain', 'D9 · traffic must treat them as bodies'],
  ['A13', 'Very large: buffaloes wallowing in the river at noon, a bullock pulling a cart', 'D9 + D11'],
  ['A14', 'Very large and rare: a temple elephant on festival days only', 'D8 festivals · owner yes'],
  ['A15', 'Jungle: deer, peacocks, wild boar seen from the hill road; never in the town', 'D9 · jungle band'],
  ['L1', 'Auto-rickshaws: the town\'s main taxi; stands at the market and bus stand', 'D10 · traffic mix'],
  ['L2', 'Service on land: police jeep on patrol, ambulance with siren to the clinic, fire engine from the fire station', 'D8 + D10 · each from its building, on a call'],
  ['L3', 'Work trucks: lorries on the highway, tempo loads at the market, water tanker, garbage truck at dawn, LPG truck', 'D10 · by the hour and place'],
  ['L4', 'Buses: town bus on its route with stops, school bus at 8 and 2, long-distance bus at the stand', 'D10 · bus stops exist today'],
  ['L5', 'Slow road life: tractors with trailers, bullock carts, handcarts, cycle-rickshaws, delivery cycles', 'D10 · edge wards and market'],
  ['L6', 'Trains: track, crossing gates, platform, trains on a timetable', 'D14'],
  ['W1', 'River: country boats and rowboats, a fishing boat with a net, a small ferry across at the ghat', 'D11 · boats move on the water, he can ride the ferry'],
  ['W2', 'Creek and jetty: fishing trawlers moored and leaving at dawn, a boatyard with a hull on blocks', 'D11 · boats today are beach dressing only'],
  ['W3', 'Sea: fishing fleet on the horizon at dawn, a cargo ship far out, a coast guard boat', 'D11 · far, silhouettes'],
  ['W4', 'He can row or take a boat on the river (enter, steer, leave at a ghat)', 'D11 · owner yes'],
  ['S1', 'Air: an airliner high over with a contrail, a small plane, a helicopter for an emergency (rare)', 'D10 · sky, no airport in town'],
  ['S2', 'Air play: kites on festival days and over a festival or birthday nearby; balloons at the mela', 'D12 + gap-kites'],
];
sec('Animals and transport · owner ask 2026-12-08', 'Land, water and air, very small to very large, each placed where it makes sense in a river and coast town. Today the world has cars, taxis, vans, scooters, motorbikes, bicycles, a few buses and trucks; no animals, no moving boats, nothing in the air. The block in Gate says who builds it.',
  LIFE.map(([id, what, gate]) => ({ id, what, status: 'open', gate, commit: '', cite: 'owner ask 2026-12-08' })));

// ---------------------------------------------------------------- gaps: open-world features no source names
// the owner answered each gap in the tracker page's comments (2026-12-08): status, what was decided, and where it goes
const GAP = [
  ['gap-kites', 'Kites in the sky on festival days, and over places where a festival or a birthday is on (not every day)', 'open', 'owner yes 12-08 · D12 with D8 festivals'],
  ['gap-fish', 'People fishing on every water body: rods at the river, the creek, the jetty and the sea shore; boats with nets', 'open', 'owner yes 12-08 · D11 (townsfolk first; him fishing later)'],
  ['gap-find', 'Things to find: collectibles, discoveries, a places-seen list', 'owner', 'owner 12-08: basics first, collectibles after'],
  ['gap-animals', 'Street dogs and cattle on the road; pigeons that lift off as he walks', 'open', 'owner yes 12-08 · D9, full list in Animals and transport'],
  ['gap-dive', 'Jumping or diving into water from the jetty, a ghat or a tank roof', 'owner', 'GTA V: scuba and BASE jumping as activities'],
  ['gap-theft', 'No theft: nobody steals or tows his bike or car; everyone leaves things be (a town rule)', 'no', 'owner no 12-08'],
  ['gap-games', 'Games to play, indoor and out: carrom, table tennis, badminton, skating, street cricket, baseball, basketball; grounds and a stadium', 'open', 'owner yes 12-08 · D12, grounds with kit G open ground'],
  ['gap-power', 'Power cuts in some wards: lights out, candles and oil lamps in windows, generators start', 'open', 'owner yes 12-08 · D5 with D15 windows'],
];
sec('Gaps · open-world features no source names', `Checked ${today} against GTA V's gameplay feature list (viewed in the browser, nothing saved) and a grep of every doc above. The owner answered each on 2026-12-08.`,
  GAP.map(([id, what, status, why]) => ({ id, what, status, gate: why, commit: '', cite: 'owner, tracker comments 12-08' })));

// ---------------------------------------------------------------- write TRACKER.md
const NOW = `plan 26 D3 started: pop-in is fixed (chunks dissolve in over 0.6 s instead of swapping; 0 visible swaps on a drive, was 18). D2 light and grade still waits on the owner's Look score. Speed not re-measured (machine busy). Next in D3: street dressing, building variety, car looks; then animals (D9) and transport (D10, D11, D14).`;
// the stale audit (owner 12-08: "find why this is stale and put in the plan"). Each stale row checked against the code
// and the latest gate reports on 12-08; the note says what was found and where the rest now lives in the plan
const AUDIT = {
  '21-carry1': ['open', 'still a hitch source: folded into D0 speed'], '21-carry2': ['open', 'folded into D0 speed'],
  '19-glitch1': ['open', 'folded into D0 speed'], '10-stall': ['open', 'phone 4× CPU still over budget: D0 speed'],
  '19-glitch2': ['open', 'glitch suite still needs the 6 m street'], '19-hero': ['open', 'heroCore only gets cue(), never ticked: fix in D5 his mind'],
  HANDOVER: ['open', 'refresh to point at the tracker'],
  A1: ['part', 'D3 dressing and era variety'], A11: ['part', 'D2/D3 look; leaves still cards'], A33: ['part', 'sizes vary; D2 light done; D3 materials'],
  A41: ['part', 'D3 asset pass from references'], A42: ['part', 'plan 26 blocks'], A3: ['part', 'plan 26'],
  A4: ['open', 'no smoking act yet: use verbs'], A5: ['part', 'browse and buy; try-on open'], A8: ['part', 'pose pass in plan 26'],
  A9: ['part', 'jukebox in; per-place music open'], A12: ['part', 'thought bank built (sim/thought_bank.js) and wired'],
  A13: ['part', 'shops, flats, homes enterable'], A35: ['part', 'shop interiors partly designed'], A15: ['part', 'rewards exist; physics per item open'],
  A16: ['part', 'bodies done; face parts still painted'], A18: ['open', 'owner 12-08: Claude picks; paint look chosen'],
  A20: ['part', 'IDM, signals and lane changes in; buses with D10 transport'], A21: ['part', 'schedules, crossings, ORCA in crowd_flow; groups open'],
  A22: ['part', 'economy work on world/economy, not merged'], A37: ['open', 'economy branch'], A38: ['open', 'economy branch'], A39: ['part', 'econ regime tests exist'],
  A36: ['open', 'plan 08 §1–7 still needs the owner yes'], A23: ['part', 'weather states in look and settings; no real-data model'],
  A24: ['part', 'mind has the chemicals; food link open'], A25: ['open', 'D10/D11 transport'], A26: ['open', 'texture library list waits on the owner yes to download'],
  A28: ['part', '300 lives with ties; live minds open'],
  P1: ['part', 'D3 far boxes to match kit footprint'], P2: ['part', 'merged into integrate 12-08; town-edge browser shot open'], P3: ['part', 'D2 look and D3 materials'],
  P4: ['part', 'use-verbs gate in; doors and basins open'], P5: ['open', 'listening walk not done'], P6: ['open', 'closing a place changes nothing visible'],
  P8: ['open', 'no monsoon state in town'], P9: ['open', 'staff work clips'], P10: ['open', 'save mid-errand; mandi to kirana'],
  P11: ['part', 'stairs, falls, climb run in the browser now; stairs has 1 fail'], P12: ['part', 'frames.mjs runs in the browser; tablet open'],
  P13: ['open', 'name-the-building test not run'], P14: ['open', 'reasons not shown to the player'], P15: ['open', 'rain, broke and mid-action saves not in edge list'],
  P16: ['open', 'no side-by-side reference sheet'], P17: ['part', 'hud-touch gate in; iPad shots open'],
  'D1.01': ['done', 'capsules 0f18633'], 'D2.01': ['done', 'one box world b8975de'], 'D3.01': ['done', 'vault 3263a40, climb gate 0 fail'],
  'D4.09': ['done', 'rider IK e6cbc4f, riders gate 0 fail'], 'D5.12': ['done', 'lens jolt 2ef03b4, shake setting in D1'],
  'D11.01': ['done', 'seats 5d7a083, seats gate 0 fail'], 'D11.02': ['done', 'seats 5d7a083'], 'D11.03': ['done', 'seats 5d7a083'], 'D11.04': ['done', 'seats 5d7a083'],
  'D11.05': ['no', 'owner 12-08: no theft, everyone leaves peacefully'], 'D11.06': ['open', 'roll off a moving bike'],
  'D11.07': ['open', 'pillion pad exists; nobody rides with him'], 'D11.08': ['open', 'no helmet yet'],
  'D14.01': ['done', 'dents 9872819, damage gate 0 fail'], 'D14.02': ['done', 'dents, lamps out 9872819'], 'D14.03': ['open', 'bike crash throw'], 'D14.04': ['part', 'walkers dodge; fall and get up open'],
};
for (const s of sections) for (const r of s.rows) { const a = r.status === 'stale' && AUDIT[r.id]; if (a) { r.status = a[0]; r.gate = (r.gate ? r.gate + ' · ' : '') + 'audit 12-08: ' + a[1]; } }
// ---------------------------------------------------------------- the studio board (board.mjs): milestones, bugs, grid, moves, map
const B = await import(path.join(ROOT, OW, 'board.mjs')), BF = `${OW}/board.mjs`;
sources.add(BF);
const bcite = needle => at(BF, needle);
sec('Milestones', 'First playable, vertical slice, alpha, beta, launch. The next one is the vertical slice: one street at full quality.',
  B.MILESTONES.map(([id, what, status, gate]) => ({ id, what, status, gate, commit: '', cite: bcite(`['${id}',`), lane: 'qa' })));
sec('Bugs · by severity', 'Every owner still and every gate fail is a row: severity, lane, kind, and the test that proves the fix. Blockers first.',
  ['blocker', 'major', 'minor'].flatMap(sv => B.BUGS.filter(b => b[1] === sv)).map(([id, sv, lane, kind, what, status, gate]) => ({ id, what: `${sv} · ${kind} · ${what}`, status, gate, commit: '', cite: bcite(`['${id}',`), lane })));
const grid = [];
for (const a of B.ACTORS) for (const t of B.THINGS) { const [st, g] = B.GRID[a][t] || ['untested', '']; if (st === 'no') continue;
  grid.push({ id: `${a.split(' ')[0]}×${t.split(' ')[0]}`, what: `${a} meets ${t}`, status: st === 'untested' ? 'open' : st, gate: st === 'untested' ? 'untested' : g, commit: '', cite: bcite(`'${a}':`), lane: 'physics' }); }
sec('Interaction grid · who meets what', `${B.ACTORS.length} movers × ${B.THINGS.length} things. Every pair needs a test; "untested" is where the next miss hides. Pairs that cannot happen are left out.`, grid);
sec('Move list · every move he makes', 'none = missing, part = keyed by hand (maths), done = recorded motion or signed off by the owner. Recorded motion waits on the owner\'s yes to a CC0 pack.',
  B.MOVES.map(([id, what, st, gate]) => ({ id, what: `${what} (${st})`, status: st === 'none' ? 'open' : st === 'maths' ? 'part' : 'done', gate, commit: '', cite: bcite(`['${id}',`), lane: 'anim' })));
sec('Map sweep · ward by ward', `Each ward is walked on a checklist: ${B.MAP_CHECK}. Stills go to the owner.`,
  plan.wards.map(w => { const [st, note] = B.WALKED[w.n] || ['open', 'not walked']; return { id: `ward ${w.n}`, what: `Ward ${w.n} (${w.half}, ${w.lots} lots, ${Math.round(w.people)} people)`, status: st, gate: note, commit: '', cite: bcite('export const WALKED'), lane: 'qa' }; }));
for (const s of sections) for (const r of s.rows) r.lane = B.laneOf(r, s.title);
const laneName = Object.fromEntries(B.LANES.map(([k, n]) => [k, n]));
const doneNoTest = sections.flatMap(s => s.rows).filter(r => r.status === 'done' && !r.gate).length;

const all = sections.flatMap(s => s.rows);
const count = st => all.filter(r => r.status === st).length;
const esc = s => String(s).replace(/\|/g, '/');
let md = `# Work tracker: the open world

The single source for what is built, what is open and what waits on the owner. Generated by \`node research/open-world/sweep.mjs\` from every plan, the parity ledger, the pillar register, the code and the gates; edit the curated rows in that script, never this file. Each row cites file:line.

**${all.length} items from ${sources.size} sources, last swept ${today} at ${head}.** ${count('done')} done · ${count('part')} part · ${count('open')} open · ${count('owner')} waiting on the owner · ${count('stale')} stale (re-check in the audit).

Now: ${NOW}

Status: ✅ done · 🟡 part · ⬜ open · 🔶 waits on the owner · ❔ stale (the source's status is older than later work).

Public page: \`site/public/worldprogress/\` (naman.infinitedevices.org/worldprogress once deployed with the owner's OK).

`;
md += `## Lanes\n\nEvery row belongs to one craft lane. ${doneNoTest} rows are marked done with no test named: they count as done only once a test proves them.\n\n| Lane | Rows | Done | Part | Open | Waits on owner |\n|---|---|---|---|---|---|\n`;
for (const [k, n] of B.LANES) { const rs = all.filter(r => r.lane === k); md += `| ${n} | ${rs.length} | ${rs.filter(r => r.status === 'done').length} | ${rs.filter(r => r.status === 'part').length} | ${rs.filter(r => r.status === 'open').length} | ${rs.filter(r => r.status === 'owner').length} |\n`; }
const gIcon = { done: '✅', part: '🟡', open: '❌', untested: '⬜', no: '·' };
md += `\n## Interaction grid\n\n✅ tested · 🟡 part · ❌ failing · ⬜ untested · · can't happen\n\n| | ${B.THINGS.join(' | ')} |\n|---|${B.THINGS.map(() => '---').join('|')}|\n`;
for (const a of B.ACTORS) md += `| ${a} | ${B.THINGS.map(t => gIcon[(B.GRID[a][t] || ['untested'])[0]]).join(' | ')} |\n`;
md += '\n';
md += `## Kits (doc 19, counted from the code: makeTownPlan(1))\n\nDoc 19 counted 461; the code places ${total} today (utility offices 3, anganwadi and kirana one more each).\n\n| Kit | Types | Buildings (code) | Doc 19 | Types built | Buildings built | Cite |\n|---|---|---|---|---|---|---|\n`;
for (const k of kits) md += `| ${k.k} ${k.name} | ${k.types} | ${k.count} | ${k.doc} | ${k.typesBuilt} | ${k.built} | ${k.cite} |\n`;
md += `| town hall | 1 | ${hall} | 1 | 1 | ${hall} | ${cite(P19, 'Plus the **town hall**')} |\n| **Total** | 74 | **${total}** | 461 | ${kits.reduce((s, k) => s + k.typesBuilt, 0) + 1} | **${builtAll}** (${Math.round(builtAll / total * 100)} %) | |\n\n`;
md += `Kit A types still to build: ${kits[0].rest.join(', ')}.\n\n`;
for (const s of sections) {
  md += `## ${s.title}\n\n${s.note}\n\n| ID | What | Lane | Status | Gate | Commit | Cite |\n|---|---|---|---|---|---|---|\n`;
  for (const r of s.rows) md += `| ${esc(r.id)} | ${esc(r.what)} | ${r.lane} | ${S[r.status]} | ${esc(r.gate)} | ${esc(r.commit)} | ${r.cite} |\n`;
  md += '\n';
}
md += `## Sources swept\n\n${[...sources].sort().map(s => '- `' + s.replace(/^memory\//, '~/.claude/…/memory/') + '`').join('\n')}\n\nAlso read for the sweep (no open rows of their own, or fully carried above): 00-PLAN, 01–05, 07, 14–18, objects/, design/, wave1/, wave2/, research/R1–R5, sound-list, NEXT_SESSION.md.\n`;
fs.writeFileSync(path.join(ROOT, OW, 'TRACKER.md'), md);

// ---------------------------------------------------------------- the owner's full tracker page (private artifact; build-cache, never committed)
{
  const data = { swept: today, head, now: NOW, sources: sources.size, lanes: B.LANES.map(([k, n]) => [k, n]), grid: { actors: B.ACTORS, things: B.THINGS, cells: B.GRID }, doneNoTest,
    kits: { built: kits.reduce((s, k) => s + k.built, 0) + 1, total },
    sections: sections.map(s => ({ title: s.title, note: s.note, rows: s.rows.map(r => ({ id: r.id, lane: r.lane, what: r.what, status: r.status, gate: r.gate, commit: r.commit, cite: r.cite })) })) };
  const tpl = fs.readFileSync(path.join(ROOT, OW, 'tracker-page.html'), 'utf8');
  const json = JSON.stringify(data).replace(/</g, '\\u003c');
  fs.mkdirSync(path.join(ROOT, 'site/build-cache/tracker'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'site/build-cache/tracker/index.html'), tpl.replace('/*DATA*/null', json));
}

// ---------------------------------------------------------------- the public page (no private or unreleased detail: names, counts, bars)
const planBar = (name, rows) => { const d = rows.filter(r => r.status === 'done').length, p = rows.filter(r => r.status === 'part').length; return { name, done: d + p / 2, total: rows.length }; };
const blocks = s => sections.find(x => x.title.startsWith(s)).rows.filter(r => !/\+$/.test(r.id));
const plans = [planBar('Look and life (plan 26)', blocks('Plan 26')), planBar('Contact (plan 25)', blocks('Plan 25')), planBar('Bodies and vehicles (plan 24)', blocks('Plan 24')), planBar('Score lift (plan 23)', blocks('Plan 23')), planBar('Building waves (doc 19)', blocks('Doc 19'))];
const parity = led.length, parityAll = 250;
const pct = (a, b) => Math.round(a / b * 100);
const bar = (label, a, b, sub) => `<div class="row"><div class="lab"><span>${label}</span><b>${pct(a, b)}%</b></div><div class="bar"><i style="width:${pct(a, b)}%"></i></div><div class="sub">${sub}</div></div>`;
const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex, nofollow">
<title>World progress · n1m21n</title>
<style>
:root{--bg:#0f1115;--fg:#e9e6df;--dim:#9a968c;--line:#2a2d33;--ac:#e8a33d;--ok:#7fb069}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif;padding:max(20px,env(safe-area-inset-top)) max(18px,env(safe-area-inset-right)) 40px max(18px,env(safe-area-inset-left))}
main{max-width:640px;margin:0 auto}
h1{font-size:24px;margin:8px 0 4px;letter-spacing:-.01em}h2{font-size:13px;text-transform:uppercase;letter-spacing:.08em;color:var(--dim);margin:30px 0 10px;font-weight:600}
.meta{color:var(--dim);font-size:14px}
.card{border:1px solid var(--line);border-radius:12px;padding:14px 16px;margin:10px 0}
.card p{margin:2px 0}.card b{color:var(--ac);font-weight:600}
.row{margin:14px 0}.lab{display:flex;justify-content:space-between;gap:12px;font-size:15px}.lab b{font-variant-numeric:tabular-nums}
.bar{height:8px;border-radius:4px;background:var(--line);overflow:hidden;margin-top:6px}.bar i{display:block;height:100%;background:var(--ac);border-radius:4px}
.sub{color:var(--dim);font-size:13px;margin-top:4px}
footer{color:var(--dim);font-size:13px;margin-top:34px;border-top:1px solid var(--line);padding-top:12px}
</style>
</head>
<body>
<main>
<h1>World progress</h1>
<p class="meta">The open world inside n1m21n's room. Updated ${today}.</p>

<div class="card"><p><b>Now</b> · The whole world has been scored part by part. Plan 26 starts: the town should feel like a place.</p><p><b>Next</b> · A speed check on phone and laptop, then settings, light, surfaces, music and weather.</p></div>

<h2>Plans</h2>
${plans.map(p => bar(p.name, p.done, p.total, `${p.done % 1 ? p.done.toFixed(1) : p.done} of ${p.total} blocks`)).join('\n')}
${bar('Open-world parity rules', parityAll - parity, parityAll, `${parityAll - parity} of ${parityAll} rules closed or partly there`)}

<h2>Buildings you can walk into</h2>
${kits.map(k => bar(`${k.name[0].toUpperCase() + k.name.slice(1)}`, k.built, k.count, `${k.built} of ${k.count} buildings · ${k.typesBuilt} of ${k.types} kinds`)).join('\n')}
${bar('All buildings', builtAll, total, `${builtAll} of ${total}, plus ${homes.toLocaleString('en')} homes on their own track`)}

<footer>${all.length} items from ${sources.size} sources, last swept ${today}.</footer>
</main>
</body>
</html>
`;
fs.mkdirSync(path.join(ROOT, 'site/public/worldprogress'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'site/public/worldprogress/index.html'), html);
console.log(`swept: ${all.length} items from ${sources.size} sources · done ${count('done')} part ${count('part')} open ${count('open')} owner ${count('owner')} stale ${count('stale')} · buildings ${builtAll}/${total}`);
