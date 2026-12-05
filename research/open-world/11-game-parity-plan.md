# Open world: game parity

As of 2026-12-05. Branch `world/society` at `d91dc33` (pushed, live). Plan only: nothing here is built yet.

Sections 1–7 signed off by the owner on 2026-12-05, with the scope widened to AAA+. Sections 8–12 are the route.

The open world is held to **AAA+ game dynamics**: the bar is the GTA series and the best third-person open worlds (Red Dead Redemption 2, Sleeping Dogs, Watch Dogs). Everything the player touches should behave the way those games have taught players to expect, so nothing feels broken or unfinished.

**Owner decision (2026-12-05).** We match AAA+ on every game dynamic. We differ in only two ways:
- **The art style:** our flat, inked, colourful look stays.
- **The simulation way:** what scripted games fake, our world produces from the mind, consciousness, society and economy simulation. Police, missions, traffic, crowds, prices, jobs, reputation and reactions come from people with needs, memories, relationships and money, not from scripts. A dynamic counts as at parity when it feels at least as good to the player, whatever drives it.

The method is **behaviour parity**, the same as the 2D View:
- write every rule a player expects as one line;
- map each rule to ok, bug, fixed or n/a;
- prove every ok and fixed rule with a named test;
- close the game one area at a time.

---

## 1. Goal

A player who knows GTA-style games walks, climbs, sits, rides, drives and enters buildings without once thinking "that's broken".

| Gate | Done when |
| --- | --- |
| Ledger complete | Every rule in the parity ledger is ok, fixed or n/a. 0 unmapped, 0 open bugs |
| Every ok and fixed rule proven | Each names the test that checks it, and the test passes |
| Owner's play test | 20 minutes of free play by the owner with no "that's broken" moment, judged from a recording |
| No regressions | Plan 10 tests still pass: overlap, glitch, walk-perf at 30 fps with the CPU slowed 4× |

## 2. Problem

The world has features but not the rules that make features feel right. All five owner screenshots (2026-12-05) are the same kind of failure: the body and the world don't agree.

| Shot | What the player sees | Root cause in the code |
| --- | --- | --- |
| 1. Rooftop floor | Dollhouse view of a whole floor from high above. He seems to stand on a wall. Distant buildings float. The needs panel is cut off at the right edge | `enter()` rebuilds the building as a cutaway and forces the camera to pitch 0.95, distance 9. Far-detail boxes are not seated on the ground. The HUD has no safe-area layout |
| 2. In the sofa | He stands inside the sofa | `stairs()` keeps his x and z when he changes floor. If furniture sits there, he lands inside it. The push-out only nudges him a little; nothing checks the landing spot is free |
| 3. Sunk in steps | Half his body is under the stairs | Inside a building, each floor is one flat height (`inside.y0`). The stair flight is only a picture. E and Q teleport him between floors |
| 4. Motorbike | Hands off the bars, sitting on the pillion seat, arms flailing | The rider is placed at a fixed offset below the seat (`seat − 0.86`) and plays the walk animation. There is no riding pose and no hand or foot targets |
| 5. Crawl at the kerb | Arm goes through the pavement, body half in the kerb | One height for the whole body (`groundAt` at his centre). No foot or hand placement. C toggles crawl anywhere, with no context |

Patterns behind these:
- **One height source.** `groundAt()` knows the street and the terrain. It does not know stairs, kerbs, furniture, roofs or vehicles. The player is a point with a 0.3 m circle, not a capsule.
- **Teleports instead of motion.** Floors, doors, mounting and dismounting jump to a new state. No transition animation, and no check that the landing spot is free.
- **No IK.** Feet, hands and seat don't adapt to what they touch.
- **No game shell.** There is no pause, map, settings, save, onboarding or consistent prompt language.

## 3. Scope

**In: every game dynamic, 37 areas in six groups.** The full rule list is the ledger, `research/open-world/parity/ledger.md`.

| Group | Areas |
| --- | --- |
| Player body | locomotion, collision, traversal, animation and IK, on-foot camera |
| World | interiors, furniture use, streaming and world integrity, time, weather and light, physical props |
| Vehicles | entering, handling, vehicle camera, damage and crashes, ownership and parking, public transport |
| People and society | pedestrians, traffic, conversation, law and police, conflict, health and death |
| Player life and economy | needs and skills, money, shops, jobs and property, goals and missions, phone, appearance |
| Game shell | HUD, map, pause and settings, save, onboarding, audio, input, accessibility, performance, photo mode |

