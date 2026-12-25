# 37. One game: solid first, then beautiful

Rewritten 2026-12-25 after Naman's review. **This is the only live plan.** Plans 20 to 36 are reference.
What is broken and why, with numbers and code lines: [38-review-2026-12-25.md](38-review-2026-12-25.md).

## How to run this plan ("pursue the plan")

1. When Naman says "pursue the plan" or "pursue the goal", that is his go-ahead for phases A to E. Phases F to J need his
   yes to the one-line pitch in section 7 first, unless he says to do the whole plan.
2. `git fetch`, then look in the Progress table at the bottom. Continue on the newest branch named there, or start from `main`.
3. Take the first open step. Build it, run its check, tick it with the number you got, commit, push. Go straight to the next.
4. Do not stop to report between steps. Stop only for something marked **Naman**, or when all allowed phases are done.
5. In the cloud: node checks and the Vite bundle run there; anything that needs the game on screen runs on GitHub
   (`.github/game-run`, see CLAUDE.md). While it runs, build the next step.
6. Never without his OK in that chat: deploy, publish a release, merge to `main`. Pushing a branch is fine.
7. A step is done when its check passes, not when the code is written. If a check cannot run, write "not checked" in the table.

## 1. Goal

He can walk anywhere in town, through any door, up any stair, and nothing lets him through that should not, nothing jumps,
nothing is too loud, and nothing is still loading in front of him. Then the kits, nature, characters and play loop go on top.

## 2. Scope

In: phases A to J. Not in: a new engine, a Windows build, a phone app, `claude/materials-riso` as a whole (a second
lighting system that clashes in 5 files; take pieces only).
**Rule until phase E is done: no new systems, places or features.** Only what a fix needs.

## 3. Approach

- Fix the shared rule once, not the spot: one answer to "is there something solid here?", used by him, every person, every
  vehicle and the camera.
- Nothing is drawn near him that is not solid, and nothing can be entered before its floor is ready.
- Every fix is checked by walking it, in node where possible.

## 4. Steps

### Phase A. One solid world
| # | Build | Done when |
|---|---|---|
| A1 | **Solids before pictures.** Split a chunk's solid boxes from its full-detail drawing and load them for every chunk within 60 m, before it is shown. Now they exist only at full detail, within 30 m, one chunk at a time (`main.js:875`, `FULL_D` `:406`) | On a run and a drive across 20 streets, 0 frames with a drawn building nearer than 40 m and no solids; no single load over 8 ms |
| A2 | **Interiors ready before the door.** Start a building's ground floor on approach, its solids first; a door stays closed until its floor is ready; allow several jobs, nearest first (`world/interiors.js`) | At a run, 0 doors open onto a floor without solids, over 100 doors |
| A3 | **People take up space everywhere.** One list of bodies: walkers, crowds, visitors, keepers, yard hands, animals, him. `personContact`, `holdApart` and `bodiesNear` read it, indoors too | 200 walks at a person, half indoors: passes through 0 |
| A4 | **Walkers see the world.** Each step of a street person tests the same solids he does, with a cheap turn-aside; no person inside a wall, stall, car or another person (`townlife.js roadBoxes`) | 10 minutes of street life in node on 5 seeds: people inside a solid under 0.1 % of samples |
| A5 | **One collision system.** Move the 2D rectangles into the 3D one, remove the drops in `inside.solids`, keep the street solid while he is inside | `solid-drawn`, `solid-walk` and `insides` pass; one set of code left |
| A6 | **Clean up.** Remove invisible walls (list in 38), name the 193 unnamed walk-through shapes and make the real ones solid, no pushes over 0.5 m from `H.unstick` | invisible walls under 0.2 % on the street; unnamed 0 |

