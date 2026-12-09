> **SUPERSEDED by [33-the-whole-plan](33-the-whole-plan.md) (2026-12-09). Start from [START_HERE](START_HERE.md).** Kept as history.

# 29 · Pending work plan (2026-12-08)

Source of truth for the vision: the Claude Doc "The Agent Engine: everything in the town is simulated"
(https://claude.ai/artifact/FLVtor5PFZT7ivQt1h8aui). Rule: agents drive everything; mood changes numbers,
never code; fix the agent or the shared rule, never one spot. Detail follows the player (Full / Lite / Daily / Crowd).
The fast loop: write data → run lab → compare with real numbers → tune data.

## State right now (uncommitted, branch world/p23-a)
- `site/src/open/townlife.js` moved onto `agents/space.js` + `agents/temper.js`. Old junction box/claim/sweep rules removed.
  Backups: scratchpad `townlife.pre28.js`, `townlife.p28.js`.
- `site/src/open/collide.js` (split out of main.js), `site/tests/lab/` (world.mjs, run.mjs, cases/traffic.mjs).
- `research/open-world/27-fast-loop.md` draft.
- Lab: space@1-3 pass. traffic@1-4: 0 overlap, but flow 0.60 / 0.49 / 0.35 / 0.24 (need ≥ 0.6), stuck 24-37 s.
- Peer files (do not overwrite): agents/space.js, agents/temper.js, tests/lab/cases/space.mjs, 28-agents-rule.md.

## Step 3 · Finish town traffic on the engine (doc step 3, "Main session doing it")
1. **Intent ahead.** Driver picks route/turn when entering a lane (not at the line). `at(d)` follows the planned turn,
   so space.js sees the turn early and nobody appears suddenly in a box.
2. **Speed.** Spatial grid in agentsNow/space tick (or Full-detail radius ~50 m per the doc; Lite cars outside skip space).
   Target < 0.5 ms/frame in node.
3. **Check the metric.** Measure real queue length vs flow at 44 cars; compare with real junction numbers
   (saturation flow ~1800 veh/h/lane). If the queues are real, flow test becomes "throughput vs real", not 0.6 fixed.
4. **Temper knobs.** Wire honk and pass from `driveKnobs` (honk = sound + pose from sim, per the doc's "animation comes from the sim").
5. Done when: traffic@1-4 pass (overlap ≤ 0.05, flow ok, stuck ≤ 60 s), space@1-3 still pass. Remove `stats.room` if unused.

## Lab and tracker
6. Lab cases for collide.js grid and for routines (life.js / mind_lite): same seed = same day.
7. Confirm `node tests/lab/run.mjs --watch`. Feed `build-cache/review/lab/results.json` into sweep.mjs → tracker.

## Browser gates (headless, one at a time, after code is still)
8. vehicles-solid, riders, falls, contact, life-solids. `pkill -f "chrome.*headless"` first. No visible browser.

## Commit and publish
9. Commit as n1m21n, no Claude lines: collide.js, tests/lab, 27-fast-loop.md, 29-pending-plan.md, townlife.js.
   Tell the peer first; don't touch its files.
10. `node research/open-world/sweep.mjs`, republish tracker artifact (777f8993…), rebuild + republish game artifact (c9b473b1…).
    No audio, no playlist, read every file first. No deploy without the owner's OK.

## Engine build order after traffic (doc steps 4-9, each with its lab case first)
- 4 · Action data format + lab town: 50 people, a full day, from data only. Move mind_lite and life.js in (nothing thrown away).
- 5 · Errands; the 75 buildings as offers (each lists acts and what they give).
- 6 · Ties, beliefs, rumours (agents act on belief, not truth).
- 7 · Gatherings and events (an event = an act needing people at a place).
- 8 · Town dials, leaders, police, protests (threshold joining).
- 9 · Animals, weather, the player on the same acts.
- Walkers as space.js bodies (pedestrians.js moves in), then Full/Lite/Daily/Crowd detail levels.

## Later / owner-approved
- Climb and vault on-screen hint.
- CC0 mocap pack: tell owner name + size before any download.
- Quick tier (warm browser), D3 dressing, backlog from TRACKER.md.
