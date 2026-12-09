> **SUPERSEDED by [33-the-whole-plan](33-the-whole-plan.md) (2026-12-09). Start from [START_HERE](START_HERE.md).** Kept as history.

# Plan 21: handover for the next session (2026-12-07, after C6)

Resume here. The plan is `research/open-world/21-pillar-lift.md`. Section 12 has the status and section 13 the next steps. Done means all 17 pillars at 2 or more and an average of at least 2.5.

## Where things stand
All three blocks are done and checked in node. Nothing is merged or pushed. They live in the worktree `~/music videos/n1m21n-room-integrate`.

| Branch | Tip | Contents |
|---|---|---|
| `world/pillars-a` | `87ab86e` | A1–A5: roads, density, horizon, jungle, pads. A6 needs a browser |
| `world/pillars-b` | `073c388` | B1–B6: use points, tills, hours, people, solid walk, errands |
| `world/pillars-c` | `7cf07c2` | Built on pillars-b. C1–C6: civic face, signs, map, room sound, reasons, edge cases |

**Block A is not in pillars-c.** The handover before this one said it was carried in through the rebase; that was wrong. A dry merge, `git merge-tree world/pillars-c world/pillars-a`, conflicts in three files:
- `open/main.js`
- `open/towngen.js`
- `open/townlife.js`

The townlife conflict is A2's density and junction signals against C6's honk and pass. The towngen conflict is A1's road builder and A5's pads against C6's lots. Resolve both by hand and keep both sides.

## Node gates (all green on pillars-c `7cf07c2`)
- edge-cases, civic-face, street-signs, town-map, room-sound, reasons;
- kita-till, kita-hours, kita-people, errand;
- use-queue, solid-walk, hours (991/991), occupancy, acoustics.

After merging A, also run block A's gates: road-check, density-check, horizon-probe, jungle-check (with `--low` as well) and pad-check.

## Scores
The scores are in `build-cache/review/pillars/town.json` (gitignored). The sum is 32 and the average 1.88, so the gate fails. These pillars are at 1 because they wait on a browser:
- 3 Look: the A6 review;
- 11 Collision: the stairs and physics suites;
- 16 References: the reviewer pass.

## Next, each step only with the owner's OK
1. Merge pillars-a into pillars-c, resolve the three files, and rerun every node gate.
2. Do the browser runs, one headless Chrome at a time, because the laptop hangs:
   - the A6 look review;
   - the physics and stairs suites;
   - `tests/kita-browser.mjs`;
   - phone and iPad shots of the map, minimap and HUD;
   - a room-sound listen.
3. Rescore, then lift the pillars that are still at 2.
4. Merge into `world/integrate`. Never push or deploy without an OK.

## Known debts
- Occupancy NPC visitors don't collide, so they would walk through the warden doors.
- Kit A floors above the ground have no rooms, so upstairs gets the home reverb and has no warden.
- Lot cars are fixed when a chunk is first planned (`planChunk` caches them), while `mayPark` reads the live hour.
- Each sign board has its own canvas texture.
- `fx('horn')` picks its sample by his ride, not the car's.
