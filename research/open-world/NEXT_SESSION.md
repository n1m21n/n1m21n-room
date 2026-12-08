# Next session: the open world's agents (written 2026-12-08)

## What we are trying to do
The n1m21n open world (site/, the spiral town) should run on its people, not on tables. Everything a townsperson does
(when they work, rest, shop, travel, what things cost, what gets built) must come from agents choosing, the economy and
money. The owner's hard rule (2026-12-08): everything stands on physics, biology, numbers calibrated to a real source,
and the ten agent laws of plan 31. If something cannot be derived from those, it is not built. No festival dates, shop
hours, density caps or "% 7" weekends, not even as checks. Nothing is built until an agent needs it.
The owner has made Claude the manager of the agents and the city: pick modelling routes yourself, record them in plan 31
as "by the agents' manager", and report results (tables, not prose).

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
- Next: T4, crowded: departure times learned from felt delay, roads loaded by trips instead of `roadspec DENSITY`,
  turns from routes instead of `townlife PTURN` (plan 31 section 12 has the four sub-steps and the gates).
- Lab now: 13 cases; failing on purpose: `together` (shared, week); failing for T4: `light@2`, `light@3`, `light@4`.
  Hardcode ratchet: backlog 59, 0 unreviewed (`site/tests/lab/cases/hardcode.mjs` BACKLOG, lower it after each step).

## How to work
- Lab (node, headless): `cd site && node tests/lab/run.mjs` (all, ~50 s) or `node tests/lab/run.mjs together hardcode`.
- Browser gates (headless only): `node tests/play/<gate>.mjs`, e.g. `hud.mjs`.
- Every new constant gets an allowlist row in `site/tests/lab/hardcode-allow.mjs` (P physics, C calibration with
  source, S shape, T tool, M mind, B behaviour backlog); the hardcode case must stay at 0 unreviewed.
- Commit as n1m21n, no Co-Authored-By or "Generated with" lines. No subagents or batch runs without a yes.
- Peer-owned files (space.js, temper.js, tests/lab/cases/space.mjs, 28-agents-rule.md): additive edits only.
- Never tune a number to force a pass; after two rounds with nothing new, stop, record it in plan 31, report.
