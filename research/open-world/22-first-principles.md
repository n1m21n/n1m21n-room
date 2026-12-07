# Plan 22 · First principles: one world, one body, one road network, one screen

Owner playtest, 2026-12-07, on the preview `world-integrate.naman-room.pages.dev/world`, in Chrome on desktop. Eight problems were reported, each with a screenshot. Every one traces to a missing shared system, not to a one-off bug. Plan 21 passed its node checks; the game still failed in the hands of a player. So the checks measured the data, not the play.

## 1 · Goal
Every thing the player touches behaves like it does in an AA+ open-world game. Each of these is one system that everything else reuses:
- one physical world;
- one body that moves and animates through it;
- one road network that all traffic lives on;
- one HUD that owns the screen.

Then raise the pillar scores. They are proven in the real game, in a browser, not only in node.

## 2 · Problem: what the owner saw, and why

| # | What he saw | Cause in the code | Root |
|---|---|---|---|
| 1 | The scooter goes through walls and into an arcade pillar | `driveStep` (main.js ~846) collides only with `solidsNear`, the old street chunks' 2D boxes. It never checks the box world `S3` that walking uses since B5. It also takes one step a frame with no sub-steps, so a fast or hitchy frame tunnels through | R1 |
| 2 | No climbing, no getting on top of things | There is no climb, vault or ledge state. The body only walks, runs, crawls, swims and sits on ledges of 8–40 cm | R2 |
| 3 | No animations for doing things in the 75 buildings | `use.js` has 12 verbs, each borrowing one still pose from `acts.js` and blending the hands toward a contact. There are no motion clips: nothing reaches, picks up, opens, eats or climbs over time | R2 |
| 4 | Every car looks the same | `townlife.js` makes at most 2 models per kind (`kind:(seed&1)`), and every car is a clone with a shared material. There is no colour, wear or plate per car | R3 |
| 5 | Cars disappear at the end of the road | Each live road is a ring `[lo, hi)` around him. A car leaving the window at `hi` reappears at `lo`. Cars never turn at a junction or leave the road | R3 |
| 6 | Nobody rides the bikes | Traffic two-wheelers and parked bikes have no rider. Parked two-wheelers also stand in the car lane (screenshot 8) | R3 |
| 7 | The minimap is hidden at the top left and can't be used | The round minimap sits under the place sign. The satchel, music and credits buttons (`satchel.js`, `jukebox.js`) are drawn on top of it. No one owns the screen layout, and `town-map.mjs` checked only `ui.js`'s boxes. There is no pin, route, arrow or distance | R4 |
| 8 | Containers and walls are plain coloured boxes with tiled noise; the asphalt at a junction mouth is a dark blob | A5's pad parts and A1's paving are at blockout level, and no browser look review was ever run (A6) | R5 |
| — | All of the above passed plan 21's gates | Gates ran in node only, on data. No gate drove the scooter at a wall, watched a road end or looked at the HUD | R6 |

### Root causes
- **R1: no single physical world.** Walking checks the 2D street boxes plus the 3D box world. Riding checks the 2D boxes only. Traffic, walkers and visitors check nothing.
- **R2: no motion system.** Poses are code, one per verb. There are no clips, no locomotion states driven by the environment (ledge, wall, step) and no IK beyond hands on grips.
- **R3: traffic is a window, not a network.** It is a ring per road around him, not cars routed over the road graph. There is no spawn or despawn rule, no variety and no riders.
- **R4: no screen owner.** Each module places its own buttons. Navigation (pins, route, guidance) was never designed.
- **R5: kit pieces at blockout quality**, with no look review.
- **R6: tests check data, not play.**

## 3 · Scope
**In:**
- R1–R6 for the hero on foot and on every ride.
- Traffic and walkers on the spiral town's roads.
- The HUD on a laptop and on an iPad.
- Clips for the 12 use verbs, plus climb, vault, ledge hang and get on/off rides.

**Out:**
- Guns and new game modes.
- Interiors beyond kit A.
- Swimming changes.
- A new character model.

**New features in this plan, which need the owner's yes:**
- map pins with route guidance;
- climbing and vaulting;
- a clip library;
- riders on two-wheelers.

## 4 · Existing constraints
- The laptop is an M2 with 8 GB, and a browser run can hang it. One headless Chrome at a time, short runs, on the Metal GPU (about 15 ms a frame).
- The tablet tier (Safari) must hold its frame rate. The town budget is 16.7 ms on the low tier.
- Commits are authored by n1m21n with no Claude lines. No push or production deploy without the owner's OK.
- Animation sources must be licensed for use in a shipped web game. No ripped game assets.
- One skeleton, the hero's rig in `rig.js`, which NPCs share.

