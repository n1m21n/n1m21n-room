# Physics: system card                                 kind: system (34-direction.md section 0)

One line: every moving thing is a body with a mass; contact gives one impulse; what it hits keeps the mark.

Files: `physics.js` (room pose checks), `open/contact.js`, `collide.js`, `knock.js`, `damage.js`, `thrown.js`,
`solids3d.js`, `traverse.js`, `ground.js` (plan 25, `25-contact.md`), `touch.js` (input).

## Channels
| with | channel | state |
|---|---|---|
| body → physics | a blow's energy becomes strain on the person struck (jolt.js) | built 2026-12-09 |
| mind → physics | a fright from a blow, half gone in 30 sim minutes; it sets their thought (alarm, uneasy) (jolt.js) | built 2026-12-09 |
| body → physics (gait) | a bruise walks like being worn out, over ~10 days | built 2026-12-09 |
| shared → physics | the person says so first when spoken to (main.js talkNear) | built 2026-12-09 |
| nature → physics | wet ground: 0.6 of dry grip, 0.5 in standing water; bodies and knocked bins slide further (contact.js gripFor) | built 2026-12-09 |
| physics → animals | a town dog weighs 18 kg in a knock (contact.js massOf, strays.js) | built 2026-12-09 |
| mind → physics (reaction) | a knock felt: shrug, complain, shout or shaken, by agreeableness and neuroticism (temper.js takeContact) | built 2026-12-09 |
| animals → physics | a dog run into takes the knock on the people's scale for its weight and runs off (strays.js scare) | built 2026-12-09 |
| physics → money, municipal, media, body, shared | a crash: the rider's household pays the mechanic, the ward mends the street from its keep, the paper counts it, the struck rest and are cared for, a close tie visits (contact.js knocked; links-c knock) | built 2026-12-10 |
| physics → society, money (owner) | a parked two-wheeler knocked over hard is a household's: you pay its repair into their purse; what you can't pay they hold for the year and say so when you talk to them (contact.js parkedKnocked, talk.js; tests/physics-society.mjs) | built 2026-12-10 |
| physics → life (traffic) | a road where someone was hit or crashed is driven at 0.75 of the wish-speed for 7 days (contact.js WARY, traffic.js stepLane wary; tests/physics-life.mjs) | built 2026-12-10 |
| physics → sound | an impact by band and material: four loudness steps, metal rings, wood knocks, a body thuds in cloth, glass breaks (audio.js impact; tests/impact-sound.mjs) | built 2026-12-10 |
| physics (crowd) | a body staggering into one standing passes the push on, momentum kept, a band lower, once each; a queue dies out by the third (pedestrians.js passOn; tests/physics-edge.mjs) | built 2026-12-10 |
| physics → plan frame | the game's world points are put in the plan's frame (z less dz, contact.js planAt) before a ward, street, road or grip is read; they were 930 m off before | fixed 2026-12-10 |
| markets → physics, money | a ride into a market stall spills its goods on the road; the nearest vendor's household loses half a day's takings, paid from your purse, the rest held and said ("our stall") (marks.js spilled; tests/physics-marks.mjs) | built 2026-12-10 |
| save → physics | knocked bins and two-wheelers lying where they settled, pieces, road scuffs, wary roads and what is owed are saved (localStorage, once a day and on leaving) and laid back as they were (marks.js saveOf/restore, knock.js layDown; tests/physics-marks.mjs, physics-laydown.mjs) | built 2026-12-10 |
| municipal → physics | the ward's sweeper takes pieces and fallen bins the next day when funded, later as funding falls, a week at most (marks.js sweepDays, council.js fundedShare) | built 2026-12-10 |
| physics → life (walkers) | walkers step round the pieces of a knock from today or yesterday (townlife.js spotBoxes, marks.js freshSpots) | built 2026-12-10 |
| physics → you (interaction) | E beside a fallen bin or two-wheeler stands it back up (main.js standBack, knock.js right) | built 2026-12-10 |
| physics → you (carry) | G lifts a fallen bin (25 kg at most; a two-wheeler is too heavy); carried at his hands; E sets it down standing, G throws it (knock.js lift/hold/toss; tests/physics-laydown.mjs) | built 2026-12-10 |
| physics → police, municipal | a hit seen by someone, or any crash, on a person is booked: a fine of 3 or 10 traffic-fine lines, paid at a police outpost's till, doubling after 30 days; paid fines count with the ward's rate in its funding (fines.js, council.js setFunded; tests/physics-fines.mjs) | built 2026-12-10 |
| physics → shared (talk) | the struck one says the fine is still not paid until it is (talk.js) | built 2026-12-10 |
| physics → UI | a lasting line beside the wallet: the fine owed, with the nearest police outpost's distance, and what households hold against him (main.js duesLine, ui.js dues) | built 2026-12-10 |

