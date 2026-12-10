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
| markets → physics | a knocked stall spills its stock: no knockable stall exists yet (knock.js has bins and two-wheelers only) | open |
| save → physics | knocked props and wary roads are not saved; they reset on chunk load / reload | open |

## Pillars
| # | pillar | before | after | evidence |
|---|---|---|---|---|
| 1 | Dimensions | 3 | 3 | real kerb masses, bands by closing speed, a person by their own weight (contact.js personKg, 25-contact.md) |
| 2 | Location | 2 | 2 | one box world from the bake, grid per chunk; plan lookups now in the plan frame (planAt) |
| 3 | Look | 2 | 2 | dents, lamps out, knocked bins and two-wheelers, thrown bodies, a struck person lies and gets up |
| 4 | Interaction | 2 | 2 | shove, knock, vault, climb, ride crashes |
| 5 | Sound | 1 | 2 | impact by band and material (audio.js impact): brush 0.05 < bump 0.09 < hit 0.13 < crash 0.15; metal 3 tones, glass 7 sources (impact-sound PASS). Not 3: synthesised, no recorded takes per material |
| 6 | Society | 1 | 2 | a crash costs the rider's household the mechanic and the ward its keep; a knocked two-wheeler is its owner's bill, unpaid held and said (physics-society PASS). Not 3: no stall to knock, no insurance or police |
| 7 | Seeds | 2 | 2 | pure functions, props reset on chunk load |
| 8 | Time/state | 2 | 2 | settle, lie, get up; jolt fades over sim hours; wary roads last 7 days; owed lasts the year |
| 9 | Life | 1 | 2 | people feel it (jolt), look, rest after; drivers take a crash's road at 0.75 speed for a week (physics-life PASS). Not 3: walkers do not yet avoid the spot |
| 10 | Systems | 1 | 2 | 29 map edges to all 15 other systems, each with a use in the game (map census); not saved (open) |
| 11 | Collision | 2 | 2 | circle against turned boxes, steps, traverse; a crowd passes the push on (passOn) |
| 12 | Performance | 2 | 2 | grid lookups, one bake per chunk; passOn reads only people within 0.6 m |
| 13 | Readability | 2 | 2 | the bands read: brush, bump, hit, crash; a toast says the owner's bill |
| 14 | Meaning | 2 | 2 | a thing exists completely or not at all; a blow has a cost that someone carries |
| 15 | Edge cases | 1 | 2 | pinned against walls; wet 0.6 and flood 0.5 grip (2x slide on the rainiest day); crowd chain dies out; can't pay (owed) (physics-edge PASS). Open: save mid-knock |
| 16 | References | 2 | 2 | 25-contact.md sources; Neufert for the 0.6 m pass |
| 17 | UI/UX | 2 | 2 | touch joystick and keys; feedback by sound, motion and text |

Before (2026-12-09): average 1.8. After (2026-12-10, round 1): every pillar 2 or more, average 2.06. **Not passing**: the average must be 2.5, so eight more pillars must reach 3 (the AA+ reference). Next round: Sound (recorded takes), Life (walkers keep off the spot), Look (scuffs and debris that stay), Interaction (push a stalled ride, pick up a knocked bin), Systems (save), Edge (save mid-knock).
