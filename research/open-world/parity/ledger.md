# Open world: AAA+ parity ledger

Plan: `../11-game-parity-plan.md`. First written 2026-12-05 on `d91dc33`.

Each row is one thing a player expects. A rule is closed when it is **ok**, **fixed** or **n/a**. Every ok and fixed rule names a passing test.

## How to read it

| Column | Meaning |
| --- | --- |
| ID | Area number and rule number, for example D1.04 |
| Rule | What a player expects, in one line |
| Src | Where the rule comes from (codes below) |
| Sim way | How our world produces it, when that differs from a scripted game |
| State | Today's state on `d91dc33` |
| Test | Check name in the area's test file under `site/tests/parity/` |

**Source codes.**

| Code | Source | Note |
| --- | --- | --- |
| G | GTA V / RDR2 behaviour as players know it | Numbers marked ~ are to be measured on footage in R1 (black-box only) |
| U | Unreal Engine defaults (Character Movement, spring arm) | Encodes what players are used to |
| Y | Unity CharacterController defaults | |
| R | Rapier kinematic character controller | |
| N | Nesky, *50 Game Camera Mistakes* (GDC 2014) | |
| W | Swink, *Game Feel* | |
| A | Xbox Accessibility Guidelines / Game Accessibility Guidelines | |
| C | Public platform certification norms | Pause on focus loss, save safety, no soft locks |
| S | Our sim's own rule | Plans 08 and 09 |
| O | Owner ask | Dated |

**State codes.**

| Code | Meaning |
| --- | --- |
| ok | Works today |
| bug | Exists but misbehaves |
| part | Partly there |
| miss | Not there; a fix or enhancement can add it |
| new | Not there and a new feature; needs the owner's yes before building |
| ? | Not yet checked: mapped in R2 |
| n/a | Not for this game (reason given) |

---

## Group 1: Player body

### D1 Locomotion · `parity/move.mjs`

| ID | Rule | Src | Sim way | State | Test |
| --- | --- | --- | --- | --- | --- |
| D1.01 | The body is a capsule (~0.35 m radius, ~1.8 m tall), not a point with a circle | U, Y | | bug | `capsule` |
| D1.02 | Steps and kerbs up to ~0.45 m are climbed in stride, no jump | U (45 cm), Y (0.3 m) | | bug | `step-up` |
| D1.03 | Going down steps, ramps and kerbs, feet stay on the ground (snap ~0.3 m) | R, U | | part | `snap-down` |
| D1.04 | Slopes steeper than ~45° can't be walked up; he slides back | U, Y | | miss (no slope limit: his height snaps to the ground at dt·14 on any slope) | `slope-limit` |
| D1.05 | Walking off a ledge higher than the snap distance starts a fall | U | | part | `ledge-fall` |
| D1.06 | Jump allowed for ~0.1 s after leaving a ledge (coyote time) | W | | miss | `coyote` |
| D1.07 | Landing: small drop = soft land; ~2 m = land and recover; ~4 m+ = stumble or roll | G | | part | `land-tiers` |
| D1.08 | Walk ~1.3 m/s (GTA V cadence 1.6 steps/s, footage.md), jog ~3.5, sprint ~6 | G~ (walk measured, rest unmeasured) | | part (walk 1.6, run 4.6) | `speeds` |
| D1.09 | Acceleration to full speed in ~0.2–0.4 s; stop in ~0.2 s with a stop animation | G~, W | | part | `accel` |
| D1.10 | Turn rate depends on speed; a sharp turn at sprint plays a plant-and-turn | G | | miss | `turn` |
| D1.11 | Analog speed: stick tilt sets walk to jog smoothly | G | | miss | `analog` |
| D1.12 | Holding still never jitters or drifts, on flat ground, slopes or moving things | W | | ok (R2 probe: 10 s standing on a street and on a jungle hill, 0 mm drift, 0 yaw drift) | `still` |
| D1.13 | Sprint has stamina; it drains and recovers, shown only when used | G | Stamina is the body's energy need | miss | `stamina` |
| D1.14 | Movement is relative to the camera; the character turns smoothly, never snaps | G | | ok | `cam-relative` |
| D1.15 | Walls: sliding along a wall at an angle, never sticking or stopping dead | U | | ok (body is a 0.3 m circle pushed out of boxes, 2 passes; turned boxes too, so he slides) | `wall-slide` |
| D1.16 | Narrow gaps: fits through a 0.8 m door without snagging on the frame | G | | part (0.3 m radius fits 0.8 m in principle; indoor solids are whole-mesh bounding boxes, so a frame built as one mesh closes the gap; needs the doorway test) | `doorway` |
| D1.17 | Crouch (stealth walk) with a lower capsule | G | | part (crawl only) | `crouch` |
| D1.18 | Crawl is only allowed where it makes sense; otherwise crouch | O 2026-12-05 | | bug | `crawl-context` |
| D1.19 | Moving platforms (bus floor, boat) carry him | U | | n/a until D16 | `platform` |
| D1.20 | No action leaves him stuck: every state has an exit | C | | part (upper floors clamp him inside, edges drop him, R0 found no stuck state; no stuck detector or rescue yet) | `no-softlock` |

### D2 Collision world · `parity/collide.mjs`

