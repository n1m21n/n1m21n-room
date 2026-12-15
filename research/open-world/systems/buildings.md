# Buildings (facilities): system card                     kind: system (34-direction.md section 0)

One line: every place on the town plan stands as what it is, from the street and from inside, furnished for the people
whose work and visits it holds.

Owner 2026-12-10, after the facility tour: "They look so bad. They don't have interiors. Their exteriors are not even
properly built ... Nothing has been done until now." Goal item 2: every building designed, exteriors and interiors,
proved by before and after shots of each.

Files: `world/kits/public.js` (PUBLIC programs: rooms, cells, furnishing), `world/kits/buildings.js` (shell, floors,
height), `world/layout.js` (the room planner: reach, approach), `world/kits/rooms_*.js` (one planner per room kind),
`world/civicface.js` (the street face: name board, band, porch, mark), `open/towngen.js` (which plan points get a
building). Proof: `tests/play/tour.mjs` (one of each type, outside and in), `tests/civic-face.mjs` (blind test).

## What was there (tour 2026-12-10, 45 shots, build-cache/review/play/tour/)
- 29 facility types photographed; 9 had an inside: council, district office, court, police station, primary and
  secondary school, ITI, office block, telephone exchange. All one template (counter, rails, stairs sign).
- The college opened onto a black void with a green floor.
- Everything else was a generic block or a shed on a pad: railway station, bus stand and depot, fire station, both
  markets, industrial estate, cemetery, cremation ground, water works, sewage plant, substation, tram depot, jetty.
- The stadium was a flat green rectangle. The cinema's plot was ordinary flats. Play facilities were skipped outright.
- Why: kit A (walk-in public buildings) had programs for 28 office-like types only; every other type fell to the
  generic shell. Where a program existed, cells were cut to one generic size, so big rooms (a hall, a pool) never fit
  and fell back to a store.

## Built r1
- 28 new programs, each its own rooms from what the place is for (who works there in occupancy.js, what is used
  there in events.js): cinema (auditorium, café, office), community hall (halls, big kitchen), sports complex (pool,
  sports hall, gym, changing), stadium (two floors: pavilion, changing rooms, gym), playing field (pavilion), common
  (bandstand), botanical garden (glasshouses), fire station (garage bays, dormitory, mess, control room), railway
  station (platform, booking hall, waiting rooms), bus stand and interstate bus stand (platforms, kiosks), bus and tram
  depots (garage bays, workshop), goods yard (sheds, weighbridge), jetty and boatyard, industrial estate (machine halls,
  workshops), wholesale market (auction floors, cold rooms), slaughterhouse and laundry yard (washing pens), fish
  landing, recycling yard, water works and sewage plant (plant rooms, sample lab), substation, petrol pump, cremation
  ground (pyre shelters), cemetery (chapel), hill shrine (prayer hall, sanctum).
- Height comes from the program (H): a cinema 7.2 m, a sports hall 7.8 m, a station 5 m; offices stay 3.4 m.
- Cells from the program: each named room gets a cell of its own size range, the biggest first, in whichever band's
  depth fits it; big rooms (an auditorium, a pool) take their width before anything else. Only what is left is split.
- A room that needs a blank wall (a screen, a stage, a sanctum) is tried again with that wall's windows closed.
- Reach by body: an item is reachable when a cell within the walker's own radius is (layout.js allReachable). This
  replaced the kits' 0.15 m approach offsets, which a 0.3 m walker could never stand on.
- An entry cell whose own room will not take its doors becomes a lobby (waiting, counter hall) before a store.
- Each new type has its own street face (civicface.js): who built it and when, name, band colour, porch, mark.
  civic-face.mjs: 56 types, each signed, each door clear, no two alike.
- Play facilities are no longer skipped when they have a program.

## Built r2 (2026-12-11)
- Interiors no longer vanish as you walk in. A kit A building is owned by the map tile its footprint stands on, not the tile
  of its plan centre. A campus pushes its building to the road, up to 75 m from the centre; standing at the door, the
  centre's tile dropped to far detail and took the inside with it (seen on the college: live at the door, gone 6 m in).
- Buildings sized from their own rooms. publicSize works out the depth the deepest big room needs and the width the rooms
  need laid side by side over the floors, and grows the building to that, bounded by the lot. Rooms that found no cell
  before (fish landing auction floor, substation machine hall, cemetery hall, common bandstand) now fit.

