# Nature and weather: system card                          kind: system (34-direction.md section 0)

One line: the town's one sky (rain by its own wet season), the wind it blows, and how green each ward runs on what
the rain gives and the town does.

Files: `world/sky.js` (rainOn: the day's rain from the society's climate), `open/agents/green.js` (greenOf per ward,
greenest for the paper, gustOn and binsDown for a storm), `open/nature.js` (beach and jungle chunks),
`world/plantinst.js` (instanced plants), `world/horizon.js`, `sim/weather.js` (the room's own weather fronts),
`nature.js` + `nature-sound.js` (the room's nature projection). Game: main.js liveRain, windTick, layMarks;
look.js WIND and uWet; audio.js rain, wind, birds.

## Channels
| with | channel | state |
|---|---|---|
| society → nature | the rain on a day comes from the society's climate (a dry base, a wet-season bump); a flood or cyclone storms all day | built (step 17) |
| nature → society | people weigh the day's rain before going out (day.js dayOf wet); an umbrella line on a wet street (talk.js) | built (step 17) |
| nature → physics | a wet day's grip on stairs and roads (fabric.js, contact.js gripOn) | built (35 physics) |
| nature → physics | a storm's gust tips a street bin when its drag outweighs the bin (green.js tipGust, Beaufort gusts): the bins in each loaded chunk lie blown over downwind on that day; he can stand them back up | built 2026-12-10 (35 nature r1) |
| nature → media | the paper's garden column (greenest street) and a storm's bins (paper.js) | built (35 A) |
| politics/municipal/money/body/markets/society/animals → nature | a ward's green: rain × tending (council verges, park keeper) + pots of homes not short + grocers' compost − children's feet − dogs (greenOf) | built (35 A) |
| nature → space | a ward's grounds grow as thick as its green: a kept ward's park full, a trodden dry one down to its edge trees (towngen.js greenNow) | built 2026-12-10 (35 nature r1) |
| nature → politics | the council weighs a ward's green in its spending (council.js) | built (35 A) |
| nature → sound | wind gusts rise with rain, rain beds outside and on the roof inside, birds by the jungle, gulls by the sea (audio.js) | built (plan 13, S6) |
| nature → time | showers come and go on the game clock and the seed (main.js liveRain), so a replay rains the same | built 2026-12-10 (35 nature r1; was the real clock) |
| nature → look | wind bends the plants (look.js uWind), wet streets shine (uWet) | built (plan 13) |
| nature → animals | dogs shelter in rain (strays.js: a wet hour sends them under cover) | built (34 W6) |
| nature → animals → markets | the grocers' street birds: a flock per grocer from the food spilt on its walk over a bird's day of energy (Nagy 1987), feeding in the morning and evening by the dogs' law of hunger against heat and rain, in the nearest trees otherwise, up when he comes at them faster than their nerve allows (agents/birds.js, shopbirds.js) | built 2026-12-15 |
| nature → markets | seasonal stock and prices | open (markets card) |

## Pillars
| # | pillar | before | after | evidence |
|---|---|---|---|---|
| 1 | Dimensions | 2 | 2 | species heights (trees.js plantHeight), bins 15 kg 0.9 m for the gust law |
| 2 | Location | 2 | 2 | beach band, jungle, parks and grounds where the plan puts them |
| 3 | Look | 2 | 2 | wind in the plants, wet shine; grounds now thin or thick by ward (play: nature-ground shots); a storm day reads as dusk, not rain |
| 4 | Interaction | 1 | 3 | a storm's bins lie where they blew; stand them up (E) or carry one (G); 2026-12-15 play (systems, run 49542183545): birds come down to the crumbs at his feet while he eats in a park (nature-birds-crumbs), and a grocer's flock takes off when he walks at it faster than its nerve allows |
| 5 | Sound | 2 | 2 | rain out and in, wind with gusts, birds and gulls by place |
| 6 | Society | 2 | 3 | the green is the town's doing, ward by ward; the rain is what people plan their day round |
| 7 | Seeds | 1 | 3 | rain, storms, gusts and showers all from (seed, year, day, game hour); no real-clock draw left |
| 8 | Time/state | 2 | 3 | wet season bump, storm days, showers on the game clock, a year's green cached per year |
| 9 | Life | 2 | 3 | birds and insects heard; 2026-12-15 play: birds feed on the open grounds and on every grocer's walk at the morning and evening feed, up in the nearest trees between (nature-shopbirds, nature-shopbirds-up: on the walk, in the air, in the tree over the shop); dogs lie up, eat and shelter by their own day |
| 10 | Systems | 2 | 3 | ten systems feed the green; it reaches space, physics, media, politics |
| 11 | Collision | 2 | 2 | plants and bins solid; a blown bin is a live body that settles |
| 12 | Performance | 2 | 2 | instanced plants; the green once a year; a storm only knocks the bins of chunks as they load |
| 13 | Readability | 1 | 2 | the bare or full park and the lying bins say what the paper says |
| 14 | Meaning | 2 | 2 | a kept ward looks kept |
| 15 | Edge cases | 2 | 2 | no plan: greenNow null, full planting; flood or cyclone storms all day |
| 16 | References | 2 | 2 | Beaufort gusts [lit], drag of a short cylinder [lit]; GREEN weights [est] |
| 17 | UI/UX | 2 | 2 | rain and wind read on screen and in sound; the paper's column |

## Result r1 (2026-12-10)
Play (systems.mjs --only=nature): the year's first storm (day 25, gust 23.8 m/s against a bin's 17.4) blows the
loaded street's bins over (lying at 1.57 rad, shot nature-storm-bin); greenest ward 16 (0.80, Oak Path 4), barest 12 (0.32).
Scores after: 2 2 2 2 2 3 3 3 2 3 2 2 2 2 2 2 2 = 38 / 17 = **2.24: every pillar at 2, NOT passing (needs 2.5)**.
Next lifts (r2): Look 3 (a storm day dark and raining on screen), Life 3 (birds seen in the trees), Readability 3
(the verge colour by ward), Edge cases 3 (a bin stood up in a storm blows over again), Interaction 3.

## Faults fixed (r1)
- Seeds: showers drew from `performance.now()`; now the game clock and the seed.
- 50/50: the storm's tipped bins and the ward's green lived only in the paper; now built in the street and the parks.

## Open
- Life: done 12-15 (birds seen on the walks and in the trees).
- Look: the verges' colour by ward (now only planting count).

## r3 scored from the cloud run (2026-12-11, run 48781033074: play-systems 6 checks, 0 fail)
- Look 2 → 3: the storm day is dark on screen and the rain is seen falling.
- Edge cases 2 → 3: a bin stood up in a storm blows over again.
- Average 40/17 = 2.35. Not passing yet. Birds are built but only one is seen in the pictures (Life stays 2); the
  verge colour by ward needs a side-by-side picture (Readability stays 2); crumbs have no play check yet (Interaction 2).

## r4 (2026-12-15, run 49542183545: play-systems 97 checks, the birds and crumbs pass)
- Life 2 → 3: grocers' flocks on the walk, in the air and in the tree over the shop (nature-shopbirds, -up).
- Interaction 2 → 3: birds come to his crumbs (nature-birds-crumbs); a flock lifts when he comes at it.
- Average 42/17 = 2.47. Not passing yet: Readability needs the green and bare grounds side by side (those stills sat in
  the tree crowns; reframed at his eye, rerun due).

## r5 (2026-12-23, headless play on the laptop, overhead stills)

- The council parks, playing fields and tot lots now follow their ward's green as the open plots do: grass colour from
  straw to lush, trodden patches, fewer rim and inside trees when dry.
- Compared: the tot lot of ward 16 (green 0.53) reads bright green; ward 12 (0.29) reads dull olive. Street trees from
  outside the park still cover part of the bare one, and the trodden patches are faint.
- Readability 2 to 3. Average 43/17 = 2.53, every pillar at 2 or more: passes (my own scoring).