| ID | Rule | Src | Sim way | State | Test |
| --- | --- | --- | --- | --- | --- |
| D2.01 | One collider world: ground, kerbs, stairs, ramps, roofs, furniture, props, vehicles | U, R | | bug (2D boxes + one height) | `one-world` |
| D2.02 | Everything that looks walkable is walkable (stairs, roofs, terraces, ghats) | G | | bug (shot 3) | `walkable-is-real` |
| D2.03 | Everything that looks solid is solid (furniture, stalls, bins, lamps, trees, cars) | G | | part (shot 2) | `solid-is-real` |
| D2.04 | Thin things (railings, poles) are solid at their real size, not a box round them | G | | part (outdoor poles are real-size circles, lamp 0.16 m; indoor solids are each mesh's bounding box, so a railing or a turned thing is a fat box) | `thin` |
| D2.05 | Colliders stream with chunks; none missing within 60 m of the player | U | | miss | `stream-colliders` |
| D2.06 | No tunnelling at sprint or vehicle speed (swept tests) | U | | part (positional push-out, no swept test; at the dt cap 0.05 a 30 m/s car moves 1.5 m a step and a 27 m/s motorbike 1.35 m, about its radius plus a lamp-post: near the edge) | `no-tunnel` |
| D2.07 | Water has a surface he wades, then swims in, at a depth that matches the picture | G | | part | `water-depth` |
| D2.08 | World edges are physical (sea, jungle) with a reason, never an invisible wall | G | | part (sea to the south and jungle to the west are real; the sea has no far end and the city repeats without end, so there is no reason-giving edge yet) | `world-edge` |
| D2.09 | Collider cost stays inside the plan 10 frame budget | O | | part (plan 10 measured the whole frame, not collision alone; no collider timing yet) | `budget` |

### D3 Traversal · `parity/traverse.mjs`

| ID | Rule | Src | Sim way | State | Test |
| --- | --- | --- | --- | --- | --- |
| D3.01 | Vault over low obstacles (~0.5–1.2 m) with jump, with an animation | G | | miss | `vault` |
| D3.02 | Climb walls and ledges up to ~2 m: grab, pull up | G | | new (owner yes, R3 2026-12-05) | `climb` |
| D3.03 | Ladders: E to mount, climb, get off at the top | G | | new (owner yes, R3 2026-12-05) | `ladder` |
| D3.04 | Jump height ~0.5 m, length matches speed; no air control beyond a little steering | G~ | | part | `jump` |
| D3.05 | Fall damage from high drops; fatal only from very high | G | Health is the body sim's | new (owner yes, R3 2026-12-05) | `fall-damage` |
| D3.06 | Ragdoll on big falls and hits; get-up animation after | G | | new (owner yes, R3 2026-12-05) | `ragdoll` |
| D3.07 | Swim: surface swim, sprint swim, climb out at edges and steps | G | | part | `swim` |
| D3.08 | Dive underwater with a breath meter | G | Breath is a body need | new (owner yes, R3 2026-12-05) | `dive` |
| D3.09 | Getting out of water at a ghat, beach or ladder plays a climb-out | G | | miss | `water-exit` |

### D4 Animation and IK · `parity/anim.mjs`

| ID | Rule | Src | Sim way | State | Test |
| --- | --- | --- | --- | --- | --- |
| D4.01 | Foot IK: each foot on the surface under it (stairs, kerbs, slopes) | G, P | | miss (shots 3, 5) | `foot-ik` |
| D4.02 | Hips lower to the lower foot so the legs never hyper-extend | G | | miss | `hip-drop` |
| D4.03 | No bone more than 3 cm inside any collider, any frame | O | | bug (R0: 5.2% of probes; crawl 150, inside 90, street 41, hill 31) | `penetration` |
| D4.04 | No foot sliding: stride length × cadence = ground speed (±10%) | W | | part (step phase speeds up with his speed, 2.4 + 1.7·v rad/s, but stride length is not matched to ground speed; unmeasured) | `foot-slide` |
| D4.05 | Start, stop, pivot and turn-on-the-spot animations | G | | miss | `transitions` |
| D4.06 | Every state change blends over ~0.15–0.3 s; no pops | G | | miss (each state sets its pose outright every frame; walk, jump, crawl, swim and emotes switch with no cross-fade) | `blend` |
| D4.07 | Lean into turns when running | G | | miss | `run-lean` |
| D4.08 | Head and eyes look at nearby people and points of interest | G | Attention comes from his mind's salience | part (NPCs have look) | `look-at` |
| D4.09 | Hand IK on handlebars, steering wheel, rails, door handles | G | | miss (shot 4: hands 0.64 m off the bars) | `hand-ik` |
| D4.10 | Seated poses put hips on the seat and feet on the floor, pegs or pedals | G | | bug (shot 4) | `seat` |
| D4.11 | Crawl puts hands and knees on the surface | O | | bug (shot 5: sole 0.06 m in the kerb) | `crawl-ik` |
| D4.12 | Idle has variety: weight shifts, looking round, fidgets after a while | G | Idle mood shows his emotional state | part | `idle` |
| D4.13 | Emotes (dance, wave, box, kick) start and stop cleanly, blocked where they make no sense | G | | part (keys 1-6 start and stop an emote, moving or jumping ends it, blocked on a ride; not blocked in water or mid-air, and no blend in or out) | `emotes` |
| D4.14 | Clothes and hair don't pass through the body visibly in normal motion | G | | part (unmeasured: the body probe checks him against the world, not his clothes against him) | `cloth-clip` |
| D4.15 | Emotional body language: posture shows mood (slumped, energetic) | G, S | Driven by his emotion model | part | `posture` |
| D4.16 | Wet, tired and injured states visibly change the walk | G | From body needs | new (owner yes, R3 2026-12-05) | `state-walk` |

### D5 On-foot camera · `parity/camera.mjs`

| ID | Rule | Src | Sim way | State | Test |
| --- | --- | --- | --- | --- | --- |
| D5.01 | Third-person orbit by mouse or right stick, with sensitivity and invert settings | G, A | | part (drag only, no settings) | `orbit` |
| D5.02 | Mouse look without holding a button (pointer lock) on desktop | G | | miss | `pointer-lock` |
| D5.03 | Camera collision by sphere cast; pulls in fast, eases out slowly (~0.5 s) | U, N | | part (ray march vs boxes) | `cam-collide` |
| D5.04 | Near plane never inside geometry | N | | bug (R0: lens inside on 5.4% of probes; street 150, inside 170) | `near-clip` |
| D5.05 | Geometry between camera and player fades or cuts away; he is never hidden over 0.5 s | N | | miss (R0: 33 hidden spells in 10 min, 18 indoors) | `occlusion` |
| D5.06 | Auto-follow: drifts behind him after ~2 s of moving without camera input | G~ | | miss | `auto-follow` |
| D5.07 | Pitch limits keep the ground and sky sensible; no flipping | N | | ok | `pitch` |
| D5.08 | Over-the-shoulder offset, not dead centre | G | | miss | `shoulder` |
| D5.09 | Sprint adds slight FOV and distance; idle tightens | G | | miss | `sprint-fov` |
| D5.10 | Indoors the camera pulls closer and lower; never a forced top-down dollhouse | G, O | | bug (shot 1) | `indoor-cam` |
| D5.11 | No camera snaps on state changes (doors, floors, mount, dismount); GTA V glides ~1 s into the vehicle camera (footage.md) | N, G | | bug (R0: camera jumps over 1 m on 101/101 doors, 67/67 floors) | `no-snap` |
| D5.12 | Camera shake only for real impacts, with a reduce option | A | | miss (no camera shake at all, so crashes have no jolt; nothing to reduce yet) | `shake` |
| D5.13 | First-person view toggle | G | | new (owner yes, R3 2026-12-05) | `first-person` |
| D5.14 | Look-behind button | G | | new (owner yes, R3 2026-12-05) | `look-back` |

---

## Group 2: World

### D6 Interiors and floors · `parity/interior.mjs`

| ID | Rule | Src | Sim way | State | Test |
| --- | --- | --- | --- | --- | --- |
| D6.01 | Stairs are walked, floor to floor, no teleport | G | | fixed (P1.4: flights walked, floor changes at half a floor; `stairs.mjs` 6/6 up and down, max 0.11 m a frame) | `walk-stairs` (`stairs.mjs`) |
| D6.02 | Any floor change or entry ends on free floor, never inside furniture | C | | part (P1.5: seats 11/11 in `sit.mjs`; plan 12 step 3, open lots only: `landing.mjs` 34/35, the miss a shop entry touching a shelf, 4 cm high) | `free-landing` (`landing.mjs`) |
| D6.03 | Doors open with an animation (push, swing); a short fade only where loading is needed | G | | miss | `door-open` |
| D6.04 | Walking out leaves through the door used, on the street side | G | | ok | `exit-door` |
| D6.05 | Cutaway only above his floor; his own floor's walls shown at full height | G | | bug (shot 1) | `cutaway` |
| D6.06 | Indoor light, sound and temperature feel differ from outside | G | | part | `indoor-feel` |
| D6.07 | Windows show the real street outside at the right height | G | | part (R2 pictures: the cutaway shows the real street at the right height, but through missing walls, not through windows) | `windows` |
| D6.08 | Locked doors say why: private home, closed shop, hours | G | Access comes from ownership and relationships: one home a street opens (a friend's place), a shop only with a running business | part (plan 12 step 3: "private home - locked", "<shop> - shut, no business here", shut fronts shuttered and TO LET; opening hours not modelled yet) | `locked` (`opens.mjs`) |
| D6.09 | Entering someone's home uninvited has consequences | G | Owners react; trespass is remembered | new (owner yes, R3 2026-12-05) | `trespass` |
| D6.10 | Roofs and terraces reachable by stairs where the building has them | G | | bug | `roof-access` |
| D6.11 | No void or black band visible from any interior | C | | part (no void in the R2 noon and night pictures; only 2 views checked, R0 lens-inside spells indoors are the risk) | `no-void` |
| D6.12 | Lifts in tall buildings | G | | new (owner yes, R3 2026-12-05) | `lift` |

### D7 Furniture and objects · `parity/objects.mjs`

| ID | Rule | Src | Sim way | State | Test |
| --- | --- | --- | --- | --- | --- |
| D7.01 | All furniture is solid; he can't stand inside or on it unless it's meant to be climbed | G | | fixed (P1.5: furniture boxes push the body sideways and can't be stepped onto; `furniture.mjs` 242/242 walk-ins over 13 buildings, worst depth 0) | `furniture-solid` (`furniture.mjs`) |
| D7.02 | Sit on chairs, sofas, benches, kerbs with a prompt; get up cleanly | G | Sitting rests the energy need | fixed (P1.5: E to sit on chairs, sofas, benches, chai adda stools, chabutra edges, kerbs; walks to the front, lowers, gets up to free floor; sim act `sit` rests energy; `sit.mjs` 11/11. World gen: some street benches have no free floor in front, logged for D10) | `sit` (`sit.mjs`) |
| D7.03 | Sleep in his own bed; time skips with a fade | G | Sleep is a need | new (owner yes, R3 2026-12-05) | `sleep` |
| D7.04 | Use objects: tap, stove, TV, radio, with an animation | G | Each satisfies a need | new (owner yes, R3 2026-12-05) | `use` |
| D7.05 | Pick up and carry small items; they show in hand | G | Items are economy goods | part (bag) | `carry` |
| D7.06 | Prompt shows only for the object he faces and is near | G | | part | `prompt-target` |

### D8 Streaming and world integrity · `parity/stream.mjs`

| ID | Rule | Src | Sim way | State | Test |
| --- | --- | --- | --- | --- | --- |
| D8.01 | No pop-in of buildings, props or people within ~30 m | G | | part (buildings swap far to full at 30 m from the chunk's edge, so the swap is beyond 30 m; props and people unmeasured) | `no-pop` |
| D8.02 | Far LOD buildings sit on the ground (gap or overlap under 10 cm) | G | | bug (R0: 18 of 60 float, worst 0.52 m) | `grounded-lod` |
| D8.03 | LOD changes cross-fade or dither, never snap | G | | miss | `lod-fade` |
| D8.04 | No holes, cracks or black bands in the ground or sky at any distance | C | | bug (shot 1) | `no-holes` |
| D8.05 | Streaming never stalls a frame over 100 ms | O (plan 10) | | bug (jungle 100–1100 ms) | `stream-hitch` |
| D8.06 | No flicker or z-fighting on co-planar surfaces | G | | bug (1.18%) | `flicker` |
| D8.07 | Nothing overlaps anything (props, buildings, cars, people) | O (plan 10) | | ok | `overlap` |
| D8.08 | Distant skyline reads as the city, not boxes; draw distance matches the haze | G | | part | `skyline` |
| D8.09 | The same place looks the same each visit (deterministic) | S | | ok | `determinism` |

### D9 Time, weather, light · `parity/sky.mjs`

| ID | Rule | Src | Sim way | State | Test |
| --- | --- | --- | --- | --- | --- |
| D9.01 | Day and night cycle with smooth light; 48 real minutes a day (2 real s per game minute) | G (GTA V default, fixed since GTA IV; widely documented) | The sim clock is the town's | part | `day-night` |
| D9.02 | Street lights, windows and signs light up at dusk | G | Lit windows follow who is home | part | `dusk-lights` |
| D9.03 | Weather: clear, cloud, rain, storm, monsoon; transitions over minutes | G | Weather affects people's plans | part (rain) | `weather` |
| D9.04 | Rain wets surfaces, puddles, people use umbrellas or shelter | G | Shelter is a sim choice | part | `wet` |
| D9.05 | Shadows stable, no swimming or acne | G | | ok (sun shadow map snapped to its texels so it doesn't swim; tests/glitch.mjs plants 'shadowswim' and catches it) | `shadows` |
| D9.06 | Interiors lit by windows by day and lamps by night | G | | miss (R2 night picture: the room just darkens with the outside; no lamp lights it) | `indoor-light` |

### D10 Physical props · `parity/props.mjs`

| ID | Rule | Src | Sim way | State | Test |
| --- | --- | --- | --- | --- | --- |
| D10.01 | Light props (bins, crates, cones, chairs) can be knocked over and settle | G | Owners react to damage | new (owner yes, R3 2026-12-05) | `knock` |
| D10.02 | Heavy props (lamps, walls, stalls) stop vehicles | G | | part (ridden vehicles bounce off street furniture's footprint circles; heavy versus light props are not told apart) | `heavy` |
| D10.03 | Knocked props reset when out of view and time passes | G | Someone tidies them | new (owner yes, R3 2026-12-05) | `reset` |
| D10.04 | Hanging things (laundry, bunting, wires) sway in wind | G | | miss (nothing sways: laundry, bunting and wires are still meshes) | `sway` |

---

## Group 3: Vehicles

### D11 Getting on and off · `parity/mount.mjs`

| ID | Rule | Src | Sim way | State | Test |
| --- | --- | --- | --- | --- | --- |
| D11.01 | He walks to the right side of the vehicle before getting on | G | | miss (R0: 32/32 mounts jump him, median 1.16 m) | `approach` |
| D11.02 | Bikes: swing a leg over; cars: open door, get in, close door (door to seated ~1.5 s, footage.md) | G (car measured), G~ (bike) | | miss | `get-on-anim` |
| D11.03 | Getting off is the reverse, onto free ground | G | | part (free side check) | `get-off` |
| D11.04 | Prompt only when near and roughly facing the vehicle | G | | part (near only) | `mount-prompt` |
| D11.05 | Locked or owned vehicles say so; taking one is theft | G | Owners exist; theft is witnessed | new (owner yes, R3 2026-12-05) | `ownership` |
| D11.06 | Jumping off a moving bike: roll or ragdoll | G | | new (owner yes, R3 2026-12-05) | `bail` |
| D11.07 | Passenger seats; other people can ride with him | G | Friends ride along | new (owner yes, R3 2026-12-05) | `passenger` |
| D11.08 | Helmet on bikes, put on and off with the animation | G | | new (owner yes, R3 2026-12-05) | `helmet` |

### D12 Handling · `parity/drive.mjs`

| ID | Rule | Src | Sim way | State | Test |
| --- | --- | --- | --- | --- | --- |
| D12.01 | Throttle, brake, reverse and handbrake each feel distinct | G | | part | `controls` |
| D12.02 | Speed-sensitive steering; small inputs stay stable at speed | G | | ok (steer limit falls with speed, steerMax/(1+|v|·0.07)) | `steer` |
| D12.03 | Bikes lean into turns; the rider leans with them | G | | part | `lean` |
| D12.04 | Wheels spin with speed; front wheel or steering wheel turns visibly | G | | ok (wheels spin with speed; front wheel and steering wheel turn) | `wheels` |
| D12.05 | Braking dips the nose, accelerating lifts it (suspension) | G | | miss | `pitch` |
| D12.06 | Vehicles follow ground height on slopes and kerbs, with bumps | G | | part (rides follow ground height with a dt·12 lerp; no bumps, no pitch on slopes or kerbs) | `terrain` |
| D12.07 | Collisions bounce and slow; never pass through anything | G | | part (hit above 3 m/s: bump sound, v x -0.25, else v x 0.6; 2D boxes only, see D2.06) | `collide` |
| D12.08 | Vehicles differ: bicycle pedals, scooter light, motorbike fast, car heavy | G | | part | `variety` |
| D12.09 | Bicycle speed follows pedalling; stamina applies | G | | part (bicycle crank turns with speed; no stamina) | `pedal` |
| D12.10 | Indicators, headlights at night, brake lights | G | | part | `lights` |
| D12.11 | Fuel or charge | G | Fuel is an economy good | n/a for now (GTA has none) | — |
| D12.12 | Horn makes people react | G | | part | `horn` |

### D13 Vehicle camera · `parity/vcam.mjs`

| ID | Rule | Src | Sim way | State | Test |
| --- | --- | --- | --- | --- | --- |
| D13.01 | Chase camera behind the vehicle, distance by vehicle size | G | | ok | `chase` |
| D13.02 | Re-centres behind after ~1–2 s of no camera input (to measure) | G~ | | part | `recentre` |
| D13.03 | FOV widens slightly with speed | G | | miss | `speed-fov` |
| D13.04 | Looks into turns a little | G | | miss | `look-in` |
| D13.05 | Camera collision as on foot | N | | part | `vcam-collide` |
| D13.06 | Cinematic camera button | G | | new (owner yes, R3 2026-12-05) | `cinematic` |

### D14 Damage and crashes · `parity/crash.mjs`

| ID | Rule | Src | Sim way | State | Test |
| --- | --- | --- | --- | --- | --- |
| D14.01 | Crashes make a sound and a visible jolt scaled by speed | G | | part (bump sound on a hit above 3 m/s; no visible jolt, nothing scales with speed) | `crash-feel` |
| D14.02 | Visible damage: dents, broken lights | G | Repairs cost money at a garage | new (owner yes, R3 2026-12-05) | `damage` |
| D14.03 | Hard crash on a bike throws the rider | G | | new (owner yes, R3 2026-12-05) | `throw` |
| D14.04 | Hitting people: they dodge, fall and get up, react | G | Witnesses and the victim remember | new (owner yes, R3 2026-12-05) | `hit-person` |
| D14.05 | Flipped vehicle can be righted or abandoned | G | | n/a (rides have no roll physics, so they can't flip) | `flip` |

### D15 Ownership and parking · `parity/own.mjs`

| ID | Rule | Src | Sim way | State | Test |
| --- | --- | --- | --- | --- | --- |
| D15.01 | Vehicles he leaves stay where he left them for a while | G | | part (6 kept) | `persist` |
| D15.02 | Buy a vehicle at a dealer or from a person | G | Bought from someone in the economy | new (owner yes, R3 2026-12-05) | `buy-vehicle` |
| D15.03 | His own vehicle is marked on the map and is never despawned | G | | new (owner yes, R3 2026-12-05) | `own-vehicle` |
| D15.04 | Parked vehicles are parked properly (kerb, angle) | G | | ok (plan 10) | `parked` |

### D16 Public transport · `parity/transit.mjs`

| ID | Rule | Src | Sim way | State | Test |
| --- | --- | --- | --- | --- | --- |
| D16.01 | Taxis and autos can be hailed; ride to a waypoint; skip with a fade | G | Driver is a townsperson earning a fare | new (owner yes, R3 2026-12-05) | `taxi` |
| D16.02 | Buses on routes with stops | G | Routes from plan 02 | new (owner yes, R3 2026-12-05) | `bus` |
| D16.03 | Trains or metro between districts | G | | new (owner yes, R3 2026-12-05) | `train` |

---

## Group 4: People and society (the sim way)

### D17 Pedestrians · `parity/peds.mjs`

| ID | Rule | Src | Sim way | State | Test |
| --- | --- | --- | --- | --- | --- |
| D17.01 | Pedestrians avoid him and each other smoothly; no overlaps | G | | ok (plan 10) | `avoid` |
| D17.02 | Bumping someone gets a reaction: stumble, look, comment | G | Reaction from their mood and relationship to him | miss | `bump` |
| D17.03 | They react to events: crashes, shouting, rain, music | G | Perception into each mind | part | `react` |
| D17.04 | Every visible person is doing something with a reason (going to work, shopping, chatting) | G | Each is a sim person with needs and plans | part | `purpose` |
| D17.05 | Crowds match place and time: busy markets at evening, empty at night | G | Density from the town's schedules | part | `density` |
| D17.06 | Variety: ages, clothes, gait, height; no clones side by side | G | Bodies from the town's people | part | `variety` |
| D17.07 | People cross roads at crossings, wait for traffic | G | | part | `cross` |
| D17.08 | Ambient speech: greetings, small talk, reactions (subtitled) | G | From relationships and current thoughts | new (owner yes, R3 2026-12-05) | `barks` |
| D17.09 | People remember him: a friend greets, a wronged person avoids | S | Memory and reputation | new (owner yes, R3 2026-12-05) | `remember` |
| D17.10 | Activities: sellers sell, kids play, people sit, smoke, chat in groups | G | | part | `activities` |

### D18 Traffic · `parity/traffic.mjs`

| ID | Rule | Src | Sim way | State | Test |
| --- | --- | --- | --- | --- | --- |
| D18.01 | Traffic keeps lanes, follows the car ahead, never overlaps | G | | ok (plan 10, thin test) | `lanes` |
| D18.02 | Junctions: give way, turn, signals where they exist | G | | miss | `junction` |
| D18.03 | Cars brake and honk for him on foot and in a vehicle | G | | part (cars in his lane hold back for him on foot, 0.8 m, or riding, 2.2 m; nobody honks at him, only far ambient horns) | `brake-for-player` |
| D18.04 | Blocked traffic goes round or waits; never stuck forever | G | | part (lanes are rings that wait behind him or a walker; they never go round, but the wait ends when he moves) | `unstick` |
| D18.05 | Traffic density by street and time of day | G | Trips come from people's plans | part | `traffic-density` |
| D18.06 | Every street type has believable traffic (bikes in galis, cars on main roads) | G | | part | `traffic-mix` |
| D18.07 | Drivers react to crashes: stop, get out, argue | G | | new (owner yes, R3 2026-12-05) | `driver-react` |

### D19 Conversation and social · `parity/social.mjs`

| ID | Rule | Src | Sim way | State | Test |
| --- | --- | --- | --- | --- | --- |
| D19.01 | Look at a person: their card (name, age, job, home) | S | | ok | `card` |
| D19.02 | Talk: greet, chat, ask, compliment, insult | G | Each line moves the relationship | new (owner yes, R3 2026-12-05) | `talk` |
| D19.03 | Relationships he builds persist and show (friend, rival) | S | Plan 09 C2 | new (owner yes, R3 2026-12-05) | `relationship` |
| D19.04 | People phone or meet him with requests | G | Requests come from their needs | new (owner yes, R3 2026-12-05) | `requests` |
| D19.05 | Group events: weddings, festivals, cricket in the street | G | From the town's calendar and customs | part (holidays) | `events` |

### D20 Law, witnesses and police · `parity/law.mjs`

| ID | Rule | Src | Sim way | State | Test |
| --- | --- | --- | --- | --- | --- |
| D20.01 | Crimes need witnesses; unseen acts aren't reported | G | Witnesses are minds that saw it | new (owner yes, R3 2026-12-05) | `witness` |
| D20.02 | Reported crimes bring a response that scales with severity (wanted level 1–5) | G | Response from the town's police institution | new (owner yes, R3 2026-12-05) | `response` |
| D20.03 | The wanted level shows on the HUD with the search area | G | | new (owner yes, R3 2026-12-05) | `wanted-hud` |
| D20.04 | Losing the police: break line of sight, hide, wait | G | Officers search where they last saw him | new (owner yes, R3 2026-12-05) | `evade` |
| D20.05 | Arrest: fine and time skip, never a lost save | G | Fine goes to the town's books | new (owner yes, R3 2026-12-05) | `arrest` |
| D20.06 | Reputation lasts: known troublemakers watched more | S | Memory of the town | new (owner yes, R3 2026-12-05) | `reputation` |
| D20.07 | Laws differ by what the society has made law | S | Plan 08 E2 institutions | new (owner yes, R3 2026-12-05) | `laws` |

### D21 Conflict · `parity/conflict.mjs`

| ID | Rule | Src | Sim way | State | Test |
| --- | --- | --- | --- | --- | --- |
| D21.01 | Melee: punch, kick, block, dodge, with hit reactions | G | | part (box and kick emotes) | `melee` |
| D21.02 | People fight back, flee or call for help by temperament | G | From personality and mood | new (owner yes, R3 2026-12-05) | `fight-or-flee` |
| D21.03 | Fights have causes and consequences (grudges) | S | Conflict from causes (plan 09 C4) | new (owner yes, R3 2026-12-05) | `grudge` |
| D21.04 | Weapons and guns | G | | n/a (owner style: no guns) | — |

### D22 Health and death · `parity/health.mjs`

| ID | Rule | Src | Sim way | State | Test |
| --- | --- | --- | --- | --- | --- |
| D22.01 | Health shows when it changes; recovers slowly | G | Body sim health | new (owner yes, R3 2026-12-05) | `health` |
| D22.02 | Knocked out: wake in hospital, pay the bill, keep the save | G | Hospital is a business | new (owner yes, R3 2026-12-05) | `wasted` |
| D22.03 | Food and rest restore health | G | Needs | part | `restore` |
| D22.04 | Illness spreads among people | S | Plan 09 SEIR | new (owner yes, R3 2026-12-05) | `illness` |

---

## Group 5: Player life and economy (the sim way)

### D23 Needs, stats and skills · `parity/life.mjs`

| ID | Rule | Src | Sim way | State | Test |
| --- | --- | --- | --- | --- | --- |
| D23.01 | Needs are visible but quiet: shown when changing or low | G (RDR2 cores) | His needs model | part (always shown, clipped) | `needs-ui` |
| D23.02 | Low needs change play: tired = slower, hungry = less stamina | G (RDR2) | | miss | `needs-effect` |
| D23.03 | Skills improve with use: stamina, riding, driving | G | | new (owner yes, R3 2026-12-05) | `skills` |
| D23.04 | His mood shows in what he says and how he moves | S | Emotion model | part | `mood` |

### D24 Money, shops, jobs, property · `parity/economy.mjs`

| ID | Rule | Src | Sim way | State | Test |
| --- | --- | --- | --- | --- | --- |
| D24.01 | Shops: walk in, browse, buy; prices visible; money changes visibly | G | Prices from the shop's costs | ok | `buy` |
| D24.02 | Stalls and street sellers sell too | G | | miss | `stalls` |
| D24.03 | Earn money from jobs: shifts at real businesses | G | Hired by an owner in the town | new (owner yes, R3 2026-12-05) | `job` |
| D24.04 | Buy or rent a home; it becomes his save point | G | The home market | new (owner yes, R3 2026-12-05) | `home` |
| D24.05 | Prices change with the economy and the player sees why | S | Plan 08 economy | new (owner yes, R3 2026-12-05) | `prices` |
| D24.06 | Bank, wallet and cash are clear; no money leaks | S | One ledger | ok | `ledger` |
| D24.07 | Clothes, haircuts, food, vehicles all buyable | G | | part (food) | `goods` |

### D25 Goals and missions · `parity/goals.mjs`

| ID | Rule | Src | Sim way | State | Test |
| --- | --- | --- | --- | --- | --- |
| D25.01 | There is always something to do, shown softly (no empty world) | G | Requests from people, needs, events | miss | `always-goal` |
| D25.02 | Missions have a clear start, objective marker, fail and retry | G | A request becomes a tracked goal | new (owner yes, R3 2026-12-05) | `mission-flow` |
| D25.03 | Side activities: races, deliveries, games, music | G | Jobs and hobbies in the town | new (owner yes, R3 2026-12-05) | `activities` |
| D25.04 | Story beats from people he knows | G | From relationships and memories | new (owner yes, R3 2026-12-05) | `story` |
| D25.05 | Retry from a checkpoint, never from the start | G, C | | new (owner yes, R3 2026-12-05) | `checkpoint` |
| D25.06 | Rewards feel earned: money, relationships, access | G | | new (owner yes, R3 2026-12-05) | `reward` |

### D26 Phone · `parity/phone.mjs`

| ID | Rule | Src | Sim way | State | Test |
| --- | --- | --- | --- | --- | --- |
| D26.01 | Phone: contacts, messages, map, camera | G | Contacts are people he knows | new (owner yes, R3 2026-12-05) | `phone` |
| D26.02 | People text and call with real reasons | G | From their needs and plans | new (owner yes, R3 2026-12-05) | `calls` |

### D27 Appearance · `parity/look.mjs`

| ID | Rule | Src | Sim way | State | Test |
| --- | --- | --- | --- | --- | --- |
| D27.01 | Change clothes at home or buy at shops | G | | new (owner yes, R3 2026-12-05) | `wardrobe` |
| D27.02 | Haircut and barber | G | Barber is a business | new (owner yes, R3 2026-12-05) | `barber` |
| D27.03 | People react to how he looks | S | | new (owner yes, R3 2026-12-05) | `look-react` |

---

## Group 6: Game shell

### D28 HUD and prompts · `parity/hud.mjs`

| ID | Rule | Src | Sim way | State | Test |
| --- | --- | --- | --- | --- | --- |
| D28.01 | Every HUD panel inside a safe area at 16:9, 21:9, 16:10 and 9:16 | C | | bug (R0: desktop sizes ok; phone 375 cuts off clock, wallet, settings) | `safe-area` |
| D28.02 | One prompt style (key + verb) in one place | G | | ok | `prompt-style` |
| D28.03 | Prompts show only what he can do right now | G | | part | `prompt-valid` |
| D28.04 | Toasts queue and never overlap | G | | bug (R0 phone: toast over the needs card, prompt under the keys button; 1280: clock over the map) | `toasts` |
| D28.05 | HUD hides in menus, cutscenes and photo mode; option to hide always | G, A | | miss (no hide-HUD option and no photo mode; menus are cards over the HUD) | `hud-hide` |
| D28.06 | No debug text or counters in the shipped game | C | | ok (fps text only with test or `?fps`) | `no-debug` |
| D28.07 | Text readable at 1280×720 (minimum size) | A | | bug (most HUD text is 11-13 px; game guidance (Xbox XAG 101) asks about 26 px at 1080p, about 17 px at 720p) | `text-size` |

### D29 Map and navigation · `parity/map.mjs`

| ID | Rule | Src | Sim way | State | Test |
| --- | --- | --- | --- | --- | --- |
| D29.01 | Minimap in a corner with his heading and north | G | | new (owner yes, R3 2026-12-05) | `minimap` |
| D29.02 | Full map: pan, zoom, legend | G | | part (Tab map, fixed zoom) | `full-map` |
| D29.03 | Set a waypoint; a route shows on the map and minimap | G | | new (owner yes, R3 2026-12-05) | `waypoint` |
| D29.04 | Street and place names from the town | G | Names are the town's | bug (R0: a café is labelled "a house") | `names` |
| D29.05 | Icons: shops, his home, his vehicle, people he knows | G | | part (shops) | `icons` |
| D29.06 | GPS route in vehicles follows roads | G | | new (owner yes, R3 2026-12-05) | `gps` |

### D30 Pause and settings · `parity/menu.mjs`

| ID | Rule | Src | Sim way | State | Test |
| --- | --- | --- | --- | --- | --- |
| D30.01 | Esc pauses: world, sim, time and sounds stop | G, C | | miss | `pause` |
| D30.02 | Pauses when the tab or window loses focus | C | | miss | `focus-pause` |
| D30.03 | Settings: graphics, audio (master, music, sfx, voice), controls, camera, accessibility | G, A | | part (room has settings) | `settings` |
| D30.04 | Settings persist between visits | C | | ok (settings in localStorage 'n1m21n.settings', sound on/off too; reduced-motion respected on first visit) | `settings-persist` |
| D30.05 | Quit to the room or the menu from pause | G | | part | `quit` |

### D31 Save · `parity/save.mjs`

| ID | Rule | Src | Sim way | State | Test |
| --- | --- | --- | --- | --- | --- |
| D31.01 | Autosave at safe moments; shows an icon | G, C | The town's state is saved too | new (owner yes, R3 2026-12-05) | `autosave` |
| D31.02 | Continue puts him where he was, with his money, items and relationships | G | | new (owner yes, R3 2026-12-05) | `continue` |
| D31.03 | A save never corrupts; a broken save falls back to the last good one | C | | new (owner yes, R3 2026-12-05) | `save-safe` |

### D32 Onboarding · `parity/onboard.mjs`

| ID | Rule | Src | Sim way | State | Test |
| --- | --- | --- | --- | --- | --- |
| D32.01 | First minutes teach move, look, sprint, E, map with short hints that go once done | G | | part (keys panel) | `hints` |
| D32.02 | Each new system gets one hint the first time it appears | G | | miss | `first-time` |
| D32.03 | A help and controls screen at any time | G | | ok (keys) | `help` |

### D33 Audio · `parity/audio.mjs`

| ID | Rule | Src | Sim way | State | Test |
| --- | --- | --- | --- | --- | --- |
| D33.01 | Footsteps per surface: tile, road, wood, grass, stairs, water | G | | part (5 surfaces: floor, water, sand, grass, stone; no tile, wood or stairs) | `footsteps` |
| D33.02 | Indoor reverb and outdoor openness | G | | part | `reverb` |
| D33.03 | Vehicle engine pitch follows speed and gear | G | | part (engine pitch and filter follow speed and throttle; no gears) | `engine` |
| D33.04 | Ambience by place and time: market, gali, beach, night | G | Made by the people there | part | `ambience` |
| D33.05 | Radio in vehicles, music from shops and homes | G | Our music | part | `radio` |
| D33.06 | Mix ducks for speech and menus; no clipping | G | | part (a master compressor at -16 dB, 4:1 stops clipping; nothing ducks for speech or menus) | `mix` |
| D33.07 | Every action has a sound (doors, landing, buying, prompts) | G | | part | `action-sfx` |

### D34 Input · `parity/input.mjs`

| ID | Rule | Src | Sim way | State | Test |
| --- | --- | --- | --- | --- | --- |
| D34.01 | Keyboard and mouse layout matches GTA PC defaults where sensible | G | | part | `kbm` |
| D34.02 | Gamepad with GTA-style layout | G | | new (owner yes, R3 2026-12-05) | `gamepad` |
| D34.03 | Touch controls on phones: move stick, drag to look | O | | new (owner yes, R3 2026-12-05) | `touch` |
| D34.04 | Rebind every key | A | | new (owner yes, R3 2026-12-05) | `rebind` |
| D34.05 | Hold or toggle for sprint and crouch | A | | miss | `toggle` |
| D34.06 | No key does something unexpected in the current context | C | | bug (C crawl anywhere) | `context-keys` |

### D35 Accessibility · `parity/access.mjs`

| ID | Rule | Src | Sim way | State | Test |
| --- | --- | --- | --- | --- | --- |
| D35.01 | Subtitles for all speech, with size and background options | A | | new (owner yes, R3 2026-12-05) | `subtitles` |
| D35.02 | Colour-blind-safe UI and map | A | | part (map zones: pink, yellow, blue, teal, green; teal and green clash for red-green blindness; not checked with a simulator) | `colour` |
| D35.03 | Reduce motion: camera shake, head bob, FOV changes | A | | miss | `motion` |
| D35.04 | Text size option | A | | miss | `text-scale` |
| D35.05 | Never colour alone for meaning | A | | ok (needs bars and the map legend carry words; traffic lights use position as well as colour) | `not-colour-only` |

### D36 Performance and stability · `parity/perf.mjs`

| ID | Rule | Src | Sim way | State | Test |
| --- | --- | --- | --- | --- | --- |
| D36.01 | Desktop: 60 fps, p95 under 20 ms | O (plan 10) | | ok | `walk-perf` |
| D36.02 | Weak laptop (CPU slowed 4×): ~30 fps, no stall over 100 ms | O (plan 10) | | part | `walk-perf --slow` |
| D36.03 | Loading under ~5 s to walking | O | | ok (3.9 s) | `load` |
| D36.04 | No memory growth over a 30-minute session | C | | bug (R2 probe: heap 534 MB to 1,951 MB after a forced GC over 17 legs and 290 game s; only 3 samples, a longer run must split caches from a leak) | `leak` |
| D36.05 | No console errors | C | | bug (R2 probe: 'computeBoundingSphere(): radius is NaN', a mesh with NaN positions) | `errors` |

### D37 Photo mode · `parity/photo.mjs`

| ID | Rule | Src | Sim way | State | Test |
| --- | --- | --- | --- | --- | --- |
| D37.01 | Pause and fly the camera, frame, hide HUD, save a picture | G | | new (owner yes, R3 2026-12-05) | `photo` |

---

## Count

| Group | Areas | Rules |
| --- | --- | --- |
| Player body | D1–D5 | 54 |
| World | D6–D10 | 47 |
| Vehicles | D11–D16 | 39 |
| People and society | D17–D22 | 36 |
| Player life and economy | D23–D27 | 23 |
| Game shell | D28–D37 | 51 |
| **Total** | **37** | **250** |

| State on `d91dc33` | First audit | After R0 baseline | After R2 |
| --- | --- | --- | --- |
| ok | 16 | 17 | 24 |
| part | 61 | 60 | 83 |
| bug | 22 | 24 | 27 |
| miss | 35 | 35 | 41 |
| new (needs a yes) | 71 | 71 | 71 |
| ? (map in R2) | 42 | 40 | 0 |
| n/a | 3 | 3 | 4 |

R0 changed D28.06 (? to ok), D28.04 (? to bug) and D29.04 (part to bug), and added measured numbers to 12 other rows. Numbers come from `site/tests/parity/baseline.mjs`; the raw file is `build-cache/review/parity/r0/baseline.json`.

R1 measured what public footage can show (`footage.md`: walk cadence, car entry, camera glide, day length); the rest of the ~ numbers stay as targets until a better clip. The second pass to grow the rule count (towards 300–400) is not done yet.

R2 mapped all 40 ? rows: 34 by reading the code, 6 with the R2 probe (`baseline.mjs --only=r2`: errors, heap, standing drift, indoor pictures at noon and night). New bugs: HUD text size (D28.07), heap growth (D36.04), a NaN mesh (D36.05).

**R3 (2026-12-05):** the owner signed off the ledger and said yes to all 71 new rows. They are built inside the P blocks where their area falls.

**2026-12-06, spiral town (`world/spiral`, fae6215, WIP):** the town plan module and its map test are in. It holds 26k of the 50k target, the worship catchment is at 69%, and some facilities find no room. No ledger rows change until it is wired into the game. Plan 12 and the pose sheet landed in 5d2c30a. See HANDOVER.md, "CURRENT THREAD".