Missions, police, wanted levels and combat are **in**, built the sim way:
- **Missions:** come from people's needs, requests and relationships.
- **Police:** an institution the society sim already grows (plan 08 E2, plan 09 C4).
- **Wanted level:** comes from witnesses, memory and reputation.
- **Conflict:** comes from causes the minds hold.

**Out:**
- Guns and gore. Force stays at the level of shoving, fists and fleeing unless the owner says otherwise. This is a style decision, not a parity gap.
- Online and multiplayer.
- A new art style.

**New features need a yes.** Each item marked **(new)** in the ledger is shown to the owner before it is built. Fixes and enhancements to existing behaviour go ahead.

## 4. Existing constraints

- The site is three.js and plain JS. There is no game engine, so the controller, camera and IK are ours to write or port.
- M2, 8 GB. No local Infinite builds; site builds and headless tests are fine. Tests run on Metal through headless Chrome.
- Plan 10's frame budget holds: a weak laptop at ~30 fps, no build step over 10 ms on desktop.
- Licences:
  - MIT and Apache-2.0 libraries may be used with notice, for example Rapier (Apache-2.0) and three-mesh-bvh (MIT).
  - GPL code may be read, never copied.
  - Reference games are studied black-box only: footage and play, never decompiled assets.
- The owner judges outputs (recordings, sheets), not scores.
- No phone touch controls until the owner says yes; this is still pending.
- The sim, town and economy keep running. The player controller must not change any sim result (determinism test stays green).

## 5. Hypothesis

- **H1.** Most of the "feels broken" moments come from four shared causes:
  - no collision world the body can stand on;
  - teleports instead of motion;
  - no IK;
  - no game shell.
  Fixing the four foundations closes more ledger rules than fixing screenshots one by one.
- **H2.** A capsule character controller over a real collision world closes every movement rule without per-place hacks. Stairs, kerbs, slopes, furniture, roofs and vehicles all become colliders in one world, and the controller adds step-up, slope limits and ground snap.
- **H3.** Two-bone IK for feet and hands, plus a small pose set (ride, sit, climb steps, crawl), removes every visible penetration in the five shots. There is no need for motion capture.
- **H4.** Standard values from public engine defaults are a good starting point, then tuned against footage of the reference games. Examples: step height ~0.45 m, slope limit ~45°, a camera that pulls in on collision and recentres behind a vehicle.

## 6. Baseline (recorded once, in step R0, before any fix)

Measured on 2026-12-05 on `d91dc33` plus one test hook (`window.world.THREE`), default seed, headless Chrome on the Metal GPU. Never re-measured. Run: `node tests/parity/baseline.mjs` (about 25 minutes; `--only=far,hud,shots,landing,body` runs parts). Raw numbers: `build-cache/review/parity/r0/baseline.json`.

| Measure | How | Now |
| --- | --- | --- |
| Ledger state | Count of rules after the first audit and R0 | ok 17, part 60, bug 24, miss 35, new 71, ? 40, n/a 3 (250) |
| Body penetration | Scripted 10-minute walk (49 legs: streets, crawl over kerbs, hills, interiors with real stair flights, bikes). Every 3rd frame: soles, knees, hands, hips more than 3 cm inside a mesh | 312 of 5,999 probes (5.2%). By leg: crawl 150, inside 90, street 41, hill 31. By point: soles 177, hands 79, knees 33, hips 23 |
| Landing inside something | 200 events (101 doors, 67 floor changes, 32 dismounts); one frame later: inside a collision box, or a sole or the hips over 3 cm inside a mesh | 0 of 200. The owner's shot 2 was not reproduced in these 200 or 120 more tries, so this test misses the case that caused it |
| Camera clipping | Same walk: lens inside a mesh, or chest and head both hidden from the lens for over 0.5 s | Lens inside on 321 probes (5.4%: street 150, inside 170, ride 1). 33 hidden spells (inside 18, street 7, crawl 7, ride 1) |
| Floating or sunk buildings | Far-detail boxes on the 20 nearest streets: centre and 4 corners 0.3 m in, against the ground | 18 of 60 float (worst 0.52 m), 0 sunk |
| HUD clipping | 1280×720, 1920×1080, 2560×1440 and 375×812; states street, keys, map, inside; 16 px safe area; overlaps over 3 px | Desktop: 0 past the safe area; at 1280 the clock sits over the map. Phone: clock, wallet and settings cut off in every state; toast over the needs card and prompt under the keys button indoors |
| Teleports | Each state change: his jump and the camera's jump in one frame | Every event jumps him over 0.5 m: doors (median 1.7 m), floors (3.1 m), mount (1.16 m), dismount (0.86 m). Camera jumps over 1 m on 101/101 doors (median 5.7 m) and 67/67 floors (2.2 m) |
| Owner's 5 shots | Reproduced by script as fixed camera tests (`shot1`–`shot5` pictures) | 4 of 5 fail. 1: indoor camera 9 m out at pitch 0.95. 2: not reproduced. 3: sole 0.07 m inside a step. 4: hands 0.64 m off the bars, lowest sole 0.27 m off the ground. 5: sole 0.06 m inside the kerb |

