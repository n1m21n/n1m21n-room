> **SUPERSEDED by [33-the-whole-plan](research/open-world/33-the-whole-plan.md) (2026-12-09). Start from research/open-world/START_HERE.md.** Kept as history.

# Handover: n1m21n room + open world

## CURRENT THREAD (2026-12-06): the open world, spiral town. Read this first.

The October handover below still holds for the room, the sim, the folders and the rules. Most work since then has gone into the
open world (`site/world.html`, `site/src/world/`). Everything about it is in `research/open-world/`.

**Read in this order**
1. `research/open-world/MASTER-PLAN.md`: the tracker (blocks, the owner's picks, what is pending).
2. `research/open-world/parity/ledger.md`: the GTA V / RDR2 parity ledger (rules, ok/miss/bug, rounds R0-R3).
3. `research/open-world/12-fundamentals-plan.md`, `13-real-light-plan.md`: the last two finished plans.
4. `research/open-world/14-town-form.md`: why the town changes (owner: "galis too cluttered, outside too spacious, no squares").
5a. `research/open-world/16-town-in-world.md`: **the town in the world.** Stage 1 is done (b953b69, `world.html?town=spiral`):
   the town streams into chunks with a painted ground and plain blocks. Off/on picture: `build-cache/review/fundamentals/town-ab.jpg`.
   It is better from the air and poorer at street level. Stage 2 is done (owner said yes): kit buildings on town lots (new `row` kind,
   1RK units), raised walks with kerbs, lamps, street trees, cut river / canal / nalla channels with bridges and river walls.
   Picture: `build-cache/review/fundamentals/town-ab-stage2.jpg`. Still behind the flag: no people or traffic yet, facility pieces are boxes.
   Next is 2b (facility kits, enterable doors in rotated lots, far LOD fronts), then stage 3 (life). Regressions not rerun yet.
5b. `research/open-world/17-quality-pillars.md`: **the quality gate** (owner, 2026-12-06). Every building, prop, item or action gets a
   spec card on 17 pillars first, scored before and after (strict: no moving on until it passes). The register there tracks every facility type. City architecture continues one building at a time, card first.
5. `research/open-world/15-spiral-town-plan.md`: **the approved design.** Section 10 is the full facility catalogue
   (Mapusa, Chandigarh and Census references, with URDPFI thresholds).

**Where it stands**

| | |
|---|---|
| Branch | `world/spiral` (from `world/lots`). Not merged, not pushed, not deployed. |
| Last commits | `5d2c30a` rider grip and plant IK, pose sheet 12/12, research 14 + 15; `fae6215` WIP spiral town plan |
| Owner approved | the spiral town at option B (~50k people: ~5k full citizens, the rest statistical households); the minimap and full map |
| New code | `site/src/world/townplan.js`: a pure module (no three.js), `makeTownPlan(seed)` + `catchments(plan)`. Spiral arms (one era a turn, 1966 core in the middle, building sites at the open end), 8 radials, river NW to the sea, canal, storm nalla, rail, highway, beach, 16 wards, ~75 facility types placed by threshold, lots by era, bus stops every 350 m |
| Test | `cd site && node tests/townplan.mjs` prints counts and 400 m catchments and draws `build-cache/review/fundamentals/townplan-map.jpg` (via `tests/townplan-draw.py`). Exit 1 while anything is short |
| Result now (2026-12-06, `ac4350a`+) | **49,085 people**, 3,687 lots, 182 facilities, 97 stops, 0.33 s, test exit 0. Every catchment 100%, NO ROOM empty. How: floors by era (t2 3-4, t3 3-5, t4 3-6, t5 3-5, sites 20%), worship as small lot sites (1 per 1,800), big facilities moved out a turn, ward facilities fall back to the whole spiral. Map sent to the owner, waiting for a yes before step 4b (replace citygen chunk planning) |

**Why it falls short (measured).** Land census at a smaller size: roads 35%, facilities ~32%, lots ~19%, free ~11%.
Facilities and the 2 m grid eat the spiral-arm frontage, so lots end up mostly on the radials and cross streets.
The last change (quiet facilities face the local street mid-turn, the arm kept for shops and civic) helped only a little.

**Next steps, in order**
1. Fill the arms: lots first on the arm frontage (shophouses), facilities behind or on the local and cross streets.
2. Fewer duplicates: primary schools per ~5,000 people, not per ward, if the catchment still passes; more small worship sites.
3. Capacity: taller or deeper lots in turns 2-4 and/or more turns, until people = 50,000 ±10% with every catchment >= 90% and no NO ROOM.
4. Show the owner ONE map picture, then replace the citygen chunk planning with the town plan (chunks only stream it).
5. Kits for the new facility types; population B (statistical households, instanced far crowd, price with `world.priceAB` in `tests/light-probe.mjs --ab=NAME`, no frame over ~50 ms on the M2 8 GB).
6. Minimap + full map with door icons and a waypoint.
7. Rerun the regressions: physics, glitch, `parity/baseline.mjs` (shots 2 and 3 still to fix), landing, cells, opens, furniture, poses (the bicycle tile picture still shows a wall, though its numbers pass). Update the ledger.

**Town hall (branch `world/town-hall`, worktree `n1m21n-room-hall`, 2026-12-06): IN PROGRESS, exterior + inside done**
The first building of the spawn square under the 17-pillar gate. Card: `research/open-world/objects/town-hall.md` (plan
score 2.76, owner said yes to it). Dev server: launch config `room-hall`, port 5193, `world.html?town=spiral`.
- Done: `site/src/world/kits/townhall.js` (forecourt steps, foyer glass + 3 door pairs, brick jali, canopy with the
  Devanagari/Latin sign on its front edge, posters, house with Tagore-style folds, fly tower, 2-floor brick school wing,
  mural, night glow panes). Wired in `site/src/open/towngen.js` (rotated to face the square, sit spots on the steps,
  `NIGHT_GLOWS` set) and `site/src/open/main.js` (glows on when night > 0.3). `townplan.js`: `apron` option keeps a
  16 m forecourt clear of lots (`G.open` / `G.fill`). Day and night shots from spawn look right.
- Proof: `node tests/hall-ab.mjs http://localhost:5193` (off = `&hall=0`, the plain box) → `build-cache/review/fundamentals/hall-ab-sheet.jpg`
  (spawn, night, front, folds, air). Kit better in all 5. Spawn view: off 323 calls / 384k tris, on 282 / 289k; frame
  33.3 ms both (headless caps at 30 fps, so no difference shows).
- Checked in the browser with `world.step`: he climbs all 5 steps, stops at the jali face (now collidable), the glass
  doors, the canopy columns, the school and the folds; sits on the steps facing the square (E, "Sit and rest").
  Concrete at the sheet's distances reads fine, left as is.
- Inside done (step 4): foyer (terrazzo, ticket booth, trophy case, notice board, benches, globe lamps, stairs up to
  the house doors at 2.31 m), house (19 rows x 30 = 570 red seats, 0.85 m pitch, 0.12 m rake: 20 rows at 0.9 did not
  fit the 20 m house with the apron; teak dado, sconces, gold proscenium, curtains, stage dressing), school (tabla,
  vocal, dance rooms, office, lobby bench, tube lights). Fly tower and school are hollow; glass above 1 m is
  `phys:'none'`. Sit: the whole front row, every aisle seat, the foyer benches, the lobby bench.
  Furnishings bake into a separate group (`INSIDES` in towngen.js) that `showInsides()` in main.js draws only while the
  camera is within 8 m of the hall; it is only dropped after it has been in the scene once (chunks build across frames).
  Night view cost vs the plain box: +35 calls / +14k tris; inside the house the frame is 226 calls / 271k tris.
  Proof: `build-cache/review/fundamentals/town-hall-inside-sheet.jpg` (step pillars avg 2.71, all >= 2).
  Open: by day the inside is dim (lamps are night-only in lights.js); asked the owner whether to light it by day.
- Next, in order (each step ends with ours beside the reference in `build-cache/review/fundamentals/`):
  5. Ticket (₹20-50), show sound 19:00-21:30 on 2 seeded nights, school hours 9-13 / 16-20, sit in the house.
  6. iPad/laptop UI (pillar 17), then score the built pillars (pass: all >= 2, average >= 2.5), fill the register row.
  7. Rerun `node tests/townplan.mjs` (the apron changed lot counts), then the regressions listed above.
- Not merged: the pillar 17 doc commits also sit on `world/music-player` (that session's branch, leave them).
- After the town hall passes, the owner's agreed order for the spawn square, one at a time, each card first (scored
  before building, owner's yes, build, proof sheet, built score): **library → municipal council → temple → weekly
  market (haat)**. Same pattern as the hall: a kit in `site/src/world/kits/`, a branch in `towngen.js`, an apron in
  `townplan.js` if it faces the square, a register row in `17-quality-pillars.md`.
- Also open under the pillars:
  - Pillar 17 (iPad touch) depends on the touch controls on branch `world/touch`, which is not merged yet. Merge or
    rebase onto it before scoring pillar 17 on anything.
  - Redo the cafe inventory and eating under the pillars (the owner called the first try "terrible": you could buy a
    sandwich but not hold or eat it). Card first, then build it end to end.
  - The town-wide steps (fill the arms, capacity, citygen swap, maps, regressions) are under "Next steps, in order" above,
    and the Block 1/2 items in `research/open-world/MASTER-PLAN.md` (look pick, materials pick, economy E1) still stand.

**Rules added since October**
- Keep a change only if an off/on comparison on the same build shows it is better. After 2 failed rounds, stop and report.
- RAM: one headless Chrome at a time. Check `memory_pressure` first and wait if free memory is under ~20%. Afterwards run `pkill -f "Chrome for Testing"`. Don't edit src/ while a test runs.
- Never change the Mac's volume. No git stash. One branch per block. No local Infinite app builds.
- Before building, collect references, quoted from text sources only (don't download images). Each step ends with a picture of ours beside the reference, saved in `build-cache/review/fundamentals/`.
- The owner gets ONE image and at most one question per message, as plain short text (phone). Every new feature needs the owner's yes.
- Production deploy only with an explicit OK. Preview: `cd site && npm run build && npx wrangler@4 pages deploy dist --project-name naman-room --branch world-lots`.
- Don't touch:
  - another session's TV work (`site/index.html`, `site/seo.js`, `site/src/telly.js`, `site/public/data/tv.json`, `site/public/media/tv/`, `site/public/tv/`);
  - `site/catalog/albums/naraka.json`, `site/music/build.mjs`, `site/public/feed.json`;
  - `.claude/`, `fwa-submission/`, `site/promo/`, `site/tests/_net.mjs`, `site/tests/_stats*.mjs`;
  - the python server on port 5197 and the `world/econ-review` worktree.
- Never update `docs/STATE.md`.

---

# Older handover (written 2026-10-18)

Paste the prompt below into the first message of the new Claude account. Open the session with
`/Users/namansoni/music videos/n1m21n-room` as the working folder, and add `/Users/namansoni/music videos`
as a second folder if the app allows it, because `.claude/launch.json` lives there.

---

## PROMPT TO PASTE

You are taking over an existing project from another Claude account. Nothing from that account carries over
(no memory, no skills, no chat history), so everything you need is in files. Read these files in this order
before you do anything:

1. `/Users/namansoni/music videos/n1m21n-room/HANDOVER.md`: this file, with the map of folders, tools and rules.
2. `/Users/namansoni/music videos/n1m21n-room/NEXT_SESSION.md`: the status log (newest entry on top).
3. `/Users/namansoni/music videos/n1m21n-room/SIM_REVIEW.md`: the three review rounds, with measured numbers and the open gaps.
4. `/Users/namansoni/music videos/n1m21n-room/handover/memory/*.md`: the old account's memory, holding the owner's decisions and preferences.
5. `/Users/namansoni/music videos/n1m21n-room/BRIEF.md` (the website) and `SIM_DESIGN.md` (the sim spec), when you need them.

After that, save the important facts into your own memory, and install the skill copied in
`handover/skills/character-sim` into `~/.claude/skills/character-sim`, unless it is already there.

**The project.** An interactive 3D room portfolio for the artist Naman (n1m21n). It is built with Three.js and Vite and hosted on Cloudflare Pages
(`naman.infinitedevices.org`). A toon man lives in the room. A character simulation drives his day:
- 7 motives, 45 acts, 27 emotions, a neurochemistry layer, a reward ledger and hazards
- a goal planner over a world model, which generates his chains of acts
- art he makes with the owner's "Infinite" engine, and music from MIDI

The sim runs in shadow mode. It goes live only with the flag `?sim=1` or `?sim=life`.

**Where we stopped.** Round 3 is done: the goal planner works, and every gate passes. It is **not deployed**. The
open question to the owner was what to do next:
- (a) tune work against boredom: ordinary `work` lasts only 9–27 min/day, because the boredom_quit hazard cuts it, or
- (b) give art, music and social acts preconditions, so more goals take several steps.

Other gaps:
- no day-scale intentions
- no other agents
- no episodic memory
- no slow arcs such as illness, money or deadlines
- not re-validated against ATUS time use
- eat, fridge and phone counts are a bit high

Ask the owner which to do. Follow the rules section of HANDOVER.md exactly.

---

## Map of folders and files

Root: `/Users/namansoni/music videos/` (the owner's main folder; it also holds the music-video projects)

| Path | What it is |
|---|---|
| `n1m21n-room/` | This project. Git repo, remote `https://github.com/n1m21n/n1m21n-room.git`, branch `main`. **About 311 files are uncommitted**: commit them (authored as n1m21n) before or right after the switch. |
| `n1m21n-room/site/` | The website (Vite). `npm run dev` serves on port 5181; `npm run build` builds into `dist/`. |
| `site/src/` | Room code: `main.js` (entry; SPOT_OF maps acts to places), `room.js`, `props.js` (phone, plant, easel), `player.js`, `nav.js`, `gallery.js`, `music.js`, `telly.js`, `routine.js` (the old IST routine), and more. |
| `site/src/sim/` | Sim runtime: `core.js` (chooser, goals, runAct), `world.js` (world model and goal planner), `life.js` (the one shared life), `tune.js`, `chains.js`, `ledger.js`, `neuro.js`, `emotion.js`, `hazard.js`, `posture.js`, `art.js`, `persist.js`. `data/*.gen.js` files are GENERATED: do not edit them. |
| `site/public/sim/life.json` | Life checkpoints. Rebuild them after ANY change to core or tuning. |
| `site/functions/api/nudge.js` | Cloudflare function holding the visitor nudges whitelist (D1 database `naman-room-nudges`). It has changed, so it needs a deploy. |
| `site/tests/` | `sim.mjs` (48 checks), `physics.mjs`, `ui-hygiene.mjs`, `layout.mjs`, `design.mjs`, and others. |
| `tools/emotions/` | Sim DATA (the source of truth): `activities.json`, `emotions.json`, `chains.json`, `hazards.json`, `ledger_events.json`, `world_model.json`, `tune.json`, `neuro.json`, `master_matrix.json/.csv`. Also `gen.py` (turns JSON into `.gen.js`) and `simkit.py` (CLI: matrix, explain, near, reward audit, add-emotion/act/object/chain). |
| `tools/sim/` | `montecarlo.mjs` (verdict PASS/FAIL), `make_life.mjs` (builds life.json), `sweep.mjs` (parameter sweeps), `chainlab.mjs`, `eval.mjs`. |
| `tools/data/` | Fits to real data (ATUS, EMA, smarthome, gait) and `validate.mjs`. |
| `tools/art/` | Infinite engine bridge: `executor.py` (taste to `.inf` patch to render), `make_pieces.py`, `node_catalog.json`, `param_semantics.json`. |
| `tools/music/` | `midi_profile.mjs` (scores MIDI emotions), Mutopia index. |
| `tools/about/` | `build_about.py` + `about.tpl.html`, which build the about/explainer page. |
| `tools/build_man.py`, `export_face.py` and others | Run headless in Blender to build the man (`site/public/media/man/man.glb`) and export face textures. |
| `n1m21n-room/.venv/` | Python venv for the tools. |
| `../.claude/launch.json` | Dev server configs: `room-vite` (5181), `room-dist` (5182), `room-static` (5180). |
| `handover/memory/` | A copy of the old account's memory (owner decisions, workflows, the music-video project). |
| `handover/skills/character-sim/` | A copy of the general character-sim skill (model maths, review checklist, case studies). |
| Other skills (old account, `~/.claude/skills/`) | A film skill library (hub `film-studio`, plus anim-*, camera-language, music-sound, etc.) belongs to the music-video work, not this site. Copy `~/.claude/skills/*` if the new account needs them and does not see them. |
| `~/Infinite/repo` | The owner's Infinite engine. You may READ it and run its CLI. NEVER start agents or Claude sessions inside it. |

Docs in `n1m21n-room/`: `BRIEF.md`, `SIM_DESIGN.md`, `SIM_RESEARCH.md`, `SIM_REVIEW.md`, `SIM_TO_VISUALS.md`,
`DATA_SOURCES.md`, `BLUEPRINT_REVIEW.md`, `NEXT_SESSION.md`, `MASTER_MAP.html`.

## Commands (run from `n1m21n-room/` unless noted)

```
PYTHONPATH=tools/emotions .venv/bin/python -s tools/emotions/gen.py      # after editing any tools/emotions/*.json (do NOT use -I here)
node tools/sim/montecarlo.mjs                                           # must print verdict PASS
node tools/sim/make_life.mjs                                            # after any core/tune change
.venv/bin/python -s tools/about/build_about.py                          # rebuild the about page
.venv/bin/python -s tools/emotions/simkit.py matrix                     # sim CLI (also: explain, near, reward, interrupt, art-map, add-*)
cd site && npm run build && node tests/sim.mjs && node tests/physics.mjs --only=P1,P4,P6
cd site && npm run build && npx wrangler@4 pages deploy dist --project-name naman-room --branch main   # DEPLOY: only with the owner's OK
npm run indexnow   # after a deploy: tells IndexNow search engines the page list
```

Deploy by direct upload, not by Git: art media is gitignored. The new account needs `npx wrangler login`, done
by the owner. Live sim check: open `http://localhost:5181/?sim=life`. In the console:
- `window.dev.sim.life.now` is a getter, not a function. It returns the core, which has `.goal`, `.world.state`, `.episodes` and `.journal`.
- `dev.sim.core` is a separate shadow core.

## Rules (owner's standing instructions)

- **Quality pillars gate everything new** (`research/open-world/17-quality-pillars.md`): a spec card answering all 17 pillars (dimensions, location, look, interaction, sound, society, seeds, time/state, life, systems, collision, performance, readability, meaning, edge cases, references, UI/UX on laptop and iPad) before building, scored 0–3 by Claude before and after. It passes only with every pillar ≥ 2 and average ≥ 2.5; a failing thing is fixed before any other task starts (2 failed rounds: stop and report). Fill the register there.
- **Do not deploy without the owner's explicit OK.** Round 2 and round 3 are both waiting for that OK.
- Commits are authored as **n1m21n**, with no Claude attribution or co-author lines. The GitHub user is `n1m21n`.
- Gates that must pass before calling any sim work done: build OK, `tests/sim.mjs` all pass, physics P1/P4/P6 with 0 fail, Monte Carlo PASS, then regenerate `life.json`.
- Keep the instability layers OFF by default.
- One shared character for all visitors (`life.json`). Visitor nudges stay local.
- Downloads need the owner's explicit OK for each source. Never evade bot detection.
- Never start agents or sessions in `~/Infinite/repo`.
- Change tuning through `tools/emotions/tune.json` + gen.py, not by hand in generated files.
- Keep the behaviour data-driven (JSON in `tools/emotions`), and keep skills general and adaptable.
- The owner reviews visuals with stills and A/B comparisons (see `handover/memory/owner-film-review-workflow.md`).
- The owner works from a phone (Remote Control) a lot. Send files and screenshots, and keep the text plain and short.

## Round 3 numbers, for reference

| | round 2 | round 3 |
|---|---|---|
| verdict | PASS | PASS |
| mood / stress | 0.597 / 0.232 | 0.561 / 0.282 |
| tea per day | 4.33 | 2.69 |
| cook / eat / fridge per day | 3.71 / 3.87 / 2.52 | 1.67 / 4.54 / 3.50 |
| distinct planned sequences (60 seeds) | 0 | 632 (274 multi-step) |
| resume = replay | 40/40 | 40/40 |
