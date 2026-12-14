# State, 2026-12-11

Continuing from a new account or a cloud session: read this file, then [CLAUDE.md](CLAUDE.md) (setup, rules, tests).

## Look pass, plan 36 L0-L5 (cloud session, 2026-12-14)

Plan: `projects/n1m21n-room/36-look-pass.md` in the private notes repo. All six blocks are built; node checks
`cd site && node tests/look-pass.mjs` (44 checks, about 1 s). Settings (look tab): `place light`, `lens focus`; camera
shake off also stops the camera operator. Tests can hold blocks off with `world.lookOff` ('place', 'focus', 'operator',
'water') or `?noplace`, `?nofocus`, `?nowater`.

| block | what | where |
|---|---|---|
| L0 | frame-time governor: the colour plate drops in 0.1 steps to 0.6 when frames run long, ink stays full size | `open/governor.js`, `look.js` makeCompositor |
| L1 | a look for each place from town data (street width, water, open ground, rooms, lamps, festival / rain), eased over ~5 s | `world/looks.js`, main.js `placeTick` |
| L2 | lens: thin-lens blur from depth, far background only in play (past 25 m); the website director's detail and face shots open it up | `world/lens.js`, `look.js` compFrag `lensGather`, `src/main.js` |
| L3 | camera operator: drift of a few cm, lean into turns (1.5 deg max), lens opens 2-6 deg with speed, settle at a stop | `open/operator.js`, main.js `cameraStep` |
| L4 | bodies with rhythm from each person's own motives: breath 12/min calm to 30 after a run, sway gap, spine wave and slump from mood, blinks from tiredness; the hero's breath too | `world/bodyrhythm.js`, `crowd.js` idle / gait, main.js |
| L5 | water: canals and the river use the water material with moving normals (swell, chop, rain rings); caustic lines on walls and bridge undersides next to the water, none at night | `world/water.js`, `look.js` toonFrag, `towngen.js` waterSegs |

