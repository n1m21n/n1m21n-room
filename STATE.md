# State

**2026-12-25: the live plan is [research/open-world/37-one-game-plan.md](research/open-world/37-one-game-plan.md)**, fixes
first (solid world, doors and stairs, sound, loading), after the review in
[38-review-2026-12-25.md](research/open-world/38-review-2026-12-25.md). All work is combined on `main`. Everything below is history;
where it disagrees with plan 37, plan 37 wins.

Continuing from a new account or a cloud session: read this file, then [CLAUDE.md](CLAUDE.md) (setup, rules, tests).

## Current, 2026-12-22 (cloud session, branch `claude/intelligent-cannon-aumf3z`)

- Route following is gone. The map marks a place and teleports to its front door (`open/teleport.js`); the bot's
  `teleports` journey landed 179/179 clean.
- Bus stands hold real buses, station car bays hold taxis. Works pads have settling tanks, filter beds and mains; the
  substation has transformers, braced gantries and pylons; yard hands stand at the gates.
- A plot planned as strips now has one compound wall (no walls inside it), the gate's open half faces the door, and
  parked vehicles leave the way to a public door clear.
- Fixed: people indoors lost their heads when they glanced at him (two things named `LOOK` in `crowd.js`); rain
  is now muffled in passages and half-built insides; staff with no free post no longer stand inside furniture.
- Playtest, last full runs (`build-cache/review/playtest/full3`, `rainfull`): teleports 0 findings (179/179), walls
  and vehicles 0, map edges and key mashing 0, buildings in rain half 0 findings. Left: in two secondary schools the
  camera squeezes in (now hides him) and once on a stair his legs are in an overhanging slab (236, 1.4, -787); minor
  ones: one office door hard to find from inside. (2026-12-23: people 0.5 m up fixed; an 11 o'clock sweep of the
  walk-in buildings found nobody else raised, buried or in furniture, the town hall worker included.)
- Frame rate: tablet test failed on 2026-12-22 (standing 19.8, walking 20.8, driving 23.5 fps; needs 30). Tablets now
  keep the nearer live traffic reach; rerun `gameplay-perf` and compare. Desktop runner 24-25 fps.
- 2026-12-23 (branch `claude/surreal-city`): each public building type has its own wall dado and floor
  (`LIVERY` in `world/kits/public.js`); nine entry halls checked in stills. Laptop, hand-stepped in a browser: walking
  median 7.5 ms a frame, driving 13.7 ms. No real tablet measured.
- Still open: frame rate on a real tablet, pillar scores (7 of 20 systems pass;
  `research/open-world/complexity-map/STATUS.md`).
- 2026-12-23: corridor signs point the way out. Wholesale market checked at 7:00: 23 people at work inside, 3 at the
  gate, none clipped; only the road outside is bare (out of town), left as is.
- 2026-12-23: walking stutter from farm fields fixed (grass edges built without triangulation; repeated shapes welded
  once). Worst planting slice on a 27 s walk on the laptop: 25 ms (was 44-77). Real tablet not measured.

## Paused, 2026-12-15 (owner: "merge everything and stop, we'll continue later")

Branch `claude/project-thread-8ajj99` merged into `main`; nothing deployed. Pick up here:

- **Nature rescore**: the ground stills were black (camera inside his own head); fixed in the test (hero hidden for the
  shot). If the stills are clear on the rerun, nature Readability goes to 3 (average 2.53, passing).
- **Tablet speed** (`gameplay-perf`, CPU x2): last measured before the plan worker, 26.2 fps standing, 18.2 walking,
  17.9 driving, 10 frames over 200 ms. The worker and the shell steps (b214762) cut the worst build step from 137 to
  58 ms in node; run 49553243500 was cancelled before it ran, so rerun `gameplay-perf` and record it on the buildings card.
- **Frame rate**: buildings Performance is 1, the only pillar under 2 for buildings. Next big build steps: kitA shell
  63 ms, townedge 45, baked 40, townpole 30-38, crate 37, shop 37.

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
| nature | 2.47 | 2 | no (Readability: ground stills due) |
| markets | 2.53 | 2 | yes |
| collision | 2.06 | 2 | no |
| work | 2.06 | 2 | no |
| entertainment | 2.00 | 2 | no |
| bonds | 2.00 | 2 | no |
| buildings | 2.00 | 1 (Performance) | no |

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

