# Plan 24 · Bodies and vehicles: move, sit, ride and drive like an AAA open world

Owner, 2026-12-07, during plan 23: "What about driving cars? Interior of cars? Diversity of cars in design and colour?
Entering and exiting a car? Sitting on a bench? Interacting with an NPC? Jumping, crawling, walking, kinds of running,
climbing stairs, jumping from a high point? Are there tall buildings? More vehicles: motorcycles, bicycles, cars, trucks,
trains? Where is the railway line, how does the train look?" ... "It is up to you who will do all of this."

This plan sits beside plan 23 (`23-score-lift.md`). Plan 23 lifts the scores from proof; this plan builds the body and
vehicle systems the scores for pillars 4 (Interaction), 9 (Life), 11 (Collision) and 1 (Dimensions) need at 3. The
owner's message counts as the yes for every new feature below.

## 1 · What exists today (audit, 2026-12-07, branch `world/p23-a`)

| Ask | Today | Gap to the reference (GTA V, RDR2, Watch Dogs, Spider-Man for traversal) |
|---|---|---|
| Car kinds | 8 body styles from one lofted builder (`kits/cars.js`): hatch, sedan, wagon, coupe, SUV, pickup, van, kei, plus taxi. Bicycle, scooter, motorbike (`kits/bikes.js`). | No trucks, buses, autos (3-wheelers), tempos, tractors, cycle rickshaws or trains to ride. Body variety comes from ranges, not designs: no grille, lamp or trim families. Paint is one colour from a short list, and roofs carry odd white dirt spots (plan 23 baseline). |
| Car interior | None. The hero is hidden when he drives (`mount()`: `hero.visible = live.ride !== 'car'`). | GTA: seats, dash, wheel, the driver seen through the glass, a first-person cockpit view. |
| Getting in and out | An instant cut: he appears in or beside the car. Exit picks a free side. | GTA: walk to the door, open it, duck in, sit, close the door; the reverse to get out; a door left open. |
| Driving | An arcade model with steering, speed and walls (the `ride-walls` gate: 0 through). | Weight transfer, body roll and pitch, suspension, skids, collisions that dent and push, gears and engine sound by rpm. |
| Bench and seats | Sit on benches and kit seats (`sitDown`, plan 11). | Approach and turn-to-sit clip, hands on the seat, idle shifts while seated, NPCs on the same benches. |
| NPCs | Shopkeepers at counters, queues, wardens. `wave` gives a greet. | Talk to anyone: a look-at, a line back by mood and role, a shove, follow, ask the way. |
| Moves | walk, run, crawl, swim, jump, land, climb and vault clips on one rig (plan 22 R2, the climb gate 22/22). | One run speed only: no jog, sprint, tired run or walk-with-bags. No stumble, slide or roll on a hard landing. No ragdoll. |
| Stairs | Stairs walk up (`stairs`), no dedicated foot placement. | Feet on every tread (IK), handrail hand, a different pace up than down. |
| High places | Towers of 8–14 floors exist on turn 4 of the spiral (6 % of lots); roofs aren't reachable; fall damage is only a landing clip. | Roof access by stairs, ladders and fire escapes; fall height decides land, roll, stumble or collapse; a water tank or ledge to jump from. |
| Railway | A painted line on the ground at plan y 485, a station and a goods yard beside it. | Real track (ballast, sleepers, rails), level crossings with gates, platforms, an EMU or passenger train and a goods train on timetables you can ride. |

## 2 · Principle: one seat, one rig, one vehicle builder
Every vehicle is the same three things, so every new kind is data, not code:
1. **A body** from a builder: lofted shells (cars), tubes (two-wheelers), boxes on a chassis (trucks, buses, autos, coaches).
2. **Seats**: a list of `{ at, face, pose, door, hands, feet }`. `pose` is one of the rig's seat poses (car seat, saddle,
   bench, auto rear bench, bus row, train berth, standing with a grab rail). `door` is the opening the body passes through
   and `hands` and `feet` are the IK targets (wheel, bars, grab rail, pedals, pegs, floor).
3. **A drive model**: mass, wheelbase, track, centre of mass, engine curve and gears. A train runs on a rail spline with no steering.

