# Markets: system card                                  kind: system (34-direction.md section 0)

One line: the town's grocers, founded by its own people, selling its food at its own prices to its own households.

Files: `social/econ/found.js` (who opens a grocer, where, and when it closes), `open/agents/market.js` (the price law:
the grocer's shelf from the town's food budget, and each grocer's level from the homes that walk to it),
`open/till.js` (the counter), `open/agents/visits.js` (who is in the shop now), `open/towngen.js` lotShopFrame (the
shop as a room people walk into), `world/priceboard.js` (the A-frame on the walk). Game: main.js stockOf, greet,
priceBoards, keeperOf; useworld.js tillOf.

## Channels
| with | channel | state |
|---|---|---|
| money → markets | a grocer's shelf is priced from the town's own food budget (kit.js FOOD): a week's food a head is a week of it, a staple its weight's share of that week; no outside prices (owner 2026-12-10) | built 2026-12-10 (35 Markets r1) |
| society → markets | each grocer's level is what the homes in walking reach of it spend a head on food (purse.js and town.js wantsOf, by ward, weighted by every lot's flats), against the town's mean: 0.34 to 1.44 over 197 grocers, median 1.00 | built 2026-12-10 (35 Markets r1) |
| markets → money | the keeper's cut of each sale is the grocery margin (kit.js BUSINESSES.grocery.margin 0.2); the counter says it ("8 of it is mine; the rest paid for the stock") | built 2026-12-10 (35 Markets r1) |
| markets → media | the A-frame on the walk chalks the day's rice and dal, a week's food, how many homes shop there and what ran short (priceboard.js) | built 2026-12-10 (35 Markets r1: prices from the law) |
| society → markets → space | the shoppers inside are the town's: the sampled households' 'buying' trips that day (visits.js insideAt), and for the flats round it that the sample does not hold, one shopper a household at the sample's own quarter-hour rate (crowdAt) | built 2026-12-10 (35 Markets r1) |
| markets → space | a founded grocer is a room: its shopfront door onto the street, one counter where the line forms, a browse spot at each shelf bay (towngen.js lotShopFrame); occupancy opens it as it does the council office | built 2026-12-10 (35 Markets r1) |
| markets → sound | the room is a grocery for the room sense: its own bed (grocery_a, grocery_b), walls that keep 85% of the street out, a murmur that follows the shoppers inside (roomtone.js KINDS.grocery) | built 2026-12-10 (35 Markets r1) |
| markets → look | the price cards in a grocer's produce heaps, in and out front, chalk its own vegetable price (main.js cardsNow, market.js); before, dice 1.00-6.99 | built 2026-12-10 (35 Markets r1) |
| markets ↔ space | the till's local level found its grocer by a world-frame site id (plan z + dz): every till fell back to level 1; market.js worldKey maps it back | fixed 2026-12-10 (35 Markets r1) |
| markets ↔ space | the same frame slip emptied every founded grocer's shelf ("Nothing in today", found in play at 9:30) and kept the keeper's greeting from finding its own lot: main.js planLot and the greet now read the site's own lot (LOT_SITES) | fixed 2026-12-10 (35 Markets r1) |
| markets → animals | its dogs keep to it and eat while it is open (strays.js) | built 2026-12-09 |
| markets → municipal | hours: open while one of its keepers is at work by their own day; the shutter is down otherwise (game.js keeperOf, towngen.js lotShutter) | built (33, 35 A) |
| society → markets | founding: a grocer opens where its margin covers rent and the council's added rate (found.js sellYear, addedRate) | built (33, 35 politics) |
| markets → mind | the keeper greets with the day's news: sick, rain, a crash, the dogs, credit to friends (main.js greet, shopDay) | built (35 A) |
| markets → body | what he buys is food with its kilos and energy (homes-food: kg and kcal) | built (step 15) |
| markets ↔ old city shops | the city zone's shops (shopfit.js GOODS) still have hand prices ±15% (backlog satchel.js#PRICE) | open |
| markets → nature | stock by season (vegetables dear in the monsoon, onions in autumn) | open |

