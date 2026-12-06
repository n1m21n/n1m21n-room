# Doc 19 building programme: wave status (resume here)

Read this first if work stopped (tokens ran out, a session died). Newest on top.
Plan: `research/open-world/19-building-programme.md`. Quality bar: `17-quality-pillars.md`.

## How to resume
1. `git worktree list`: each wave-1 session has its own worktree and branch (table below).
2. In each worktree, read `WAVE1-STATUS.md` (each session keeps it current and commits work in progress).
3. Done branches merge into `world/integrate` (worktree `/Users/namansoni/music videos/n1m21n-room-integrate`).
   Wire each system's pillar measures into `site/tests/gate.mjs`, then rerun `node tests/gate.mjs "town hall"`.
4. A branch that is not done: start a new session in that same worktree, give it the brief below plus its WAVE1-STATUS.md.
5. Owner rules: commits authored by n1m21n with no Claude lines; no push, merge to main or deploy without the owner's OK;
   one headless Chrome at a time; no downloads without OK; never touch ~/Infinite/repo.

## Wave 0: done (world/integrate, HEAD 18f3412)
- Merged touch (3feb21f), eat (eb94572), economy (69c2484).
- townplan: band/town facilities fall back to the nearest band; 0 of 40 seeds miss a facility (f3085cf).
- Mind LOD fixed and wired in main.js (dt, count, getState, coarse index rebuild) (c796328); thoughts via thoughtBank.generate, 8 s cache (cbd8477).
- Gate v0: `site/tests/gate.mjs` (18f3412). Town hall 17/51, FAIL. Low pillars: P4 1, P6 0, P8 1, P9 0, P15 0, P17 0; review pillars 3/13/14/16 pending.
- Node tests pass: townplan, sim 54/54, society 11/11, acoustics, city-services, econ-ideas/politics/spatial, mind-lod 21/21, traffic-graph 30/30, crowd-flow.
- Known before the merge: econ.mjs M4 and M8 fail (M8 slowest ~5.4 s), same on the base branch.
- Browser tests on the merged build: landing 35/35, sit 6/6, cells ok, furniture 3/3, poses 10/12, stairs 1/6.
  Base (world/acoustics) run: poses 12/12, stairs FAIL, physics FAIL (P6 boot collar clips bean bag). So stairs and physics
  failed before the merge; the merge broke 2 pose tiles: fix that in the wave-1 merge (likely the rig.js snap/smooth or crawl-ground change).
  Base logs: /private/tmp/claude-501/s/407930770272/scratchpad/base2.txt (scratch, may be wiped).
- Open: heroCore in main.js is created but never ticked (S5 may take it).

## Snapshot when tokens ran out (2026-12-06)
- All 5 sessions stopped and idle; every worktree is clean (all work committed). Last commits:
  S1 08fd8f0, S2+S3 b63f77d (node test 58/58, browser test not run), S4 96a7d8f (done), S5 a083d88, S6+S7 7350703. Each has WAVE1-STATUS.md at its root (S2, S6: check).
- Final state at stop: S1 core committed (79771c2: runtime, hall on it, walk bot reaches all 8 rooms) plus a WIP commit;
  S4 done (c999562 + 9880a6b in-world states, hours-world 24/24); S2+S3, S5, S6+S7 saved as "WIP at stop" commits (unfinished, untested).
- S4 done and committed: c999562 on claude/s4-hours-38de35 (hoursFor all 74 types, stateAt, events; tests/hours.mjs 937/937).
- S1, S2+S3, S5, S6+S7: no commits yet. Check their worktree for uncommitted work and WAVE1-STATUS.md, then restart each with its brief.
- Next for the integrator: merge S4 first (others stub stateAt), then the rest as they land; fix the 2 pose tiles.

## Wave 1: running (started 2026-12-06), all cut from world/integrate 18f3412
| System | Session | Branch | Worktree |
|---|---|---|---|
| S1 interiors runtime + walk bot | local_4f996c73-a2e3-43da-98b3-4d49ab87e970 | claude/s1-interiors-58a4e3 | .claude/worktrees/s1-interiors-58a4e3 |
| S2+S3 use, queue, items, till | local_79c46b6e-ff7c-492f-b9e3-47982035a4b1 | claude/s2-use-items-dfa7a7 | .claude/worktrees/s2-use-items-dfa7a7 |
| S4 hours, states, events | local_f84cdcb5-888f-4594-bae8-b2435dc12a9a | claude/s4-hours-38de35 | .claude/worktrees/s4-hours-38de35 |
| S5 people in buildings | local_70adc02b-c18d-4d46-a60d-18a900d43eb4 | claude/s5-people-184386 | .claude/worktrees/s5-people-184386 |
| S6+S7 room tone, foley, signs, map | local_710a5504-1476-4075-9634-e9563c117c27 | claude/s6-sound-signs-0c3cae | .claude/worktrees/s6-sound-signs-0c3cae |
Worktrees are under `/Users/namansoni/music videos/n1m21n-room/`.

Shared contracts: use points `userData.use = [{kind, face, room?, staffOnly?, queue?}]`;
`stateAt(facility, simMin) -> {open, busy, event, lights}` and `hoursFor(type)` in `site/src/world/hours.js` (S4; others stub it);
rooms `userData.rooms = [{space, kind?, box}]`, portals `[{a, b, at, w}]`. main.js: one import + one mount line per system.

Done for each system = proof in a grey-box room, applied to the town hall, stills under `build-cache/review/`, the pillar measures it enables.
Gate pillars each system lifts: S1 → walk/doors (P1, P2, P11 frame time); S2+S3 → P4, P6, P17; S4 → P8, P15; S5 → P6, P9; S6+S7 → P5, P13, P17.

## Waves still to do
- Wave 1 merge: merge the 5 branches into world/integrate, wire their measures into gate.mjs, rerun all tests. Owner review: queue-and-buy clip.
- Wave 2: town hall vertical slice to gate PASS (every pillar ≥2, avg ≥2.5).
- Wave 3: room packs P1–P8 (~50 room kinds, section 7).
- Wave 4: kits A–G and every type's program (74 types, section 8).
- Wave 5: whole-town pass (all ~461 buildings).