Found while measuring, not in the five shots:
- A café's place label reads "a house, ground floor" (ledger D29.04).
- The fps line shows only in test mode or with `?fps` (ledger D28.06 is ok).

Limits of the harness:
- The inside test counts a point as inside only when it sees a back face both up and down. It can miss thin one-sided meshes.
- Shot 2 and the landing test place him on the floor at walk positions. The owner's case likely needs a specific furniture layout above the stair core; R1 should find it.

## 7. Success metric

| Measure | Target |
| --- | --- |
| Ledger | 100% mapped. Every ok and fixed rule has a passing test. 0 open bugs |
| Body penetration | 0 frames over 3 cm |
| Landing inside something | 0 of 200 |
| Camera clipping | 0 near-plane clips. He is never hidden for more than 0.5 s |
| Floating or sunk buildings | 0 |
| HUD clipping | 0 at all four sizes |
| Teleports | 0 without a transition: either a real walk (stairs) or an animation with a short fade |
| Owner's 5 shots | 5 of 5 pass as tests, and the owner signs off the new pictures |
| Performance | Plan 10's numbers hold: desktop 59 fps, ~30 fps with the CPU slowed 4× |

---

## 8. Method: the parity ledger

**Ledger:** `research/open-world/parity/ledger.md`. One row per rule:

| ID | Area | Rule (what a player expects) | Source | State | Test |
| --- | --- | --- | --- | --- | --- |
| D1.04 | Movement | Steps up to 45 cm are climbed without a jump | Unreal default MaxStepHeight 45 cm; GTA footage | bug | `parity/move.mjs#step-up` |

**Rule sources, in order of trust:**
1. Measured reference footage: GTA V first, then Red Dead Redemption 2, Sleeping Dogs and Watch Dogs. Measure camera distance, recentre delay, step height and enter-vehicle timing frame by frame. Black-box only.
2. Public engine defaults, which encode what players are used to:
   - Unreal's Character Movement (step height 45 cm, walkable floor angle ~44.8°);
   - Unity's CharacterController (step offset 0.3 m, slope limit 45°);
   - Godot's CharacterBody3D (floor max angle 45°, floor snap);
   - Rapier's kinematic character controller (autostep, snap to ground, slope limits).
3. Published practice:
   - John Nesky, *50 Game Camera Mistakes* (GDC 2014);
   - Steve Swink, *Game Feel*;
   - GDC animation bootcamp talks on foot IK and locomotion;
   - Xbox Accessibility Guidelines and the Game Accessibility Guidelines;
   - console certification norms that are public (pause when focus is lost, save safety).
4. Our own invariants found by the hunt tools: three recurring bug shapes, audit by allowlist.

**A rule enters the ledger only with a source.** The first audit writes every rule and maps the current game. Expect 300–400 rules. The ledger is a separate file, and the 16 seed areas below grew into 37 areas there.

### The 16 areas, with seed rules

The first audit fills these out. The seed rules show the grain.

