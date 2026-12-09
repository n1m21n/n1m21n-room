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
| animals, society, markets, money, politics, municipal, media, space | a knocked stall spills stock, the car owner pays, the council fixes the bollard, the paper reports a crash, people avoid a dangerous corner | open |

## Pillars
| # | pillar | before | after | evidence |
|---|---|---|---|---|
| 1 | Dimensions | 3 | 3 | real kerb masses, bands by closing speed (contact.js, cited in 25-contact.md) |
| 2 | Location | 2 | 2 | one box world from the bake, grid per chunk |
| 3 | Look | 2 | 2 | dents, lamps out, knocked bins and two-wheelers, thrown bodies |
| 4 | Interaction | 2 | 2 | shove, knock, vault, climb, ride crashes |
| 5 | Sound | 1 | 1 | impact sounds thin; needs per band |
| 6 | Society | 0 | 1 | a struck person now carries it (strain, fright); no cost to anyone else |
| 7 | Seeds | 2 | 2 | pure functions, props reset on chunk load |
| 8 | Time/state | 2 | 2 | settle, lie, get up; jolt fades over sim hours |
| 9 | Life | 0 | 1 | town people feel a blow; they do not yet avoid where it happened |
| 10 | Systems | 0 | 1 | 4 of 28 links (map) |
| 11 | Collision | 2 | 2 | circle against turned boxes, steps, traverse |
| 12 | Performance | 2 | 2 | grid lookups, one bake per chunk |
| 13 | Readability | 2 | 2 | the bands read: brush, bump, hit, crash |
| 14 | Meaning | 2 | 2 | a thing exists completely or not at all |
| 15 | Edge cases | 1 | 1 | pinned against walls handled; wet ground, crowds not |
| 16 | References | 2 | 2 | 25-contact.md sources |
| 17 | UI/UX | 2 | 2 | touch joystick and keys |

Before: average 1.6. After: 1.8. **Not passing** (Society, Life, Systems, Sound, Edge under 2).
