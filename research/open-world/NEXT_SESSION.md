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