- **Merged** to main on the owner's word (06:27 UTC, fast-forward to `3c21208`); not deployed. Work goes on in
  `claude/project-thread-8ajj99`.
- **Frame rate** (`profile`, run 49076777932, after the shared-space change): street 29.1 fps, busy 12.4 ms a frame
  (22.1 ms before); drive 10.4 ms; standing 10.9 ms; 338 draw calls with culling on.
- **Load:** (1) the 1966-on society replay (`society/live.js`, 1.5-2 s in node) runs after he is in, 60 days a frame
  (it only feeds weather disasters and the settings' world tab, which waits for it); (2) the town's sixty years read a
  building's kind, floors and home columns (`planBuildingShape`, `citygen.plotShape`) instead of furnishing every room
  of every new rental, house and shop (`makeTown` 2.0 s to 1.5 s in node; the town is byte for byte the same). Boot to
  playable in the play gates went from 10-14 s to 6 s (talk, sitout, run 49077799915). D1 itself (`gameplay-perf`,
  2x CPU slowdown, cold) not re-run yet.
- **Settled town:** `society.js` is one of the stamped sources, so a change there makes `settled-town.bin.gz` stale and
  the game quietly runs the five years itself (32 s). Re-run `node tools/settle.mjs` after any change under
  src/open/agents, src/social, src/world, src/society or src/settings.js.
- **Character card** re-scored from the GitHub stills (`research/open-world/objects/character.md`): no score change,
  average 2.00. In every use clip the feet moved 6-12 cm after arrival: a use now starts once both feet are down
  (11 fails to 5). The 5 left are the counter verbs (buy, pay, wash, work, ring): the right ankle settles 3.1 cm down
  and 2.8 cm back over the use, the same in all five (run 49078501804, the gate now prints which foot, when and which
  way); moving the drawn-back foot into the gait did not change it, so the cause is still open (a heel lowering about
  the toe, or the leg out of reach as he leans over the counter). Still open: at the
  wheel the balls of the feet sit 6-7 cm wide of the pedals (the feet turn out); the sit-out stool is hidden by the
  clothes, so from the front they read as sitting on air.
- **Character, later (fa53cd7):** the use clip's foot drift was a heel still up from the last stride: a use now waits for
  both heels down; use-verbs 76/0. At the wheel the ankles are aimed straight (the sole aim had rolled the feet): side
  error gone, but they sit 5-6 cm forward of the aim (13 soft warns; inside the car, not seen). The sit-out stool is set
  7 cm back and a little wider, and shows behind the calves. Interaction 1 to 2; character card average 2.06; Sound and
  References (1 each) still fail it.

## Cloud session, later 12-13: goal every pillar 2.5 or more (branch `claude/project-thread-8ajj99`)

Owner's words (08:19 UTC): keep working, improve all areas, set my own goal. Order: character, then Performance and
UI/UX (2.0), Look (2.1), then sound, dimensions, location, meaning. Not merged since `3c21208`, not deployed.

- **iPad load (`gameplay-perf`, run 49087063031):** D1 86 s in the page (limit 20): the settled-town file had gone
  stale (the stool change in `world/pedestrians.js`), so the game ran the five years itself (`town 70424 ms` at 2x
  slowdown). Regenerated. The load timeline now says when the saved years were not used, and the GitHub workflow warns
  when the file is stale. D2 at that run: 14-15 fps standing, walking and driving (limit 30), 1239 draw calls standing;
  half the pixels gave 18.5 fps: draw calls and script, not pixels. D3: 26 frames over 200 ms in 2 min.
- **Draw calls:** people were 1552 of 2945 drawn meshes in `profile`, about 45 each (11 skinned parts, each with its
  own outline, plus add-ons). Each person's part outlines are now two meshes (body, fine parts) with a line width per
  vertex (`crowd.js` `mergeHulls`); the far-off detail rule (`main.js` `fine`) still drops the fine parts' outline past
  18 m. The untextured body fills are merged too (`mergeFills`, per-vertex colour), and his own ~34 rig pieces are
  merged by material as the townspeople's are (`mergeparts.js`, about 45 fewer draws).
- **Load after the fixes (`gameplay-perf`, run 49089175624):** first picture 996 ms (was 9216: the curtain now paints
  before the town is made, the web font no longer holds it), 10.1 s in the page (D1 passes). D2 still fails: standing
  27.5 fps with 1121 draws, walking 23.8, driving 40 (all p95 over 50 ms); D3 100 frames over 100 ms in 2 min.
  Walking cost is spread thin (street building, society replay, the scene walk); `profile` now groups the heaviest
  drawn things by what they hold, to find the 33 other groups of about 45 meshes.
- **Gait:** step rate from leg length by dynamic similarity (`loco.js`, Alexander 1976): 124 steps a minute and 67 cm
  steps at 1.37 m/s (was 139 and 59; adult men measured 115-118 and 70-72 cm). Sources in `objects/character.md`.
  Stopping, the last step closes beside the other foot, and a foot left in front steps back under the hips (the longer
  steps put a toe 6 cm into the counter in five use clips).
- **Touch screens (`hud` gate):** every button at 1024x768 and 1366x1024 is 44 px or more (Apple's minimum); no
  overlaps at four sizes. A shut shop whose keeper is out now says when they come; a shut place with nothing this week
  (the stadium in the rains) says when it next opens ("in 13 weeks").
- **Sim checks:** `founded-visits`, `game-on-plan` pass (the shop-hours bug is closed).
- **Sit and stand:** the move onto or off a seat now takes the measured time for its height, and the trunk leans as far
  as measured (Yoshioka et al. 2014, Biomed Eng Online 13:27: 1.6 s and 35 deg at a 40 cm seat; was 0.35 s and 29 deg).
  `seats` 128/0, `sitout` 3/0.
- **Street sound (new gate `street-sound`):** a spectrogram of 24 s on a busy evening walk with every sound the game
  starts ticked under it. First run: 82 of their steps, 3 syllables, mix -28.5 dBFS, no clipping, but the steps did not
  show over the street bed. Their steps now fall off as one over the distance from his own step's level (were a straight
  line from a third of it), and the gate measures how far a step lifts its band (3 dB or more is heard).
- Not found: joint angles for a comfortable driver (Porter and Gyi 1998, Int J Vehicle Design 19(3) 255-266, is
  paywalled). Seated driver, sit-to-stand and bicycle rider still to compare.

- **Owner's words, 09:11-09:15 UTC (voice call, relayed):** widen the goal to character animations (walk, sit, drive,
  ride, their references and sound), buildings, facilities and interiors to top tier with no glitches, and a bug-hunting
  "army" of bots run on every batch, with a running bug list here. Build, don't deploy; merge only when the goal areas are
  done and the sweeps come back clean.
