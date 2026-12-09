> **SUPERSEDED by [33-the-whole-plan](33-the-whole-plan.md) (2026-12-09). Start from [START_HERE](START_HERE.md).** Kept as history.

# Doc 19 building programme: wave status (resume here)

Read this first if work stopped (tokens ran out, a session died). Newest on top.
Plan: `research/open-world/19-building-programme.md`. Quality bar: `17-quality-pillars.md`.

## How to resume
1. `git worktree list`: each wave-1 session has its own worktree and branch (table below).
2. In each worktree, read `WAVE1-STATUS.md` (each session keeps it current and commits work in progress).
3. Done branches merge into `world/integrate` (worktree `/Users/namansoni/music videos/n1m21n-room-integrate`).
   Wire each system's pillar measures into `site/tests/gate.mjs`, then rerun `node tests/gate.mjs "town hall"`.
4. A branch that is not done: start a new session in that same worktree, give it the brief below plus its WAVE1-STATUS.md.
5. Owner rules: commits authored by n1m21n with no Claude lines; no push, merge to main or deploy without the owner's OK;
   one headless Chrome at a time; no downloads without OK; never touch ~/Infinite/repo.

## Now (2026-12-07): plan 21 pillar lift, blocks A, B and C done in node
- Plan `21-pillar-lift.md`. Section 12 has the status, the C6 write-up and the scores. Handover: `21-next-session.md`.
- Branches (none merged, none pushed):
  - `world/pillars-a` `87ab86e` (A1–A5);
  - `world/pillars-b` `073c388` (B1–B6);
  - `world/pillars-c` `7cf07c2` (C1–C6, built on pillars-b).
- **Block A is not in pillars-c.** Merging it conflicts in `open/main.js`, `open/towngen.js` and `open/townlife.js`.
- Scores: `build-cache/review/pillars/town.json`, node only, average 1.88. The gate fails until the browser runs, which wait for the owner's OK.

## Earlier (2026-12-07): plan 20 detail pass, D0–D4 DONE
- Plan `20-detail-pass.md`, section 10 has every step's write-up and numbers. Commits on `world/integrate`:
  fa63de2 (D0 tools + town hall), 91c9022 (D1 near props, low tier), 19a2c9b (D2 detail kits for all 63 kinds),
  710ec4d (D3 fake rooms behind lit windows, D4 coverage check).
- Budgets held: worst interior 15 draw calls / 2,056 triangles (≤ 20 / ≤ 25k), one atlas, no new lights; fake rooms
  no measurable frame change at night (16.53 vs 16.53 ms, vsync-bound).
- Proof: `node tests/detail-check.mjs` (fails `[]`, 63 kinds), pack tests P1–P8 ALL OK.
- Sheets: `build-cache/review/sheets/detail-*.png` (D0), `rooms-*-close.png` (D1), `detail-d2-kits.png`,
  `detail-d3-night.png`.
- Left: kit A's buildings (Wave 4a) need only their sheet; a council chamber kind if Wave 4a adds one; the "trace" layer.
  Not pushed, not merged to main.

## Earlier (2026-12-07): Wave 3, room packs
- **P1 public: DONE** (9ff9069). Kinds counter_hall, office, cabin, records, waiting, toilet, store.
  - Card `research/open-world/objects/pack-p1-public.md`; code `site/src/world/kits/rooms_public.js` (kinds),
    `furniture_public.js` (pieces), hooks in rooms.js (`kit.look`), build.js (`public`, `noFan`, `flap`, queue ids),
    layout.js (`mustReach`).
  - Proof: `node tests/pack-p1.mjs` 60 seeds x 7 kinds ALL OK (must-haves, reach, staff side only via the gap, use
    points, unique queue ids, meshes max 1371 < 1600). Acoustics ALL OK. Sheet `build-cache/review/sheets/pack-p1.jpg`.
  - layout.mjs L3 fail and interiors.mjs 4 ms frame fail were there before P1 (checked on a stash).
