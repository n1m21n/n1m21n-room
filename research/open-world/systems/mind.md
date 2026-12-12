# Individual mind: system card                            kind: system (34-direction.md section 0)

One line: Drives, value, expectation, learning, emotion, memory.

Status 2026-12-12: first card, written from the map's file list (42 files, 12307 lines) and what was run in the cloud. **Not scored** (pillars.json keeps `null`): a pillar is scored only from what was seen or measured, and no play run has looked at this system as a system yet.

## Files (largest first)
- `sim/core.js` (844 lines): SimCore: one object that owns the seeded rng, neuromodulators, instability, ledger, emotion, chains, outcomes,
- `sim/brain.js` (530 lines): Prefrontal GRU + Dual-Horizon Actor-Critic Neural Brain for n1m21n.
- `sim/utility.js` (314 lines): Pure Utility AI (The Sims style): autonomous motive decay, decentralized smart-object station affordances,
- `sim/spatial.js` (267 lines): Spatial awareness model for the n1m21n world: knows every room/zone, every world object's coordinates,
- `sim/reward.js` (258 lines): Dual-Horizon Solidified RL Reward Function R(s, a, s') for the n1m21n character simulation.
- `thoughts.js` (254 lines): Thought and speech bubbles over his head (core, both sites): what he says on the phone, at the window and the little daily musings

## Measured
- `node tests/mind-lod.mjs` (2026-12-12): 21 passed, 0 failed; 1.238 ms a step with 12 full minds and 150 light ones.

## Linked to (file imports, either way; from data.json)
room 21, shared 15, body 11, play 10, buildings 5, markets 4, space 4, society 3, nature 3, politics 2, media 2, money 2, animals 2, physics 2, municipal 2, work 1

## Pillars: not scored
Still to be measured or seen. Next: pick the checks for each pillar, run them, and score only what they show.
