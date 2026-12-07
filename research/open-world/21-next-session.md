# Plan 21: handover for the next session (2026-12-07)

Resume here. The plan is `research/open-world/21-pillar-lift.md`. Done means all 17 pillars at 2 or more and an average of at least 2.5.

## Where things stand

### Branches
All three branches are in the worktree `~/music videos/n1m21n-room-integrate`. None are merged into `world/integrate` and none are pushed.

| Branch | State |
|---|---|
| `world/pillars-a` | Block A: roads, density, horizon, jungle. Done. |
| `world/pillars-b` | Block B: use points, hours, counters, people, solid walk, errands. Done, tip `073c388`. |
| `world/pillars-c` | Rebased on pillars-b. C1–C5 done, C6 started. |

### Commits on world/pillars-c

| Commit | Step | What it adds | Gate (node only) |
|---|---|---|---|
| `59d0d27` | C1 civic face | Name board, band, porch and mark for all 18 kit A types (`world/civicface.js`) | `tests/civic-face.mjs` |
| `f2609b8` | C2 signs | Road names, junction posts, direction boards, bus stops (`world/streetsigns.js`) | `tests/street-signs.mjs` |
| `ac92334` | C3 map | Map and minimap from the town plan, road name on the HUD, safe-area insets (`open/townmap.js`) | `tests/town-map.mjs` |
| `fb5a370` | C4 room sound | Kit A rooms reach the room bus, each solved by its kind, the street blended at the door (rooms.js, spaces.js `roomBase`, main.js `acousticNow` reads `SITES`) | `tests/room-sound.mjs` (18/18) |
| `c22f5f8` | C5 meaning | A dated rush for every type (events.js `RUSH`, kind 'rush', 2.5x arrivals in occupancy.js), errands for all 18 types, the rush named on the errand's way, `open/reasons.js` | `tests/reasons.mjs` (also updated: `tests/hours.mjs`, 991/991) |
| next commit | C6, part | `world/parkinglot.js`, not wired yet | none yet |

Every node gate is green on pillars-c:
- civic-face, street-signs, town-map, room-sound, reasons;
- kita-till, kita-hours, kita-people, errand;
- use-queue, solid-walk, hours, occupancy, acoustics.

## C6 edge cases: what is left
Each case gets a node check in a new `tests/edge-cases.mjs`. That list is the gate.

1. **A full lot.** `world/parkinglot.js` is written and smoke-checked: 68 bays on a 50 x 50 lot, full at the evening peak, 40 free at busy 0.3. Still to wire:
   - towngen.js, in the facility loop before the generic block (about line 304): when `f.name === 'parking'`, add `buildLot(f)` at `(lx, 0.15, lz)` with `ry`, then `continue`.
   - towngen `parked(i, j)`: push lot cars from `takenBays(f, round(fillOf(state) * bays))`, using `planVehicle`, ids `lot<id>:<n>`. Add a `lotState(f)` option to `makeTownWorld`. main passes `f => realState({ type: 'parking', name: 'parking', id: f.id }, simMin)`; the default is noon.
   - main.js `dismount()`: when he is in a car inside a lot (`lotAt(SPIRAL.plan.facilities.filter(f => f.name === 'parking'), x, z)`) and `mayPark` says no, show its line and refuse.
   - Check: full at 18:30 refuses a car, a scooter is fine, 10:00 has bays free.
2. **The women's hostel's warden.** In towngen `publicInsideSteps`, for "women's hostel" floor 0, put a shut door panel (a solid box) in each `floorFrame` portal from the entry room into a room whose kind is not office, toilet or waiting. Give it a `use` point: `staffOnly`, with `refuse: "The warden: visitors wait here. Men are not allowed past this door."`. In use.js `checkUse`, add `say: p.refuse || 'Sorry, staff only back here.'`. Check: every inner doorway is blocked and the entry and the street door are not.
3. **Blocked in traffic.** In world/traffic.js `stepLane`, add a `pass` option:
   - a car held by an obstacle for 4 s honks (ledger `honks`; audio `fx('horn')` if that exists, else skip);
   - after 6 s it gets `c.pass = 1.6` (a sideways offset that eases back once it is past the obstacle);
   - while it is passing, the obstacle does not hold it.
   
   townlife.js `place()` adds `c.pass` to `lat`, and passes the ride's width when he rides (`w: ride ? 2.2 : 0.8`, as main.js does). Check: a car is stuck at most 8 s, never drives through him, and min gap > 0.
4. **Closed means closed.** Already covered by kita-hours (doors locked, counters refuse). Add to the edge list: the errand's way picks an open place, and a rush is never in shut hours (hours.mjs `rush`, already green).
5. **Night inside.** Already covered: the lock never shuts with him inside (kita-hours). Add a check that when it shuts with him inside, the staff warn him (`closing` from hours.js `stateAt`) and the door lets him out. The lights should go to 'watch', not black.

## After C6
- **Docs.**
  - `21-pillar-lift.md`: mark the B and C status, and note that pillars-c is rebased on pillars-b.
  - `19-wave-status.md`: add plan 21.
  - `build-cache/review/pillars/town.json`: write the new scores with evidence (pillars 5, 6, 14, 16 and 17 moved).
- **Merge.** Merge pillars-c into `world/integrate` only with the owner's OK (it carries A and B too, through the rebase). Never push or deploy without an OK.
- **Browser runs: ask the owner first, because the laptop hangs.**
  - The A6 look review.
  - The physics and stairs suites.
  - `tests/kita-browser.mjs`.
  - Phone and iPad screenshots of the map, minimap and HUD insets.
  - A listen to room sound (street → post office counter hall → corridor).

## Known debts
- Each sign board has its own canvas texture, so draw calls rise per chunk. An atlas would fix it if the probe shows a cost.
- Kit A floors above the ground floor give no rooms (floorFrame is floor 0 only), so upstairs uses the home reverb.
- The occupancy NPC visitors do not collide, so they would walk through the hostel's warden doors.