Getting in is then one clip for every kind: walk to the seat's door, open it (if there is one), move through, sit to the
pose and put the hands and feet on their targets. Getting out is the same clip backwards. NPCs use the same seats, so a bus
fills up, an auto carries three and a train has people at the windows.

## 3 · Vehicle list (the Indian town mix by share on the road)

| Class | Kinds | Seats | Notes |
|---|---|---|---|
| Two-wheelers | bicycle, ladies' cycle, scooter, commuter motorbike, cruiser, sports bike, moped with a crate | 1–2 (pillion side-saddle as well) | design families: tank, fairing, lamp shapes |
| Three-wheelers | auto rickshaw, goods auto, cycle rickshaw, e-rickshaw | driver + 3 rear | the town's most common hire |
| Cars | today's 8 styles, plus design families (grille, lamps, trims) and two-tone, faded and wrapped paint | 4–5 | interior: seats, dash, wheel and glass |
| Commercial | tempo, mini-truck, lorry (painted "Horn OK Please" style, original art only), tanker, tractor and trolley | 2–3 | slow, heavy and loud |
| Buses | city bus, school bus, interstate coach | 30–50, standing too | stop at the town's bus stops |
| Rail | suburban EMU (3–9 cars), passenger train with a diesel loco, goods train (containers and tank wagons) | rows, doors, standing | on track, on a timetable, at the station |

## 4 · Blocks (each with its play gate first, as in plan 23 §8)

| Block | Work | Gate |
|---|---|---|
| V1 Seats | The seat data on every vehicle and bench. Get-in and get-out clips through doors, with door hinges that open and close. The driver is seen through the glass. A car interior (seats, dash, wheel, mirrors) for each style at full LOD. A cockpit camera. | new `play/seats.mjs`: every kind, in and out, 0 cm through the body, hands on targets within 2 cm |
| V2 Car looks | Design families (front, rear, lamp sets), a real colour palette with metallic and faded paint, and dirt that reads as dust in the right places, not white spots. | `look-spots` + a car line-up sheet beside the references |
| V3 New kinds | Autos, cycle rickshaw, tempo, lorry, tanker, tractor, buses: built by the shared builders and riding the traffic graph. | `traffic-view`, `riders`, `ride-walls` for every new kind |
| V4 Driving feel | Weight transfer, roll and pitch, suspension, skids, gears, engine sound by rpm, crash push and dent. | new `play/drive-feel.mjs`: stop distance, turning circle, roll angle against real figures |
| V5 Rail | Real track (ballast, sleepers, rails), level crossings with gates and a wait queue, station platforms, an EMU, a passenger train and a goods train on a timetable. Board, ride, get off. | new `play/rail.mjs`: on time, crossings close before a train, 0 through |
| M1 Gaits | Walk, jog, run, sprint, tired run and walk with bags, blended by speed and stamina. Start, stop and turn-on-the-spot clips. | `play/gaits.mjs`: foot slide under 2 cm, speeds against real gait figures |
| M2 Stairs and falls | Foot IK on treads and a handrail hand. Fall height decides land, roll, stumble or collapse. Roof access by stair cores, ladders and fire escapes on towers. | `play/stairs.mjs` (also plan 23 A4), `play/falls.mjs` |
| M3 People | Talk to anyone: look-at, a reply by role and mood, ask the way, follow, shove. NPCs sit on benches and ride as passengers. | `play/npc-talk.mjs` |

## 5 · Order
1. Plan 23 Block 1 first: the look floor, and the stairs and physics suites in the browser (A4 overlaps M2).
2. Then V1 Seats: it unlocks interiors, enter/exit, passengers and NPC riders for everything after it.
3. Then M1 Gaits and M2 Stairs and falls (the body, every minute of play).
4. V2 and V3 (looks and kinds), then V5 Rail, then V4 Driving feel, then M3 People.
5. Plan 23 Blocks 2 and 3 run on in between, so the score keeps moving.

Each block: references first (GTA V or other open-world gameplay, viewed in the browser, nothing downloaded), then the
build, then the gate, then stills and short clips to the owner, who scores the look.
