# Next session (updated 2026-12-09)

Open [START_HERE.md](START_HERE.md) first: it holds the state table, the work order (steps 1-8) and the rules.
The only live plan is [33-the-whole-plan.md](33-the-whole-plan.md). Older notes from this file are in git history
(commit f09e2e1 and before).

- Repo `~/music videos/n1m21n-room-integrate`, branch `world/p23-a`. Not pushed, not deployed (ask the owner first).
- Headless only: node checks plus offline renders. No Browser pane, no puppeteer.
- Lab: `cd site && node tests/lab/run.mjs [case ...]`. Census: `node tests/lab/tools/wants.mjs`.
  Founded lots: `node tests/lab/tools/found.mjs` (`--check` for staleness), proof `node tests/founded-built.mjs`.
- Every new constant gets an allowlist row in `site/tests/lab/hardcode-allow.mjs`; hardcode case stays at 0 unreviewed.
- Owner rules: nothing is built unless an agent wants it; no culture baked in (plain, functional names);
  never tune a number to force a pass. Commit as n1m21n, no Claude lines.

## Progress on START_HERE's order
- Step 1 (tidy): done.
- Step 2 (light@4): not fixed; reason written down as bug B14 in board.mjs. Short form: the plain-names rename re-rolled
  the lot draw (lot seeds hash the road kind), so junction 4's traffic is a new draw, not broken code. On it an opposed
  turner can't find a gap that shared space accepts and holds a one-lane approach. Two fixes tried and reverted (they
  traded junction 4 for junctions 1 and 2). Next time: make the light cases run over several draws before any fix.
- Step 3 (walk into a founded grocer): done for grocers and clinics together. towngen.js gives each founded shop lot an
  interiors site (LOT_SITES; door from the shopfront, inside = shopfit.js from its planShop, streamed like kit A);
  buildings.js `hollowCols` leaves that column open. main.js: `walkinOf` makes them walk-ins with their trade's hours,
  `lotKeepers` stands a keeper at the counter while the inside is loaded and the shop is open. Proof:
  tests/founded-inside.mjs (every founded grocer and clinic with a kit building: door, inside, keeper spot, a clear
  walk from the street to the counter against the baked boxes) and renders founded-{grocer,clinic}-inside.png in
  build-cache/review/plan32. Not yet: the keeper is a seeded stranger (the founder is anonymous in found.js: step 6),
  no talk at the counter in the spiral town (openShop is street-world only), founded shops not on the Tab map.
  The clinic has its own fit-out in shopfit.js (reception desk, medicine cabinet, waiting bench, couch behind a screen).
- Step 4 (customers are agents): done for grocers. occupancy.js has no grocer row; `BY_AGENTS` types take their count
  from `agentsIn(f, simMin)`, which open/agents/visits.js answers from the agents' own days (day.js 'buying' segments at
  the lot they shop at). day.js now finds that lot from the household's plan lot (homeOf), and a child who makes no
  choice goes shopping only on a day a grown-up of the household chose to go out (the 55% coin flip is gone). Proof:
  tests/founded-visits.mjs on econ-1, 1118 visits in a week: 0 inside 21:00-09:00, peak 27 at 11:00, 14 at noon vs a
  2.9 mean hour; every visit chosen; none in a shut shop; occupancy count = agents. Render founded-grocer-noon.png.
  Not yet: the game does not pass agentsIn (occupancy_mount.js) until the game's people are on the plan (step 6), so
  until then a founded grocer in the game shows no customers. The lab still fails 3 of 14, the same 3 as before.
- Step 5 (clinics): done. Inside as step 3 (own fit-out). Patients are agents (open/agents/clinic.js): each person falls
  ill at their ward's disease prevalence (city_services.js; onset = prevalence / mean episode, episodes 3-7 days, WHO);
  each sick day the person, or a grown-up for a child, weighs the sick days care takes off (a quarter, WHO/UNICEF 2004)
  against the walk with an ill body, and goes to the first open sitting at the nearest founded clinic; that day they
  stay home. occupancy.js: clinic joins BY_AGENTS, its rate row is gone. Proof: tests/founded-visits.mjs (grocer and
  clinic): econ-1 has 676 illnesses a year, 654 seen; clinic visits only in sittings, 0 at 3 am, every patient ill and
  chose; occupancy = agents. Render founded-clinic-1200.png. Honest limits: the choice nearly always says go (walks
  are short and an ill day costs a lot), so it is a choice in form more than in outcome until there is a fee; there is
  no fee (no sourced price in kit.js yet); care does not yet feed back into the ward's disease; a sick worker who does
  not see a doctor still works the hours together.js chose (sickness is not in together.js).
