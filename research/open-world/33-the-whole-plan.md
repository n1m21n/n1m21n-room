# 33 · The whole plan: what is done, what is real in the game, what comes next (2026-12-09)

This file is the one place to read. It covers:

- every plan from 00 to 32;
- what each part means in the game the owner can walk;
- the gaps;
- the order of work from here.

It is written plainly, with no softening.

## 1 · The two answers the owner asked for

### Why did I stop when told "keep going"?

| Turn | What happened | Was it right? |
|---|---|---|
| "keep going" (first) | I built step 3, then stopped and wrote a report. I judged the next step, meeting places, too big to start. | **No.** The owner had said "I trust you, keep following the process". Stopping at a checkpoint to report is not what that asks. |
| "keep going" (second) | I was building step 4 (meeting places) and did not stop. The owner interrupted mid-run. | Yes, but the run itself had a bug: an endless loop (section 4). |

Rule from now on (saved to memory): "keep going" means keep building through the next want. No pausing to report until the owner says stop.

### Am I actually building these places in the game?

Partly. This was not said clearly before. That was a fault.

| Step | In the sim (node census) | In the game world (towngen, what you walk) |
|---|---|---|
| 1 · clinics founded by the agents | yes | **On the map and in the data only.** The lot changes use (14 clinics on the game seed): people are rostered there (occupancy.js) and it has a far-away tint. Up close it is the same generic building as a home (a row house or shophouse). No clinic building, sign or inside. |
| 2 · food shops opened and closed by the agents | yes | **The same.** 197 shop lots, on the walk graph as market nodes. Up close they are ordinary row houses and shophouses: no shop front, counter or sign. |
| 3 · daily agents live on the plan | yes | **No.** The game's people (main.js TOWN) still run on the old street town. The plan town is drawn, but its daily life does not read the plan's homes or shops yet. |
| 4 · meeting grounds (parks) | in progress, uncommitted | **No.** Worse: the uncommitted change takes 'ward park' out of the table. If it were committed now, the game would lose its parks until the agents found some. Not committed. |

Proof, made headless (node plus python, no browser):

- `build-cache/review/plan32/founded-map.png`: the game seed's founded places on the plan.
- The node check of towngen's `lotBuilding` on the 211 founded lots:

| Founded use | Building the game puts on it |
|---|---|
| grocer | 136 row houses · 47 shophouses · 2 houses · 12 plain blocks |
| clinic | 9 row houses · 4 shophouses · 1 plain block |

### Why no screenshots?

The standing rule is no browser runs, because the game hangs the laptop. I checked with node tests only and never showed a picture. A test passing is not proof the place exists. The map and the building table above are the headless proof. Section 5 makes the proof a standing step.

## 2 · Everything done, by plan (2026-12-03 → 12-09, ~300 commits on world/* branches)

| Plan | What it is | State |
|---|---|---|
| 00–09 | Research: phenomena, traffic, crowds, money and food, characters, weather and look, social life, economy from first principles, civilisation | Written. The source for later plans. |
| 10–13 | Smooth and dense world, game parity, fundamentals (GTA V references), real light | Built: streaming, no overlaps, day and night light, materials |
| 14–16 | Town form → the spiral town → the spiral town in the world | Built: the default town is the spiral plan (townplan.js, towngen.js) |
| 17 | Eat, drink, satchel · the quality pillars (17-pillar gate) | Built: the pillar gate scores everything |
| 18 | Room acoustics | Built |
| 19–20 | Building programme (every facility enterable), detail pass | Built for kit A facilities (town hall, schools, health centre and others), with inside detail |
| 21–23 | Pillar lift, first principles (one world, one body, one road net), score lift | Built. Plan 23 signed off by the owner. |
| 24–25 | Bodies and vehicles, contact (everything touches everything) | C1–C7 done |
| 26 | Look and life (D0–D15) | D0, D1 done, D2 built. The rest is open. |
| 27 | Fast loop (draft) | Draft |
| 28 | The agent rule: nothing hardcoded per case; agents drive everything | Rule in force |
| 29 | Pending work plan | Partly superseded by 30–32 |
| 30–31 | Agents and economy are the base; agent theory (laws L1–L10, metrics M1–M8, steps T1–T6) | T1, T2, T3 done. T4 part done (crowded departures, routes). |
| 32 | The agents hold the city: each group of the facility table handed to the agents, in census order | Steps 1–3 committed (a4be487, 498cedb, 18677dc). Step 4 in progress. |
| Other | Plain names (no culture-specific concepts), music player, quality pillars UI | Committed |

The owner's asks, 1–45, and their state are in MASTER-PLAN.md Part A. Open ones still on that list:

- smoking act (4);
- try-on (5);
- per-place music (9);
- thoughts within the Cloudflare limit (12);
- weather from data (23);
- food to brain chemistry (24);
- train and metro (25);
- asset references (26);
- circular economy, building from materials, testing several economic systems (37–39);
- asset-by-asset design to the room's level (41).

## 3 · The rule we work by (owner, 2026-12-08/09)