| Area | Seed rules (a player expects…) |
| --- | --- |
| **D1 Movement** | <ul><li>Capsule body, not a point.</li><li>Steps up to ~45 cm taken in stride.</li><li>Slopes over ~45° block walking.</li><li>Feet snap to the ground going down steps and ramps; no floating, no sinking.</li><li>Walking off a ledge falls, with coyote time ~0.1 s.</li><li>Landing from a height plays a landing; big falls stumble.</li><li>Acceleration and turn rate feel weighty but responsive (measured from footage).</li><li>Walk, jog and sprint speeds match footage.</li><li>Holding still never jitters.</li></ul> |
| **D2 Collision world** | <ul><li>One collider set for ground, kerbs, stairs, ramps, roofs, furniture, vehicles and props.</li><li>Nothing walkable is only a picture.</li><li>Nothing solid can be walked through.</li><li>Colliders stream with chunks.</li></ul> |
| **D3 Camera** | <ul><li>Third-person orbit with mouse and stick.</li><li>Pulls in smoothly on collision and eases back out.</li><li>Never clips into walls.</li><li>Fades or ghosts geometry that hides him.</li><li>Recentres behind a moving vehicle after a delay (measured).</li><li>Speed widens the FOV a little in vehicles.</li><li>Indoors: a close camera, never a forced dollhouse.</li><li>No snap on state changes.</li><li>Invert and sensitivity settings.</li></ul> |
| **D4 Animation and IK** | <ul><li>Two-bone foot IK on stairs, kerbs and slopes; hips drop to the lower foot.</li><li>Hands on handlebars and wheel; feet on pegs and pedals.</li><li>Sitting puts the hips on the seat.</li><li>Crawl hands on the ground.</li><li>Start, stop and turn-on-the-spot animations.</li><li>No foot sliding: stride matches speed.</li><li>Blends of at least ~0.15 s between states.</li><li>The head looks at points of interest.</li></ul> |
| **D5 Interiors and floors** | <ul><li>Stairs are walked, not teleported.</li><li>Every floor change ends on free floor.</li><li>Door entry plays a door-open with a short fade.</li><li>A cutaway only above his floor.</li><li>Rooms are lit and furnished in scale.</li><li>Leaving puts him outside the door he used.</li></ul> |
| **D6 Furniture use** | <ul><li>(new) Sit on chairs, sofas and beds with a prompt.</li><li>Furniture is solid.</li><li>No standing on furniture unless it is meant to be climbed.</li></ul> |
| **D7 Vehicles: entering** | <ul><li>He walks to the vehicle's side, then plays a get-on animation (bike swing-leg, car door).</li><li>Getting off is the reverse.</li><li>Never lands inside a wall.</li><li>Prompt only when close and facing it.</li></ul> |
| **D8 Vehicles: handling** | <ul><li>Bikes lean into turns.</li><li>Wheels turn with speed; the steering visibly turns.</li><li>Braking dips the nose.</li><li>Collisions bump and slow, never pass through.</li><li>Speed-sensitive steering.</li><li>Reverse works.</li><li>Engine pitch follows speed.</li><li>Falling off at high-speed impacts (new, needs a yes).</li></ul> |
| **D9 Pedestrians and traffic vs player** | <ul><li>Walkers step aside or say something when bumped.</li><li>Cars brake for him; horns.</li><li>No one walks through him or his vehicle.</li><li>Crowds part around him.</li></ul> |
| **D10 Prompts and HUD** | <ul><li>One prompt style: key and verb, one place on screen.</li><li>Prompts only for what he can do now.</li><li>The HUD stays inside a safe area at all aspect ratios.</li><li>The HUD hides in menus.</li><li>Messages queue, never overlap.</li><li>No debug text.</li></ul> |
| **D11 Map and navigation** | <ul><li>(new) Minimap with north and his heading.</li><li>Full map with pan and zoom.</li><li>Waypoint and route.</li><li>Labels for streets and places already named in the sim.</li></ul> |
| **D12 Pause, settings, save** | <ul><li>Esc pauses everything, including the sim, audio and time.</li><li>Pauses when the tab loses focus.</li><li>Settings for graphics, audio, controls, camera and accessibility.</li><li>Save and continue (new), with autosave and where he was.</li></ul> |
| **D13 Streaming and LOD** | <ul><li>No pop-in within ~30 m.</li><li>Far buildings sit on the ground.</li><li>No holes in the ground.</li><li>No black bands.</li><li>LOD changes cross-fade.</li><li>No hitch over 100 ms when streaming (plan 10).</li></ul> |
| **D14 Audio feedback** | <ul><li>Footsteps per surface (tile, road, wood, grass, stairs).</li><li>Landing, door and vehicle sounds.</li><li>Indoor reverb.</li><li>The mix ducks for prompts and menus.</li></ul> |
| **D15 Onboarding** | <ul><li>A first-minute hint of the controls that fades once used.</li><li>A keys panel.</li><li>No wall of text.</li></ul> |
| **D16 Input and accessibility** | <ul><li>Gamepad (new) with standard GTA-style layout.</li><li>Rebindable keys.</li><li>Toggle or hold for sprint and crawl.</li><li>Subtitles for speech.</li><li>Colour-blind-safe UI.</li><li>Reduced camera shake.</li></ul> |

