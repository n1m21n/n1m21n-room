# Plan 21 · Pillar lift: from a built town to a living one

Owner asks, 2026-12-07:
- "where are the cars, where are the people … why is the jungle so empty"
- "the roads are weird … two-way with a divider … road textures are off"
- "things far on the horizon … you can't just make it disappear"
- "a detailed plan, so we are on the right track, cover the fundamentals and improve the scores on the pillars"

Pillars: `17-quality-pillars.md`. Gate rules (doc 19): a pillar passes at 2 or more, and the average must be at least 2.5, never rounded up.

## 1 · Goal
- Every one of the 17 pillars scores at least 2 for the spiral town as a whole, and the average is at least 2.5.
- Each score rests on a test plus a picture, not a description.
- Fundamentals first: shared systems that every road, building and zone uses. No per-shot fixes.

## 2 · Where we stand

The audit ran on 2026-12-07, after kit A and before today's work. "Now" counts what is committed up to `aa51804`.

| # | Pillar | Audit | Now | Why it is not higher |
|---|---|---|---|---|
| 1 | Dimensions | 2 | 2 | Far town buildings are boxes at plan size |
| 2 | Location | 1 | 2 | Spiral town is the default, buildings sit on their roads. The horizon is still empty past ~150 m |
| 3 | Look | 1 | 1 | Roads are flat paint at 4 px/m with no divider or markings. Far town is boxes. Jungle floor bare in far chunks |
| 4 | Interaction / poses | 1 | 1 | Use points only in the town hall |
| 5 | Sound | 1 | 1 | Room sound only where a kit room exists; the town's rooms are not handed to `acousticSpace` |
| 6 | Society / economy | 1 | 1 | The ledger is real, but no tills, prices or wages at the facilities |
| 7 | Seedability | 3 | 3 | — |
| 8 | Time / state | 2 | 2 | Opening hours are a stub; no shut, night or monsoon states |
| 9 | Life | 1 | 1 | Roads now have traffic and walkers (`3b89d6c`), but nobody goes into a building and the player's own sim never runs |
| 10 | Systems | 1 | 1 | Wallet and bag exist; map, phone and errands are not wired |
| 11 | Collision / physics | 1 | 1 | Stairs and physics tests fail |
| 12 | Performance | 3 | 2 | Town 16.6 ms. Jungle 22–32 ms and country 19–21 ms on low tier |
| 13 | Readability | 1 | 1 | A clinic cannot be told from a bank from outside; no signs |
| 14 | Meaning | 1 | 1 | No reason to visit a building |
| 15 | Edge cases | 1 | 1 | HUD cut off on a phone; closed doesn't mean closed |
| 16 | References | 1 | 1 | Reviewer pass with GTA V and Indian street references not run |
| 17 | UI / UX | 1 | 1 | No map; HUD clipping |

**Average 1.4.** It needs to reach 2.5. Seven pillars need to move from 1 to 2, and about six from 2 to 3.

## 3 · Fundamentals (rules every step follows)
1. **Reference first** (memory: world reference first). Each area gets GTA V and real Indian town pictures before building: a divided arterial, a market lane, a forest floor, a far skyline. The build is judged against those pictures.
2. **Shared systems, not shots.** Roads get one road builder per road class. Density comes from one table per road class. The horizon is one layer for the whole world. Use points, prices, hours and staff come from one program table per facility type (doc 19).
3. **Budget per zone.** Low tier is 16.7 ms everywhere: town, jungle, country, beach and inside. Every step reports frame ms and p95 per zone, using `tests/life-probe.mjs` and `tests/walk-perf.mjs`.
4. **Proof is a picture.** One old-vs-new pair per step at the same spot (memory: one image at a time).
5. **Nothing disappears.** Every LOD step trades detail for cost, never presence: full, then far, then horizon. No pop, no void.

## 4 · The work: three blocks, one branch each

### Block A: the world you see (pillars 1, 2, 3, 12, 16)