- **Seats after the reach change (`seats` 128/0, 0 warns; was 13):** the car feet were 5-6 cm forward of the pedals because
  the leg reach (`rig.js` `reach2`) stopped after 6 tries; it now takes up to 16 (a node test on his real legs missed by
  up to 2 cm at 6, 0.3 cm at 16). In the cockpit view his head is shrunk away and his arms and hands show on the wheel.
- **Stairs:** he climbed at 99 % of his flat pace (the gate's 70-85 % note had no source). People put one foot on each
  tread, so he now climbs at the going over his flat step (two treads a step at a run): about 45 % of the flat on a
  170/280 flight. Fujiyama and Tyler 2004 measured 0.56 m/s up 175/250 against 1.40 on the flat (40 %).
- **Street sound:** sampled every 25 ms in the page, their steps lift the 1-4 kHz band 2.4 dB over a busy evening street
  (3 dB counts as heard). The recorded street beds fall about 3 dB an octave (`main_a`), as a real street does.

- **Later batch (12-13 afternoon):** room planning reads a body-fits mask once per walk from the door and keeps the last
  walk when a piece lands out of every walker's reach (same rooms, hash checked, about a tenth faster; a sports hall try
  is still 20-30 ms in node). The ink plate is 8 bits a channel (it holds white on black only). Profile run 49110874030
  came on a faster runner: busy 8-13 ms a frame but 25-30 fps, the frame set by the graphics card (1.25x pixels: 34 to
  25 ms), so pixels are now the cost there. Public buildings' windows get a hood by build year (FACE year: drip and
  brackets before 1945, a slab boxed by fins to 1970, a thin slab after). Seated people inside breathe and fidget on
  their own clock (crowd.js `sitIdle`), and look up at him within LOOK.near as he passes (occupancy_view.js).