### Tests (one harness, `tests/parity/`)

- **Scripted walks.** Puppeteer drives him by keys through set courses: stairs, kerbs, ramps, a furnished floor, mount and dismount. Each frame is probed for body penetration, landing spots, camera clipping and teleports. The five owner shots become fixed courses.
- **Bone probe.** Every bone's world position is checked against the collision world each frame, flagging anything more than 3 cm inside.
- **Recorded sheets.** For each area: a contact sheet and a 10 s clip of the behaviour, for the owner to judge. Outputs, not scores.
- Runs in tiers: quick (the area being worked on), section (its block), full (once per block, in the background).

---

## 9. Proposed solution trajectories

| Option | What | Pros | Cons | What if |
| --- | --- | --- | --- | --- |
| **A. Rapier physics + kinematic character controller** (recommended) | Rapier (WASM, Apache-2.0) holds every collider. Its kinematic controller does step-up, slopes and ground snap. Vehicles stay kinematic for now | <ul><li>Industry-standard controller behaviour for free.</li><li>One collider world for player, NPCs and cars.</li><li>Raycasts for camera and IK come with it.</li></ul> | <ul><li>~1–2 MB WASM.</li><li>Colliders must stream with chunks.</li><li>A new dependency.</li></ul> | <ul><li>If the WASM load hurts start time, lazy-load after the first frame.</li><li>If it hurts the frame budget, keep only near colliders.</li></ul> |
| B. three-mesh-bvh capsule controller | Capsule against BVHs of the real render meshes (the library's character-movement example) | <ul><li>Small.</li><li>The real geometry is the collider: what you see is what you stand on.</li></ul> | <ul><li>Every mesh needs a BVH, which costs build time.</li><li>We write step-up, slopes and snapping ourselves.</li></ul> | If render meshes are too detailed, build simple collider meshes per kit |
| C. Extend today's 2D boxes + `groundAt` | Add stair and kerb heights to `groundAt` and box heights to the solids | <ul><li>No dependency.</li><li>Smallest change.</li></ul> | <ul><li>Every new prop needs a hand-made rule.</li><li>Furniture and roofs stay special cases.</li><li>Exactly how we got here.</li></ul> | Only if A and B both fail the frame budget |

**Chosen in P1.1 (2026-12-05): D, our own box world, not A.** Measured before choosing: a full city chunk draws about 2.2 million triangles, too many for Rapier trimesh colliders or BVHs on every chunk, and a Rapier heightfield can't hold the exact kerb step. Instead, every solid part keeps its bounding box at bake time (a primitive's own box; a merged mesh split into its connected pieces, each turned to its own axes), and `groundAt` stays the exact ground. The controller is ours: an upright capsule pushed out sideways, step-up 0.45 m, walkable up to 45°, the highest box top within a step as the floor. Measured: about 11,800 boxes per full chunk, 2,000 queries in 5 ms. No dependency, deterministic, and what he stands on is the part he sees. Code: `site/src/open/solids3d.js`, `site/src/world/parts.js` (`geoBoxes`). A remains the fallback if box shapes prove too coarse.

**IK:** our own two-bone solver on the existing rig (`open/rig.js`), driven by raycasts into the collider world. No library needed.

**Interiors:** stairs become real geometry with colliders. Floor changes become walking. The cutaway hides only floors above his own. The camera stays the normal follow camera indoors and pulls in on walls.

---

## 10. Blocks (three big ones, one branch each)

Order: foundations first, because every later rule stands on them.

### Block R: research and baseline (branch `world/parity-ledger`)

| Step | What | Done when |
| --- | --- | --- |
| R0 | Build the parity harness (bone probe, scripted courses, the five shots as tests). Record the §6 baseline once | Baseline table filled and committed |
| R1 | Write the ledger: rules from the 16 areas, each with a source. Measure reference footage for camera, step height, speeds and enter-vehicle timing | Ledger with 0 unsourced rules. A footage measurement sheet |
| R2 | Map every rule against today's game | 0 unmapped. Bug count known |
| R3 | **Owner sign-off:** the ledger, and the list of (new) items | Owner says yes or no per new item |