| Step | What | Done when |
|---|---|---|
| A1 Road builder | **Dividers**: spiral, radial and highway roads (w ≥ 14) get a raised median, a 1.2–2 m kerbed strip with planting and lamp posts, broken at junctions and crossings. Traffic lanes move to sit either side of it. **Markings** are real geometry or decals, not 4 px/m paint: edge lines, lane dashes, stop lines and zebras at junctions, arrows on the approach. **Surface**: a tiled asphalt material with wear, tyre tracks, patching and a gutter line; kerb stones with dropped kerbs at crossings. Lane and gali keep their own looks | Pair at the town-arm spot; road classes readable from the eye. Cost ≤ 0.5 ms |
| A2 Density table | One table per road class: cars, two-wheelers, autos-as-vehicles, walkers, vendors and parked vehicles per 100 m, set from the references (an Indian arterial at 11:00 is busy). Walkers past 50 m become a cheap **instanced crowd** (a few draw calls for hundreds), so the far road is full, not hidden. Junctions get yielding, so cars stop and turn | Counts match the table at five spots; town 16.7 ms; no empty stretch |
| A3 Horizon layer | One merged mesh for the whole world, built once at boot from the plans: town massing (every lot at floors × 3.7 m, era colour, roof parapet), tree masses for jungle, woods and parks, zone-coloured ground, the hills and the sea. It is drawn only outside the chunk ring (the shader cuts it inside), with the camera far plane at ~1.5 km. Haze is tuned so far things fade to a silhouette and never vanish. Chunks fade in instead of popping | Shots from the town edge, a rooftop and the beach show the whole town and the hills. ≤ 1 ms, ≤ 30 draw calls |
| A4 Jungle | Thickets (in the working tree, uncommitted) plus far chunks keeping the head-high layer. **First** find why a full jungle chunk costs 22–32 ms (fill rate? alpha leaves? triangles?), then move plants to instancing. Keep the density | Jungle pair (dense floor); jungle ≤ 16.7 ms on low |
| A5 Empty pads | Big facility pads (industrial estate, depots, yards) get their kit: sheds, yards, trucks, walls, gates | No bare pad over 20 m in the town |
| A6 Look review | A reviewer pass with the references on 10 spots; fix what fails | Pillar 3 and 16 at 2 or more |

### Block B: things work (pillars 4, 6, 8, 9, 10, 11)

| Step | What | Done when |
|---|---|---|
| B1 Use points | Every room kind's furniture registers use points (sit, queue, counter, bed, desk, shelf) on streamed floors, reusing the town hall's system | Each of the 18 kit A types: walk in, use three things |
| B2 Economy | Tills and price lists per facility type (doc 19 programs): a fee at the post office, medicine at the pharmacy, a fine at the court. Wages for staff; prices that move with the ledger | Spend and earn in 5 buildings; the ledger balances |
| B3 Time and state | Real opening hours from the programs. Shut means locked doors, dark windows and no staff. Night and monsoon states (wet, fewer walkers, umbrellas) | At 22:00 the clinic is shut and the police station open |
| B4 Life indoors | Staff rosters per type (they arrive, work and leave). Visitors are drawn from the street crowd by need (a walker with an errand goes in). The player's own sim runs | Each type has staff in hours and 1–6 visitors; walkers enter and leave |
| B5 Collision and stairs | Fix the failing stairs and physics tests, cars collide with walkers properly, and the hero can't clip into medians or parked cars | `stairs` and `physics` tests green |
| B6 Systems wiring | Wallet, bag, phone and errands connect: an errand sends you to a building, the till takes money, the bag gets the item | One errand loop end to end |

### Block C: read and feel (pillars 5, 13, 14, 15, 17)