## Pillars
| # | pillar | before | after | evidence |
|---|---|---|---|---|
| 1 | Dimensions | 2 | 2 | the shopfront unit 2.4 m+ wide, counter 0.55 m deep, keeper's and customer's spots (shopfit planFit); kilos at the counter |
| 2 | Location | 2 | 3 | founded where the margin covers rent; each grocer's prices follow the homes in walking reach; the A-frame on its walk |
| 3 | Look | 2 | 3 | fitted shelves, counter, keeper of the town's own day, shutter when shut; 2026-12-15 the shelves are built from what is left: bought down, the grocer seen again next time in has bare shelves where the full ones stood (systems run 49549412443, grocer-bare-plan beside grocer-inside-plan, same lens) |
| 4 | Interaction | 2 | 3 | walk in, line up, open the counter, buy by the kilo or a week's food; 2026-12-15 play (systems, run 49542183545): with an empty purse the keeper who has made enough from him puts rice on the slate, the card says what he owes, and it is cleared the next time he can pay |
| 5 | Sound | 0 | 2 | play: the room is heard as a grocery (its own bed, walls 0.85), the murmur counts the 24 shoppers in (roomtone lastN) |
| 6 | Society | 2 | 3 | founded by the town, priced by what its homes spend, the keeper's cut said out loud |
| 7 | Seeds | 2 | 2 | pure from plan and day; the crowd's extra shoppers drawn from the lot and quarter-hour |
| 8 | Time/state | 2 | 3 | the crowd follows the hour (1 at eleven, 24 in play at 18:30); the shelf empties through the day; the shutter when no keeper works |
| 9 | Life | 1 | 3 | play: 24 of the town's own shoppers inside at 18:30: 9 browsing the shelves, 14 in the line, 1 at the counter; the keeper is the town's |
| 10 | Systems | 2 | 3 | 12 built channels (above): money, society, space, sound, media, animals, municipal, mind, body |
| 11 | Collision | 2 | 2 | walls and counter solid (the baked inside); shoppers walk the room's own routes |
| 12 | Performance | 2 | 2 | 24 walkers drawn in the room; the price law cached per year; the shop room built only at full detail |
| 13 | Readability | 1 | 3 | the A-frame's rice, dal and a week's food; the counter says the keeper's cut; kilos on the shelves in the card's title; 2026-12-15 every paid sale leaves a receipt slip (where, what, how much, the keeper's share at a grocer) that the satchel reads back (systems run 49549412443: the week's food slip names the week, the keeper and the price) |
| 14 | Meaning | 1 | 2 | a week's food now costs a week of the town's food money: what a household spends there matters |
| 15 | Edge cases | 2 | 3 | shut day: walk on to the next; no plan: level 1; a grocer no homes walk to: level 1, "0 homes"; full line: turn back at the door; bought bare: the card says sold out and when it fills (systems); short: the slate (systems); 2026-12-15 mid-sale (edge-cases.mjs): a price that moved while the card was open is refused with words, and the purse and the slate paid back are in the save as the sale ends |
| 16 | References | 1 | 2 | 2026-12-15, ours beside each (shopfit.js): aisle "42-48 inches is recommended for comfortable two-way traffic" ([gondola guide](https://txstorefixtures.com/gondola-shelving-buying-guide/)), ours 1.23 m (48 in) between the double gondolas; gondolas "54″, 72″ or 96″ tall", ours 1.5-1.9 m (59-75 in); "Shelf depths are 16, 19, and 22 inches", ours 0.36-0.42 m (14-17 in); a counter's low part "36 inches (915 mm) high maximum" ([ADA 904.4.1](https://www.access-board.gov/ada/chapter/ch09/)), ours 0.9 m (was 0.95, lowered 2026-12-15). Prices: the town's own food money, no outside figure. No game reference, no side-by-side picture |
| 17 | UI/UX | 2 | 2 | the counter card: kilos and prices, purse, bag; E to open and close |

## Result r1 (2026-12-10)
Scores after: 2 3 2 2 2 3 2 3 3 3 2 2 2 2 2 2 2 = 39 / 17 = **2.29: every pillar at 2, NOT passing (needs 2.5)**.
Next lifts (r2): Look 3 (stock seen on the shelves, thinning as the day's kilos sell), Interaction 3 (ask the
keeper for credit as the town's friends get it), Readability 3 (the till slip: what was bought, the cut), Edge
cases 3 (shelf empty: the card greys the kilos, the keeper says when the stock comes), Seeds 3 (same-seed crowd).

## r3 (2026-12-15)
Interaction 2 → 3 (the slate, in play), Edge cases 2 → 3 (sold out, slate, mid-sale). 41 / 17 = **2.41, not passing**.
Next: Look 3 once the bare-shelf still (grocer-bare-plan beside grocer-inside-plan) shows the shelves thin; one more 3
(Readability: a slip of what he bought; or Seeds: the same crowd from the same seed, checked).

## r4 (2026-12-15)
Readability 2 → 3 (the receipt slip, in play). Look 2 → 3 (the bare shelves seen again next time in, same lens as the
full ones; his head stands in the bottom of the frame, the next run takes it without him). Every pillar 2 or more,
43 / 17 = **2.53: passing**. Lifts left: Seeds 3 (same-seed crowd checked), Sound and UI/UX 3.


## Pattern register (rule 8)
| scale | pattern to see | held back |
|---|---|---|
| town | dearer food in the better-off wards, cheaper where homes spend less (spread 0.34 to 1.44) | |
| shop | empty at eleven, full after six (median 1 shopper at 11:00, 14 at 18:30, p90 41) | |

## Scale fix (2026-12-10, owner: "relative sizing is messed up" in the grocer)
Measured in play (systems.mjs `grocer scale`, shot grocer-mid): room 3.15, shelves 1.5-1.9, counter 0.95 were already
real metres. The faults were the people and the lens:
- every body was the mesh at ratio x 1, and the mesh's head crown is 1.83 m: a 175.6 cm man stood 183, a tall one 2.02.
  body.js statureFit measures the head mesh once and scales every body (crowd and hero, rig h) to ANSUR's mean: shoppers
  now 1.35-1.82, the hero 1.76 (1.83 with hair)
- a walk-in shop set no `inside`, so the street lens ran there (pulled in, rising over the heads): roomsense's room now
  makes it an interior for the camera, and the interior lens keeps to his eye band (camrig interior pitch 0.07, top 0.15)
- his ground in the shop was the sloped street outside (+0.37 m over the shop floor): standY takes the room's floor
After: hero feet 0.04 on the 0.04 floor, lens 1.74 m (eye line), every probe under him the floor. The stylised head (0.35
m, about 1.5x a real one) is the art and is left to the owner.


## Correction 2026-12-10 (owner)
Outside numbers are checks at most, never inputs, and the game names nothing national. Removed: the rupee yardstick
(FOOD_RS) and the four retail rupee prices. A kilo now costs its weight's share of the week's food money. References
falls to 1, so the average drops below 2.29; Markets r2 lifts it by the agents (the grocer's own cost: stock, rent,
keeper's time), not by a source.


## r4 (2026-12-11): in play, and the references (checks, never inputs)
Built since r1 and checked in play (cloud systems run, 18 checks, 0 fail): the slate (credit up to what the keeper has
made from him), sold out told on the card with when the shelves fill. Since that run: the debt is saved with his purse
(node check: owed 12 survives a rebuilt till). Shelves thin with the day's stock (built, not yet seen in a shot).

| what | reference | ours | verdict |
|---|---|---|---|
| clear way in the shop | ADA guide for small businesses (ada.gov): "a 36 inch wide accessible route" (0.91 m) | insides gate: cramped 0 % | meets it where the gate measures; shop aisles not measured one by one |
| counter height | 2010 ADA, U.S. Access Board ch. 9: accessible counter section at most 36 in (0.91 m); checkout 38 in (0.97 m) | 0.95 m | between the two: right for a checkout, 4 cm high for the accessible section |
| reach to shelves | 2010 ADA 308: top of reach 48 in (1.22 m) | shelves 1.5-1.9 m | top shelves are the keeper's to reach, as in a counter shop |
| how it plays | Red Dead Redemption 2 general store (Twinfinite): you walk in and pick items up to look at them | walk in, queue, buy from the counter card | ours lacks handling the goods: the Interaction lift to 3 |

Score change: References 1 -> 2. Total 39 / 17 = **2.29: every pillar at 2 or more, NOT passing (needs 2.5)**.
Lifts left, in order: Interaction (take a packet off the shelf), Look (stock thinning seen in a shot, day and night),
Readability (till slip), Seeds (3 seeds side by side).
