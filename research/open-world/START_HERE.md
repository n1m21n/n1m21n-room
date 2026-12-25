> **Old page. The live plan is [37-one-game-plan.md](37-one-game-plan.md) (2026-12-25).** Kept for reference.

# START HERE (updated 2026-12-09, after steps 1-5)

This is the one file to open next session. Steps 1-5 of the old order are done (details in NEXT_SESSION.md).
This version covers every plan still open, in one order.

## Where things really stand

| Thing | State |
|---|---|
| Direction | `34-direction.md` (2026-12-09, owner asked): the layer stack, the systems network (`net.mjs`), work streams W1-W8, ten complexity rules. Read it before choosing the next block. |
| The plan | `33-the-whole-plan.md` is the only live plan. Others are reference, done or superseded (list at the bottom). |
| Founded shops and clinics | Door, fitted inside, keeper at the counter (tests/founded-inside.mjs). Clinic has its own fit-out. |
| People inside founded shops and clinics | From agents' own days in the sim (visits.js, clinic.js; tests/founded-visits.mjs). **Not yet in the game:** the game's people are still on the old street town, so the game shows none (step 6 fixes it). |
| Other public buildings (town hall, schools…) | Still counted from the fixed visitor table in occupancy.js |
| Agents' daily lives on the new town | Sim and node tests only |
| Parks the agents found | Sim only; the game seed founds 0 |
| Tests | Main node tests pass. Lab fails 3 of 14, all known: `together` (hours vs ILOSTAT), `light@1`, `light@4` (B14). econ.mjs M2, M4 fail. |

## The order. Finish each before the next; "keep going" means keep building.

| # | Plan | Do | Done when (headless proof) |
|---|---|---|---|
| 6 | 33 C | **Game people on the plan.** main.js calls `onPlan`; a generated household-lot file (like founded.js); the game's occupancy passes `agentsIn` (occupancy_mount.js) so founded shops and clinics fill in the game; the keeper is the founder (found.js names one) | A node run of the game's TOWN: the same agent walks home → shop → home, and a founded grocer has its agents inside at noon |
| 7 | 33 B | **Parks:** a shared cue (L7) so friends try a new ground together, then hand 'ward park' to the agents | The game seed founds 1+ grounds; belonging falls on 4 of 5 seeds |
| 8 | 33 D | **Next census want:** the larder (keepers' opening days), then the rest of the market group | `node site/tests/lab/tools/wants.mjs` row falls |
| 9 | 31 T5 | **Exchange:** wages, prices, opening hours from both sides. Gives the clinic a fee and makes the visit a real choice; moves `together` hours toward 48 | lab `together` hours passes or the reason is written; clinic visits < illnesses for a reason |
| 10 | 5 limits | **Close step 5's gaps:** care lowers the ward's disease (city_services), sickness enters together.js (an ill worker rests) | census 'health' row falls when clinics are founded |
| 11 | 33 E | **Hand over the next groups in census order:** utility (sanitation → health), education (money), culture (belonging). Measure safety, civic, transport first | each group: census row falls, its table rows deleted from occupancy.js |
| 12 | 31 T4.2 | **Cars from trips:** road traffic from the trips under way (roadspec DENSITY, townlife dice) | lab light/traffic cases hold; car count follows the trips |
| 13 | 31 T6 | **Norms, roles, buildings:** townplan FACILITIES, kit TARGET_POP, LAND from agents | hardcode backlog falls |
| 14 | B14 | **light@1, light@4:** make the light cases run over several draws first, then fix | `node site/tests/lab/run.mjs light` passes |
| 15 ✓ | 19, 17 | **Homes enterable** (done, see NEXT_SESSION) (19 building programme); shop goods from real stock, not the old bag count (17) | node test: a home door + inside per household lot; till reads stock |
| 16 ✓ | 33 F | **Plain defaults** (done, see NEXT_SESSION): signs, events.js calendar, worship rooms, crowd dress, the plan's hill temple | grep finds none of the old culture-specific words |
| 17 (D5, D8 part) | 26 D4-D15 | **Look and life**, each block only when a census want points to it (D5 weather from the warmth want: one sky, rain chill, umbrellas; D8 town life from the belonging want: ties meet at a place in the evening; see NEXT_SESSION): music/ambience, weather, interiors that work, gaits/stairs, town life, animals, vehicles, water, things to do, camera/HUD, rail, far town | per block, as plan 26 §4 says; offline renders |
| 18 | 33 G | Older asks (MASTER-PLAN Part A): acts, per-place music, weather from data, metro, circular economy, asset design | only when a census want points to it |

After each step: update NEXT_SESSION.md's progress block, run `node research/open-world/sweep.mjs`, commit, send a picture.

## Rules for every step

- **Headless only.** Node checks plus offline renders, like `tests/founded-built.mjs` does. No Browser pane, no puppeteer.
- **A step is done only when** the sim number moved, the game builds it, a node test proves it, and a picture is sent.
- **"Keep going"** means keep building. Don't stop at a checkpoint.
- **Commits** are authored n1m21n, with no Claude lines. Deploy only with the owner's OK.

## Mark these files

**SUPERSEDED by 33:**
- 29-pending-plan
- 27-fast-loop
- 21-next-session
- 19-wave-status
- MASTER-PLAN
- root WORLD_PLAN, HANDOVER, NEXT_SESSION

**DONE:** 10, 11, 21-pillar-lift, 22, 23, 24, 25, 14-16, 18, 17-quality-pillars

**PARTLY DONE:**

| Plan | What is open |
|---|---|
| 17-eat-and-inventory | shop goods still use the old bag count |
| 19-building-programme | shops and homes are not enterable |
| 26 | D4–D15 |
| 31 | T4.2, T5, T6 |
| 32 | step 4 |
| 33 | B, C, D-G (the order above) |

**REFERENCE:** 00–09, 28 (the rule), sound-list