| Step | What | Done when |
|---|---|---|
| C1 Civic face | A porch, name board, flag and colour per type, so a clinic reads apart from a bank. Entry rooms per type (a library's lobby is not a counter hall) | Read the type from 30 m in a blind test |
| C2 Signage | Street names, shop boards, direction boards at junctions, a bus stop sign | Every junction is signed |
| C3 Map and HUD | Full map and minimap drawn from the town plan. HUD safe areas for phone and iPad. Labels short | Phone and iPad shots with nothing cut off |
| C4 Room sound | Hand the site's rooms to `acousticSpace`; the sound list (doc `sound-list.md`) for streets, traffic, crowd, jungle and rooms | Walking street → lobby → room, the sound changes |
| C5 Meaning | Reasons to go: needs, errands and events (a queue at the post office at 10:00, a festival at the maidan) | Each type has at least one reason |
| C6 Edge cases | Closed means closed, the women's hostel's warden, a full lot, being blocked in traffic, night inside | Edge-case test list green |

## 5 · Measures (how each score is proven)
- `tests/life-probe.mjs`: stills plus cars, people, parked, draw calls and frame ms at seven spots. It grows to the horizon spots in A3.
- `tests/walk-perf.mjs`: p50/p95 and hitches over a 20 s walk, with life on and off.
- `tests/kita-browser.mjs`: every facility type is walk-in, slices ≤ 4 ms p95.
- New: `tests/road-check.mjs` (A1, lanes and dividers per class), `tests/horizon-probe.mjs` (A3), `tests/errand.mjs` (B6).
- Scores go in `build-cache/review/pillars/town.json`, with evidence per pillar. The reviewer scores 3, 13, 14 and 16.

## 6 · Risks
| Risk | Guard |
|---|---|
| Density costs frames | Instanced far crowd; draw-call budget per zone in the probe |
| Horizon layer z-fights the far chunks | Shader cut by the chunk ring, not by distance |
| Jungle stays over budget | Profile before adding more; instancing |
| Scope grows into new features | New room kinds, nodes and panels go to the owner first (council chamber, traffic lights if new) |

## 7 · Owner decisions needed
1. Sign-off on this plan (sections 1–7).
2. Council chamber room kind (carried over from plan 20).
3. Era ranges per kit (carried over from plan 20).

## 8 · Order and branches
**A → B → C.** A first, because it is what the owner sees. Steps within a block run back to back (memory: keep going through plans).

Each block goes on its own branch off `world/integrate`:
- `world/pillars-a`
- `world/pillars-b`
- `world/pillars-c`

## 9 · Done when
All 17 pillars are at 2 or more and the average is at least 2.5, measured, with one proof sheet per block. Every zone is at 16.7 ms on low tier.

## 10 · Out of scope
- New game modes.
- Guns.
- Interiors past kit A, until the kits after it get their cards.

## 11 · Carried open items
- Uncommitted: jungle thickets and far undergrowth in `site/src/open/nature.js`. Kept for A4; the jungle measured 32 ms with them.
- Remaining hitches from the old chunk-build step (`townblocks`, up to 104 ms): split it in A2.
- The `grow` step in pedestrians builds a person in one step of up to 76 ms the first time: split the face step.

## 12 · Status (2026-12-07)
Every step is checked in node only. No browser run has been done (the laptop hangs; each one waits for the owner's OK).

| Block | Branch | Tip | State |
|---|---|---|---|
| A | `world/pillars-a` | `87ab86e` | A1–A5 done (road-check, density-check, horizon-probe, jungle-check, pad-check). A6 look review waits for a browser |
| B | `world/pillars-b` | `073c388` | B1–B6 done (kita-use, kita-till, kita-hours, kita-people, solid-walk, errand). B5's stairs and physics suites wait for a browser |
| C | `world/pillars-c` | `7cf07c2` | C1–C6 done (civic-face, street-signs, town-map, room-sound, reasons, edge-cases) |

**Branch shape.** pillars-c is built on pillars-b. pillars-a was merged into pillars-c on 2026-12-07, with the owner's OK. The conflicts were in `open/main.js`, `open/towngen.js` and `open/townlife.js`, and both sides were kept. Parking facilities now get the C6 lot instead of A5's pad cars. A red light is marked `stop` and never makes a car honk or pass.

**C6 edge cases** (`tests/edge-cases.mjs`, all green):
- **Full lot.** Every parking facility is 4 lots × 4 pieces facing the road, with 64 bays per lot and one booth. Cars come from the hour's fill: 256 at 18:30 and 48 at 10:00, none sharing a bay. A full lot refuses a car and lets a scooter in.
- **Hostel warden.** 7 inner doors at the women's hostel are shut with a warden point. A visitor reaches only the office. The street door stays open.
- **Blocked in traffic.** A car held by him honks at 4 s and passes round him at 6 s. It is stuck at most 6.8 s, never drives through him, and the minimum gap is about 1.5 m. Tested on foot and on a scooter.
- **Closed means closed.** 0 of 50 errand ways lead to a shut place. Rushes are dropped outside open spans. The library's after-school rush had fallen on its closed day; that is fixed in `hours.js`.
- **Night inside.** He hears the closing line once, then the watchman's let-out line. The doorway stays free while he is inside, the watch lamp is on, and the lock shuts after he leaves.

**Scores** are in `build-cache/review/pillars/town.json`, honest and node only. The sum is 32, the average **1.88**, so the gate fails. These are below 2:
- pillar 3 (Look), waiting for the A6 review;
- pillar 11 (Collision), waiting for the stairs and physics suites;
- pillar 16 (References), waiting for the reviewer pass.

To reach 2.5, the browser runs have to happen, and then about ten pillars must go from 2 to 3.

**Known debts:**
- Occupancy visitors don't collide, so they could pass through the warden doors.
- Floors above ground have no rooms, so the warden is on floor 0 only.
- Lot cars are fixed when a chunk is first planned, while `mayPark` reads the live hour.
- Sign boards have one canvas each.

## 13 · Next steps
1. With the owner's OK, merge pillars-a into pillars-c, resolve the three files, and rerun every node gate.
2. With the owner's OK, the browser runs: A6 look, physics and stairs, kita-browser, phone and iPad shots, the room-sound listen.
3. Rescore from those runs, then raise the pillars still at 2.
4. With the owner's OK, merge into `world/integrate`.
