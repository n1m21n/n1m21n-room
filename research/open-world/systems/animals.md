# Animals: system card                                  kind: system (34-direction.md section 0)

One line: creatures with bodies of their own, living off the town and its weather.

Files: `open/agents/strays.js` (the town's free-roaming dogs), `snake.js` (the room's snake). Game: main.js strayDogs.

## Channels
| with | channel | state |
|---|---|---|
| animals → society | how many dogs follows how many people (1 to 20, WHO/WSPA 1990) | built 2026-12-09 |
| animals → markets | each dog keeps to the grocer nearest the most homes; food only while it is open | built 2026-12-09 |
| animals → municipal | the grocer's hours (world/hours.js) are when scraps come out | built 2026-12-09 |
| entertainment → animals | a cinema nearer a home than its grocer is where that home's dogs eat the spilt food | built: strays.js sites include a venue with a show (venues.js) |
| animals → nature | the sun's height drives them into shade at midday; a downpour keeps them under cover | built 2026-12-09 |
| animals → mind | the same cost law as people's (laws.js cost): hunger against heat and wet | built 2026-12-09 |
| play → animals | dogs within 60 m drawn as jointed bodies in the world's toon look: lying up, trotting (a diagonal gait), running, head down at the food | built 2026-12-10 (35) |
| play → animals | E pets a dog (it wags, turns to him), G gives it food from his satchel: the sim's hunger resets for the day (strays.js feed) | built 2026-12-10 (35) |
| animals → sound | a yelp when knocked, a growl or bark guarding its food, a huff when petted, louder the nearer he is (audio.js dog) | built 2026-12-10 (35) |
| animals → space | a dog lies up on the walk in front of one of the homes that feed its shop, comes to the shop's walk to eat (lined up, a dog's length apart) and walks between by the streets (reach.js walkPath) | built 2026-12-10 (35) |
| animals ↔ body | solid to him and to each other; a knocked dog runs off where it can get to (FALLKIT.free), stays if hemmed in | built 2026-12-10 (35) |
| animals → physics | a dog run into takes the knock for its 18 kg and runs to 8 m clear (strays.js scare, main.js) | built 2026-12-09 |
| animals → body | the same fright law as a person's, half gone in 30 sim minutes (jolt.js) | built 2026-12-09 |
| animals → politics | a ward short on its rate does less catching: up to double the dogs (council.js fundedShare) | built 2026-12-09 |
| animals → money | homes short of the year's need throw out fewer scraps (purse.js gap) | built 2026-12-09 |
| media → animals | the paper prints the town's stray count (paper.js) | built 2026-12-09 |
| animals → space | a home's scraps go to the grocer its people walk to by the streets (reach.js nearestPlace), so the dogs gather where the town actually shops | built 2026-12-09 (35) |
| mind → animals | a person notices the dogs lying up by the grocer they use; it is the last line of their worries on the person card (temper.js dogsSeen) | built 2026-12-09 (35) |
| money → animals | a household with a dog's year of food to spare (FOOD by its energy against an adult's) keeps the dog at its gate, sets the food aside (purse.js spend) and puts it out after dark (214 of 4164 dogs in play) | built 2026-12-10 (35) |
| animals → body → municipal | a ward's dogs bite at ~0.7 a dog a year; the bitten take the vaccine course at the clinic (clinic.js bites) | built (35 A) |
| animals → sound | after dark a dog lying up barks at a stranger within 6 m (not at him once he has fed or petted it); dogs that hear it answer, and theirs carry on | built 2026-12-10 (35) |
| buildings | dogs sleeping under eaves and in doorways (buildings have no outside shelter spots) | open |

## Pillars
| # | pillar | before | after | evidence |
|---|---|---|---|---|
| 1 | Dimensions | 1 | 2 | jointed body ~0.6 m long, 0.4 m at the hip, 18 kg (contact.js); no breed sheet |
| 2 | Location | 2 | 3 | lies up by a feeding home, eats along its grocer's walk, walks between by the streets; no two in one spot |
| 3 | Look | 1 | 2 | the world's toon material and ink line, five coats; lying, standing, trot, run; ears and tail move |
| 4 | Interaction | 1 | 3 | pet (E), feed from the satchel (G, writes the sim's hunger), solid, knock and flee, warns him off its food |
| 5 | Sound | 0 | 3 | yelp, growl, bark, huff, by distance; after dark a street's dogs bark at a stranger and answer each other (7 dogs from one) |
| 6 | Society | 2 | 3 | count by people, lie up at the homes whose scraps feed them, fewer scraps from short purses, ward rate |
| 7 | Seeds | 2 | 2 | pure from plan, sky and his feeding |
| 8 | Time/state | 2 | 3 | hourly hunger with his feeding remembered, fright that fades, sun and rain, meals spread by each dog's nerve |
| 9 | Life | 2 | 3 | each dog its own home, nerve, walk and flight; a shop's dogs no longer move as one (76 of 135 at the first dusk meal hour) |
| 10 | Systems | 1 | 3 | 20 built channels (above): people, shops, hours, sun and rain, money, council, paper, clinic, his hands; households keep gate dogs |
| 11 | Collision | 1 | 3 | solid to him and to each other, knocked by cars, flight steers round walls |
| 12 | Performance | 2 | 2 | every frame within 60 m (was four times a second, at 40% speed), shared shapes and ink hulls |
| 13 | Readability | 1 | 3 | rest, eat (head down), fear (ears back, tail tucked), glad (wag), hunger (tail low) all read |
| 14 | Meaning | 2 | 2 | strays show where people live and where food is |
| 15 | Edge cases | 1 | 2 | hemmed in: stays; spot taken: next along; no walk: round the site; rain: shelter; indoors: hidden |
| 16 | References | 1 | 2 | WHO/WSPA 1990 (one dog to about 20 people); Muybridge 1887 (the trot as a diagonal pair gait) |
| 17 | UI/UX | 1 | 2 | E and G on the prompt, a line on screen for each |

Before 0. After 2.53 (35, 2026-12-10, play gate tests/play/systems.mjs animals, 149 checks). **Passing**: every pillar
at 2 or more, average over 2.5. Next: Edge cases 3, Look 3 (fur, a breed sheet), shelter under eaves.

## Pattern register (rule 8)
| scale | pattern to see | held back |
|---|---|---|
| dog | lies up by a feeding home, walks to its grocer by the streets to eat around dusk, sleeps through the heat, shelters from rain; a kept dog eats at its gate after dark; at night it barks at strangers | fixed 2026-12-10: a tie between hunger and wet goes to food (dog 0 eats on 13 of 14 wet days); each dog's nerve spreads the meal (76 of 135 at the first dusk hour) |
| site | a grocer's dogs follow the homes that walk to it: shut it and they move to where those homes go (tests/knockout.mjs: 77 of 80) | |
| town | about one dog to 20 people, more in wards short on their rate (up to double) | held back: the ward spread not yet measured |
