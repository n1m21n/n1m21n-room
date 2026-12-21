# Collision: system card                                  kind: system (34-direction.md section 0)

One line: no two bodies share space and no body stands in a wall; when two meet, both feel it and show it.

Owner 2026-12-10: "people are running into each other ... going through each other's body, or through the wall.
Vehicles, people, animals ... the most important fundamental thing right now." Sub-system of Physics (physics.md):
Physics owns the impulse and the bands; Collision owns who may stand where.

Files: `world/bodyspace.js` (the one body space, new), `open/main.js` (holdApart: gathers every mover near him),
`world/pedestrians.js` (street walkers: own-street dodge and yield), `open/townlife.js` (cars: lane gaps, the
occupied rule; nudge), `world/occupancy.js` (people inside a building), `open/solids3d.js` (walls and solids),
`open/contact.js` (mass, bands). Census: `tests/play/overlap.mjs`.

## What was there (found 2026-12-10)
Each crowd avoided only its own kind, in its own frame:
- Street walkers saw walkers on their own street only, and stalls on it; at a corner two streets' walkers met through
  each other. Not dogs.
- Dogs parted from dogs and from him; not from people, not from walls (a dog walks a straight line to its spot).
- Cars kept gaps to cars (lanes and the occupied rule); a walker was an obstacle only on the road.
- Inside a building, people pushed softly off each other (a spring on the heading, then the step normalised): two
  could still stand in one place, and the one at a counter was walked into.
- A sideways push on a walker (nudge) was lost the next frame: the lane offset put him back.
- Contact reactions only for him (personContact, carPeople) and for knocks: walker into walker was a stop and a look.

## Built r1
- One body space (`bodyspace.js` part): every mover near him in one list each frame (walkers of every street, cars
  as boxes, dogs, him). A pair that overlaps is parted along the line between them, each by the other's share of
  their masses (contact.js MASS: a dog gives to a man, a man to a car); him and moving cars take none of it here
  (their own code). Two rounds so a push passed on settles.
