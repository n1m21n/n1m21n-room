# START HERE (written 2026-12-09, end of session)

This is the one file to open next session. It comes from an audit of the repo (plans, commits, tests).

## Where things really stand

| Thing | State |
|---|---|
| The plan | `33-the-whole-plan.md` is the only live plan. Everything else is reference or superseded (list at the bottom). |
| Agent-founded shops and clinics | Exist on the map (197 shops, 14 clinics) and have a shop front. **You cannot go in: no door and no interior.** |
| People inside shops | **None.** Old street shops have a keeper only. Founded shops have no inside at all. |
| People inside public buildings (town hall, schools, health centre…) | Yes, but their numbers come from a fixed table, not from agents |
| Agents' daily lives on the new town | Simulation only. The game's people still use the old street town. |
| Parks the agents found | Simulation only. The game seed founds 0, so the table parks stay. |
| Tests | All the main node tests pass. The lab fails 3 of 14: `together` and `light@1` (known failures), and `light@4` (**new**). |

## Next session, in this order. Finish each one before starting the next.

| # | Do | Done when (headless proof) |
|---|---|---|
| 1 | **Tidy.** Put a "SUPERSEDED by 33" line at the top of the old plans (list below). Cut NEXT_SESSION.md down to one section. Re-run `node research/open-world/sweep.mjs`. | TRACKER is swept at the current HEAD, and NEXT_SESSION has one block |
| 2 | **Fix the `light@4` regression** (agents/routes.js, crowded.js) | `node site/tests/lab/run.mjs light` passes, or the reason is written down |
| 3 | **Walk into a founded grocer.** Give it a door in the spiral town (main.js `nearestDoor` only checks the old street world today) and an interior built from its `planShop`. The keeper stands at the counter. | A new node test finds a door for every founded grocer and clinic, builds the inside, and finds the keeper. An offline render of the inside is sent to the owner. |
| 4 | **Customers are agents.** The people inside a shop at an hour are the agents who chose that shop at that hour in the sim. Delete the grocer row from the fixed visitor table in occupancy.js. | A node test shows the count inside matches the agents' trips: busy at noon, empty at 3 am. A render with people inside. |
| 5 | **Clinics the same as 3 and 4** (health kit inside) | Same tests for clinics |
| 6 | **Game people on the plan** (plan 33 C: main.js `onPlan`, plus a generated household-lot file like founded.js) | The same agent walks home → shop → home in a node run of the game's TOWN |
| 7 | **Parks:** a shared cue (L7) so friends try a new ground together, then hand 'ward park' to the agents | The game seed founds 1 or more grounds, and belonging falls on 4 of 5 seeds |
| 8 | Next want from the census (`node site/tests/lab/tools/wants.mjs`) | Census row falls |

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

**REFERENCE:** 00–09, 28 (the rule), sound-list