1. **Agent-driven development.** The sims in the city have full authority over the city. Nothing is built unless an agent wants it (a want the census measures), and nothing is hardcoded per case.
2. **The loop:** census → top want → build it in the sim **and** in the game → show it built (headless image) → re-run the census → next want. Don't stop.
3. **Design normally.** No culture-specific concepts or words anywhere.
4. **Never tune a number to force a pass.** Every new constant gets an allowlist row (tests/lab/hardcode-allow.mjs).
5. **Headless only.** Node and python checks and images. No Browser pane, no puppeteer.
6. **Repo rules.** Commits are authored n1m21n with no Claude lines. Deploy only with the owner's OK.

## 4 · Where step 4 (meeting grounds) is, exactly

- **Census on the plan, 5 seeds:** belonging is the top want (.12–.23), the larder second (.10).
- **Built, uncommitted:**
  - parks are part of the daily agents' choice of where to go;
  - meet.js: each ward tries a ground where its lonely people's ties live, lives with it for some years, and keeps it only if the belonging relief beats the rent and the keeper's pay.
- **First run:** the trial grounds made belonging worse. People expected all their ties at the ground, so they stopped going to the shops where they actually met them. Fixed: a tie may be at either place, and people learn from what they find.
- **Second run:** reliefs became small and positive in most wards. But one ward (9, all lonely) gains a ground every round, so the rounds never ended. That is the stopped run.
- **Fix next:**
  1. A ward stops when its belonging no longer falls.
  2. The same ward's new ground must add relief on top of the ones it already has.
  3. Rounds end when no ward adds relief.

### Step 4 result (2026-12-09, later)

| Change | What happened |
|---|---|
| Credit fix | A ground is credited with the belonging relief of the people who actually met at it. Rounds now end. |
| Softmax place choice (L3), tried | Belonging got worse on all 5 seeds (.32–.40, up from .14–.23), because people scattered over places. Reverted. |
| Result, census seeds (table parks kept) | 0–2 grounds kept per seed. Felt belonging falls a little on 4 of 5 seeds (.19→.16, .20→.16, .12→.11, .223→.222). |
| Result, game seed n1m21n | **0 grounds kept**: nobody walks to a new ground unless their ties do (a coordination problem, L7). |
| Decision | 'ward park' stays in the table, so the game keeps its parks. The handover waits until the agents found grounds on the game seed. That needs a shared cue (L7), so people try a new place together. |
| Game | A founded ground lot is open grass with edge trees, with no building and no skyline block. Shop and clinic lots have fronts (step A). |

## 5 · What "built in the game" must mean from now on

Each step is done only when all four hold:

1. **Sim:** the census shows the want fell.
2. **World data:** founded.js is regenerated (`found.mjs --check` passes).
3. **The building matches the use:** a founded lot gets the kit of its use, not a home kit:
   - a shop gets a shop front, counter and keeper;
   - a clinic gets the health-centre kit, scaled to the lot;
   - a park gets open ground with trees and benches.
   A node check lists the kit per founded lot, and fails if a founded lot carries a home kit.
4. **Headless image:** a plan map of the founded places, plus an offline render of the kit on one founded lot. The image is sent to the owner with the result.

## 6 · The order of work from here

| # | Work | Done when |
|---|---|---|
| A | **Founded lots get their real building.** In towngen, a lot whose use is not home builds that use's kit: shop (shophouse with a ground-floor shop front, counter, keeper), clinic (the health kit), park (open ground). Add the node check and the headless image from section 5. | No founded lot carries a home kit, and there is an image of each use |
| A | done 253ed15: shop and clinic fronts, tests/founded-built.mjs, renders in build-cache/review/plan32 | |
| B | Partly done: rounds end, the credit is fixed, and park lots render as open ground. Next: a shared cue (L7) so ties try a new ground together. Then hand 'ward park' to the agents. | The agents found grounds on the game seed, and belonging falls |
| C | **The game's people live on the plan** (main.js TOWN on the plan). Household lots and founded places come from a generated file, like founded.js. day.js reads plan homes, the nearest founded shop, and the grounds. | The people you see in the game walk to the shops and parks the agents founded |
| D | Next wants by the census: the larder (shop keepers' opening days), then the rest of the market group. | Census rows fall |
| E | Hand over the next groups in census order: utility (sanitation → health), education (money), and culture (belonging, after B). Measure safety, civic and transport before handing them over. Then the fixed tables: POP/SPIRAL, BANDS, coverage constants, occupancy staff, visits and hours. | AGENT_GROUPS covers the table, and the table shrinks to land and roads |
| F | Replace the remaining culture-specific design with plain defaults, unless agents want it: signs, the events.js calendar, worship rooms, crowd dress, the plan's hill temple | No such words in code or docs |
| G | Older open asks (MASTER-PLAN Part A): acts (smoking, try-on), per-place music, weather from data, metro, the circular economy, asset-by-asset design | Each only when a census want points to it (rule 3.1) |

Known open faults:

- **Lab `together`:** fails its hours check, an honest check against ILOSTAT.
- **econ.mjs:** M2 and M4 fail.
- **Census baseline:** total felt cost rose 5% from the step 1 layout change.
