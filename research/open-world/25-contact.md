# Plan 25 · Contact: every thing that can touch every other thing

Owner, 2026-12-08: "What about crashes and collisions? Different types of vehicles crashing into different types of
things like people, road, walls, buildings ... What if two people collide? ... you have to put it all together in one mind."

This plan is part of the Vehicles and Bodies department (plan 24). It replaces plan 24 V4's "crash push and dent" line
with one system for all contact.

## 1 · Today (audit, 2026-12-08, branch `world/p23-a`)

| Pair | Today |
|---|---|
| He walks into a wall or prop | He stops and slides (sub-stepped, `collide` + `bodyPush`). Fine. |
| He walks into a person | **Passes through.** Street walkers don't know where he is. |
| Person into person | The walker waits, then turns back after 1.5 s. Nobody is ever touched. |
| He walks into a car | Parked cars are solid. Moving traffic isn't, but it brakes for him. |
| His car into a wall | Head-on over 3 m/s: a 'bump' sound and a bounce (v × -0.25). Otherwise he slides. No damage. |
| His car into traffic | **Drives through it.** Traffic holds, honks and goes round. |
| His car into a person | **Drives through them.** Nobody reacts. |
| His car into a pole, bin or tree | Same as a wall if the prop is solid. Nothing moves or breaks. |
| His car on a kerb or slope | Rolls over kerbs (under 0.28 m). No pitch or roll on slopes. |
| Traffic into traffic | Same lane: a gap is kept. Other lanes: only checked at junctions. |
| His bike or scooter in a crash | No fall, no rider thrown. |
| He falls from a height | A landing clip above 1.1 m. No hurt. |
| Damage, shake, health, police | None. |

## 2 · One mind: the contact model

Every moving thing is a **body** with four facts:
- **kind**: person, two-wheeler, car, heavy (lorry, bus, tractor), train
- **mass**: person 70 kg, bike 150, car 1200, SUV 1900, lorry 9000
- **shape**: a capsule for people, a turned box for vehicles
- **velocity**

Every still thing is a **solid** with a **give**:
- **fixed**: walls, buildings, trees, the ground. Nothing moves, the mover takes it all.
- **knock**: poles, bins, cones, signs, stalls, crates, bikes left parked. These fly, tip or fall, then settle.
- **soft**: hedges, cloth, sand piles. These slow the mover and spring back.

When two things touch, one resolver works out the **closing speed** along the contact normal and the **mass share**. That
gives one number per contact: **impulse energy**. The response is picked from a band by that energy, not from the pair:

| Band | Closing speed (car into a wall) | Person | Vehicle | Solid |
|---|---|---|---|---|
| brush | < 1 m/s | Shoulder bump: a step aside, a turn of the head, a word | Scrape sound, slows | none |
| bump | 1–4 m/s | Stagger 1–2 steps, arms out | Bounce, bumper nudge, a jolt of the camera | knock things tip |
| hit | 4–10 m/s | Knocked down, gets up after 2–4 s, angry or scared | Dent where it hit, a lamp out, a skid, a shake | knock things fly |
| crash | > 10 m/s | Thrown (ragdoll), lies, gets up slowly or stays | Crumple, smoke, glass gone, airbag, the engine stalls | fixed: sparks and debris |

The pair only changes three things:
1. The **mass share** decides who moves. A person and a lorry: the person takes 99 %. Two cars: by mass.
2. The **give** decides whether a solid moves (fixed, knock or soft).
3. The **reaction** of people who see it. Witnesses look, shout, run or come to help, and the driver gets out and argues.
   This feeds town life (plan 24 M3).

Two people are the same resolver with person masses: a brush at a walk, a bump at a run, a shove when he means it.

People give, so two people use their own band scale (`contact.js bandPeople`), on the same closing speed:

| Band | Two people | What the one knocked does |
|---|---|---|
| brush | < 3 m/s (he walks into someone) | looks at him, takes the push (about 15 cm), walks on |
| bump | 3–7 m/s (he runs into someone) | staggers 0.4–0.5 m, arms out, then walks on |
| hit | 7–12 m/s | goes down with the push, lies about 2.6 s, gets up |
| crash | > 12 m/s | down, lies about 5 s, gets up (C3 cars bring these) |

Bodies: him a 0.3 m capsule, a walker 0.25 m. Walkers see him on the walk and step round him as they do an oncoming
walker, and keep 0.5 m from each other.

## 3 · Blocks (gate first, as in plans 23 and 24)

| Block | Work | Gate |
|---|---|---|
| C1 Solid traffic | His car, traffic cars and parked cars are bodies to each other: no driving through, an impulse by mass, the bands' sounds and camera jolt. Traffic cars that get hit stop, honk and the driver gets out. | new `play/contact.mjs`: his car into a traffic car at 5 / 12 / 20 m/s from the front, side and back: 0 frames overlapping, speeds after contact within 15 % of a 1-D impulse with restitution 0.2 |
| C2 People | He and every walker are capsules to each other: brush, bump, stagger, knock down and get up, with the clips on the rig. Walkers see him (street, not only the gali). | `contact.mjs`: he runs into a walker at a walk and at a run; two walkers head-on; 0 overlap, the right band each time |
| C3 Car into person | The car-into-person path: the person takes the band (stagger, knocked down, thrown), the car slows by mass. Thrown is a short ragdoll on the rig's bones. A crowd reaction. | `contact.mjs`: 3 speeds, the person never inside the car, gets up or lies by band |
| C4 Knock props | Poles, bins, cones, stall crates, parked bikes: tip and fly, then settle, and come back at the next chunk load. | `contact.mjs`: his car through a row of each, every one moves and settles, none ends inside a wall |
| C5 Damage | Dents (vertex push on the body where it hit, kept while the car lives), a lamp out, a cracked windscreen, smoke at crash, stall. | stills before and after, and the shape change measured at the contact point |
| C6 Two-wheelers and falls | A bike in a hit or crash drops: the rider is thrown (same ragdoll), the bike slides. Falls from height: land, roll, stumble or collapse by height (plan 24 M2). | `contact.mjs` and `falls.mjs` |
| C7 Ground | Car pitch and roll on slopes and kerbs, suspension squat and dive (plan 24 V4 feel rides on this). | `drive-feel.mjs` |

Order: C1, C2, C3, C4, C5, C6, C7. C1 first: the car going through traffic is the loudest miss.

Done: C1 (2ef03b4), C2 (people: him and every walker, `play/contact.mjs` person checks, 61/0 five runs in a row).
Still open in C2: the crowd reaction (witnesses look, a word) rides on M3; stills of a stagger at street level.

Done: C3 (his car into a person). The car is a turned box to every walker and to a lying body (two capsules: hips and
torso). At 2 m/s a bump and a stagger, at 6 m/s a hit (down, up by 4.2 s), at 12 m/s a crash (thrown, lies about 5 s).
The person takes the impulse by mass (70 kg against the car's kerb weight), and the car loses what the impulse says.
A hit or crash throws them half again to the side they were struck on, so a driver who keeps going doesn't push them
along. Pinned against a wall, a shutter or a pole, they are not pushed in: the car stops against them and they drop off
its side. A thrown body falls clear of world solids (a parked scooter, a pole): back or to a side if the push has no room.
Witnesses within 15 m turn to look. Gate: `play/contact.mjs` car>person at 2, 6 and 12 m/s: 0 overlap frames, band,
person and car speeds within 15 % of the impulse, down, lying clear of solids, up again, ends clear of solids.
Still open in C3: a real ragdoll (today a fall clip on the rig), the driver's crowd reaction (M3).

Done: C4 (knock props, `src/open/knock.js`). The town's kerb bins and its parked two-wheelers (bicycle, scooter,
motorbike) go over when his car or ride meets them at 1 m/s or more; slower, they stand and the car stops against them.
A bin (15 kg) tips in the push at a bump and flies at a hit; a two-wheeler (120 kg) drops on the side it was pushed and
slides. The impulse is by mass, so a car hardly slows for a bin and loses about 10 % for a bike. They slide with
friction, bounce off walls (never back into the car), settle, and are solid again where they lie. A knocked one meets
the car again if he drives on into it; pinned against a wall it stops the car. One sliding into a standing one knocks
it too, by mass (a row of parked bikes goes over in turn). The standing ones are one bake per chunk (rebuilt when one
goes over); everything comes back where it stood at the next chunk load, a chunk dropped at lower detail included.

