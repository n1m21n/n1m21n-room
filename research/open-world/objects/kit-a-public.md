# Kit A, public building                      kind: building kit (shell + floors from room kinds), 18 types, 30 on seed 1

Doc 19 section 8 (kit A rows) and the 2026-12-07 pillar audit (step 1 of the fix order: every facility walk-in).
Owner yes: 2026-12-07 ("yes, let's start doing this").

Code: `site/src/world/kits/public.js` (programs + floor planner), `buildings.js` kind `public` (shell, core, hollow
shell, `floorInsideSteps`, `streetDoors`), `open/towngen.js` (one building per facility, an interiors site per floor).
Test: `site/tests/kita-browser.mjs`. Off switch for A/B: `?kita=0`.

## 1 · Dimensions
- Floor to floor 3.7 m (rooms 3.4 m + 0.3 m slab). Doors 2.1 m; the street door 1.8 × 2.4 m. Corridor 1.8 m.
- Footprint from the plot: up to 34 × 20 m of rooms, plus the stair core (2.6–3.0 m) and skin. Small types cap lower
  (outpost 13 × 11, dispensary and vet 17 × 12, post office 20 × 13, utility office 22 × 13, library 28 × 18).
- Each room kind keeps its pack's size range; a cell it does not fit takes the type's filler.

## 2 · Location
- One building per facility, at the facility's centre, its front turned to the nearest road, set 3 m back from the
  plot's road edge. Built by the chunk holding the facility's centre (a curved facility's strips do not each get one).

## 3 · Look
- The homes' brutalist shell (owner pick 2026-12-04), flat roof, windows cut from the rooms' real windows. Inside:
  the P1–P8 government look (distemper over an oil-paint dado), plan 20 detail on every room.
- Owed: a civic face (porch, name board, flag), so a clinic reads apart from a bank (pillar 13, step 7).

## 4 · Interaction
- Every room has a door on the corridor; the entry room has the street door and the stair core's door.
- Owed (step 2): use points per room kind, registered with the use system on the streamed floors.

## 5 · Sound
- Every room is a room kind with a space in `spaces.js`, so the room bus can name it. Owed (step 5): the site's
  rooms handed to `acousticSpace`.

## 6 · Society
- Programs carry hours and uses from doc 19. Owed (step 3): tills and price lists per type.

## 7 · Seeds
- Facility id `fac:<type>:<x>,<z>` seeds the building. One layout per building (all floors), each floor furnished
  with its own seed. Same seed, same building.

## 8 · Time and state
- Hours are in the program. Owed: shut, night and monsoon states (the town hall's `registerHours`).

## 9 · Life
- Owed (step 4): staff rosters and visitors in the rooms.

## 10 · Systems
- Owed: signage and the map (step 7).

## 11 · Collision
- The shell and each streamed floor are baked; baked boxes are the collision (interiors.js). Stairs: the core's flights.

## 12 · Performance
- Shell: one bake per building (1–14 ms to build). Inside: streamed per floor within 30 m of a door, freed at 60 m, at
  most 3 live (interiors.js). Detail stays three draw calls a room.
- Stepped all the way down: the floor plan yields between rooms (`planPublicFloorSteps`, a floor is 10–35 ms), a room
  between walls, openings and items (`buildRoomSteps`), and a big room's detail asks for a slice of its own (`'slice'`).
- Measured (tests/kita-browser.mjs, 5 types, low tier, 2026-12-07): slice p95 1.5–3.1 ms, frame 16.5 ms inside.
- Open: a few single slices still run 4–11 ms on first-time work (a new wall finish, a token board face, the shared
  bake merges). The test gates p95, logs the max.

## 13–17
- Readability, meaning, edge cases (closed means closed, the women's hostel's warden), references and UI: owed, in
  steps 2–8 of the fix order.

## Programs (rooms per type; doc 19 section 8)
| Type | Floors | Entry | Rooms |
|---|---|---|---|
| library | 2 | counter hall | stacks ×3, reading room ×2, records, cabin, toilet |
| municipal council | 2 | counter hall | office ×3, cabin ×2, records, toilet (council chamber: new kind, owner's call) |
| post office | 1 | counter hall | office (sorting), store (parcels), cabin, toilet |
| taluka office | 2 | counter hall | office ×3, records, cabin, toilet |
| utility offices | 1 | counter hall | office, store, toilet |
| office block | 4 | waiting (lobby) | office ×10, cabin ×3, toilet ×4 |
| telephone exchange | 2 | counter hall | machine hall, control room, plant room, office, toilet |
| dispensary | 1 | waiting | consult, pharmacy, store, toilet |
| health centre | 2 | counter hall | ward, consult ×3, pharmacy, sample lab, records, toilet |
| nursing home | 2 | waiting | ward ×2, theatre, big kitchen, consult ×2, pharmacy, toilet |
| hospital | 3 | counter hall | ward ×4, mess, theatre ×2, big kitchen, consult ×6, pharmacy, lab, records, store, toilet ×3 |
| vet clinic | 1 | waiting | ward (kennels), consult, pharmacy, toilet |
| police outpost | 1 | office | lockup, store, toilet |
| police station | 2 | counter hall | dormitory, mess, office, records, lockup ×2, cabin, armoury, toilet |
| court and sub-jail | 2 | counter hall | courtroom ×2, mess, office, records, judge's chamber, lockup ×4, guard room, toilet ×2 |
| old age home | 2 | waiting | dormitory ×2, mess, big kitchen, office, toilet ×2 |
| orphanage | 2 | office | dormitory ×2, classroom, mess, big kitchen, toilet ×2 |
| women's hostel | 3 | office (warden) | dormitory ×3, mess, big kitchen, waiting (common room), toilet ×3 |

Known misses (first build): every entry room is the same counter hall (token board, rails), so a library's lobby
reads as a bank's (pillar 14, step 8); the control room and plant room fall back to offices in the exchange's cells; the post
office's toilet cell is too small for the toilet kit. Ward of 6 beds in a 34 × 20 m health centre is the big front cell.