## Built r3 (2026-12-11)
- Every room reachable from the street door (tests/play/rooms-walk.mjs); every one of the 57 types has a counter.
- Every plot has its own ground, walk and drive; compound walls painted by the place; parking, tot lot and water tanks
  fitted out.
- The parking lot is baked: its finishing had made it 700 draw calls. Measured against the code before r3, laptop door,
  room, street and drive frames are level or better.

## Found and built 2026-12-12 (cloud session; node and local headless Chrome, software GL)
- Game room (entertainment -> founding): the shop kit has a `game room` front and inside; 57 founded in the run; each one on a
  kit building has a door, a fitted inside, a keeper spot and a clear walk from the street (tests/founded-inside.mjs, run
  with `ONLY="game room"`). 7 had no walk to the counter until the tables kept clear of the counter strip and a front lane.
  5 of the 57 stand on plain blocks with no front (open; same as any founded shop).
- Sound: `tests/room-sound.mjs` failed on 8 open-fronted room kinds with no bed (pavilion, kiosk, bandstand, platform,
  weighbridge, stall, washing pens, pyre shelter). They now have beds that keep the street in (roomtone.js, places.json);
  the test passes. The beds are existing ones reused; no new audio was recorded.
- Life: `tests/reasons.mjs` failed for 32 types (the Buildings r1 ones: stations, works, schools, shops of trade, rites): no
  errand and, for 27, no dated event in open hours. Now every type has an errand (errands.js, each a till line in till.js,
  `tests/errand.mjs` passes: 46 of 57 errands served in the walk, books balance) and a dated reason to go (events.js RUSH,
  inside its open hours). `tests/reasons.mjs` passes; `tests/hours.mjs` 1084 of 1084. Seen in node only, not in play.
- Performance, cloud run 48896523528 (profile, one runner): street 16.1 ms busy per frame, driving 15.1, standing 12.9,
  445 draw calls with the cull on (the earlier run read 1174: not yet explained). The owner's laptop numbers (street 26.5 ms)
  are older and higher. Phones not measured.
- Start-up: 57 founded game rooms made the page load slower (council rates scanned every lot per call); fixed, then the
  profile job loaded again.

## Why the town has them
The town is a spiral that grew from its old core as people could pay for it (15-spiral-town-plan.md section 1), so
every building is an answer to a need somebody had: a clinic because people fell ill, a police station because crime
rose, a sewer because open drains made them ill. A building is the town spending its own money, materials and labour
on one of its troubles, and keeping it open is a choice made again every year. That is why a counter says who runs the
place and what goes with it if it shuts: the work of the people inside, and a longer walk for everyone else. Walking
inward you read the troubles the town met first; walking outward, the ones it is meeting now.

