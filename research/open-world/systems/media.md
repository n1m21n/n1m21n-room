# Media: system card                                    kind: system (34-direction.md section 0)

One line: what the town tells itself. The morning paper, the radio and the grocers' chalk boards turn the sim's
numbers into words people read, and what they read changes what they do and what they worry about.

Files: `open/agents/paper.js` (paper, radio, notices, `edition`, `news`), `world/priceboard.js` (grocer boards),
`world/signs.js` (the board mesh). Game: main.js `paperBoards`, the grocer boards, the person card worry.
The map's media system also holds music, sfx, room tone and signage; this card scores only the town's media.

## Channels
| with | channel | state |
|---|---|---|
| shared → media | each person keeps a running worth of the paper (walks to a shut shop it saved) and takes it while that beats the price; a home buys a radio when its evenings in are worth it (together.js) | built (34 W8) |
| markets → media | a seller's notice when a shop opens or shuts, printed the year it happens (found.js notice) | built (34 W8) |
| politics → media | how much of last year's rate each ward paid (council.js) | built (34 W8) |
| municipal → media | the kept places the rate leaves shut today (upkeep.js keptOn) | built (34 W8) |
| body → media | who is down sick, who saw a doctor (clinic.js) | built (34 W13) |
| animals → media | the town's stray count (strays.js) | built (34 W13) |
| money → media | the grocer board: food a day, homes that shop here, homes short this year (purse.js) | built (34 W7) |
| media → money | the paper's price is in the purse's need (purse.js papersKnown) | built 2026-12-09 (35) |
| media → physics | yesterday's knocks and crashes in the street (contact.js knocksOn) | built 2026-12-09 (35) |
| mind → media | a reader takes their own ward's rate, a shut shop in their ward, or yesterday's knocks to heart: first line of their worries (temper.js newsOf) | built 2026-12-09 (35) |
| space → media | the board counts the homes that walk to that grocer by the streets (reach.js), the same ones whose scraps feed its dogs | built 2026-12-09 (35) |
| society → media | the town's own count: people living here, born and died this year (paper.js edition, social/town.js) | built 2026-12-10 (35 media r2) |
| nature → media | the week's garden column (greenest and barest verges) and a storm's bins blown over (green.js) | built (35 A) |
| buildings → media | the paper is pinned on a stand out front of each post office, on its street side (paper.js standsOf, the planning table's facilities); before this the board looked for post-office lots that the plan does not have and was never drawn | built 2026-12-10 (35 media r1) |
| play → media | he buys the paper at the post office counter (till.js), reads it off the stand or out of the satchel (E, ui.read), turns a home radio on | built 2026-12-10 (35 media r1) |
| media → mind (beliefs) | a household knows a grocer because it read of it opening in its ward (known.js how 'read', "saw it in the paper") | built (35 B) |
| media → room / sound | a home that had its set on this evening is heard through its window, 18-22 h, the nearest two within 30 m (paper.js radiosHeard, main.js soundSpace) | built 2026-12-10 (35 media r1) |
| media → physics (collision) | the stand is a solid box he walks round (solids3d) | built 2026-12-10 (35 media r1) |
| open | a weather forecast (nature is exogenous: nothing to forecast from), notices on doors (Stream E kits) | open |

30 of 30 directed links on the map (2026-12-10); the table above lists the real use of each the card scores.

## Pillars
| # | pillar | before | after | evidence |
|---|---|---|---|---|
| 1 | Dimensions | 1 | 2 | each page a broadsheet front page, 305 x 578 mm (Wikipedia "Broadsheet"), two side by side, middle at 1.5 m eye height, on a 0.7 x 1.85 m stand (paper.js PAGE; media-paper PASS) |
| 2 | Location | 2 | 2 | a stand out front of every post office, on its street side (standsOf, three in the n1m21n town); the grocer boards out front of each grocer. Before r1 the board looked for post-office lots the plan does not have and was never drawn |
| 3 | Look | 1 | 2 | newsprint grey-white with black ink on a dark stand, masthead first, two pages; grocer boards still a flat sign, no chalk |
| 4 | Interaction | 1 | 2 | buy the paper at the post office counter (till.js, 3 coins, PAPER.price), read it off the stand (E) or out of the satchel; turn a home radio on. Cannot fold, hand on, or tune |
| 5 | Sound | 0 | 2 | homes with the set on this evening are heard through their windows 18-22 h, muffled, the nearest two within 30 m (radiosHeard); a set he turns on plays the day's programme. Synthesised and filtered, no recorded radio take |
| 6 | Society | 2 | 3 | measured, not scripted: short wards read under half as often as easy ones (2.1% of days against 6.2%, 14 wards; Spearman -0.24, it was -0.64 before money round 1 left most homes out of debt): each person keeps the paper only while it beats its price out of their own purse (media-town PASS) |
| 7 | Seeds | 2 | 3 | the same seed prints the same paper, stands and window radios byte for byte (media-town); everything pure from plan, year and day |
| 8 | Time/state | 2 | 3 | a daily edition (days differ), the council column on the same weekday every week, yesterday's knocks, a bought paper stays its own day and says how old it is; the day he bought it is saved |
| 9 | Life | 2 | 3 | last year 18,919 paper-days, 2,497 of them (13.2%) saved the reader a walk to a shut shop; readers take a shut shop or their ward's rate to heart (temper.js newsOf). In this dense town no grocer is known only from the paper (walked and told come first) |
| 10 | Systems | 2 | 3 | 30 of 30 directed links on the map, each with a real use in the channel table; open: a forecast (no weather to forecast from), door notices |
| 11 | Collision | 1 | 2 | the stand is a solid box: walking into it pushes him 0.32 m off, 2.8 m away he is free (media-paper); grocer boards are not solid |
| 12 | Performance | 2 | 3 | measured warm: the edition 0.56 ms, built once a day per stand in sight; stands 0.002 ms; window radios 0.03 ms every 2 s (media-town) |
| 13 | Readability | 2 | 3 | short plain lines with one number each; the masthead heads the page; E opens the whole paper as a card with what paper it is (today's, yesterday's, n days old) |
| 14 | Meaning | 2 | 3 | the town's macro reaches the people in it: the ward rates with the lowest ward named where a ward keeps a place (none in this town since money round 1: its one street phone was not voted up), the town's count of living, born and died, the shortfall, the sick, the knocks; and the short wards are the ones that stop reading |
| 15 | Edge cases | 1 | 3 | no plan or no post office prints nothing and says so; a paper dated ahead of today (clock set back) or with a bad day reads as today's; no radio at a NaN hour or with no place; a home with no one in it plays nothing; an empty edition draws no stand; the till/fines import cycle broken (media-paper PASS) |
| 16 | References | 1 | 2 | broadsheet front page (Wikipedia "Broadsheet"); radio listening peaks morning and afternoon drive and falls after 18 h (Nielsen 2014), so only a home's own evening set is heard. The paper's price and readership share still estimates (check: true) |
| 17 | UI/UX | 1 | 2 | E prompts "read the paper", on touch a tap (ui CODE), the card closes with E, Escape or a tap; the satchel shows the paper as a doc to read. Text size on a tablet not measured |

After media rounds 1-2 (2026-12-10): [2,2,2,2,2,3,3,3,3,3,2,3,3,3,3,2,2] = 43/17 = **2.53: PASSES** (every pillar 2 or more, average 2.5 or more). Still 2, with what 3 would need: Dimensions and Look (a chalk grocer board at a cited size), Location, Interaction (fold, hand on, tune), Sound (a recorded radio take), Collision (solid grocer boards), References (a source for the paper's price and readership share), UI/UX (a touch-size check).

## Lift list
1. Sound: a radio heard from open windows in the evening, from homes that own one (RADIO, together.js).
2. Interaction and UI: buy the paper at the post office till (open/till.js); read it in the satchel; tap a board.
3. Look and Dimensions: a chalk board and newsprint page at real sizes with a cited source.
4. References: a source for paper price against a day's food and for the share of homes that take a paper.
5. Rule 7: the paper as how a person comes to know a place exists (mental map).

## Pattern register (rule 8)
| scale | pattern to see | held back |
|---|---|---|
| person | a reader whose shop shut stops walking there; their worry names it | |
| ward | readership falls in a ward that goes short (paper drops out of tight purses) | |
| town | a bad year (shops shut, rates short) shows on the boards a year before the dogs and sick days rise | held back: not yet measured |