### Bug list (running; the sweep is `profile tour gameplay collide overlap vehicles-solid life-solids falls ride-walls popin rooms-walk`)

| found | bug | where seen | state |
|---|---|---|---|
| 12-13 | car feet 5-6 cm forward of the pedals | `seats` warns | fixed (reach2 16 tries), 0 warns |
| 12-13 | his own hands hidden in the cockpit view | `seats` cockpit still | fixed: hands show (they read as red blobs at that size) |
| 12-13 | full speed up stairs | `stairs` pace warn | fixed, seen: no pace warn in run 49113127541 (60 checks, 0 fail) |
| 12-13 | foot 1-5 cm into a tread nosing; a 10-16 cm one-frame lift at a run | `stairs` warns | lift 9.5-9.8 cm now (the body rises with the flight's slope, kept half a second past the top tread; run 49100002764). Feet still 1-3 cm (foot IK on steps) |
| 12-13 | 33 unknown groups of 45 meshes drawn (1485 draws) | `profile` heavy list | fixed: they were the stray dogs; each is culled whole out of view and is 27 meshes (rigid shapes on a joint merged). Scene walk standing 2.5 -> 0.65 ms (run 49097886821) |
| 12-13 | frame rate 15-27 fps, p95 over 90 ms | `gameplay-perf` | open; big build steps split (parked cars, hall, fruit stall: node steps now 3 ms or less); `far:plan` still up to 65 ms. 12-15 tablet tier (CPU slowed x2, run 49542393916): standing 26, walking 18, driving 18 fps; 10 frames over 200 ms in a 2 min walk. Biggest hitch: `far:plan` 90 steps, worst 332 ms: a walk-in public building's floor plan, which every chunk round it needs first for its gate (one room try is one step) |
| 12-13 | head through the ledge when climbing | `climb` | fixed: the head ball had been turned by a renamed quaternion since 0e71d88 (Dec 12) |
| 12-13 | hands 8 cm short of the edge, 2.4 cm inside it, on the first held frame | `climb` | fixed: the hand goes only as far as the arm reaches and never into the box; held only once reached. `climb` passes |
| 12-13 | falls gate failing | `falls` | fixed (the gate's own sink test) |
| 12-13 | stairs: run pace 68 % of flat (aim 37-54 %), toes 3 cm into treads, 10-11 cm lift a frame at a run | `stairs` 62/0, 15 warns | pace fixed (run 49113127541); toes 0.3-3 cm and a 9.5-9.8 cm one-frame lift at a run still open (12 warns) |
| 12-13 | memory climbs through a long walk: textures 400 -> 6000, heap 0.7 -> 7.7 GB over the tour | `tour` mem rows | textures fixed (flat 160-1000 in tour 49095991552). The heap still read 0.7 -> 5 GB there. New `heap` gate (collects garbage at each stop): JS objects only 70 -> 200 MB over 19 stops; the rest is typed-array backing store, 250 -> 1400 MB by place and about 0.5 GB more on revisits. Held geometry is only 8 MB, so it is other big arrays. The renderer's shape count climbs 121 -> 552 at the same place on a revisit: shapes drawn and then dropped without `dispose()` were the lead, but the gate counted 0 such shapes at every stop (run 49102851010), so that is ruled out. Next: a heap snapshot read in a stream (the 640 MB file was too big to parse whole) sums the big arrays by who holds them (run due) |
| 12-13 | frame loop stopped about 10 s into the frame-rate run (no frames at all after standing) | `gameplay-perf` on 6c3a73c | not seen again on 4a6c23a (frames ran); the gate prints the page error if it comes back |
| 12-13 | look spots `market` and `corridor` not found; `counter` camera inside a solid | `look-spots` | fixed: they take the first such place the town built; 74/0 (run 49096447544). The corridor shot faces a wall (open) |
| 12-13 | the tour's 200+ stills don't reach the log, so a cloud session can't score buildings from it | `tour` | the whole tour makes about 1000 stills, over the 500 the log takes: gates `tour-1` .. `tour-4` run a quarter each |
| 12-13 | a new walker took 29 ms to build (painted face alone 10-30 ms in one step), so growing a street cost 4-5 ms a frame over its 1.5 ms | `person-steps` gate | fixed: the face is painted a layer a step, the head reshaped 800 points a step, tie-dye 32 rows a step, clothes and merges steps of their own. Worst step at p90 33 ms -> about 4 ms (runner noise), every median 1.4 ms or less (runs 49100806216, 49101388848) |
| 12-13 | a town chunk took about 450 ms of build steps (copying each part's shape, then merging it all again; `Math.hypot` per normal) | node bench on the six busiest chunks | fixed: parts are written straight into the merged buffers (`parts.js` writeMerged); about 260 ms now, the same vertices to the last attribute (checked mesh by mesh on two chunks) |
| 12-13 | the corridor look spot faced a notice board close up | `look-spots` | the gate now looks down the corridor's longest clear run (over 6 m found, run 49102851010), but the still still faced a side wall: going inside swings the lens to behind his heading, which was left at 0. He now faces the run too; rerun due |
| 12-13 | a walk-in public building's shell, face, marks and front built in one 50 ms step | `profile` slow steps | split into five steps |
| 12-13 | one floor plan attempt up to 274 ms in one step | node bench, every public type x 6 seeds | each attempt is its own step: worst 91 ms (mess hall); a single attempt (placing and reach) is left |

| 12-13 | the town's history replay took 4 ms of every frame for the first half minute after arriving | `profile` street sample (society 2.8 ms) | fixed: it replays in a worker and is taken over whole (same town, checked 40 days on) |
| 12-13 | the slaughterhouse's work rooms were the laundry's wash pens (stone pens, drying lines) | `tour` stills | fixed: a cutting hall of its own (hook rails over a gutter, steel tables, basin, scale), 60/60 seeds plan |
| 12-13 | the heap gate's readings counted garbage: the page has no `window.gc`, so the per-stop heap was before any collection | reading the gate | each reading now follows a full collection through the inspector; the leak verdict waits on that run |
| 12-13 | bus stand office still: a black strip down its left side | `tour` quarter 2 | seen again in tour-pick runs 49107580989 and 49108947880: the tour's lens stands beside something at the frame's edge; a framing fault of the gate, not seen from his own camera. The lens now checks the frame's own edges (e5963e7). Seen fixed in tour-pick run 49109658158: the office is clean; a few rooms still show a door leaf at one side |
| 12-13 | cemetery and cremation ground built as big closed halls | `tour` fronts | fixed: graves in rows by a walk, open pyres under tin canopies, a small office (`grounds.js`; tour-pick 49106362007 stills) |
| 12-13 | dance, practice and changing rooms near empty | `tour` interiors | fixed in code: drum rows and rack, singers round the organ, mat pile, shoe racks, clocks, fans; changing rooms take lockers, showers, benches by floor area (pack-p8 60/60). Stills due |
| 12-13 | memory: the stadium revisited held 784 MB against 256 the first time | `heap` gate | mostly fixed: use roots (d1cd9f7) changed nothing; furnishings, night panes, shutters, hours parts and interior sites of streets dropped while building were never let go (f195e28, 947b170). Run 49108920225: stadium revisit 534 MB against 283 (was 935), and the snapshot's big arrays are now nearly all the 25 live streets. Revisits still read 150-250 MB over the first visit (part of it the 40 kept walkers' shapes and faces). Open, low |
| 12-13 | the game stopped at the first walker's glance: the kept-walker key took the name `n.look` | `heap` (every visit failed from the 5th stop), `profile` 0 fps, `tour-pick` | fixed (709833c, `spareKey`) |
| 12-13 | the hours list held about 380 MB of dropped streets (a part waits to be seen before it is let go; the gates step without drawing) | `heap` snapshot, holder chain now followed past parent links | fixed (947b170), seen in run 49108920225: the hours list no longer shows among the holders |
| 12-13 | building people overran its budget (grow 2.5 ms a frame against 1.5); every street coming back rebuilt its walkers | `profile` | fixed: a step starts only if it fits; a closed street's plain walkers are kept (40) for its return. Run 49108920225, walking a street: building people 2.9 -> 1.6 ms a frame, grow 2.5 -> 1.2 |
| 12-13 | one building merge step ran 144 ms (a hitch while walking into new streets): a big part, or the parts kept unmerged, went in one step | `profile` build steps | fixed in code (e5963e7): it looks at the clock inside a big part and while copying kept parts. Seen fixed in profile run 49109658158: worst merge step 49 ms |
| 12-13 | a street-piece step ran 91 ms ('townwalk', street walk) | `profile` build steps | fixed: the piece's parts, its paint, its kerbs and each lamp now go a step apart. Profile run 49110874030: no build step over 15 ms on the walk |
| 12-13 | exchange and water works machine halls read as empty black shelves | `tour-pick` stills | fixed: relay frames with a back plate, rows of relay covers, lamps, jumpers, a cable ladder; seen in run 49113127541 |
| 12-13 | public buildings dressed as flats (balconies, a room on the roof, one flat repainted) | `tour-pick` fronts | fixed: fins by bay for 1945-70, a slab band at each floor after, no flat quirks; seen in run 49113127541 |
| 12-13 | merge steps of 15-37 ms still on the drive | `profile` run 49111823737 | they are garbage collections (scavenges for typed-array memory) landing in the step, not the step's own work (node chunk bench with GC traced) |
| 12-13 | staff at a work post stood idle with hands hanging | `counters`, `tour` halls | fixed: hands at the work's height, lean in, look up now and then (run 49137136172) |
| 12-15 | `founded-visits`, `game-on-plan`, `knockout` failing | node checks | pass again on the work branch (12-15) |
| 12-15 | a big office stood near empty (2-6 desks whatever its size) | `tour-pick` police station office | fixed: desks by floor area (about 7 m2 a desk, `rooms_public.js` CLERK); stills due |
| 12-15 | `pack-p1`: 11 rooms short of a second chair, stall or desk (cabin 7, office 2, toilet 2 of 60 seeds) | `pack-p1` | open, the same before and after the office change; low |
| 12-15 | up to 81 stray dogs lined down one grocer's walk (they read as a herd) | `systems` still nature-shopbirds | fixed: the shop's walk holds what fits along its front (20 at most); the rest eat at the home gate where they lie up |
| 12-15 | dog checks: pet (wag), run into (flee), growl at its food | `systems` | growl was silenced by a huff from a brush (shared gap): fixed; pet and flee were read on one frame: now over frames. Rerun due |
| 12-15 | a counter charged a price that moved while his card was open | `edge-cases` | fixed: refused with words, nothing paid |
| 12-15 | a wage, and a grocer's slate paid back, were not saved at once (lost, or paid twice, on a closed tab) | `edge-cases` | fixed: the save follows every sale |
| 12-15 | nature stills: bare ground black (eye in a house), shop birds seen through a wall | `systems` | framing fixed; rerun due |
| 12-15 | 61 public rooms built as a filler, not what was asked (every hospital and clinic consult room, every library reading room, courtrooms, prayer halls, plant rooms, small restaurants): the desk's back slot, the gaps between pews and the courtroom aisle were sized for a home's walker, not a public floor's wider one | node probe, every public type x 4 seeds | fixed: `Plan.bodyGap`; the courtroom aisle runs to the door; plant room puts its panel up first. 81 of 1829 rooms wrong, now 20; floor planning about 35% faster |
| 12-15 | `systems` stopped at the grocer revisit (its site was let go 300 m off, then read back at once); the night bark was tried on the dog he had just run into | `systems` run 49545911161 | test fixed, waiting on run 49549412443 |
| 12-15 | dormitory, stacks and pharmacy cells on public floors still too tight for their pieces (7 rooms) | node probe | open |
| 12-15 | on a slow tablet a single build step stopped a frame for up to a third of a second: a walk-in public building's floor plan (one room try at a time on the main thread), and a tower's shell built whole | `gameplay-perf` run 49542393916 (`far:plan` worst 332 ms) | fixed, to be measured: public floor plans are made in a worker (`world/planworker.js`) while the build waits and hands the frame back; shells are built a side of a floor at a time (node: worst step 137 to 58 ms, the same chunks) |
| 12-15 | the grounds' stills came out black: the eye sat in his own head | `systems` run 49550936278 | test fixed (he is hidden for the still) |

Profile run 49096019694 (this runner): standing 28 ms a frame (35 fps), street 22 fps, driving 26 fps. Biggest steady costs:
the scene's matrix walk (2-4 ms), traffic and walkers (`townlife` 8-9 ms with spawning), the sun shadow pass (3 ms).

Profile run 49097886821 (another runner, so frame times only roughly comparable): standing 33 ms busy (was 41), the scene
walk 0.65 ms (was 2.5), street 45 ms busy, of it chunk streaming 8 ms and new walkers being built 5 ms. Room planning now
scores its spots without a full sort or per-spot arrays (the same layouts; node: a fifth faster).

Batch 3 (12-13): lamp shadows (the nearest four lamps; walkers, stalls and posts shade the pool), ceiling fans turn in
lived-in rooms, the history replay off the frame, look-spot finders fixed.

New this batch (12-13): home trades at owners' doors (tea stall, tailor, tuition board) with the owner keeping them while
home; the tea stall sells tea and a bun over the ledge, paid to their business. People and keepers glance at him when he
passes close. Lit windows show someone in the room, as many as the town has home and awake this hour, pacing slowly.

Batch 4 (12-13 evening): staff work at their posts; people inside start (draw back, hands up) when he runs past or
brushes them; public buildings get the stair cabin on the roof (skyline step, band, tank); rain seen good (puddles,
sheen, night reflections). Frame run 49111823737: street 29 fps, drive 27, standing 27.6 (busy about 25 ms, near the
30 cap); the biggest single costs left are three.js drawing (8 ms) and the shared-space claims (1 ms).

Batch 5 (12-15, after the restart): main's look pass merged into the work branch. Public fronts from the fifties on
carry a framed concrete grille over the entrance, a ground-floor sunshade broken at the porch, and on fronts of 16 m or
more two raised end bays, so the front reads as two ends and an entrance. The sun shadow keeps the still blocks' depth
between redraws and draws only what moves on top (profile run 49533131860, walking, by turns: 33.8 -> 32.6 ms a frame,
shadows the same in the stills); that runner was bound by its graphics card, not by drawing calls. Stairs gate 60/0
with 12 small foot warnings.

Batch 6 (12-15): birds at the grocers (a flock per shop from the food spilt on its walk, down at the morning and
evening feed, up into the nearest trees when he walks at them; `systems` 126 checks, the birds pass). Birds come down
to his crumbs when he eats in a park. Markets references quoted (aisle, shelf heights, counter 0.9 m, which was 0.95).
End bays found by the front's own openings. Profile with the graphics card's own timer (run 49539456726): every effect
costs 1 ms or less on the card (water 1.0, lamp shadows 0.7); a frame is about 9-11 ms of CPU and 7-10 ms of GPU, so the
runner's 25-28 fps gap is the runner, not the game. Tablet tier run (`gameplay-perf`) queued.

## Morning summary (12-13)

Stopped at a checkpoint on the owner's word: everything merged to main and pushed, not deployed.

- **Live** (`893b571`): kerb stops, talking and waving to road walkers, fade fix; earlier that night the taxi mix, drag
  to look, dry start, get-on and get-off motions, planted feet.
- **On main, not live:** people sit out on stools at their front doors (13-34 town-wide on a late afternoon); stools,
  benches, news stands, shop A-boards and breakage bits no longer draw black.
- **Scores:** none re-marked (Performance 2.00, UI/UX 2.00, Look 2.08, Sound 2.08, References 2.08, Interaction 2.17).

### Left

- Open bugs: the gate near the spawn shows solid black behind its bars (fixed on the cloud branch, still to see in a still).
- Failing checks, failing before today's last changes too: `tests/founded-visits.mjs` (the hours bug, grocer not busy at
  noon, 7 clinic visits by the well), `tests/game-on-plan.mjs` (households off a lot, occupancy counts),
  `tests/knockout.mjs` (no board counted the homes that moved).
- Trusting CI: a play gate that drops `done()`'s count stays green while printing FAIL (`sitout` and `gameroom`, fixed).
- Unfinished: side-by-side stills and re-scoring the character card; load speed and frame rate (D1-D3, needs a real
  iPad); townspeople getting on and off parked two-wheelers; open-source adoptions.
- **Owner's call:** remote branch `claude/walk` holds a committed `node_modules` link with a local path. Delete it?