## References
| For | Source says | Ours |
|---|---|---|
| door width | "Door openings shall provide a clear width of 32 inches (815 mm) minimum" ([Access Board ch. 4](https://www.access-board.gov/ada/chapter/ch04/)) | public doors 1.0 and 1.2 m (public.js) |
| counter height | "36 inches (915 mm) high maximum above the finish floor" ([Access Board ch. 9](https://www.access-board.gov/ada/chapter/ch09/)) | counter_grille 0.9 m (was 1.02) |
| aisles between book stacks | "minimum clear aisle width of 42 in (1065 mm) preferred where possible" ([library checklist](https://corada.com/documents/ufas/chapter-8)) | 1.0 m or more: over the 915 mm minimum, under the preferred |
| use of a front hall | "the entrance to the facility and gathering/waiting space for the visiting public" ([UFC 4-730-10](https://buildingcriteria2.tpub.com/ufc_4_730_10/ufc_4_730_100055.htm)) | the street door opens into a counter hall or waiting room with benches |
| layout round the front hall | "The lobby should be adjacent to the administrative component of the facility" ([UFC 4-730-10](https://buildingcriteria2.tpub.com/ufc_4_730_10/ufc_4_730_100055.htm)) | offices open off the same hall |
| a classroom | "primary and secondary teaching walls, a teacher's station" ([CPS classroom standard](https://www.cps.edu/sites/design-and-construction/new-construction-guidelines/elementary-schools/core-classroom-teaching-stations/pre-k-8-classroom/)) | a board wall, the teacher's table before it, charts on the others |
| how a built world should feel | "a real consistency of quality, rather than pockets of excellence" ([GTA V art director](https://mcvuk.com/?p=80936)) | not met: large rooms still sparse |

Quoted from search results on 2026-12-11. Still missing: sources for most other kinds of room, and our shots set beside
the reference.

## Pillars (0-3), rescored 2026-12-11 from play runs

| Pillar | r2 | now | evidence |
|---|---|---|---|
| Dimensions | 2 | 2 | rooms and heights come from each program; doors and counters checked against a cited standard |
| Location | 2 | 2 | on its plan point and road |
| Look | 1 | 2 | 2026-12-13 evening tour-pick (police station, district office, fire station, library, post office, school; exchange, water works): machine halls full, counters staffed and clerks seated, public fronts dressed by their era (hoods, fins or floor bands, no flat balconies), a banded stair cabin with a tank over the stair. Still 1: from the street most fronts still read as one long box; the cabin and entry bay are small from 30 m; 2026-12-15 tour-pick run 49538356254 (district office, fire station, library, police station, post office, primary school; 6 fronts, 54 rooms): fifties fronts read as two end bays and an entrance under a framed grille with the sunshade; every office has desks for its floor (about 7 m2 a desk), walls plain in the offices; records, stacks, mess, armoury, classrooms furnished for their use. 2026-12-15: flat roofs now tar or tile with patches and washing lines on homes; the armoury has a workbench, key board and almirah; 61 public rooms that fell to a filler (every consult room in a hospital or clinic, every library reading room, courtrooms, prayer halls, plant rooms) now plan as what the building asked for (81 of 1829 rooms wrong, now 20). Tour-pick run 49549412443 (9 fronts from the street): roofs seen dressed (tar, tanks, the stair cabin), eras read, names over the doors; two street views (library, school) half hidden by a neighbour's wall. Left for 3: no side-by-side with a reference |
| Interaction | 1 | 2 | 57 of 57 types sell and serve at a counter (kita-till, kita-use), counters.mjs 4/4 in play |
| Sound | 1 | 2 | 64 room beds, every sound file present; per-use foley and crowd murmur (roomtone.js); not judged by ear |
| Society | 1 | 2 | staff, prices, day jobs; every counter card says who runs the place, the jobs there and how far the next one is if it shuts (standing.mjs, 61 kinds); cultural role thin; not yet seen in play |
| Seeds | 2 | 2 | wall colour, paper, panelling and objects seeded per room |
| Time | 2 | 2 | opening hours and the watchman; open places lit at night, shut ones dim (tour --hour=21) |
| Life | 2 | 2 | people at work in most rooms; staff at a post work it (hands at the work, lean in, look up), clerks sit on their stools at the windows, people start when he runs past (tour-pick 2026-12-13 evening) |
| Systems | 1 | 2 | counters feed money; a grocer's shelf runs down as he buys; posts give people work; colleagues at one building are tied and can court (949 ties in the test town, graph.js); supply to other counters not modelled |
| Collision | 1 | 2 | rooms-walk 0 shut off; overlap 40 streets 0; play-collide 12/0; vehicles-solid 7/0. pad-check passes (the open gate leaf no longer stands in the building or off the plot) |
| Performance | 1 | 1 | 2026-12-13 evening GitHub Mac run 49111823737: street 29 fps, drive 27, standing 27.6 (busy about 25 ms); no build step over 15 ms on the walk, the 15-37 ms merge spikes left are garbage collections; still under 30, no tablet measure yet |
| Readability | 2 | 2 | every built front has its name, porch and mark; trees hide three signs |
| Meaning | 1 | 2 | why the town has them (above); in the game each counter card says what goes if the place shuts |
| Edge cases | 1 | 3 | edge-cases.mjs: full lot, warden's door, car blocked by him, shut hours, shut with him inside, full line, taken seat, empty purse, missing paper, leaving the line; 2026-12-15 mid-sale: a price moved by the year's wages while the card is open is refused with words, rain moves no price, and the purse, bag and a grocer's slate are in the save as each sale ends (a wage and a slate paid back were lost or paid twice before). Vehicle case (E on a scooter gets off first, no card): counters.mjs 5/5 on GitHub run 49549412443 (2026-12-15) |
| References | 0 | 2 | size, layout, use and one game quote above; many room kinds unsourced, no side-by-side |
| UI/UX | 1 | 2 | keys on a laptop; on phone and iPad sizes the counter card, reading card and door prompt have 44 px+ buttons, no key hints, on screen (touch-cards.mjs 6/6); not tried on a real device |
| **Average** | 1.29 | **2.00** | fails: needs every pillar 2+ and 2.5 average |
