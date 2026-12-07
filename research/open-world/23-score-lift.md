# Plan 23 · Score lift: every pillar at 2, the town at 2.5

Owner, 2026-12-07, after the R2 hand rebuild: "give me a plan, we'll continue this and improve the score."
This plan follows on from plan 22. It takes over R5 (look) and every gap plan 22 left open. The aim is the pass rule in
`17-quality-pillars.md`: **every pillar 2 or more, average 2.5 or more**, scored honestly from play evidence.

## 1 · Goal
Get the town (`build-cache/review/pillars/town.json`) to pass the pillar rule:
- every pillar 2 or more;
- average 2.5 or more;
- scored from browser play gates and stills;
- ours beside the reference wherever a pillar has a look.

## 2 · Problem: where the scores stand and why

Scores on 2026-12-07, after commit 4ec935f (branch `world/p22-r2`). The sum is **32 / 51**, the average **1.88**.

| # | Pillar | Now | What holds it there (from town.json and the playtest) |
|---|---|---|---|
| 1 | Dimensions | 2 | Far buildings are horizon massing, not models |
| 2 | Location | 2 | A (plan 21) not merged; no browser shot from the town edge |
| 3 | Look | **1** | Containers and walls are blockout; the junction apron is a dark blob; the reviewer pass (A6/R5) never ran |
| 4 | Interaction | 2 | Hand test on boxes, not on the kit furniture in town; climb and riders checked by joint, not by vertex; doors don't swing; basins have no water; no anticipation or weight shift; NPCs don't play the use clips |
| 5 | Sound | 2 | The listening walk (street → counter hall → corridor) never done; no foley per use verb |
| 6 | Society | 2 | Closing a place changes nothing anyone can see or measure |
| 7 | Seedability | 3 | Holds |
| 8 | Time and state | 2 | No monsoon or wet state in the town |
| 9 | Life | 2 | People visiting a place pass through warden doors; staff don't play work clips |
| 10 | Systems | 2 | Can't save in the middle of an errand; the supply chain (mandi → kirana) isn't live |
| 11 | Collision | **1** | The stairs and physics suites never ran in the browser (gate B5) |
| 12 | Performance | 2 | Frame times measured only in node, not in a browser on this build; no tablet run |
| 13 | Readability | 2 | Nobody has tried to name the buildings from 30 m with no labels |
| 14 | Meaning | 2 | Reasons are in data; the player rarely sees them |
| 15 | Edge cases | 2 | Rain, can't afford, and saving mid-action are not in the edge list |
| 16 | References | **1** | References were viewed, but no sheet shows ours beside them |
| 17 | UI/UX | 2 | No phone or iPad shots; touch targets not checked |

**The maths.** 2.5 × 17 = 42.5, so the sum must reach **43**.
- Taking the three 1s to 2 gives 35.
- Then **8 pillars** must go from 2 to 3. That is the real work.
- Block 3 is a reserve in case some of the eight stall at 2.

## 3 · Scope

**In:**
- the town as the player meets it in the browser: streets, kit A rooms, traffic, people, HUD;
- laptop (1440×900, 1280×720) and iPad (1024×768, 1366×1024); phone (390×844) for the UI shots only.

**Out:**
- guns and new game modes;
- interiors beyond kit A;
- a new character model;
- the cafe items rebuild on `world/eat` (it has its own card).

**New features, which need the owner's yes before they're built** (the new-features rule):

| Feature | Pillar | Block |
|---|---|---|
| Monsoon / wet state in the town (rain, puddles, wet surfaces from plan 13, umbrellas, fewer walkers) | 8, 15 | 2 |
| Doors that swing open and shut on the body and on NPCs | 4, 11 | 3 |
| Water at basins and taps (stream, sound, wet hands) | 4, 5 | 3 |
| NPC staff and visitors playing the use clips (work, buy, pay) | 4, 9 | 2 |
| Save in the middle of an action or errand | 10, 15 | 2 |
| Real models for the far buildings (storeys, windows, roofs) | 1, 3 | 3 |
| Closing a place has a town effect (needs drop, people go elsewhere, news line) | 6 | 3 |