## 5 · Hypothesis
Fix the six roots and the eight symptoms go away. So would the next ones of the same shape: a car that clips a wall, a walker that walks through a door, a button that covers the map. A fix per symptom would come back in a new place.

## 6 · Baseline (recorded once, now)
- **Scores** (`build-cache/review/pillars/town.json`): 1.88 from node.
- **Honest after the playtest:** pillars 11 (Collision), 9 (Life: no riders, cars vanish) and 17 (UI/UX: minimap covered, no guidance) are at **1**. Pillar 4 (Interaction) is at **1** too, because still poses are not animation. That gives an honest average of **about 1.6**.
- **The owner's eight screenshots** of 2026-12-07 are the visual baseline.
- **The ride collides with the box world:** no. **Clips:** 0. **Car models live:** 2 per kind. **Riders:** 0. **HUD overlaps:** at least 3 buttons over the minimap.

## 7 · Success metrics

| Root | Proven in the browser by a play bot (tests/play/*.mjs) | Bar |
|---|---|---|
| R1 | Drive every ride into 200 walls, pillars and parked cars at full speed, with frame hitches injected. Walkers and traffic go through no solid | 0 tunnels, 0 stuck |
| R2 | Climb onto a 1 m, 1.5 m and 2 m ledge, vault a 0.9 m wall, drop down. Every use verb plays a clip with hands and feet in contact | No foot slide over 3 cm, no hand gap over 3 cm, no clipping in the pose sheet |
| R3 | Watch 10 road ends and 10 junctions for 60 s. Count models and colours in view | 0 cars appear or vanish in view; at least 8 looks per class in view; every moving two-wheeler has a rider; 0 parked bikes in a lane |
| R4 | The HUD at 1440×900, 1280×720 and iPad 1024×768 (and 1366×1024 landscape). Drop a pin, follow the arrow to it | 0 overlapping boxes, all inside the safe area; the route follows roads; the distance counts down; arrival is announced |
| R5 | Reviewer pass on 10 spots against the references | Pillar 3 at 2 or more |
| R6 | Every gate above runs in a browser and writes a still or clip sheet for the owner | One sheet per root |

The plan is done when every pillar is at 2 or more and the average is at least 2.5, scored from the play sheets.

## 8 · Methodology
- **R1: one world.**
  - Every solid in the game registers once in one spatial index: building boxes, pad parts, medians, street props, parked cars, lot cars, kit A rooms and warden doors.
  - Every mover asks that index: the hero on foot, every ride, traffic and walkers. Walkers and traffic use a cheap broad-phase.
  - Movement is swept: sub-steps of at most 15 cm, or a swept circle against boxes, for both walking and riding.
  - A ride that hits something slides along it or stops, never goes through.
  - The 2D street solids become one more source in the index.
- **R2: one body.**
  - A locomotion state machine with these states: idle, walk, run, crawl, climb, vault, hang, drop, sit, use, ride.
  - The environment drives it: forward and down probes into the R1 index find ledge height and wall depth.
  - Clips play on the one rig, with foot and hand IK, so contacts land where the world is.
  - Clip sources: retargeted from openly licensed motion capture (for example the CMU library), and keyed in Blender through the Blender MCP, exported as compact JSON. Adding an animation means a clip and a table row, not code.
- **R3: one road network.**
  - Traffic lives on the town's road graph. At a junction a car picks a road and takes the turn.
  - Cars spawn and despawn only out of sight: behind the camera, past the live ring, or under the far crowd, which A2 already draws.
  - Variety comes from a seeded model pool per class, each car with its own colour, wear and plate on shared geometry.
  - Every two-wheeler and car gets a rider or driver from the people generator in a ride pose. Parked two-wheelers stand on the walk, not in a lane.
- **R4: one screen.**
  - One HUD layout owns named slots: top-left the place, top-right the clock and needs, bottom-left the minimap, bottom-right the actions, bottom-centre the prompt.
  - Every module asks for a slot, and an overlap check runs in the browser.
  - The minimap is always on at the bottom left.
  - Map pins: click or tap the map to drop one. The route uses the R3 road graph. An arrow on the minimap and on screen shows the distance, and the errand target becomes a pin.
- **R5: look.** Replace blockout pad parts (containers with ribs and doors, walls with real coping and texture scale) and the junction apron, against the references. Then the A6 reviewer pass.
- **R6: play gates.**
  - `tests/play/` drives the real game in one headless Chrome with fixed seeds and a virtual clock.
  - Each gate writes a contact sheet or short clip to `build-cache/review/play/`.
  - Node checks stay as fast pre-checks.

## 9 · Trajectories

| Option | Pros | Cons | What if |
|---|---|---|---|
| **A. Roots in order R6 → R1 → R3 → R4 → R2 → R5** (recommended) | The play gate first means every later fix is proven the way he tests. R1 and R3 are fixes that make the world feel solid fast. R2 is the biggest and lands on a solid world | The visible new features (climbing, pins) come later | If R2's clip sourcing is slow, ship the state machine with keyed clips first and mocap later |
| B. Patch symptoms (sub-step the ride, tint cars, move the minimap) | Done in a day | The same bugs come back in new places (walkers through walls, the next overlapping button). Scores don't move past 2 | — |
| C. Animation first (R2) | Most visible | Climbing on a world without one collision index means two systems to fix again | — |

## 10 · Benchmarking
To fill in as each root lands, against sections 6 and 7.

| Root | Play gate | Before | After |
|---|---|---|---|
| R1 | `ride-walls` (4 districts) and `life-solids` | the ride checked only the 2D street boxes | 198 drives at walls: 0 through, 0 stuck. 0 cars and 0 walkers inside a solid |
| R2 | `climb`, `use-verbs`, `riders` | Space only jumped; E at a counter did nothing to the body (the open world had no use player); riders were posed by hand and floated off the bars and pegs | 1.0, 1.5 and 2.0 m ledges climbed in 1.17 to 1.37 s, ending on top; the 0.9 m wall vaulted in 1.03 s; hands within 1.0 cm of the edge; 0 hand, foot or shin frames inside the block; walking off 2.0 m plays the landing clip. 11 use verbs play data clips (clips.js USE_CLIPS): he walks to the point, faces it, then the clip runs; timed verbs end on their own. **Redone 2026-12-07 after the owner saw fingers inside a counter:** the first pass gated only the wrist, and a new whole-body vertex probe found fingers 10–15 cm inside the counter on all 7 counter and furniture verbs. Now (references: shop-counter photos, belly 5–15 cm off, back upright, palms flat near the edge) use.js probes the real thing (face and top), stands him 26 cm off a counter (44 cm off anything head-tall), puts the palm (not the wrist) on the surface, turned flat (acts.js palmTo, 2-bone IK, elbows out and back), arcs the hand over the edge on the way in and out, keeps his toes 2 cm off the face and his back straight. Result: 0.0 cm of any body vertex inside a counter or wardrobe over the whole use, palms 0.0 cm off their contacts, feet 0.0 cm slide (use-verbs 76/76). Riders: wrists within 2.8 cm of the grips, feet within 2.7 cm of the pegs or pedals, bicycle cranks turn. The forward bend at 0.95 m counters is gone (upright, elbows bent). Pillar 4 now earns 2 on evidence (it was 2 with no pose check); not 3: tested on boxes, not on the kit furniture in town; climb and riders are still checked by joint, not by vertex; a door does not swing and a basin has no water. CMU mocap not used (needs the owner's yes). Stills: `build-cache/review/play/{climb,use-verbs,riders}/` |
| R3 | `traffic-view`: 10 road ends and 10 junctions, 60 s each, 578 vehicles watched | a ring per road, 2 models per kind, no riders | 0 appeared, vanished or jumped within 55 m; 122 two-wheeler and 113 four-wheeler looks (model and paint); 315 of 315 two-wheelers ridden; 0 of 723 parked bikes in a lane. Stills: `build-cache/review/play/traffic-view/` |
| R4 | `hud` (desktop 11:00), `hud-touch` (iPad 21:00), `route-net` (node) | minimap under the satchel and music buttons; no pin, route or arrow; "locked" at every house | 0 overlaps and 0 pieces off screen at 1440×900, 1280×720, 1024×768 and 1366×1024. A 711 m route to the orphanage (492 m by air), 0 of 148 points off a road; it counts down 640 → 460 → 280 → 110 m; the arrow stays within 27° of the way; arrival is announced. A map click drops a pin and a second click removes it. 28 walk-in places are marked; at 21:00, 19 are shut and all 19 show when they open. E at a shut door gives "Orphanage · shut · opens 10:00", and E at a home gives the green-on-map hint. Route net: 1162 links, 40 routes, ≤ 4.2 ms each. 24 lanes float clear of the network (a towngen fault; they snap to the nearest connected road). Stills: `build-cache/review/play/hud*/` |

## 11 · Critique
- Plan 21's scores were node-only and were too high. The playtest proved it. The R6 play gate is the correction, and no score in this plan is written without a play sheet.
- A browser run can hang the laptop. The play gates must be short (under 60 s each), one at a time, and each must close Chrome.
- Clip licences must be checked before any file is used.
- Riders and per-car variety cost draw calls. Instancing with a colour per instance keeps the cost down. The probe has to prove it.

## 12 · Next steps
1. ~~Owner signs off sections 1–7, including the four new features.~~ Signed off 2026-12-07.
2. Steps R6, R1, R3, R4, R2, R5, each on its own branch off `world/integrate`, run back to back.
3. A preview deploy after each root, for the owner to play.
