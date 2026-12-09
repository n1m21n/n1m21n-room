# Next session: the open world's agents (written 2026-12-08)

## 2026-12-09 (latest-2): read 33-the-whole-plan.md first
- A is done (253ed15): founded shop and clinic lots have fronts in the game. Proof: `node tests/founded-built.mjs`, which also writes renders.
- Step 4 is part done (a47a546): see 33 section 4. Next is a shared cue (L7), so ties try a new ground together. Then hand 'ward park' to the agents.
- Then C: put the game's people on the plan.
- Headless only: no Browser pane, no puppeteer.

## 2026-12-09: plan 32, the agents hold the city
Read 32-agent-authority.md first.

Done:
- step 1: health (a4be487)
- step 2: food sellers (498cedb)
- step 3: the daily agents live on the plan (18677dc)

The game reads world/founded.js. Re-run `node tests/lab/tools/found.mjs` after any change, and `--check` to find staleness.

Census on the plan, 5 seeds: belonging is the top want (.12–.23), the larder second (.10). The plan has no common place where ties turn up.

Next:
1. Hand the play/culture group to the agents: meeting places founded where ties converge. The relief comes from together.js belonging.
2. Put the game's TOWN on the plan (main.js onPlan). This needs household lots from a generated file, like founded.js.

## What we are trying to do
The n1m21n open world (site/, the spiral town) should run on its people, not on tables. Everything a townsperson does
(when they work, rest, shop, travel, what things cost, what gets built) must come from agents choosing, the economy and
money. The owner's hard rule (2026-12-08): everything stands on physics, biology, numbers calibrated to a real source,
and the ten agent laws of plan 31. If something cannot be derived from those, it is not built. No festival dates, shop
hours, density caps or "% 7" weekends, not even as checks. Nothing is built until an agent needs it.
The owner has made Claude the manager of the agents and the city: pick modelling routes yourself, record them in plan 31
as "by the agents' manager", and report results (tables, not prose).

Owner, again (2026-12-08, later): "we never do anything if the agents don't want". Every tracker row, building,
animal, town hall or hospital needs an agent purpose (a want the sims measure) before it is built. If the agents
want animals or a hospital and it helps them, we build it; if not, we don't. Claude manages the agents.

## State on 2026-12-09 (wants loop, headless)
Census (`node site/tests/lab/tools/wants.mjs`, 4 s) after dd656a9, dc9ae4c, cce95d5:
| want | felt/person-day | note |
|---|---|---|
| larder | .041 | market fills every shopper every day (fill 1.00, 573 kg brought vs 209 kg short); residual is the sawtooth between trips; nothing to build |
| warmth | .043 | NEXT: 38 of 116 households hold no cooking fuel; woods not exhausted (cap left 121/wk), grove used up; diagnose who is cold and why they do not cut or trade wood |
| money | .032 | |
| belonging | .029 | |
| health | .028 | was .074: dug earth no longer breeds disease; hunger fell |
| food | .019 | was .051: farmland rings past the town fields |
| rest | .004 | |
| shelter | 0 | renters have a real home door |
Open: lab `together` fails hours (21 h vs ILOSTAT 48, an honest check), shared/week (failed before too); full-lab order
changes `together` (1.75 h in a full run vs 21.8 h alone: some earlier case leaves global state). econ.mjs M3 pit 5/10,
M4 build 0/10, M8 3.5 s after the rings. light@1/@3 fail as before.

## Read first, in this order
1. `research/open-world/31-agent-theory.md`: the laws L1-L10, metrics M1-M8, steps T1-T6, results so far, and in
   section 12 the T4 handover (the next job).
