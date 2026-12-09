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
| animals → space | a home's scraps go to the grocer its people walk to by the streets (reach.js nearestPlace), so the dogs gather where the town actually shops | built 2026-12-09 (35) |
| mind → animals | a person notices the dogs lying up by the grocer they use; it is the last line of their worries on the person card (temper.js dogsSeen) | built 2026-12-09 (35) |
| body, shared, buildings | bites and rabies (no bite yet, so nothing for the clinic to treat); people feeding them (no household gives food away yet); dogs sleeping under eaves and in doorways (buildings have no outside shelter spots) | open: no honest channel until those exist |

## Pillars
| # | pillar | before | after | evidence |
|---|---|---|---|---|
| 1 | Dimensions | 0 | 1 | box dog ~0.6 m long, ~0.6 m tall; no breed sheet |
| 2 | Location | 0 | 2 | at its own grocer, from the plan |
| 3 | Look | 0 | 1 | coloured boxes, no fur, no animation |
| 4 | Interaction | 0 | 1 | run into, a dog takes the knock and runs 8 m clear (scare, dogFear); no reaction to him walking near |
| 5 | Sound | 0 | 0 | no bark |
| 6 | Society | 0 | 2 | number by people, food by shops |
| 7 | Seeds | 0 | 2 | pure from plan and sky |
| 8 | Time/state | 0 | 2 | hour by hour hunger, sun, rain |
| 9 | Life | 0 | 2 | they choose their own feeding and resting hours |
| 10 | Systems | 0 | 1 | 16 of 28 two-way links (map, 35); no feeding, bites or shelter |
| 11 | Collision | 0 | 1 | cars knock them on the contact bands for an 18 kg body; he still walks through them |
| 12 | Performance | 0 | 2 | only within 60 m, a quarter-hour decision |
| 13 | Readability | 0 | 1 | standing vs lying reads; no tell for hunger |
| 14 | Meaning | 0 | 2 | strays show where people and food are |
| 15 | Edge cases | 0 | 1 | indoors: hidden; no shop: no dogs |
| 16 | References | 0 | 1 | one population source; no look reference yet |
| 17 | UI/UX | 0 | 1 | nothing to tap |

Before 0. After 1.35 (35: Interaction and Collision 0 → 1). **Not passing.** Next: a real mesh and walk, a body (collision with him and cars, physics),
a bark (sound), people who feed them (shared), the ward's catch-and-vaccinate on the rate (politics).

## Pattern register (rule 8)
| scale | pattern to see | held back |
|---|---|---|
| dog | feeds at the grocer once a day at dusk (measured 35: day 100, hour 19 only), sleeps through the heat, shelters from rain; the scraps patch shows where (main.js feedSpots) | on a day of rain it never eats: full hunger and full wet cost the same and the rule needs hunger to cost more (strays.js strayAt, open) |
| site | a grocer's dogs follow the homes that walk to it: shut it and they move to where those homes go (tests/knockout.mjs: 77 of 80) | |
| town | about one dog to 20 people, more in wards short on their rate (up to double) | held back: the ward spread not yet measured |