## Pillars
| # | pillar | before | after | evidence |
|---|---|---|---|---|
| 1 | Dimensions | 3 | 3 | real kerb masses, bands by closing speed, a person by their own weight (contact.js personKg, 25-contact.md) |
| 2 | Location | 2 | 2 | one box world from the bake, grid per chunk; plan lookups now in the plan frame (planAt) |
| 3 | Look | 2 | 2 | dents, lamps out, knocked bins and two-wheelers lying where they fell, glass and plastic pieces, spilled goods, crash scuffs on the road. Not 3: pieces are flat instanced chips, no decals or wear on props |
| 4 | Interaction | 2 | 3 | shove, knock, vault, climb, ride crashes, run into a stall; E stands a fallen bin or two-wheeler up; G picks a bin up, carries it, sets it down standing or throws it to tip and land (physics-laydown PASS). Only bins carry |
| 5 | Sound | 1 | 2 | impact by band and material (audio.js impact): brush 0.05 < bump 0.09 < hit 0.13 < crash 0.15; metal 3 tones, glass 7 sources (impact-sound PASS). Not 3: synthesised, no recorded takes per material |
| 6 | Society | 1 | 3 | a crash costs the rider's household the mechanic and the ward its keep; a knocked two-wheeler or a spilled stall is its owner's loss, paid or held and said; a blow on a person seen by someone is booked by the police, fined by band, paid at an outpost into the ward's funding, and the struck say it till paid (physics-society, physics-marks, physics-fines PASS). No insurance |
| 7 | Seeds | 2 | 3 | pure functions; same seed and same knocks give the same street byte for byte; pieces scatter from the knock's seed; a knock's spin is drawn from the thing and the blow, not Math.random (physics-fines, physics-laydown PASS) |
| 8 | Time/state | 2 | 3 | what a knock leaves keeps its own clock: a two-wheeler up by next day, pieces and bins till the sweeper (1 to 7 days by funding), scuffs 30 days, wary roads 7 days, owed the year; all of it saved and laid back as it was (physics-marks save round trip, physics-laydown PASS) |
| 9 | Life | 1 | 3 | people feel it (jolt), look, rest; drivers take a crash's road at 0.75 speed for a week; walkers step round fresh pieces; owners stand their two-wheelers up; the sweeper comes by the ward's funding (physics-life, physics-marks PASS) |
| 10 | Systems | 1 | 3 | 29 map edges to all 15 other systems, each with a use in the game; now markets (stall), municipal (sweeper) and the save too (map census, physics-marks) |
| 11 | Collision | 2 | 2 | circle against turned boxes, steps, traverse; a crowd passes the push on (passOn) |
| 12 | Performance | 2 | 2 | grid lookups, one bake per chunk; passOn reads only people within 0.6 m |
| 13 | Readability | 2 | 3 | the bands read (brush, bump, hit, crash) in sound and motion; pieces, scuffs and fallen props show where it happened; a lasting line shows what is owed and the way to the outpost; toasts say each bill; the struck and the owners say it |
| 14 | Meaning | 2 | 2 | a thing exists completely or not at all; a blow has a cost that someone carries |
| 15 | Edge cases | 1 | 3 | pinned against walls; wet and flood grip; crowd chain dies out; can't pay (owed, part-paid fines); two blows one heap; a stall spills once a day; one booking a person a crash; a body mid-flight or in his hands is saved lying where it is; a save of the wrong shape is dropped, bad entries skipped (physics-edge, physics-marks, physics-fines PASS) |
| 16 | References | 2 | 2 | 25-contact.md sources; Neufert for the 0.6 m pass |
| 17 | UI/UX | 2 | 2 | touch joystick and keys; feedback by sound, motion and text |

Before (2026-12-09): average 1.8. After (2026-12-10, round 1): every pillar 2 or more, average 2.06. **Not passing**: the average must be 2.5, so eight more pillars must reach 3 (the AA+ reference). Next round: Sound (recorded takes), Life (walkers keep off the spot), Look (scuffs and debris that stay), Interaction (push a stalled ride, pick up a knocked bin), Systems (save), Edge (save mid-knock).

After round 2 (2026-12-10): Time/state, Life and Systems reach 3 (Dimensions was 3). Scores [3,2,2,2,2,2,2,3,3,3,2,2,2,2,2,2,2], average 38/17 = **2.24. Not passing** after two rounds; reported to the owner per the two-round rule. The cheapest next 3s, each needing real work: Interaction (pick up and carry a prop), Society (a police report and a fine), Look (decals and worn props), Edge cases (save a body mid-flight), Sound (recorded takes), Readability (an on-screen bill and a marks legend).

After round 3 (2026-12-10): Interaction, Society, Seeds, Readability and Edge cases reach 3. Scores [3,2,2,3,2,3,3,3,3,3,2,2,3,2,3,2,2], 43/17 = **2.53: PASSES** (every pillar 2 or more, average 2.5 or more). Still 2, with what 3 would need: Location (plan lookups by grid, not a spatial index of marks), Look (flat chips, no decals), Sound (synthesised, no recorded takes), Collision (stalls are not solid), Performance (no frame budget measured for marks), Meaning, References (no AA+ source for the fine scale), UI/UX (no touch test of the G button).

## Physical round (35, 2026-12-10): debris with shape and thickness
- main.js drawMarks: glass breaks in thin three-sided shards (5 mm), a body panel in thick bent five-sided pieces
  (16 mm), produce in squashed rounds; every piece its own size (0.6-1.5x) and tilt, seeded by where it lies.
  Replaces the one flat chip for every stuff. Scores unchanged until seen in the game.