2. `research/open-world/30-agents-and-economy-base.md`: the "Order" section; plan 31 T4-T6 are its steps 3, 4, 4b, 5.
3. Code: `site/src/open/agents/laws.js` (the shared law core), `together.js` (rest + market + square, `townRest`),
   `site/src/social/day.js` (people's days; now reads `together.js`).

## Where things stand
- Repo `~/music videos/n1m21n-room-integrate`, branch `world/p23-a`. Not pushed, not deployed (ask the owner first).
- Done: T1 laws core, T2/T2b together (honest result: one dense town grows no shared week; M4/M5 left open until there
  is a ring of towns), T3 day.js reads the agents' own rest and market choices.
- T4 part done (plan 31 section 10, "T4"): T4.1 `agents/crowded.js` departures learned from felt delay, lab
  `crowded` passes (Vickrey's rush grows unwritten, M6). T4.3 `agents/routes.js`: the PTURN turn dice is gone, drivers
  turn where their route to a lot turns. light@2, light@4 now pass; light@1 fails by 1.5 s; light@3 is a T junction.
- Next: T4.2 (cars on roads from trips under way: roadspec DENSITY, townlife update:dice/open, events RUSH). First
  settle what the far crowd stands for (~350 townspeople vs km of road). Then bug B12: 255 streets drivers cannot
  reach (cross/local roads stop short of the network): agents want them, so joining them is world work to do.
- Lab now: 14 cases; failing on purpose: `together` (shared, week); open: `light@1` (61.5 s vs 60), `light@3` (T
  junction, bug B13). Hardcode ratchet: backlog 57, 0 unreviewed (`site/tests/lab/cases/hardcode.mjs` BACKLOG, lower it after each step).

## Wants census (2026-12-08), the work order now
`node site/tests/lab/tools/wants.mjs` ranks every measured want (plan 31, "Wants census"). Top on 3 seeds: rest (53%),
then food at home, shelter, food, health, belonging, warmth. Half the workers carry over a week of strain. Next: rest end
to end. Find why strain keeps rising first, then the places, actions and animations. Re-run the census after each fix.

Loop rule (owner 2026-12-08): never stop; ask what the agents want, build it in the sim and in the world, measure again.
Rest rounds 1-3 done (plan 31): workers choose day length; rest stays top because they choose pay. Next: labour market
(T5): employers as agents, workplaces on the map, offers chosen by workers.

## How to work
- Lab (node, headless): `cd site && node tests/lab/run.mjs` (all, ~50 s) or `node tests/lab/run.mjs together hardcode`.
- Browser gates (headless only): `node tests/play/<gate>.mjs`, e.g. `hud.mjs`.
- Every new constant gets an allowlist row in `site/tests/lab/hardcode-allow.mjs` (P physics, C calibration with
  source, S shape, T tool, M mind, B behaviour backlog); the hardcode case must stay at 0 unreviewed.
- Commit as n1m21n, no Co-Authored-By or "Generated with" lines. No subagents or batch runs without a yes.
- Peer-owned files (space.js, temper.js, tests/lab/cases/space.mjs, 28-agents-rule.md): additive edits only.
- Never tune a number to force a pass; after two rounds with nothing new, stop, record it in plan 31, report.

## 2026-12-09 (later): no culture baked in (owner)

Owner: "Why do you stick to India ... thela, chai ... Let the agent decide what they want." India was the starting
look, not a rule. A place's form comes from what agents want there; names are plain and functional.

Done:
- 9d5e5b4: together.js round 3, agents may sit out on their own street (sitsOutOn). Asked the agents: a seat on every
  street raised belonging felt 0.045 -> 0.050, so none is built for belonging. galiLife's chai adda + chabutra (dice) removed.
- 75eec6e: sellers put up their own stalls up to the kerb room; no market street -> market at least summed walk.
  Larder felt on econ-2: 0.94 -> 0.041. The sim's stall count equals the street plan's.

Open, biggest first:
1. The agents live in the old street-chunk town (makeTown -> townMap -> planChunk city streets) but the game shows the
   spiral town (towngen.js, ?town=spiral default). Builds made from agent wants in street.js only show in ?town=street.
   Move the agents' homes, market and stalls onto the spiral plan, so every build lands in the world people see.
2. townplan.js FACILITIES is a URDPFI table (anganwadi per 1000, kirana per 1000, haat, dhobi ghat, taluka office,
   auto stand ...): India-specific and per-capita hardcodes. Each facility should stand only where a measured want
   asks for it, under a plain name.
3. Other India-specific words still in the code (count of hits): gali 100, chowk 33 (old room city.js), chai 30,
   kirana 16, chabutra 18, bazaar 8, kurta 8 (crowd.js dress pick), sabzi 5. Census on 5 seeds, not 1: one seed
   moves ±50% from a single extra house.
