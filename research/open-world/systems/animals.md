# Animals: system card                                  kind: system (34-direction.md section 0)

One line: creatures with bodies of their own, living off the town and its weather.

Files: `open/agents/strays.js` (the town's free-roaming dogs), `snake.js` (the room's snake). Game: main.js strayDogs.

## Channels
| with | channel | state |
|---|---|---|
| animals → society | how many dogs follows how many people (1 to 20, WHO/WSPA 1990) | built 2026-12-09 |
| animals → markets | each dog keeps to the grocer nearest the most homes; food only while it is open | built 2026-12-09 |
| animals → municipal | the grocer's hours (world/hours.js) are when scraps come out | built 2026-12-09 |
| animals → nature | the sun's height drives them into shade at midday; a downpour keeps them under cover | built 2026-12-09 |
| animals → mind | the same cost law as people's (laws.js cost): hunger against heat and wet | built 2026-12-09 |
| play → animals | dogs within 60 m drawn standing at the food or lying up | built 2026-12-09 |
| animals → physics | a dog run into takes the knock for its 18 kg and runs to 8 m clear (strays.js scare, main.js) | built 2026-12-09 |
| animals → body | the same fright law as a person's, half gone in 30 sim minutes (jolt.js) | built 2026-12-09 |
| animals → politics | a ward short on its rate does less catching: up to double the dogs (council.js fundedShare) | built 2026-12-09 |
| animals → money | homes short of the year's need throw out fewer scraps (purse.js gap) | built 2026-12-09 |
| media → animals | the paper prints the town's stray count (paper.js) | built 2026-12-09 |
| physics, body, shared, money, politics, media, space, buildings | a dog in the road, bites and rabies, people feeding them, a ward catching and vaccinating, the paper on a pack | open |

## Pillars
| # | pillar | before | after | evidence |
|---|---|---|---|---|
| 1 | Dimensions | 0 | 1 | box dog ~0.6 m long, ~0.6 m tall; no breed sheet |
| 2 | Location | 0 | 2 | at its own grocer, from the plan |
| 3 | Look | 0 | 1 | coloured boxes, no fur, no animation |
| 4 | Interaction | 0 | 0 | none: no collision, no reaction to him |
| 5 | Sound | 0 | 0 | no bark |
| 6 | Society | 0 | 2 | number by people, food by shops |
| 7 | Seeds | 0 | 2 | pure from plan and sky |
| 8 | Time/state | 0 | 2 | hour by hour hunger, sun, rain |
| 9 | Life | 0 | 2 | they choose their own feeding and resting hours |
| 10 | Systems | 0 | 1 | 9 of 30 links (map) |
| 11 | Collision | 0 | 0 | walked through |
| 12 | Performance | 0 | 2 | only within 60 m, a quarter-hour decision |
| 13 | Readability | 0 | 1 | standing vs lying reads; no tell for hunger |
| 14 | Meaning | 0 | 2 | strays show where people and food are |
| 15 | Edge cases | 0 | 1 | indoors: hidden; no shop: no dogs |
| 16 | References | 0 | 1 | one population source; no look reference yet |
| 17 | UI/UX | 0 | 1 | nothing to tap |

Before 0. After 1.24. **Not passing.** Next: a real mesh and walk, a body (collision with him and cars, physics),
a bark (sound), people who feed them (shared), the ward's catch-and-vaccinate on the rate (politics).