- Walls: anything still inside a solid after parting is pushed out sideways (solids3d pushFlat, from a step over the
  ground to the head; a dog's to its back).
- Contact: a pair that has just met plays it once (the set of pairs in touch is kept frame to frame). The closing
  speed picks the band (people bands for two people, the vehicle bands for a car); the walker gets the band's
  reaction through the street's own bump: a brush is a glance and a sway off, a bump a stagger with arms out, a hit
  a fall.
- Walkers keep a sideways part (nudge now moves the lane offset too); the lane eases them back.
- Inside: after the steer, bodies on one floor still overlapping are parted (a busy one at a counter gives a quarter
  as much); a part that would put one into a shelf is undone.
- ?part=0 turns the pass off for A/B; world.bodiesNear, world.partStats, world.bodyFreeAt for tests.

## Built r2 (2026-12-11)
- Him inside: the indoor pass holds him as a fixed body, so people in a line or an aisle step round him.
- Step-out: anyone still inside a shelf, counter or wall after the steer and the part moves to the nearest spot a body
  fits (the same search a use point gets). Post office: 1 body-sample in a solid to 0.
- Street walkers are townspeople: the roads near him take their walkers from the people out walking now (day.js
  crowdAt), each on one road; the rest of a road's walk stays passers-by. Before, every town-road walker was nameless,
  so no brush could ever be between two who know each other.
- A face met counts: tieOf is joined by lod.js tieWith (the encounter ties of the town's own day, faded by time).
- Census counters (world.partStats): ss (walker with walker), named, known, knownHard.

## Built r3 (2026-12-11): real play, not only the census
- Street walkers go round parked cars (they walked through them before). Dogs too.
- Gates run with cars on the road (no household owns one in this town, so the gate hands some out): play-contact
  111 checks 0 fail 2 warn; play-damage 52 checks 0 fail; vehicles-solid 7 checks 0 fail; life-solids 4 checks 0
  fail; play-collide 12 checks 0 fail 1 warn (a pedestrian pair on 2 of 3420 frames).
- Market stalls: 52 of 52 probed are solid.
- Two of one household on the same errand walk side by side (pedestrians.js PAIR), the start of the Bonds lift for
  Society.
- A word in passing: the greeting no longer needs a touch (the sidestep keeps people from touching). Census r3:
  0 overlapping pairs, 0 in a solid, 26 meetings, 1 greeting.

## Channels
| with | channel | state |
|---|---|---|
| physics → collision | mass share (contact.js MASS, massOf), the bands | built r1 |
| animals → collision | dogs are bodies in the one space | built r1 |
| transport → collision | cars as boxes; a walker pushed off a car's box | built r1 |
| buildings → collision | solids (walls, shelves, stalls) push bodies out | built r1 |
| collision → money | a vehicle's hard hit on a street person: their household pays the repair | built: bodyspace.js knockBill via contact.js repairBill and purse.js spend (main.js contacts) |
| collision → room | the room's man's room to pass is his shoulder width | built: main.js makeNav(solids, shoulderR(false)) |
| collision → mind | a knock's fright (jolt.js) via the street bump | built (physics) |
| collision → society | a brush with someone known (kin, roof, work, or met in the town's day): a word, not a stumble | built r2 (0 seen: ties too thin) |
| collision → sound | every contact heard (band, material), a dog's yelp | built r2 |

## Pillars
| # | pillar | before | after | evidence |
|---|---|---|---|---|
| 1 | Dimensions | 2 | 2 | bodies from the body model (BODY.R shoulders), a dog's girth, cars' own length and width |
| 2 | Location | 1 | 2 | every mover near him in one list, across streets and corners; inside, per floor, him included |
| 3 | Look | 0 | 2 | a brush is a glance and a sway, a bump a stagger, a hit a fall (the street's own bump); inside, a line keeps its spacing (inside-post-office.png) |
| 4 | Interaction | 2 | 2 | him: personContact, carPeople, dog keep; inside, people step round him (r2: he is a fixed body in the indoor pass) |
| 5 | Sound | 0 | 2 | every contact heard: 224 of 224 (overlap run r2), band and material through audio.fx bump |
| 6 | Society | 0 | 2 | two who know each other and pass within 2.2 m stop for a word (26 meetings in the r3 census, 1 between two who know each other); a household out on one errand walks side by side (1 pair among 18 walkers at 18:00, 0.87 m apart) |
| 7 | Seeds | 2 | 2 | pure pass, no dice |
| 8 | Time/state | 1 | 2 | pairs in touch kept frame to frame: a meeting plays once, not every frame |
| 9 | Life | 1 | 2 | dogs part from people and walls; a dog yelps or huffs when knocked |
| 10 | Systems | 1 | 2 | physics (mass share), animals, transport (car boxes), buildings (solids), sound, society (ties, met faces from lod.js) |
| 11 | Collision | 1 | 3 | street: 8 overlapping pairs (part=0) to 0 over 168 samples, 0 in a solid; inside four buildings: 0 overlapping, 0 in a solid (post office 1 to 0 after the step-out rule) |
| 12 | Performance | 2 | 2 | a grid of 2 m cells, two rounds, bodies within sight only |
| 13 | Readability | 1 | 2 | no one stands in anyone; a knock reads as a knock |
| 14 | Meaning | 1 | 2 | a body is a body: the town feels solid |
| 15 | Edge cases | 1 | 2 | a part into a shelf is undone; anyone left in a solid steps out to the nearest free spot; ghosts only after 2 sim-min stuck |
| 16 | References | 1 | 2 | Helbing and Molnár social force (1995) for the steer, position-based parting by mass share (Müller et al. 2007); no outside numbers |
| 17 | UI/UX | 2 | 2 | nothing to read |
| | average | 1.18 | 2.06 | every pillar is 2 or more; the card does NOT pass yet: the average must reach 2.5 |