### Phase B. Doors, stairs and camera: no skipped steps
| # | Build | Done when |
|---|---|---|
| B1 | **Walk in.** The door swings, he walks through the gap, the room is already there, the front stays until he is through. Replaces the jump in `enter()` (`main.js:1812`) and `leave()` (`:1873`) | His position never moves more than 0.15 m in a frame through 100 doors in and out |
| B2 | **Climb.** Stairs are ramps he walks, next floor ready before he is halfway (`:1868`, `:2372`); lifts have a ride | The `stairs` gate passes; the same 0.15 m rule over 50 stairs |
| B3 | **Other jumps.** Sitting, getting in and out of cars, using things: he walks to the spot, turns, then acts. Map travel gets a proper cut | The 0.15 m rule across every verb in `use.js`; map travel is the only exception |
| B4 | **Camera.** In tight places it slides along the wall, then goes over the shoulder; he is never hidden just because the lens is squeezed | 60 tight spots: he is in the picture in all of them; lens inside a wall 0 |

### Phase C. Sound that sits right
| # | Build | Done when |
|---|---|---|
| C1 | **Level every file.** A trim per file from `data/sound-loudness.json`, so takes of one sound match | takes of one sound within 2 dB |
| C2 | **One loudness table.** Targets against the street bed: footsteps +2, cloth 0, door +5, bump +5, bell +6, car passing +6, thunder +10 dB. Limiter on the world's output | every sound within 2 dB of its target, computed in node |
| C3 | **Sound has a place.** Horns, cars, doors, voices and birds come from the thing that made them, fade with distance, are muffled by walls. No random sides | every one-shot has a source position |
| C4 | **Real sounds.** Replace noise beds, buzzing engines and beeps with recordings already in the project; list what is missing. Remove the constant vinyl layer | synthetic sources in town: 0, or listed with a reason |
| C5 | **Tied to the act.** Door sounds follow the door from B1; steps follow the foot and the ground | sound within 50 ms of the contact |
| C6 | **Naman listens** to a 60 s walk: street, shop, home, night | his yes |

### Phase D. Loading and speed
| # | Build | Done when |
|---|---|---|
| D1 | **Measure first.** `tests/load-profile.mjs` and `gameplay-perf` on GitHub, split by job | a table of the ten longest jobs |
| D2 | **No freezes.** World building moves to a worker or into slices under 8 ms. One freeze today is 9.6 s | longest freeze while loading under 100 ms, while playing under 50 ms |
| D3 | **Ready means ready.** The curtain lifts when the ring of streets around him is complete, with people, solids and sound. The bar shows real work done | nothing pops in within 60 m in the first 30 s; in play within 12 s on the laptop |
| D4 | **Frame rate.** Fewer draws, cheaper update | 60 fps on the laptop, 30 on a tablet, street and driving |

### Phase E. Play it like a player
| # | Build | Done when |
|---|---|---|
| E1 | First errand is near (under 200 m) and open. Shut places look shut from the street | 50 fresh starts in node, all reachable and open |
| E2 | Map key, menus and errand text checked at laptop and tablet size; short text, readable over any background | pictures of each |
| E3 | Everything not checked in 38: driving, saves, touch, night, rain | each has a result in 38 |
| E3b | `tests/vehicles.mjs` fails 2 of 8, and did before this plan: sedans and buses drive or park though nobody owns one. Fix the cause | 8 of 8 |
| E4 | Re-score all 20 systems from what was seen in play. Paper scores that do not hold come down | `STATUS.md` rebuilt |
| E5 | **Naman plays 10 minutes** and says what still feels wrong | his list fixed |
| E6 | **Close the old plans.** Re-check every open or part item in `TRACKER.md` (509 on 2026-12-10, before later work) and in plans 10 to 36 against the game as it is now. Each one ends as: done (with the check that shows it), moved into a phase F to J here, or proposed to drop with a reason. Re-check items marked done too, starting with plan 25 (people are still passable indoors). Edit the curated rows in `sweep.mjs`, never `TRACKER.md` itself. **Naman** sees the drop list before anything is dropped | 0 items without an answer; every plan 10 to 36 has one line at its top: closed, and where its leftovers went |