## 4 · Existing constraints
- **Machine:** an M2 with 8 GB.
  - One headless Chrome at a time; `pkill -f "chrome.*headless"` after each run.
  - Each play gate runs in under 60 s, on the Metal GPU.
  - Full suites only once per block, in the background.
- **Commits** are authored by `n1m21n`, with no Claude or Co-Authored-By lines.
- **Deploys:** no push, merge or production deploy without the owner's OK. Preview deploys to `p22-preview` (renamed `p23-preview` from Block 1) are allowed.
- **References:**
  - viewed in the browser only, with no image downloads;
  - text quotes under 15 words;
  - CMU mocap only with the owner's yes.
- **Tablet tier:** holds 16.7 ms a frame in the town.
- **One rig** (`rig.js`), shared by the hero and every NPC.
- **Scoring:**
  - scores come from evidence and are never rounded up;
  - the owner sees outputs (stills, sheets), one picture at a time, not scores alone;
  - after two failed rounds on one pillar: stop and report.
- **Branches:**
  - one per block (`world/p23-a`, `-b`, `-c`), each stacked on `world/p22-r2` until the owner merges plan 22;
  - no docs/STATE.md updates.

## 5 · Hypothesis
The 1s are 1 because their proof was never made in the browser, not because the town lacks the systems. Running the
missing gates and fixing what they find lifts them to 2 at low cost. The 2s that are one gap from 3 lift the same way:
the gap is named in their cap. A pillar reaches 3 only when its proof shows ours next to the AA+ reference and a
reviewer can't name a clear loss.

## 6 · Baseline (recorded once, now)
- **Scores:** town.json as in §2: sum 32, average 1.88. Copied to `build-cache/review/pillars/town-p23-base.json` before any change.
- **Play gates green on 4ec935f:**

  | Gate | Result |
  |---|---|
  | use-verbs | 76/76 |
  | climb | 22/22 |
  | riders | 5/5 |
  | ride-walls | 198 drives at walls: 0 through, 0 stuck |
  | traffic-view | 0 cars appearing or vanishing in view |
  | hud | 0 overlaps at 4 sizes |

- **Look baseline:** plan 22's playtest screenshots (containers, walls, junction apron) plus 10 fixed review spots, shot day and night before any look change (A0 below).

## 7 · Success metrics

**The plan's bar:** every pillar 2 or more and the average 2.5 or more, after Block 2 (or Block 3 if needed).

Each pillar's bar for its target score:

| # | Target | Bar (all of it, in the browser) | Proof |
|---|---|---|---|
| 1 | 3 (Block 3) | Far buildings are models with storeys, windows and roofs at plan heights. A scale sheet shows 10 town things beside the man, each with a cited size. | `review/p23/scale-*.png` |
| 2 | 3 | Plan 21 A merged. A shot from the town edge shows the whole spiral. A location audit finds 0 "never next to" pairs (for example a dump beside a school), and every kit A type has a front plus a service or back approach. | `review/p23/edge-*.png`, audit log |
| 3 | 2, then 3 (Block 3) | **2:** containers, walls and the junction apron rebuilt. At all 10 spots, day and night, the reviewer finds no flat colour, no tiling and no blob. **3:** a second pass where, at each spot, the reviewer names no clear loss to the reference on silhouette, material or light. | `review/p23/look-<spot>-{day,night}.png` beside the reference |
| 4 | 3 (Block 3) | use-verbs re-run on the kit furniture in 10 real town rooms, at 0.0 cm. climb and riders carry the vertex probe, at 0 cm. Doors swing (body and NPC). Basins run water. Every reach has anticipation and a weight shift. NPCs play the same clips. | side stills + short clip per verb |
| 5 | 3 | Listening walk recorded (street → counter hall → corridor → street): every room is audibly different and no source pops. Every use verb has its foley (coins, door, tap, page, bell) within 45 ms of contact. Loudness −14 LUFS ±1. | `review/p23/listen.wav` + cue table |
| 6 | 3 (Block 3) | Closing the chemist for a day: health need rises in its catchment, visitors reroute to the next one, and a news or gossip line names it. Shown on a day timeline. | `review/p23/close-chemist.png` |
| 7 | 3 | Holds (re-run the seed test once per block). | existing |
| 8 | 3 | Monsoon state: rain, wet surfaces and puddles, fewer walkers, umbrellas, shut hawkers. Day → night → rain → dry, with no pop. The hours gate is still 991/991. | `review/p23/state-*.png` |
| 9 | 3 | Visitors stopped at warden doors (0 through). Staff play work clips in their hours. Queues form and drain at 3 counters. A day's timeline for 3 places shows who comes when. | `review/p23/life-*.png` + timeline |
| 10 | 3 (Block 3) | Save mid-errand, reload, carry on: same money, items, way and NPC state. The mandi supplies the kirana: stock drops with sales and refills on the delivery hour. | save test log + stock graph |
| 11 | 2, then 3 (Block 3) | **2:** the stairs and physics suites run in the browser and pass (0 inside, 0 through, 0 stuck on stairs and ramps). **3:** whole-body vertex probe on stairs and doors; doors and carts move when pushed. | suite logs + stills |
| 12 | 3 | Browser frame times on this build: desktop p95 ≤ 16.7 ms and tablet tier (Safari emulation) p95 ≤ 16.7 ms on 3 walks (street, market, kit A room). Streaming hitch under 50 ms. Draw calls and triangles listed. | `review/p23/frames.json` + graph |
| 13 | 3 | A label-free shot of 10 buildings from 30 m: the reviewer names at least 9 correctly, and every entrance reads as an entrance. | `review/p23/read-*.png` + answers |
| 14 | 2 | Holds: honest that 3 would need story work this plan doesn't do. | — |
| 15 | 3 | The edge list grows by rain, can't afford, save mid-action, in a vehicle at a counter, and two people at one seat. Each has a handled outcome in `edge-cases.mjs`. | gate log |
| 16 | 2, then 3 (Block 3) | **2:** one reference sheet per look spot (10), ours beside the reference. **3:** every pillar proof in this plan carries its reference. | `review/p23/ref-<spot>.png` |
| 17 | 3 | Shots at phone 390×844, iPad 1024×768 and 1366×1024, and laptop: tap targets ≥ 44 pt, nothing under thumbs, no key hints on touch, a feedback line or sound for every action, 0 dead taps in a tap bot. | `review/p23/ui-*.png` + bot log |

**Where the score lands:**

| After | Sum | Average | Rule met? |
|---|---|---|---|
| Now | 32 | 1.88 | no |
| Block 1 (3, 11 and 16 at 2) | 35 | 2.06 | every pillar ≥ 2 |
| Block 2 (2, 5, 8, 9, 12, 13, 15, 17 at 3) | 43 | 2.53 | yes, only if all 8 land |
| Block 3 reserve (1, 3, 4, 6, 10, 11, 16 at 3) | up to 50 | up to 2.94 | margin |

## 8 · Methodology

### Block 1 · Floor: every pillar at 2 (branch `world/p23-a`)