- **P2 learning: DONE.** Kinds classroom, staff_room, lab, workshop, reading_room, stacks, creche.
  - Card `objects/pack-p2-learning.md`; code `kits/rooms_learning.js` (kinds), `furniture_learning.js` (21 pieces:
    desk-bench, blackboard, lab bench with sinks, lathe, book stack, cot ...), registered in rooms.js; 7 spaces in spaces.js
    (soft-board ceilings in the classroom, lab, stacks and creche, as school_practice; the workshop's windows open).
  - New in layout.js: `reachLocal` on an item (its own points that must stay reached: each chair behind a padded table,
    the librarian's place behind the issue desk, which stands 0.65 m off the wall).
  - Proof: `node tests/pack-p2.mjs` 60 seeds x 7 kinds ALL OK (must-haves, reach, every use point within 0.45 m of a
    reached cell, staff-only places, stack aisles >= 0.9 m, 1-3 machines, meshes max 1508 < 1600). pack-p1 still ALL OK.
    Acoustics ALL OK. Sheet `build-cache/review/packs/pack-p2.jpg`.
  - Sheet note: the camera cuts the two front walls, so the blackboard is often on a cut wall and not seen.
- **P3 Care DONE (b315b85)**: consult room, ward, pharmacy, operating theatre, sample lab, dormitory, mess hall, big kitchen.
  - Card `objects/pack-p3-care.md`; `kits/furniture_care.js` (doctor's desk, couch, screen, ward bed with locker and drip,
    glass pharmacy counter, medicine rack, OT table with lamp, trolley, anaesthesia machine, scrub sink, path counter,
    iron cot with trunk, mess table with benches, serving counter, wash trough, cooking range with degchis, prep table);
    `kits/rooms_care.js` (beds and cots in rows at a pitch, the pharmacy counter like P1's with a staff gap, the theatre's
    1.2 m ring kept clear, no theatre window). roomtone alias sample_lab -> lab. 8 spaces, soft-board ceilings in the small
    rooms, curtains in the ward, open windows in the mess and kitchen.
  - Proof: `node tests/pack-p3.mjs` 60 seeds x 8 kinds ALL OK (every work point staff only, every buy has a queue,
    meshes max 467). P1, P2 still ALL OK. Acoustics ALL OK. Sheet `build-cache/review/packs/pack-p3.jpg`.
- **P4 Order DONE**: lock-up, courtroom, judge's chamber, armoury, guard room.
  - Card `objects/pack-p4-order.md`; `kits/furniture_order.js` (cell bars with an open gate, cement platform, sentry post,
    judge's bench on a dais, scales board, witness box, dock, bar table with chairs, gallery bench, rifle rack, safe,
    ammunition boxes, charpai, key board, law shelf); `kits/rooms_order.js` (the bars across the room with the cell behind,
    the court laid out from the dais to the door with a middle aisle, the chamber = P1's cabin plus law shelves, no
    armoury window). 5 spaces (lockup 1.40 s, courtroom 1.22, chamber 0.50, armoury 1.12, guard room 0.94).
  - Proof: `node tests/pack-p4.mjs` 60 seeds x 5 kinds ALL OK (the platform behind the bars, no armoury window, work
    points staff only, meshes max 876). P1-P3 still ALL OK. Acoustics ALL OK. Sheet `build-cache/review/packs/pack-p4.jpg`.
  - Sheet notes: the charpai reads as a plain table at sheet scale (weave too fine); rifle racks read a bit like gates.
- **P5 Trade DONE**: stall, shed, cold room, auction floor, hotel lobby, guest room, restaurant.
  - Card `objects/pack-p5-trade.md`; `kits/furniture_trade.js` (stall counter with a tarazu, stepped goods plinth, sack
    and crate stacks, platform scale, produce heaps on jute, auctioneer's stand, cold racks, cooling unit, reception desk,
    cash counter, key rack, luggage rack, cafe table of four, menu board, guest bed); `kits/rooms_trade.js`.
  - New: a kit's `shutter: true` turns the door into a rolling shutter across the front wall (rooms.js widens it,
    build.js draws drum, slats and guides, layout.js gives it a 0.7 m swing zone). auction_floor -> auction room tone.
  - 7 spaces (stall 0.43 s, shed 0.91, cold room 1.08, auction 1.24, lobby 0.95, guest room 0.48, restaurant 1.07).
  - Proof: `node tests/pack-p5.mjs` 60 seeds x 7 kinds ALL OK (no cold-room window, shutters span the wall, work points
    staff only, meshes max 697). P1-P4 still ALL OK. Acoustics ALL OK. Sheet `build-cache/review/packs/pack-p5.jpg`.
  - Sheet notes: the shed's sacks read pale like cartons; the shutter front is cut away by the sheet camera.
- **P6 Faith DONE**: sanctum, prayer hall (mandap, mosque hall or darbar hall by seed), ablution, langar, pyre
  shelter, chapel, washing pens.
  - Card `objects/pack-p6-faith.md`; `kits/furniture_faith.js`; `kits/rooms_faith.js` (flat mats, durries and langar
    strips laid last in a grid on free floor only; the hall's faith in `plan.variant`).
  - 7 spaces (sanctum 1.14 s, prayer hall 1.68, ablution 1.12, langar 1.20, pyre shelter 0.84, chapel 2.04, pens 0.80).
  - Proof: `node tests/pack-p6.mjs` 60 seeds x 7 kinds ALL OK (variants 14 mandap / 32 mosque / 14 darbar). P1-P5 still
    ALL OK. Acoustics ALL OK. Sheet `build-cache/review/packs/pack-p6.jpg`.
  - Sheet notes: the darbar hall's durries look small in a big hall; the sanctum keeps the shell's ceiling fan.
- **P7 Works DONE**: garage bay, control room, plant room, machine hall, platform, weighbridge cabin.
  - Files: `kits/furniture_works.js`, `kits/rooms_works.js`, spaces in `spaces.js`, `tests/pack-p7.mjs`, card
    `objects/pack-p7-works.md`.
  - Proof: 60 seeds x 6 kinds ALL OK; P1-P6 still ALL OK; acoustics ALL OK. Sheet `build-cache/review/packs/pack-p7.jpg`.
  - Also: the P6 drying lines now stand the right way up (sheet re-rendered).
- **P8 Play DONE**: sports hall, gym, pool, changing room, auditorium (flat hall / raked hall / cinema by seed),
  projection room, pavilion, kiosk, glasshouse, bandstand.
  - Files: `kits/furniture_play.js` (20 pieces), `kits/rooms_play.js`, 10 spaces in `spaces.js`, `tests/pack-p8.mjs`,
    card `objects/pack-p8-play.md`.
  - Proof: 60 seeds x 10 kinds ALL OK; P1-P7 still ALL OK; acoustics ALL OK. Sheet `build-cache/review/packs/pack-p8.jpg`.
  - Sheet notes: the sports hall net is thin at sheet scale; the bandstand is a square room with an open front (no
    octagon yet; the park kit can give it its own shell).
- **Wave 3 (room packs) is complete: 57 room kinds across P1-P8.**
- **Next: Wave 4 kits** (doc 19 section 9: 4a kit A on library, council, post office; 4b kit F and kit E; 4c kits
  B, D, G, C). Each kit needs the owner's yes. Also owed: sound-list.md.
- **Detail pass (owner, 2026-12-07)**: the owner wants AAA-level detail inside every building, using tricks so frame
  rate does not drop. Planned in `20-detail-pass.md` (D0 tools on the town hall, then kit A built with detail).
- Town hall review (pillars 3/13/14/16) still waits on a reviewer; gate 39/51.

## Earlier (2026-12-06, one session working the waves in order)
- Wave 1 is merged into world/integrate (all 5 systems). Parallel sessions are stopped; the work goes on here, one step at a time.
- Poses 12/12 again (575601e): walk plants the lower sole, run takes a longer stride (the economy stride formula spun 26 rad/s).
- Gate v1 (550ad28), wave 2 steps 1-4 and 6 done: **town hall 39/51, FAIL only on review** (every measured pillar 3; 4 need review). PASS needs
  every pillar >= 2 and avg >= 2.5 (>= 43/51) once the reviewer scores 3/13/14/16.
  | P | score | what holds it |
  |---|---|---|
  | 1, 2, 4-12, 15, 17 | 3 | |
  | 3, 13, 14, 16 | ? | reviewer file build-cache/review/buildings/town-hall.review.json |
- Wave 2 step 1 (use points in the world): `site/src/open/useworld.js` (registerUse + makeUseWorld: prompt, E, Q leave
  line, counter card, S4 part check). towngen registers the hall shell; main.js asks it first. Hall points: ticket window
  + line (till 'town hall tickets': ticket 4, season pass 20), office counter + line (till 'town hall'), notices, vocal-room
  board, dance class watch, three staff-only work spots; tabla seats. Proof: `node tests/use-world.mjs http://localhost:5181`
  14/14 (line, card, sale, staff refusal, shut at 03:00), stills build-cache/review/stills/use-world-*.jpg.
- Wave 2 step 2 (blocked door): occupancy.js makeLive `block(portal)`: routes go round a shut doorway, anyone leaving by
  it takes another door of the same room. Fixed on the way: a door whose outside spot is in no room (the school wing's)
  sent people through walls in a straight line; now routed by its portal. tests/occupancy.mjs case 3b (`NOBLOCK=1` for the
  A/B): foyer door shut 21:20 on a show night, 0 paths through it, the hall empties by 22:45.
- Wave 2 step 6 (P17): `node tests/use-devices.mjs http://localhost:5181`: laptop 1440x900 (mouse on the prompt), iPad
  1024x1366 and phone 390x844 (taps): prompt on screen and clear, 44 px targets, no two HUD controls overlap, card whole on
  screen, a ticket bought. Fixed: card rows 35 px on touch (now 44), the music row clipped by the needs panel on a phone
  (now wraps). Stills build-cache/review/stills/use-dev-*.jpg. Not fixed (owner's HUD): on a phone the top row runs off the
  right edge (the coins pill is cut).
- Wave 2 step 5 (review pack): `research/open-world/wave2/town-hall-review-pack.md`. The sheet is
  `node site/tests/hall-sheet.mjs http://localhost:5181` -> build-cache/review/sheets/town-hall.jpg (8 shots in the real
  town). Found on the way:
  - The show night was empty in the town; this was missed because the "500 seated" proof came from the lab page.
    Causes:
    - S1 hands the seats over after occupancy has opened the hall, so the hall was opened with 0 seats. Fixed in
      occupancy_mount.js: the hall opens again when its seat count changes.
    - The tests asked for a Thursday, but S4's show nights are Fri-Sun, around days 192-194.
    - The tests also set a day before the game's start day (190), and the live crowd's clock only runs forwards.
  - Now 484 seated and drawn in the town at 16.6 ms. Gate P9 now needs 100 or more seated in the town.
  - The office counter was a blank wall: a कार्यालय OFFICE board now hangs over its door.
  - Waiting on the reviewer: 3 / 13 / 14 / 16. A fresh reviewer, or the owner, writes
    build-cache/review/buildings/town-hall.review.json.
- Also: jukebox row moved under the satchel button (they sat on the same spot); shop card drops an empty "since";
  use-lab test reads S4 hours (post office opens 09:00), 47/47.
- Browser proofs on the merge: landing 35/35, sit 6/6, furniture 3/3, poses 12/12, walkbot-hall 8/8 rooms, hours-world 24/24,
  interiors-browser low ok, occupancy-browser ok (500 seated), use-lab 47/47, use-world 14/14. Dev server for browser
  tests: `node <scratch>/serve.mjs` from site/ (port 5181). Still to run: roomsense stills.
  Before the merge already failing: stairs, physics (P6 boot collar), econ M4/M8.
- Owed: S6's `research/open-world/sound-list.md`. Owner OK pending: S1 stage side steps (small look change).

## Wave 2 plan (town hall to PASS: every pillar >= 2, avg >= 2.5, so >= 43/51 with review pillars)
1. DONE: use points in the hall (S2 contract) in the open world. P4, P6, P10 -> 3; P15 staff only; P17 -> 2.
2. DONE: blocked door re-route (P15 3).
3. DONE: hall peopled in the world (P9 3).
4. DONE: in-game inside build 0 slices over 4 ms (P12 3).
6. DONE: laptop / iPad / phone check of the hall prompts (P17 3).
5. PACK READY (wave2/town-hall-review-pack.md), waiting on the reviewer: reviewer pass on 3/13/14/16 (stills + review.json).

## Wave 0: done (world/integrate, HEAD 18f3412)
- Merged touch (3feb21f), eat (eb94572), economy (69c2484).
- townplan: band/town facilities fall back to the nearest band; 0 of 40 seeds miss a facility (f3085cf).
- Mind LOD fixed and wired in main.js (dt, count, getState, coarse index rebuild) (c796328); thoughts via thoughtBank.generate, 8 s cache (cbd8477).
- Gate v0: `site/tests/gate.mjs` (18f3412). Town hall 17/51, FAIL. Low pillars: P4 1, P6 0, P8 1, P9 0, P15 0, P17 0; review pillars 3/13/14/16 pending.
- Node tests pass: townplan, sim 54/54, society 11/11, acoustics, city-services, econ-ideas/politics/spatial, mind-lod 21/21, traffic-graph 30/30, crowd-flow.
- Known before the merge: econ.mjs M4 and M8 fail (M8 slowest ~5.4 s), same on the base branch.
- Browser tests on the merged build: landing 35/35, sit 6/6, cells ok, furniture 3/3, poses 10/12, stairs 1/6.
  Base (world/acoustics) run: poses 12/12, stairs FAIL, physics FAIL (P6 boot collar clips bean bag). So stairs and physics
  failed before the merge; the merge broke 2 pose tiles: fix that in the wave-1 merge (likely the rig.js snap/smooth or crawl-ground change).
  Base logs: /private/tmp/claude-501/s/407930770272/scratchpad/base2.txt (scratch, may be wiped).
- Open: heroCore in main.js is created but never ticked (S5 may take it).

## Snapshot when tokens ran out (2026-12-06)
- All 5 sessions stopped and idle; every worktree is clean (all work committed). Last commits:
  S1 08fd8f0, S2+S3 b63f77d (node test 58/58, browser test not run), S4 96a7d8f (done), S5 a083d88, S6+S7 7350703. Each has WAVE1-STATUS.md at its root (S2, S6: check).
- Final state at stop: S1 core committed (79771c2: runtime, hall on it, walk bot reaches all 8 rooms) plus a WIP commit;
  S4 done (c999562 + 9880a6b in-world states, hours-world 24/24); S2+S3, S5, S6+S7 saved as "WIP at stop" commits (unfinished, untested).
- S4 done and committed: c999562 on claude/s4-hours-38de35 (hoursFor all 74 types, stateAt, events; tests/hours.mjs 937/937).
- S1, S2+S3, S5, S6+S7: no commits yet. Check their worktree for uncommitted work and WAVE1-STATUS.md, then restart each with its brief.
- Next for the integrator: merge S4 first (others stub stateAt), then the rest as they land; fix the 2 pose tiles.

## Wave 1: merged (sessions stopped), all were cut from world/integrate 18f3412
| System | Session | Branch | Worktree |
|---|---|---|---|
| S1 interiors runtime + walk bot | local_4f996c73-a2e3-43da-98b3-4d49ab87e970 | claude/s1-interiors-58a4e3 | .claude/worktrees/s1-interiors-58a4e3 |
| S2+S3 use, queue, items, till | local_79c46b6e-ff7c-492f-b9e3-47982035a4b1 | claude/s2-use-items-dfa7a7 | .claude/worktrees/s2-use-items-dfa7a7 |
| S4 hours, states, events | local_f84cdcb5-888f-4594-bae8-b2435dc12a9a | claude/s4-hours-38de35 | .claude/worktrees/s4-hours-38de35 |
| S5 people in buildings | local_70adc02b-c18d-4d46-a60d-18a900d43eb4 | claude/s5-people-184386 | .claude/worktrees/s5-people-184386 |
| S6+S7 room tone, foley, signs, map | local_710a5504-1476-4075-9634-e9563c117c27 | claude/s6-sound-signs-0c3cae | .claude/worktrees/s6-sound-signs-0c3cae |
Worktrees are under `/Users/namansoni/music videos/n1m21n-room/`.

Shared contracts: use points `userData.use = [{kind, face, room?, staffOnly?, queue?}]`;
`stateAt(facility, simMin) -> {open, busy, event, lights}` and `hoursFor(type)` in `site/src/world/hours.js` (S4; others stub it);
rooms `userData.rooms = [{space, kind?, box}]`, portals `[{a, b, at, w}]`. main.js: one import + one mount line per system.

Done for each system = proof in a grey-box room, applied to the town hall, stills under `build-cache/review/`, the pillar measures it enables.
Gate pillars each system lifts: S1 → walk/doors (P1, P2, P11 frame time); S2+S3 → P4, P6, P17; S4 → P8, P15; S5 → P6, P9; S6+S7 → P5, P13, P17.

## Waves still to do
- Wave 1 merge: done (above). Owner review: queue-and-buy clip.
- Wave 2: town hall vertical slice to gate PASS (every pillar ≥2, avg ≥2.5).
- Wave 3: room packs P1–P8 (~50 room kinds, section 7). P1 done; P2–P8 to do.
- Wave 4: kits A–G and every type's program (74 types, section 8).
- Wave 5: whole-town pass (all ~461 buildings).