Gates: `play/look-pass.mjs` (GPU colour stills, each block off and on at the same moment, 20 stills printed into the
job log), `play/settings.mjs` gained `operator`, `play/frames.mjs` checks the governor's scale on the phone.
`look-spots` `counter:body` also fails on main (checked 2026-12-14).
`nature` failed `the green / bare ward has a ground to look at` (wards 16, 12; on main too): facility pieces in the
town index carried no ward, so tot lots and fields never counted for theirs. Fixed in `towngen.js` (each piece keeps its
facility's ward). `look-spots` `market` and `corridor` asked for kinds the agents did not build on this seed (covered
market, hospital): each spot now takes the first of a list of kinds that the town has (market: the wholesale market's
canopy; corridor: the district office).
First GPU price (run 49272460881): water 1.5-1.75 ms on a slow runner (cap 0.5 ms), so the caustic now tests height
and a box round the live water, then reads one texel of a 128 x 128 nearness map the CPU rebuilds round him (not a
loop over segments); the price turns on only the live segments.
A tight box round the live water (segments plus reach) now rejects before the texel read: junction water 4.1% -> under
the cap on the GPU (run 49285916515). The price A/B now fails a cost only when it stands clear of the rounds' own spread
(2 standard errors of the median difference): on a slow runner (70 ms frames) corridor water read 2.95 ms with "on"
faster than "off". The wrap-up `town-map` and `route-net` pass; `_net.mjs` (boot and the slowest loads) is Mac-only by
its Chrome path and ran here with Chromium: the room packs load last at about 0.8 s on a local dev server. The tracker
sweep reads the owner's memory file on the Mac, so it was not run here.
The lens gathers 6 taps on its edge, not 18, for circles under 1.5 px (software GL, tier high, noon: far edges -14.8%
at the junction, -6.3% at the river; before -12.9%, -5.7%). Lens focus is off on the low tier, so its A/B needs
`--tier=high`. `frames` fails on the GPU runner's budget; in software GL main and the branch give the same frame times.
`parity/poses` passes 12/12 (it failed on main): its fixed spot (0, 4.2) is a canal now ("stand" was him swimming), so
it finds a dry open spot near the start; with no scooter or motorbike parked near it puts one under him
(`world.rideHere`); hands are measured at the palm, where `acts.js palmTo` lays them on the grip (the wrist is 13 cm
back, which was the whole "hand 0.13 m"); the sheet falls back to DejaVu off the Mac. `body-basis` passes.
L4 foot plant: `node tests/body-sway.mjs` (12 people of every build, 60 s idle): the standing foot slipped up to 15 mm
with the hips' sway; `crowd.js idle` now moves the body against it (per person, measured once on the rig): 5.5 mm worst,
under the plan's 1 cm. Crowd LOD for the body layer uses the town's own bands (`townlife.js`: full under 18 m, breath and
sway to 45 m, not drawn past 50), not a second set at 15 / 40.
The black square over the street at night (GPU only, from f05e9ce, when the gate began visiting the market): lamp pools
multiply the ground (dst x (1 + k)), so a row of stall tubes over one patch compounded past the half-float plate, and
the bloom's first step made NaN of it (a 160 px block). `pools.js` gives lamps closer than half a pool's radius one
pool, and the bloom and the compositor drop NaN and clamp at 64. `look-spots` now fails any still with a block of
pure black and names what a ray through it meets.
`frames` (GPU, both runs): every run over budget on laptop and phone, the governor at its 0.6 floor. The time is the
game's update (17-60 ms median: town life, which builds a rider's body every other frame, walkers, kerb and shared
space; chunk merges and bakes in the hitches), not the look pass (none of its functions is in `profile`'s top costs).
Bringing it under 16.7 / 33 ms on this runner is its own performance batch.

## Player-walk fixes and what was not merged (2026-12-12)

After the owner's 1/10 test of the preview: rain and music mix, rain shut out of the town hall, driver job cars (taxis), people's feet on the real floor, a wall-entry check, auto quality grace (`GAMEPLAY_BENCHMARK.md` section F, gate `tests/play/player-walk.mjs`).
Merged here: `sound/resample`, `sound/infinite-gen`, `claude/happy-shannon-icg172`. NOT merged: `claude/zen-hypatia-mr4exz` and `claude/materials-riso` (materials contains zen). They are a second lighting and materials system for the room scene (`atmosphere.js`, `post.js`, `matx.js`) that clashes with the open world's own (`uSun`, `uShadow*`, `world/materials.js` in `look.js`; 19 conflict hunks in 5 files). It is a design choice, not a text merge: port the room's pieces onto the open world's look one at a time, or leave the room on its own branch.

## Settled town and live town (gameplay branch, 2026-12-12)

- The 5-year town is shipped as `site/public/settled-town.bin.gz` (about 2.5 MB), built by `cd site && node tools/settle.mjs`
  (about 40 s; `npm run build` does it when stale). After ANY edit under `src/open/agents`, `src/social`, `src/world`,
  `src/society` or `src/settings.js`, run it again (`node tools/settle.mjs --check` exits 1 when stale). A stale file is
  only slow, never wrong: the game runs the years at start. `?settled=0` turns the file off. `node tests/settled.mjs` checks it.
- The town is now the same on every JS engine (node and Chromium gave different towns before). Rules for sim code: no
  native `Math.exp/log/sin/cos/atan2/hypot/pow` or fractional `**` (use `dm.*` / `pw` from `src/pow.js`), and sort
  comparators must be total (the game runs boot code under `detSort`, a fixed stable sort, as a backstop).
- Live town: `src/open/livetown.js`, `addLiveJob(name, step)`. Jobs run a slice at a time, only after a short frame, so
  work can continue in the background while the player plays. First job: the walking graph. Add more there.

## Branches and tests now

- `main` holds the combined work (website plus open world), merged 2026-12-11. New work: branch from `main`.
- `world/p23-a` is the same line of work and the previous working branch.
- Merge check: all eight passed (`nature` in run 48829913587, the rest in 48821301228).
- Latest speed (run 48829913587): walking 24.3 fps (27.2 ms busy), driving 27.1 fps (23.3 ms), standing 24.3 fps
  (31.4 ms). Draw calls about 1180, from 1209: no clear gain yet.
- The `tour` (photos of every building) never got a machine there. Runs 48831944295 and 48831751940 were queued
  after the merge; when one finishes its tour, look at the shots and rescore buildings.
- The review page (every building, front and rooms) belongs to the previous account. Build your own with
  `review_page.py` and publish it privately, then note the link here.

## Update, later on 2026-12-11 (cloud session)

- Run 48829913587: profile, rooms-walk and nature passed; tour never got a runner (capacity) and was rerun. Profile: driving
  27.1 fps (23.3 ms), standing 24.3 fps (31.4 ms), 1174 draw calls with the cull on (1209 before). Artifacts cannot be
  downloaded from the cloud session (network); read the job logs with `gh run view <id> --log --job <job>`.
- Entertainment -> founding built in node: a game room (`playYear` in found.js; front and inside are the shop kit's
  `game room`). Not yet seen in play. Needs `tests/lab/tools/found.mjs` re-run (slow) so founded.js lists it.

- Owner's rule (2026-12-11): run the GitHub play tests only when necessary (for example once before asking for a merge),
  not after every change. Check things in node first. Start-up was 3x slower with 57 game rooms (council rates scanned
  every lot per call); fixed and the profile job loaded again (run 48896523528; its tour job may still be running).
- `research/open-world/complexity-map/STATUS.md` (made by `status.mjs`): the pillar table and the system-to-system
  links. 5 of 20 systems pass; body, mind, shared, society, municipal, space, play and room have no card yet.

- Seen locally (headless Chrome, software GL: `CHROME=/opt/pw-browsers/chromium SLOW=6 CI=1 node tests/play/<gate>.mjs`;
  looks and behaviour are real, frame times are not): cinema, hotel, fire station, community hall, railway station and bank
  toured (stills in build-cache/review/play/tour, not committed); cinema heard from the street at the door, 1 time each
  evening hour (cinema gate, 4 checks, 0 fail). Run 48896523528 (cloud, a faster runner): street 16.1 ms busy per frame,
  driving 15.1, standing 12.9, 445 draw calls with the cull on (1174 in the earlier run: a different spot or runner, not
  yet explained). Tour passed 2 of 2 checks.
- Game rooms: 57 founded; every one with a kit building has a door, inside, keeper spot and clear walk (5 stand on plain
  blocks with no front: open, same as any founded shop). Needs a look at colour in play.
- Body card written (not scored). mind, shared, society, municipal, space, play, room still have none.

- Owner's answers (2026-12-12): reference data (the survey measures in body.js) is fine. Scoring from pictures is left to us,
  with this split: Life, Readability, Edge cases from software-render stills, local runs and measured behaviour; Sound from
  offline audio renders and the cinema gate; Look needs colour, so it is scored only from real-GPU colour stills (one GitHub
  Mac run before the merge request, batched for every system) and marked provisional until then.

## Goal: a top-tier (A+) game on all 17 pillars (Naman, 2026-12-12)

His words: excel in everything (character animation, poses, gameplay, realistic texturing, basic bug fixing), and it has to make sense structurally. This widens the goal below; the four goals there still hold.

Scores: average over the 12 fully scored system cards (`complexity-map/pillars.json`), 0 to 3, A+ is 3. They are self-graded and the owner's 1/10 playtest says they run high. No card yet for body, mind, shared, society, municipal, space, play, room, and none for the character (animation, poses) or for materials.

| # | pillar | now | gap to 3 | at 3 (of 12) | stage |
|---|---|---|---|---|---|
| 1 | Dimensions | 2.17 | 0.83 | 2 | 5 |
| 2 | Location | 2.17 | 0.83 | 2 | 5 |
| 3 | Look (textures, light) | 2.08 | 0.92 | 1 | 3 |
| 4 | Interaction (poses, animation) | 2.17 | 0.83 | 2 | 2 |
| 5 | Sound | 2.08 | 0.92 | 1 | 5 |
| 6 | Society | 2.67 | 0.33 | 8 | 6 |
| 7 | Seedability | 2.33 | 0.67 | 4 | 6 |
| 8 | Time and state | 2.58 | 0.42 | 7 | 6 |
| 9 | Life | 2.50 | 0.50 | 6 | 6 |
| 10 | Systems (all linked) | 2.58 | 0.42 | 7 | 6, ongoing |
| 11 | Collision | 2.20 | 0.80 | 2 of 10 | 1 |
| 12 | Performance | 2.00 | 1.00 | 1 | 4 |
| 13 | Readability | 2.42 | 0.58 | 5 | 6 |
| 14 | Meaning | 2.17 | 0.83 | 2 | 5 |
| 15 | Edge cases | 2.42 | 0.58 | 5 | 1 |
| 16 | References | 2.08 | 0.92 | 1 | every stage, first step |
| 17 | UI/UX | 2.00 | 1.00 | 0 | 4 |

### Owner 12-12: getting on, off and turning (every ride, then every interaction)

- Two-wheelers (0e71d88, 2227e1c): walk to the near side, hands to the bars, leg over (`swingPose`), off in reverse. The
  forearm flip is fixed (elbow as a hinge, `acts.hingeElbow`); bicycle grips moved onto the drawn handlebar. Checked
  headless (largest forearm turn 25-33 deg a frame); the outer wrist at full lock still bends 60-75 deg. Gate
  `tests/play/mounts.mjs` (now with a car): look at its stills before calling it done.
- Cars: door walk/open/sit/swing/shut exists. Hands on the wheel have no palm turn: look at stills and likely use `palmTo`.
- To review with stills: car in and out, sit down / stand up, house and shop doors, counters, stairs (flight-steep foot 5.2 cm
  into a step, gate limit 5 cm), townspeople getting on and off.

### Where the work is (2026-12-12 late; update this as you go)

- Naman approved 12-12: merge `claude/traffic-mix` into `main`, deploy the whole site, keep going overnight; merge and
  deploy again whenever a solid batch passes its GitHub checks.
- **Live now: `7967f80` on `main`** (deployed 12-13, every asset and the settled town match the build). Earlier batches
  (`599d304`, `38c974b`) are inside it: taxis, drag to look, dry start, get-on/off for every ride, grown-up riders, the
  planted walk, townspeople who gesture and are heard.
- **On `claude/next`, not live:** wall-board standing spot (`d6f1429`), riders getting off and on at the kerb
  (`open/kerbstop.js`), the talking mouth (`crowd.js` `say`, `pedestrians.js` `mouthAt`). Merge only after `kerbstop`,
  `traffic-view` and `talk` pass and their stills have been looked at.
- Riders check: fixed (the cause was children in the rider pool and a high saddle); `riders` passes.
- Open: A8 camera jump comes and goes; falls `motorbike>wall@13` leaves hair in the wall for a frame; B2 stick walk
  comes and goes (also on the live code; the check now prints his state); pop-in far-to-full swap of one roof line comes
  and goes; stairs flight-steep foot 5.2 cm into a step; a trip that starts or ends at a parked two-wheeler is not built.
- Browser tests run on GitHub only: `tests/physics.mjs` also launches a browser.

### Ride checks (12-12, branch claude/traffic-mix)

- Getting on and off passes for bicycle, scooter, motorbike and car (mounts 15/15); gameplay 93/93.
- `falls` 45/45 and `falls-c` 14/14 pass at b4796b3 (knock-downs rest on their outermost points).

### Riders get off and on (12-13, `claude/next`, not live yet)

- `open/kerbstop.js`: one two-wheeler in the kerb lane near him at a time pulls to the kerb, its rider swings off (the hero's
  leg-over curve), stands 3-6 s, swings on, waits for a gap and rides on. A knock or a hard hit ends the stop. Gate
  `tests/play/kerbstop.mjs` (every phase, soles on the road, stills): read its result and look at the stills before merging.
  Two faults found on the way, both fixed: the gate passed while its checks failed (`await done()` must be `return done()`),
  and a left-over name crashed the game at the first leg over (`2f0c880`).
- This is a stop on the way, not a trip that starts or ends at a parked two-wheeler: that is still open.

### Borrowing from open source (Naman 12-12: match and borrow, with credit, rather than build it all)

Research: https://claude.ai/artifact/BEF4XDZxBuayWoBjnz164P (licences checked on npm / project pages, repos not read).
Rules: one piece at a time; its line goes into `THIRD_PARTY_NOTICES.md` in the same commit; MIT/BSD/Apache/CC0/CC BY can be
copied with their notices; GPL, EPL, SUMO, unlicensed: ideas only; no LaFAN1, Bandai Namco or Mixamo files. The repo has no
LICENSE file: licences (Naman 12-12: no commercial use) are in `LICENSING.md`.

In stage order (the pieces, not yet started):
- 1 bugs: `three-mesh-bvh` (MIT) near the player only, for the camera jumps (A8).
- 2 character: Sketchbook's (MIT) seat, door and get-in/out states against our `swingPose` / `doorStep`; arms are
  now solved by our own hinge solve, try three's `CCDIKSolver` only if the stills still look wrong; Quaternius UAL 1/2
  (CC0, downloaded, needs a glTF importer) and 100STYLE (CC BY 4.0, credit line) walk styles; `cannon-es` raycast
  vehicle maths (MIT) for driving feel.
- 1 and 6 walking: `navcat` (MIT), kept out of the deterministic sim or run with its maths rules.
- 4 speed: `glTF-Transform` + `meshoptimizer` (MIT) on every model and texture (cheapest); `@three.ez/instanced-mesh`
  (MIT) for the crowd (the biggest frame-rate win).

Stages, in order (each starts with references and a score, ends with before/after proof):
1. Bugs a player meets (collision, edge cases): play it as a player, list every break, fix at the shared system.
2. The character: a spec card for the hero and townspeople, then walk, turn, start/stop, sit, ride, carry, talk.
3. Look: materials and textures, then light. Open choice for Naman: port `claude/materials-riso` / `zen-hypatia` piece by piece (they clash with the open world's own look).
4. Speed and UI/UX: D1 load and D2/D3 frame rate fail (`GAMEPLAY_BENCHMARK.md`); needs one real iPad run.
5. Sound, dimensions, location, meaning, on the systems furthest behind (buildings first).
6. The rest to 3, and the missing system-to-system links, one by one.

## Goal

1. Every building and facility (about 55) has a detailed exterior and interior, varied per building and per room,
   shown with before and after screenshots. Buildings card: every pillar 2+, average 2.5+.
2. The frame rate when walking, driving and standing is clearly better, and measured.
3. All systems linked to each other, each passing the 17 pillars.
4. Collision right in real play: people, vehicles and animals never pass through each other, walls, shelves or stalls.

## Scores

Pass = all 17 pillars at 2+ and average 2.5+. Source: `research/open-world/complexity-map/pillars.json` and the cards.

| system | average | lowest | passes |
|---|---|---|---|
| physics | 2.53 | 2 | yes |
| animals | 2.53 | 2 | yes |
| media | 2.53 | 2 | yes |
| money (card) | 2.50 | 2 | yes |
| politics (card) | 2.50 | 2 | yes |
| nature | 2.35 | 2 | no |
| markets | 2.29 | 2 | no |
| collision | 2.06 | 2 | no |
| work | 2.06 | 2 | no |
| entertainment | 2.00 | 2 | no |
| bonds | 2.00 | 2 | no |
| buildings | 1.88 | 1 (Look, Performance) | no |

body, mind, shared, society, municipal, space and play have no scored card yet. Technology and Culture wait for the
owner's yes.

## Frame rate

Cloud run 48789958900 (a fast runner): walking 25.9 fps (26.6 ms busy per frame), driving 29.7 fps (23.7 ms),
standing 27.9 fps (19.7 ms). A slower runner gave 19.7 fps walking. Owner's laptop: street 26.5 ms, doorway 23.3 ms,
room 8.9 ms. Target 16.7 ms.

People are most of the draw calls (riders on two-wheelers about a third, 23-35 meshes each). Done since that run, not
yet measured: far riders and town walkers drop their small parts (`fine()` in `open/main.js`).

## Open

**Buildings** (first)
- Look 1: view the latest tour shots (roof crowns, foyers, plant rooms, town hall inside shot) and fix what reads
  badly. Done 2026-12-11, not yet seen in play: toilet stall hardware, a furnished weighbridge cabin, no wall boards
  behind vehicles or pumps. Name boards on one-storey fronts now sit above the porch (were hidden under it).
  The tour now photographs under a dry sky. Cloud run 48829913587 (tour, profile, rooms-walk, nature) covers these.
- Performance 1: street and doorway over 16.7 ms; phones miss everywhere.
- Rescore in `systems/buildings.md` with evidence, republish the review page.

**Speed**
- Measure the far-rider change and the merged bicycle cranks (10 meshes to 3): `profile` gate, compare draw calls
  with 1209 before.
- Done, not yet measured: each frame looks only at nearby dogs (`dogsRound`), shirts painted at half size.
- Matrix updates are already thinned (`world/stillcache.js`). Next: merge each person's meshes.

**Systems linking**
- Not built: entertainment -> founding (it needs a new kind of place: a game room or club lot, with its front and
  inside). entertainment -> bonds and work -> mind are built.
- Not yet seen or heard in play: cinema heard from the street, rain calling off a couple's walk.
- Raise collision, work, entertainment, bonds, markets and nature to 2.5.

**Collision**
- Card at 2.06; needs watching in play to lift it.

**Room checks** (`tests/pack-p1..p8.mjs`, node only)
- p3, p4, p5, p6, p8 pass; p7 has 3 left (the vehicle is out where none fits,
  by design). p1 11 (mostly small cabins with one visitor chair, as designed), p2 24 (a few small labs, stacks and
  classrooms hold fewer benches than asked).

**Cleanup**
- Blink face not checked by eye.

## Older notes

`research/open-world/HANDOFF.md` and `35-next-session.md` hold the history. Where they differ from this file, this
file is newer.

## Deploy record (12-13, second)

`7967f80` on `main`, live: every asset and the settled town match the build, `/world` 200.

## Handover (12-13, usage limit)
- `claude/next` head holds, not live: kerb stop, talking mouth, wordless voice (`audio.js` `theirvoice`), pose cross-fade
  (`crowd.js` `hold`/`ease`), hud gate fix. Voice and cross-fade have no in-game check beyond the gates below.
- Run queued by `ec36a33` (`.github/game-run`): kerbstop, talk, gameplay, collide, traffic-view, popin, riders, mounts.
  Read the FAIL lines inside the logs (`gh run list`), and look at the `kerbstop` and `talk` stills.
- If they pass (B2 stick walk and popin also come and go on the live code): merge to `main`, deploy, verify the assets.
- Next: References side-by-side stills and character card re-score, sit/stand transitions, open-source adoptions.
- Waiting on the owner: delete the remote branch `claude/walk` (it holds a local path)?

### 12-13, after the limit (claude/next)
- Rider stop "none in 120 s": the gate ran at 11:00, when the town has about two two-wheelers. Now 08:30. `riders`
  failed because it measured a rider stood by their bike; it now leaves them to `kerbstop`.
- Waving only reached the old streets' walkers, never the town roads' (live code too). Fixed; head turns and minds use
  the same `townsfolk()` list (`main.js`).

- kerbstop, talk and riders pass (run 49046597926; stills seen: rider off, stood, seated; mouth open and shut). The
  gates stand him by a through road (`byRoad` in tests/play/lib.mjs): at SPAWN there are no road vehicles to stop.
- Townspeople lower onto a seat (`SIT` in pedestrians.js; `hold(secs, tip)` in crowd.js) only in the old street
  layout (`?town=street`). The live spiral town has nobody sitting out: its road walkers get a street with no doors or
  items (townlife.js `st`), and no chunk is zoned `city`. Open: give the spiral town its sitters; do not score sit
  transitions for townspeople until then.
- Both failures were explained. `gameplay` B2: a parked car stands 1.34 m ahead of the check's start; it now starts on
  clear ground. `popin`: the cross-fade's material copies drew in another order than the originals, so where two faces
  lie in the same place the other one won; `fadeMats` now copies in the originals' order (1 px worst, was 27).
- Whole batch then passed 8 of 8 (run 49052149450). Merged as `893b571`, deployed, live files match the build.

### 12-13, sitters in the live town (claude/next, not live yet)

- Townspeople whose day says "sitting out" get a stool at their own front door on the road window that holds it
  (`open/townlife.js` `seat`, `open/towngen.js` `lotDoor`, `world/pedestrians.js` `seatAt`). Nobody appears or goes
  within 60 m of him. Settled town rebuilt. Gate `tests/play/sitout.mjs`: first run found nobody, all year: `seatsAt` said the
  plan had no seats, so no one ever chose to sit out. A plan home now has its doorstep (`agents/reach.js`), and the
  spot is the road (it had been the same "[object Object]" for every home). Now 13-34 sit out on a late afternoon.
- Failing before this change too, not looked into: `tests/game-on-plan.mjs` (234 households off a lot, occupancy
  counts) and `tests/founded-visits.mjs` (grocer busy at the wrong hour, visits while shut, clinic).
- Stills: sitter on a stool at their door, feet down, facing the road. The stool drew solid black: the town has no
  lamps, so lit materials (stools, wares, benches, news stands, shop A-boards, breakage bits) were black. All now use
  the world's shading. `tests/knockout.mjs` "no board counted the homes that moved" failed before this too.
- Profile run 49053871348 (sitters in, but none yet found by the sim): street 28.3 fps (22.1 ms busy), drive 32.1
  (15.9), standing 24.9 (21.5), 503 draw calls. Runner speed varies; no like-for-like before.
- Kerb-stop stills read: leg swings over, hands reach the bars, feet on the walk. No pose fault seen.
- Speed: `profile` queued with sitters in.

## Cloud session (12-13, branch `claude/project-thread-8ajj99`, from `main` 00c8dee)

Naman logged out of the Mac, so work moved to a cloud session. Not merged, not live.

- **Shop hours:** nobody buys at a shut shop now. A shopping trip goes to their own shop if it is open for the whole
  stay, else the nearest open one, else they skip it (`social/day.js` `openFor`, `shopAt`). Friends meeting at a shop
  are inside only while it is open; when it shuts on them they talk on out front ('talking outside the shop', not a
  visit). The 275 visits while shut were friends meeting after 22:00.
- **Gate near spawn:** a railing's ink outline was a solid box (`towngen.js` rail, `boxHull`), drawn as a black slab
  behind the bars. It now outlines the bars themselves (`padparts.js` `railGeo`, welded once). Check the `gameplay`
  start still.
- **Sim checks:** `founded-visits`, `game-on-plan`, `knockout` pass.
  - `founded-visits` no longer expects the grocer busiest at noon: the agents shop after work, busiest at 19:00, which
    is also the shape `hours.js` gives a shop. It now checks the busiest hour is an open hour. A clinic visit on a dog
    bite's dose day (`clinic.js` `bittenOn`) counts as chosen care: those were the 7 'well' patients.
  - `game-on-plan`: the households file was stale (re-ran `tests/lab/tools/found.mjs`). The occupancy check now counts
    the town's other homes that shop like the sample (`visits.js` `crowdAt`, Markets r1), as the game does.
  - `knockout` read the board's price line instead of its homes line.
- **Parked two-wheelers:** a rider who pulls up at the kerb now leaves the bike parked, walks across the pavement to the
  street's front (step up at the kerb), stays 6-14 s on their errand, walks back, turns to the bars and rides on
  (`kerbstop.js` phases off > stand > out > there > back > turn > on). With no pavement it is the old short stand. Gate
  `kerbstop` checks the feet at the doorstep and takes stills of out, there and back.
- **Trips that end at home:** half the stopping riders (`kerbstop.js` HOME) pull up by a home's street door (towngen.js
  `HOME_SITES`, its first street door; townlife.js `homeDoors`), walk in, and the bike stands parked at the kerb with
  nobody on it for 30-90 s; then they come out of that door, get on and ride off (phases out > in > inside > emerge >
  back > turn > on). Indoors the rider is off the bike and out of the scene; a hard knock on the empty bike knocks it
  down alone; if the street window moves on past it, it leaves the traffic unseen and the rider goes back to the pool.
  Gate `kerbstop` 9/9 (run 49076311358), stills seen: parked riderless bicycle, rider walking to the house and out.
  Not built: a bike parked at a home before he got there (the baked `parkVehicles` ones) being taken by its owner.
- **Shared space** (`agents/space.js`): the step is about twice as fast (a grid for bodies not yet planned, sin and cos
  once per pose); the same answers on 400 agents, lab `space` and `traffic` pass. Not yet measured in the `profile` gate.
- **Stills from the cloud:** the GitHub workflow now also prints small stills (up to 40 a gate) into the job log as
  base64 between `STILL <name>` and `END STILL`, since a cloud session can read logs but not download artifacts.
  The kerbstop stills are drawn straight by the renderer (no look pass, so pale) and with people's detail set by his
  distance, so far riders show as plain blocks.

## Morning summary (12-13)

Stopped at a checkpoint on the owner's word: everything merged to main and pushed, not deployed.

- **Live** (`893b571`): kerb stops, talking and waving to road walkers, fade fix; earlier that night the taxi mix, drag
  to look, dry start, get-on and get-off motions, planted feet.
- **On main, not live:** people sit out on stools at their front doors (13-34 town-wide on a late afternoon); stools,
  benches, news stands, shop A-boards and breakage bits no longer draw black.
- **Scores:** none re-marked (Performance 2.00, UI/UX 2.00, Look 2.08, Sound 2.08, References 2.08, Interaction 2.17).

### Left

- Open bugs: shop trips ignore opening hours (`social/day.js`; people counted inside a shut grocer); the gate near the
  spawn shows solid black behind its bars (seen, not looked into).
- Failing checks, failing before today's last changes too: `tests/founded-visits.mjs` (the hours bug, grocer not busy at
  noon, 7 clinic visits by the well), `tests/game-on-plan.mjs` (households off a lot, occupancy counts),
  `tests/knockout.mjs` (no board counted the homes that moved).
- Trusting CI: a play gate that drops `done()`'s count stays green while printing FAIL (`sitout` and `gameroom`, fixed).
- Unfinished: side-by-side stills and re-scoring the character card; load speed and frame rate (D1-D3, needs a real
  iPad); townspeople getting on and off parked two-wheelers; open-source adoptions.
- **Owner's call:** remote branch `claude/walk` holds a committed `node_modules` link with a local path. Delete it?