| Step | Work | Files | Gate | Proof |
|---|---|---|---|---|
| A0 | Pick 10 review spots: a junction, a market street, the bus stand, the hostel front, a container yard, a wall run, a kit A counter hall, a corridor, the river walk, the town edge. Shoot each day and night as the baseline. | new `tests/play/look-spots.mjs` (fixed seeds, fixed cameras) | runs in under 60 s | `review/p23/base-<spot>-{day,night}.png` |
| A1 | **References** for the 10 spots: GTA V and Indian street references, viewed in the browser, with quoted measures. One sheet per spot pairs ours with the reference (see the decision in §11). | `research/open-world/references/p23-spots.md` | sheet per spot | `review/p23/ref-<spot>.png` |
| A2 | **Look rebuild:** containers (ribs, doors, rust, paint wear, decals); walls (coping, plaster, stains, texture scale 1 m); junction apron (asphalt with patches, kerb return, markings, no blob). Then night lights at the 10 spots. | pad parts (A5), paving (A1), materials | `look-ab.mjs`, `mat-scan.mjs` | before/after per spot, one at a time |
| A3 | **Reviewer pass (R5)** on the 10 spots against A1's references, scored per spot on silhouette, material, light and wear. Fix and re-shoot once. | — | reviewer notes | Pillar 3 at 2 with evidence |
| A4 | **Collision in the browser:** the stairs and physics suites ported to `tests/play/` (stairs up and down, ramps, kerbs, doorways, ledges): 0 inside, 0 through, 0 stuck. | `tests/physics.mjs`, `solid-walk.mjs` → `tests/play/stairs.mjs`, `play/physics.mjs` | play gate | Pillar 11 at 2 |
| A5 | **Hands on real furniture:** use-verbs pointed at 10 kit A rooms in town (counters, desks, wardrobes, basins), whole-body probe. | `tests/play/use-verbs.mjs` (town mode) | 0.0 cm clip | side stills |
| A6 | Score Block 1, update town.json and §10, commit, preview deploy. Owner looks. | — | full play suite once, in the background | table + one still |

### Block 2 · The eight 2 → 3 lifts (branch `world/p23-b`)