### Block P1: the body in the world (branch `world/parity-body`)

Closes D1, D2, D4, D5 and D6. Fixes all five screenshots.

| Step | What | Done when |
| --- | --- | --- |
| P1.1 | Collider world (chosen: our own box world, see §9): ground, kerbs, stairs, ramps, roofs, furniture, vehicles; streamed per chunk | Bone probe finds no walkable surface without a collider |
| P1.2 | Capsule controller: step-up, slopes, snap, coyote time, landing; speeds from the footage sheet | D1 rules pass |
| P1.3 | Foot and hand IK, hip drop; riding, sitting and crawl poses on IK targets | Penetration 0 frames over 3 cm |
| P1.4 | Real stairs and free-spot landings; door transitions; cutaway above his floor only | Landing inside 0 of 200; teleports 0 |
| P1.5 | Furniture solid; sit (approved in R3). **Done 2026-12-05:** `furniture.mjs` 242/242, `sit.mjs` 11/11, `stairs.mjs` 6/6 | D6 passes (D6.02 door landings still need a test) |
| P1.6 | Shots 1–5 re-shot, plus recordings | Owner signs off the pictures |

### Block P2: camera, vehicles, people (branch `world/parity-motion`)

Closes D3, D7, D8, D9 and D14.

| Step | What | Done when |
| --- | --- | --- |
| P2.1 | Camera: collision via raycasts, occlusion fade, vehicle recentre, speed FOV, no state snaps | Camera clip 0; D3 passes |
| P2.2 | Get-on and get-off animations for bicycle, scooter, motorbike and car; prompt only when facing | D7 passes |
| P2.3 | Vehicle feel: lean, steering visible, braking dip, bumps on collision, engine pitch | D8 passes, footage side-by-side signed off |
| P2.4 | People and traffic react to him: step aside, brake, horn | D9 passes |
| P2.5 | Surface footsteps, door, landing and vehicle sounds; indoor reverb | D14 passes |

### Block P3: the game shell (branch `world/parity-shell`)

Closes D10, D11, D12, D13, D15 and D16. Most items here are new and wait for R3's yes.

| Step | What | Done when |
| --- | --- | --- |
| P3.1 | HUD and prompts: one style, safe area, message queue | HUD clip 0 at 4 sizes |
| P3.2 | Pause (also on lost focus), settings | D12 pause and settings rules pass |
| P3.3 | Map, minimap, waypoint (new) | D11 passes |
| P3.4 | Save, continue, autosave (new) | D12 save rules pass |
| P3.5 | Streaming: grounded far boxes, LOD cross-fade, no pop-in within 30 m | Floating/sunk 0; D13 passes |
| P3.6 | Onboarding hints, rebinding, gamepad (new), accessibility | D15, D16 pass |
| P3.7 | Ship: full tier, owner's 20-minute play test, deploy (on a yes) | §1 gates all met |

## 11. Critique

- **Parity with GTA is a moving bar.** The ledger fixes it: only rules written and sourced in R1 count. New rules found later go into the next round, not this one.
- **A physics engine is a big change to a working world.** P1.1 can still fall back to option B, and the existing box collision stays until the new controller passes D1.
- **Footage measurement is slow and approximate.** Engine defaults give a fair first value for everything; footage only tunes numbers players can feel: camera, speeds, timing.
- **Many shell items are new features.** P3 may shrink a lot if the owner says no to items in R3. That is fine: an n/a rule still closes.
- **Risk to the frame budget.** Colliders, IK and raycasts all cost CPU. Every block re-runs walk-perf, slowed 4×. A step that breaks the budget does not land.
- **Purpose comes from the sim.** Parity removes "broken". The goals and missions area (D25) is where the world gives the player purpose, and it depends on the society sim being rich enough. If the sim can't yet produce good goals, D25 is the place that shows it.

## 12. Next steps

1. Owner signs off §1–7: goal, scope, baseline measures and targets.
2. Block R: harness, baseline, ledger, footage sheet. Then R3: the owner says yes or no to each (new) item.
3. P1, then P2, then P3, each as one branch with a full test run and recordings at the end.
4. Economy E2 is no longer separate work: its ideas, institutions and sanctions feed D20 (law), D24 (economy) and D25 (goals). It is built inside those areas when the ledger reaches them.
