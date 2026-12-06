# S1 interiors runtime: status

Branch `claude/s1-interiors-58a4e3`. Main commit: 79771c2.

## Done
- `site/src/world/interiors.js`: `SITES`, `addSite`, `makeInteriors`, `mountInteriors`.
  - An inside is built once he is within 30 m of a door.
  - Each frame gets one slice of the build (STEP.ms = budget/4).
  - Collision goes in over several frames, 500 boxes a frame.
  - An inside is freed past 60 m. At most 3 are live, the nearest kept.
  - A building streams one floor at a time: his floor ±1 when he is inside, the entry floor when he is not.
  - A floor no longer wanted is aborted and cleaned up.
  - It draws only while the camera is within 8 m of the site box.
- `main.js`: one import and `mountInteriors(world)` after mountSettings.
- `towngen.js`: the hall's shell builds through `townHallSteps(.., {part:'shell'})`. The inside is now a site (`hallInsideSteps`), not the eager INSIDES bake.
- `townhall.js`:
  - `townHallSteps` generator with `part` ('all' / 'shell' / 'inside'). It was checked to give the same output as before.
  - `hallInsideSteps` added.
  - More yields added.
  - `userData.doors` gives w and h for each door. `userData.stairs` gives n, rise and going for each flight.
  - **Stage side steps added** (6 risers of 0.167 m × 0.28 m at each side of the apron). This is a small look change for the owner to OK. Without them the stage can't be reached on foot.
- `parts.js` bakeSteps: 3 extra `if (due()) yield` in its set-up walks. No change to the output.
- Tests:
  - `tests/lib/walkbot.mjs` (walkBot, measureDoors, measureStairs) and `tests/walkbot-hall.mjs`.
  - `tests/interiors.mjs` (grey box, node).
  - `tests/interiors-browser.mjs` (real game, `--tier=low`).

## Test results
- Walk bot, hall seeds 1–3: **8/8 rooms**, 0 stuck spots, 0 falls. All 11 doors and 7 flights match the declared data.
- Grey box (node), 5 buildings × 3 floors:
  - Peak live 3. 8 builds, 8 frees.
  - Built 20–40 frames after he came within 30 m.
  - Frame p95 1.9 ms, p99 3.5 ms. Max 3.8–4.5 ms.
  - Each floor builds in 20–50 ms of wall time.
- Hall inside (node): builds in 70–100 ms of wall time over about 70 frames. p99 4.2–4.9 ms, with occasional 6–12 ms spikes in bake and kit steps. Their places move from run to run, so they look like node GC; this is not confirmed.
- Gate: still 17/51, the same as before.
- Hall A/B "before" stills (old code) are in `build-cache/review/interiors/before/` (frame stats spawn 16.6 ms, night 16.6 ms, on).

## In progress / next step
1. Run the "after" stills (the owner stopped this run partway): `node tests/hall-ab.mjs http://localhost:<port> --out ../build-cache/review/interiors/after`. Start a dev server first: `npx vite --port 5237 --strictPort`. Compare them with the before stills.
2. Run `node tests/interiors-browser.mjs http://localhost:<port>` (low tier). It gives the slice max in the browser, the frame time inside the house, the proof still `build-cache/review/interiors/interiors-hall-proof-low.jpg`, and checks the inside is freed.
3. If browser slices go over 4 ms, find the long step from `world.interiors.stats.over` ([ms, step label]).
- Before any browser run, check for Chrome. Note that `pgrep -f "Chrome.*headless"` also matches the waiting shells' own command lines. Use `pgrep -f "Google Chrome.*headless=new"` instead.

## Pillars this enables (for the integrator)
1 (door and stair data), 2 (entrances: doors with `entry`), 11 (walk bot), 12 (time-sliced build, low-tier frame time once measured), 15 (in part: the floor streaming).