| Step | Pillar | Work | Gate |
|---|---|---|---|
| B1 | 12 | Browser frame-time probe: 3 walks, desktop and tablet emulation. Fix the top 3 costs it finds (batching, LOD distances, shadow casters). | new `play/frames.mjs` |
| B2 | 2 | Merge plan 21 A into the tree (owner's OK). Edge-of-town shot. Location audit against the "never next to" table in `15-spiral-town-plan.md`. | `horizon-probe`, new `play/location-audit.mjs` |
| B3 | 13 | Label-free read test: 10 buildings from 30 m, labels and HUD off; reviewer names them. Fix any miss (sign, silhouette, entrance). | new `play/read-30m.mjs` |
| B4 | 17 | UI on phone, iPad and laptop: tap-target audit (≥ 44 pt), thumb zones, no key hints on touch, feedback per action, tap bot for dead taps. | `play/hud.mjs` + new `play/tap-bot.mjs`, `ui-sheet.mjs` |
| B5 | 9 | Warden doors stop visitors. NPC staff and visitors play work, buy and pay clips (new feature). Queues at 3 counters. Day timeline for 3 places. | `play/life-solids.mjs`, `kita-people.mjs`, new `play/npc-use.mjs` |
| B6 | 5 | Foley per use verb, timed to the clip's contact frame. Recorded listening walk. Loudness check. | `listen.mjs`, `room-sound.mjs`, new `play/listen-walk.mjs` |
| B7 | 8 | Monsoon / wet state (new feature): rain, wet surfaces and puddles from plan 13, fewer walkers, umbrellas, hawkers shut; day → night → rain → dry. | `hours-world.mjs` + new `play/states.mjs` |
| B8 | 15 | Edge list grows: rain, can't afford, save mid-action (new feature), in a vehicle at a counter, two at one seat. | `edge-cases.mjs` |
| B9 | — | Score Block 2, update town.json and §10, commit, preview deploy. Owner looks. | full play suite once |

**Order inside Block 2:** cheapest proof first (B1 → B4), then the new features (B5 → B8), so the average moves early.

### Block 3 · Reserve: the hard 3s (branch `world/p23-c`)
Only the pillars needed to keep the average at 2.5 or more if some of Block 2 stalls. If Block 2 lands all eight, this block raises the margin.

| Step | Pillar | Work |
|---|---|---|
| C1 | 4, 11 | Doors that swing (hero and NPCs, with sound); vertex probe on climb and riders; anticipation and weight shift on every reach; water at basins. |
| C2 | 3, 16 | Second look pass to "no clear loss" at all 10 spots; references on every proof in the plan. |
| C3 | 1 | Far building models from the kit at plan heights, instanced, within the B1 frame budget. Scale sheet. |
| C4 | 10 | Save mid-errand round trip; mandi → kirana stock chain live. |
| C5 | 6 | Closing a place has a town effect: needs, rerouting, news line. |
| C6 | — | Final score, update town.json and §10, commit, preview deploy. |

### How every step runs
1. Write or extend the play gate first, and record what it says now (the before).
2. Fix by shared system, not per shot (the world rule).
3. Re-run the gate; quick tier per change, the block's full play suite once at the end, in the background.
4. Stills for the owner, one at a time; ours beside the reference where the pillar has a look.
5. Score from the proof with one line of evidence; never round up. Two failed rounds: stop and report.

## 9 · Trajectories

| Option | Pros | Cons | What if |
|---|---|---|---|
| **A. Floor first, then cheap 3s, then hard 3s** (recommended) | The rule's "every pillar ≥ 2" is met first. The 3s that need only proof come before the 3s that need new systems. The average moves every block. | 2.5 depends on all 8 Block 2 lifts landing | If 2 or more stall, Block 3 picks the cheapest reserve pillars until the sum is 43 |
| B. The hard 3s first (doors, far buildings, look to 3) | Most visible to a player | Weeks before the floor is met; the 1s stay 1 meanwhile | — |
| C. Raise only the scores, without new features | Fastest | Pillars 8, 9 and 15 can't reach 3 without monsoon, NPC use and mid-action saves, so 2.5 is out of reach | — |

## 10 · Benchmarking
Filled in as each step lands, against §6 and §7.

| Step | Gate | Before | After | Pillar |
|---|---|---|---|---|
| A0–A6 | | | | |
| B1–B9 | | | | |
| C1–C6 | | | | |

## 11 · Critique
- **Who reviews.** The pillar rule needs a reviewer for Look (3), Readability (13) and References (16). Three options:
  - the owner (best, costs his time);
  - a fresh-context subagent on Sonnet (needs the owner's yes each time, by the sessions rule);
  - me alone, which is the weakest because I built it.

  **Decision needed before A3.**
- **Reference pictures.** Pillar 16's proof is "ours beside the reference", but the rule is no image downloads. Options:
  - a browser-pane screenshot of the reference kept only in `build-cache/review` (never committed, published or shipped);
  - our still beside the reference's link and quoted measures, with the owner opening the link.

  **Decision needed before A1.**
- **Block 2 is the risk.** All eight 3s must land for 2.5. Pillars 8, 9 and 15 lean on new features that the owner may decline; Block 3 is the fallback.
- **Self-scoring bias.** Plan 21's node-only scores were too high. Here a score only moves with a browser proof file named in town.json.
- **Machine limits.** A long browser run can hang the laptop: each gate stays under 60 s and closes Chrome.
- **Pillar 14 stays 2.** Meaning at 3 needs story work outside this plan. Saying so now rather than inflating it.

## 12 · Next steps
1. Owner signs off sections 1–7, including the seven new features in §3, and the two decisions in §11 (reviewer, reference pictures).
2. Block 1 on `world/p23-a`, A0 → A6 back to back. Preview deploy, owner looks.
3. Block 2 on `world/p23-b`, B1 → B9. Preview deploy, owner looks.
4. Block 3 on `world/p23-c` only as far as needed for 2.5 plus margin.
5. Merge to `world/integrate` and production deploy only on the owner's OK.