How it touches (owner, 2026-12-08: the bike lay half inside the road). Nothing about its height is guessed. The body
is its own mesh: about 1500 of its vertices, and 6 cm cells of them as balls that hold every vertex. On the ground,
under each 10 cm patch of its footprint, its lowest vertex as it is turned now sits on the highest floor in that patch,
so a kerb's edge holds it up. Against everything else (walls, kerb sides, step tops, a car it tips onto) every cell
leaves every box the shortest way in 3D, the deepest first, four times over.

Gate: `play/contact.mjs` car>bin and car>two at 3 and 8 m/s: band, car speed within 15 % of the impulse, 0 frames
inside the car, moved, settled, **above-ground** (every vertex, every third frame while it moves: no deeper than 3 cm
under the road or inside any box) and **rests** (the same at rest, and its lowest point no more than 5 cm above the
floor), clear of solids, and back after a reload. The run in is picked with the street loaded, with room past it and
on the side a bike falls to, and a run where a wall, a walker pinned against the car or another prop takes part is
tried again elsewhere. 34/0 five runs in a row. Stills `car-bin-8.png`, `car-two-8.png` and low side views
`car-bin-8-side.png`, `car-two-8-side.png`.
Still open in C4: poles, signs, stall crates and cones (lamps are fixed today); him on foot kicking a bin over;
a knocked bike stood up again to ride.

Done: C5 (damage, `src/open/damage.js`). A car that is hit keeps the hit. The body's own vertices are pushed in where it
was struck: the point is the body vertex nearest the blow, the depth grows with the closing speed (2 cm a m/s past
1 m/s, 40 cm at most) and the reach with it (28 to 85 cm), falling off smoothly and crumpled a little (the same at every
copy of a vertex, so no seams open). The closing speed is what the car met: a wall takes it all, a car by the two masses,
a person under half, a bike 60 %, a bin a quarter. A front or back hit that goes 5 cm deep puts that lamp out (both,
square on at 12 cm); a front hit at 9 m/s, or a person at 10, cracks the windscreen; at 10 m/s, or once the body is
crushed enough, it smokes (grey, black at a crash), and his car stalls for 2.5 s. Wheels, cabin, the door, the glass
and the driver are never dented. Traffic cars copy their shared mesh before the first dent and free it when they go.
One blow is one dent (250 ms per car), and a dent costs 2 to 7 ms.

Gate: `play/damage.mjs`, his car into a wall at 1, 3, 6, 11 and 16 m/s and at 40 degrees: none under 1 m/s, the depth
by the closing speed, measured on every body vertex in the car's frame: moved only near the blow, no seam, the deepest
where it struck, lamps, glass, smoke, stall at 11 and 16 and not at 6, and every dent kept after driving on. 52/0.
`contact.mjs` car>car: both cars dented at 4 m/s and over. 125/0 three runs in a row (a knocked bike now gives the car
one impulse a step: its second circle used to strike it again in the same step). Stills `before-11.png`,
`after-11.png`, `after-11-smoke.png` in `play/damage`.
Still open in C5: a repair (the garage, or a new car), dents on two-wheelers (C6), doors and a bonnet that come loose.