### Phases F to J. Then make it beautiful
| Phase | What |
|---|---|
| F. Kits | The baker and loader below, starting with one forest: 6 trees, 8 plants, 4 rocks |
| G. Nature | Remaining plants and rocks, terrain, water, sky. Animals: deer, hare, horse, crow, duck, heron first |
| H. Surfaces and objects | Textures, then props by what the agents ask for most. Street and building fronts first: they look plain from afar |
| I. Characters | Finish the V4 body, face, hands, hair and clothes on the same bone names; then body types, ages and outfits |
| J. Play loop and agents | A first ten minutes with a clear aim. Agents that remember him, ask him for things, and change the town because of what he did. The Mac app on GitHub Releases |

Every phase after E holds the numbers from A to D: they are run again at the end of each phase.

### How the kits get in (phase F)

The kits are Python shapes made for path-traced stills. The game draws in real time. So each kit is baked once into a small game file.

| Measured 2026-12-25 (default settings) | Middle triangle count | Largest |
|---|---|---|
| Trees (20 of 37) | 105,651 | 390,912 |
| Rocks (9 of 15) | 81,920 | 122,880 |
| Objects (272 of 517) | 81,056 | 1,825,800 |
| Plants (30 of 55) | 9,926 | 66,350 |

One raw tree is too heavy for the game, so the baker comes first.

- **Baker** (`tools/kits/bake.py`): kit in, three sizes out. Starting targets: near about 5k triangles, middle about 1k, far about 100. Packed small, each part tagged with its game material.
- **Loader**: feeds the instancer that already draws the jungle in three distances (`site/src/world/plantinst.js`), so a hundred trees are a few draws.
- **Budget gate**: the bake refuses anything over its size. Nothing enters the game by hand.

| Kit family | In the game it becomes |
|---|---|
| tree, plant, rock | baked shapes in the instancer |
| object, shape | baked props, shop goods, furniture, street things |
| animals (in object) | baked body plus a small rig; the still shape alone cannot walk |
| maps, look, surface, material | small tiling textures and new rows in `world/materials.js`, drawn in the toon and ink look |
| terrain, water | height and shoreline rules for land outside the town |
| sky, light, fog, wind, grade, palette | the day, weather and place looks |
| motion, physics, effect, smoke | small movers, cloth and particle recipes, rewritten for real time |
| character | pose and movement reference for the shared rig |
| camera, move, composition | photo mode and cutscene cameras |

The kit sources live on Naman's Mac (Creative Studio), not in this repository. Baking happens there, or he OKs putting the
baked files here first. The kits' licence for a public repository is his choice (section 7).

## 5. Risks

- Solids for more chunks cost memory and time: boxes only, no meshes, loaded in slices.
- Moving from two collision systems to one can break working places: A5 comes after A1 to A4, with the walk tests as the net.
- Real stairs and doors show rooms that never lined up with their fronts: `insides` lists them, fix the generator.
- GitHub's Mac queue is slow: never wait on it, keep building.
- Two styles in one world: every baked kit goes through the game's materials and ink line. The bake refuses heavy shapes.
- The site's playlist is other artists' music: never in this repository or the app.

## 6. Proof

For each phase: the check numbers before and after, and pictures of the same places. For C and E, Naman's own ears and hands.
A pillar score goes up only for something seen or measured in play.

Checks that exist: `cd site && node tests/solid-drawn.mjs`, `tests/solid-walk.mjs`, `tests/overlap.mjs`, `tests/insides.mjs`.
On GitHub: `collide`, `stairs`, `player-walk`, `person-steps`, `rooms-walk`, `popin`, `gameplay-perf`, `street-sound`.
Note: `solid-walk` and `insides` start with everything loaded, so they pass today while the game does not. A1 and A2 need
checks that start cold.

## 7. Decisions

- **Naman:** sound by ear (C6); his ten minutes (E5); each deploy, release and merge to `main`; the kits' licence; the look
  of the first forest; the V4 character sheets.
- **Agent:** everything technical.

### The batch for Naman (one ask, kept current)

1. **Merge** `claude/plan-37` into `main`, once the bot shows 0 blockers and 0 majors and the GitHub gates pass (not asked yet).
2. **Drop list**: the 229 proposed drops in `39-closeout.md`; yes or no per row, then the "closed, leftovers went to X" line goes atop plans 10-36.
3. **Listen** (C6): scooter loop, rain in and out, door sounds, footsteps.
4. **Play ten minutes** (E5).
5. **On the Mac**: a recorded car idle loop (C4), real baked kits (F), the download MP3s, full TV episodes.
6. **Decide**: the kits' licence, the look of the first forest, the V4 character sheets.
7. **Deploy**: only by hand from his Mac, after 1.

## Progress

| Date | Branch | Step | Result |
|---|---|---|---|
| 2026-12-25 | `main` | review | 38 written. Fixed: missing sixth footstep file, tail lights floating off vans, wagons and SUVs. Live site is the build before these two fixes |
| 2026-12-25 | `claude/plan-37` | A1 (node half) | Far chunks now add their coarse solids at once (`main.js` placeChunk). `tests/solid-far.mjs`: far boxes stop 91.7 % (209 of 228) of the spots full-detail boxes stop, 8-49 ms a chunk against 93-617 ms. `solid-walk` still passes (0 through, 0 inside). Browser half (no frame with a drawn building and no solids) not checked |
| 2026-12-25 | `claude/plan-37` | A2 (node half) | `world/interiors.js`: a doorway is blocked in the solids while his entry floor is unbuilt and he is outside within 8 m; bigger build bites within 16 m of the door. `tests/door-ready.mjs`: 5 runs, 0 frames with an open door on an unbuilt floor; cold arrival at 5 m shuts the door 6 frames. `tests/interiors.mjs` frame p99 still over 4 ms (hall 10 ms, was 7.8 before this change; grey 5). Several jobs at once: not done. Over 100 doors in a real run: not checked |
| 2026-12-25 | `claude/plan-37` | A3, B1, B2, C1, C2 (code) | A3: one list of placed bodies (crowd, visitors, yard hands, indoor people) pushes him out. B1: `H.entry` walks him through the doorway (no teleport to the entry spot). B2: the stair key lifts him at 1.1 m/s (`H.lift`). C1: `open/level.js` trims each take to the mean of its sound (loudest 0.4 s). C2: a -3 dBFS limiter on the output. Bot `--journeys=buildings` on 3 buildings (town hall, police outpost, fire station): walked in and out, 0 blockers, 0 major, 1 minor (a person inside furniture in the town hall). The A3 200-walk and B1 100-door browser checks, and the C1 per-file levels measured on real takes, are not run yet. |
| 2026-12-25 | `claude/plan-37` | A6 (node half) | `tests/solid-drawn.mjs` now counts trees the plant instancer draws (they were not in the mesh graph, so every trunk box looked like an invisible wall): street invisible walls 1.8 % → 0.0 %, inside 0.1 %. The 193 unnamed walk-through shapes now have a name from what they are made of (`parts.js noteThru`): 151 foliage, 42 thin sheets, 2 direction boards, unnamed 0. Staff with no spot a body fits in are no longer drawn at the door (the post worker in furniture). `H.unstick` push size and the invisible walls listed in 38 (tram depot 11, goods yard 4, dump 9 stops with nothing drawn) not yet looked at in the bot. |
| 2026-12-25 | `claude/plan-37` | C1, C2 (checked), C3 (started) | `tests/sound-levels.mjs` on the real measurements (`data/sound-loudness.json`): 16 families of sfx takes were up to 14.8 dB apart, 0.0-1.4 dB after the trim; the table sounds (step +2, cloth 0, door +5, bump +5 over a bed of -34) land 0.0 dB off target. Bell, car passing and thunder are not in the table yet (they are not take-based). `audio.fx(name, { at })` now plays a take from a place (spatial source, distance and occlusion); only another person's step passes `at` so far; horns, car doors, voices and birds still do not. The `amb/` one-shot families (dogs 10 dB apart, steps 6-13 dB) are not trimmed yet. |
| 2026-12-25 | `claude/plan-37` | D2 (started), A5/B1 (bot) | Town hall inside build: more yield points (foyer notice board, mural, school block); longest unsliced chunk 20 to 15 ms (measured under bot load; the 4 ms p99 bar is not re-measured on an idle machine yet). Whole-town bot run `full2` in progress: no hero-in-solid so far on the school; sewage door flagged once (did not reproduce on the latest code in an earlier single run), to re-run. |
| 2026-12-25 | `claude/plan-37` | B4 (node half) | `tests/camera-tight.mjs`: 60 street spots within 1.4 m of a wall, lens turned to the wall, 90 frames of the real camera rig on the town's own chunks. Before: lens inside a solid 0, head in sight 60/60, but in 20 of 60 the lens was under 0.85 m from him (the game hides him then). Fix: standing still in the street the lens swings to the side with room (it already did indoors). After: 0 hidden, closest lens 1.09 m. Not yet seen: walking, and the browser stills. |
| 2026-12-25 | `claude/plan-37` | C3 (more) | Placed one-shots: other people's steps and voices, dogs (bark, huff), the chat murmur, shift bells, the cinema and hall crowd. Not yet: a node check that every one-shot that is not his own has a place, horns of other cars, doors of other people, birds. |
| 2026-12-25 | `claude/plan-37` | E1 (node half, part) | `tests/first-errand.mjs`: 50 fresh starts (spots by the town's places, hours 7-21, all week days). Before the fix 34 of 50 got a near and open first errand (7 far, 9 shut). Now `offer(pos)` picks an errand whose first place is open and under 200 m; if none is, the nearest open one. 50 of 50 open; 34 under 200 m, and 16 farther because nothing at all was open within 200 m at that hour (so that part of the "Done when" is not met at night and early morning: it needs places that are open then, or a start hour that is not night). "Shut places look shut from the street" is not checked. |
| 2026-12-25 | `claude/plan-37` | C4 (part), B3 (read), A6 (node half done) | **C4:** the constant vinyl crackle is gone: crackle is 0 in every place except the record shop (`places.json texture`). Still synthetic in town, with the reason: (1) the passing-traffic hum (`audio.js carVoice`) and his own engine (`engine`): the project has no car engine loop (only `scooter_loop`, and the `pass_*` clips, which play already as passing events); a recorded car idle loop is **missing**, list it for the Mac; (2) brown-noise warmth, dust ticks and wind (`texture`): no wind recording in the project; (3) the city, chatter, sea and leaves noise beds under the recorded beds: the recordings (`main_*`, `market_*`, `forest`, `jungle_a`) could carry them alone, not tried (needs a listen: C6). **B3:** by reading `main.js`: sitting walks to a front spot then onto the seat (at most 2.3 m in 0.9 s, under 0.15 m a frame at 30 fps), cars are entered by walking to the door, two-wheelers by a swing; use verbs walk to their spot (`H.go`, `U.there`); the only snaps left are `teleport`/`glide`/`place` (test and map travel) and `H.unstick` (after a teleport only). Not run in a browser. **A6:** `solid-drawn`: street invisible walls 0.0 %, inside 0.1 %, unnamed walk-through shapes 0 (151 foliage, 42 thin sheets, 2 direction boards). `H.unstick` runs only after a teleport. |
| 2026-12-25 | `claude/plan-37` | C3 (node half done), C5 (footsteps) | **C3:** other people's steps, voices, dogs, murmur, bells, car horns now carry a place (`at:`); `tests/sound-placed.mjs` PASS (10 kinds, 0 without). Car doors and birds: not separate sounds in `main.js` (birds are the recorded bed), so nothing to place. **C5:** his footstep sound now fires on the gait's touchdown (`loco.js` counts `downs`, `audio.js` plays when it changes) instead of a timer. Not yet measured in a browser (50 ms rule). |
| 2026-12-25 | `claude/plan-37` | E6 (proposal, part) | `sweep.mjs` now runs on a cloud machine (skips the Mac-only memory file; I did not write its output back to `TRACKER.md`, which would blank the memory cites). `closeout.mjs` groups the 509 open/part rows by plan and proposes where each goes (`39-closeout.md`): 129 to A/B, 30 to C, 48 to D, 8 to E, 19 to F-J, 46 to plan 36 look, **229 proposed drops, for Naman to see.** Keyword-sorted, not read row by row. No "closed" line has been put on plans 10-36 yet: that waits on Naman's yes to the drop list. |
| 2026-12-25 | `claude/plan-37` | F (baker and loader started) | `tools/kits/bake.py` (numpy only): OBJ in, near/mid/far out by vertex clustering, per-family triangle budget (tree 5000/1000/100, plant 1500/400/60, rock 1200/300/40, object 3000/800/80), refuses a shape it cannot fit, keeps every part. `--selftest`: a 330k-triangle tree becomes 4452 / 908 / 76 (40 KB near), trunk and crown kept at every size, PASS. `site/src/world/bakedkit.js` reads the file; `tests/baked-kit.mjs` PASS. **Not done:** the real kit sources are on the Mac, so no real tree is baked; the loader is not yet wired into `plantinst.js`; the material-id table is not made. **Needs Naman/Mac:** kits' licence for a public repo, look of the first forest, V4 character sheets, running the baker on the real kits. |
| 2026-12-25 | `claude/plan-37` | C1 (recorded sets) | The recorded one-shot sets in `media/amb` (steps, dogs, bells, horns, passing vehicles) are now levelled take by take on load, same rule as the sfx. `tests/amb-levels.mjs` (ffmpeg decode): 16 sets, dogs 9.9 dB apart -> 0.0, steps 5 to 12 dB -> 0 to 2.1; worst 2.1 dB. PASS. By measurement; not yet by ear (C6). |
| 2026-12-25 | `claude/plan-37` | A5 (inside done, part) | Inside a building the 2D list is gone: `inside.solids` (a box round every mesh over 0.3 m) is not built any more and `solidsNear` returns nothing indoors, so walls and furniture are the 3D boxes only (`solid-drawn` already showed 99.9 % of what is drawn inside stops him). The shopfront glass, the one thing that lived only in the 2D list, is now boxes in set `inside:glass` (`solids3d.only` shows a key's `key:` extras). `insides` ALL OK, `solid-walk` 400 walks 0 inside 0 through. **Not yet seen in play:** the bot's buildings run after this change must match the run before (0 blockers, 0 majors). **Left in 2D:** the country, beach and jungle rectangles (`natureSolids`), parked-car and loose-car rectangles (`carRect`), and the town's moving traffic (`vehiclesNear`). The town zone's street rectangles are already empty. |
| 2026-12-25 | `claude/plan-37` | C4 (part) | The scooter and motorbike now play the recorded `scooter_loop` (pitch follows speed and gas) instead of the saw-wave engine; it was in the project and unused. The car still uses the synth engine: **no car idle loop is recorded** (list for the Mac / Freesound CC0). Not heard yet (C6). |
| 2026-12-25 | `claude/plan-37` | D3 (part) | The curtain now waits (at most 10 s, 15 s on a phone) until every chunk within `FULL_D` of where he wakes is built at full detail, so nothing near pops in over the first steps. The bar shows the real count of those chunks (step "finishing the streets round him", 84 to 90 %). **Not measured:** time to ready on the laptop profile and "nothing pops in within 60 m in 30 s" need a browser run (bot is busy). Sound and people in the ring are not waited for yet. |
| 2026-12-25 | `claude/plan-37` | A1 (node half, better) | `tests/solid-far.mjs` now also asks about walls only (a box 2.5 m long and 2 m tall): far-detail solids stop **98.6 %** (146/148) of the wall spots the full ones stop. The 2 misses are a shopfront's window frames beside a porch slab; the other 8 % of all spots are posts, rails, balcony slabs and shop detail, which the far set leaves out on purpose. Pass bar 98 % of walls. **Still open:** the run-and-drive over 20 streets in a browser (0 frames with a building near and no solids). |
| 2026-12-25 | `claude/plan-37` | C3/E3 (rain) | Sound and picture now read **one** rain number: `audio.tick` takes `WET.rain` (the climate, read once a second) like the picture, not its own `liveRain()` every frame. Indoors the street bus is cut 80 % and low-passed and only the roof bed `rain_in` plays. Pause: the loop renders twice then holds the picture (`pauseDrawn`), by reading. Not heard or seen in a run yet. |
| 2026-12-25 | `claude/plan-37` | A5 (read) | What is left in 2D after the inside half: `solidsNear` for the country/beach/jungle zones (`natureSolids`), and **moving bodies**: the town's traffic (`vehiclesNear`) and loose cars (`carRect`). Every *standing* solid in the town zone is already S3. Moving cars stay as turned boxes by design (an S3 box is rebuilt only when its chunk changes). Proposed end of A5: move the nature zones' rects into S3 chunk boxes; keep moving bodies as they are. |
| 2026-12-25 | `claude/plan-37` | A5/E (bot: secondary school stairs) | Bot named the cause of `hero-in-solid` there: on a flight his height lags the treads, and a wall or a tread above his old height came to his chest after the push. Now: after the height is settled he is pushed again at the height he ends at; if that fails he stays where he stood; held in a solid three frames he moves to the nearest spot that fits. The bot's runs name every collision box (`&boxes=1`) and the report says which box he is in. Sewage station door: clean on the latest code (0 findings). Whole-town run `full2` going. |
| 2026-12-25 | `claude/plan-37` | A (streets, bot) | Why places were empty: the market, yards, station and works stood 90 to 270 m from any street, so no road opened near them. `townplan.js` now lays a road from each such building's front to the nearest street; places also draw vehicles, not only walkers (`townlife.js`). The bot's start street was wherever he stood after earlier journeys; it now uses the real start. Probe: a step on a thin tread is no longer `hero-in-solid`. Bot: walls and wholesale market re-run next |
| 2026-12-25 | `claude/plan-37` | A (streets, bot) 2 | The bot now stands at each place's real front. Cause of the empty market: a road with one car a way got 0 after the hour scaling, so a place's own road stayed empty. A place that draws callers now keeps one car a way at every hour (`townlife.js` `open`). `streetdiag` lists live roads, queue and car count. Market: 2 cars, 7 walkers; station: 4 cars, 20 walkers (hours run h2 reads all hours). |
| 2026-12-25 | `claude/plan-37` | A (streets, bot) 3 | Two more causes of an empty station: `pull` measured from a facility's centre (now its edge), and a connecting stub under 24 m was skipped even when a place draws callers to it (now kept live). Bot `hours` run: start street 14-21 vehicles and 4-21 walkers at every hour; market 1-2 vehicles (bikes), station 8-21 walkers at 6 and 9 h. Still thin: cars and buses at the market, station and bus stand (mostly motorbikes). Probe: no `hero-in-solid` while a stair lift rises. `town.mjs` bounds fixed to the grown town (953 passed). Whole-town run `full3` (buildings + edges) in progress. |
| 2026-12-25 | `claude/plan-37` | PAUSED by Naman | Whole-town bot run `full3` (82 buildings + edges): 0 blockers, 8 majors left. Cause found for 3 of the `hero-in-solid` ones: a climb or vault ends with his hand inside the next tread, and the push-out never ran that frame; fixed in `travStep` (landing push-out), not re-run yet. Still open: town hall clerk 0.78 m under the floor (a post spot under a counter/overhang), sewage station and jetty doors (`door-wont-let-in`), a bike inside him at the bus stand, a box at (-293.6, 0.15, -1205.7). `bot.mjs --journeys=atdiag --at=x,z` traces a spot. Next: rerun `buildings` for those names, then the streets and frames steps. |