Done: C6 (two-wheelers and falls, `src/open/thrown.js`). A scooter, bicycle or motorbike that hits a wall or is hit
throws its rider: the same body as a knocked person, fly, slide, lie, get up. The bike drops on its side, slides and
bakes into the solids once it stops. A soft bump (scooter at 3 m/s) keeps him on. While he flies and lies, every frame
the body is put clear of what is round it: bones pushed out of boxes (sideways, down only while rising), then the
skinned vertices that are inside anything, then the whole body lifted so its lowest vertex sits on the floor under it.
Town riders hit by a car go the same way. Falls from a height: under 1.1 m nothing, to 2.5 m the landing crouch, past
2.5 m he goes down, lies a moment and gets up.

Gate: `play/falls.mjs`. A: walls at scooter 3 and 7, bicycle 6, motorbike 13 m/s: thrown or not by the speed, every
phase, no vertex under the floor (measured on every skinned vertex), lying within 6 cm of it, no bone in a wall,
walks off after, the bike down and resting. B: drops of 1.5, 3 and 6 m. C: a sedan at 9 m/s into a town rider.
45/0 and 18/0 two full runs in a row. A bone in the rider's own fallen bike is allowed (its bake is a coarse hull).
Still `motorbike-13-lying.png` in `play/falls`.
`ride-walls.mjs` now expects a two-wheeler at full speed to throw him (the bike still must not go through), 10/0;
contact 125/0, damage 52/0, use-verbs 76/0, climb 22/0, seats 128/0, riders 5/0, traffic-view 6/0, life-solids 4/0.
stairs 61/1: `flight-steep:walk:feet` fails the same on the C5 code (not C6).
Still open in C6: dents on two-wheelers; part C skips town riders with no clear 9 m run to their side (a warn).

Done: C7 (ground, `src/open/ground.js`). A ride stands on its wheels. Each wheel's contact follows the floor under it
(the ground, or a pavement's, kerb's or ramp's top no more than 28 cm over the wheel: the same rule the ride's walls
use) on a stiff spring, so a kerb is a bump of about a tenth of a second. The frame takes the plane through the
contacts: pitch on a slope or across a kerb, roll with one side up. A car's body then pitches and rolls on soft springs
(about 1.4 Hz, a little under critical) from what it feels: 0.35 degrees of nose-down a m/s² of braking, up under the
throttle, to the outside in a corner, 2.6 and 2.9 degrees at most. Last, each wheel is put back on its own floor (12 cm
of travel), so the body moves and the tyres stay put. Two-wheelers take the ground pitch; their roll stays the lean.
Before this a car or bike driven onto a pavement sat at road height, 15 cm into it: in the spiral town the ground is
flat and the pavements are boxes.

Gate: `play/drive-feel.mjs`, his sedan on a clear flat run near spawn, every wheel and body vertex read in the world:
level at rest with the wheels on the road (0.3 cm, the tyre's polygon), launch squat 1.2 degrees, brake dive 2.8 and a
0.2 degree rebound, level 2 s after, 3.3 degrees of roll to the outside at 13.5 m/s, the wheels within 0.3 cm through
all of it. Parked along a kerb (read from the box world): roll 5.45 degrees against the 5.47 the floors under the
wheels say; across it, nose up 3.22 against 3.22; every wheel within 0.2 cm of its own floor, the body clear. 2 µs a
pose step. Stills `brake-dive.png`, `corner-roll.png`, `kerb.png` in `play/drive-feel`.
Still open in C7: no sloped road in the spiral town to test pitch on (a warn; the plane is the same one the kerb tests);
traffic cars keep the old flat pose.

## 4 · Never
- No blood or gore. A knocked-down person gets up (in hit) or lies still and is helped up (in crash). Nobody dies on screen.
- Nothing ends inside anything else: every block's gate counts overlap frames and must read 0.
