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
| society, nature, buildings, play | the town's own population line, the weather forecast, notices on doors, a paper he can buy | open: a forecast needs weather people can plan on (nature is exogenous); door notices wait for Stream E kits; buying it waits for the post office till |
| media → mind (beliefs) | the paper and talk as how places get known (rule 7, mental map) | open: needs the mental map (35 §2) |

22 of 28 directed links on the map (35).

## Pillars
| # | pillar | before | after | evidence |
|---|---|---|---|---|
| 1 | Dimensions | – | 1 | board 0.7 m wide, line height 0.18 m (main.js); no real chalkboard or newsprint size cited |
| 2 | Location | – | 2 | a board out front of every founded grocer; the paper pinned at post offices within sight |
| 3 | Look | – | 1 | flat text on a sign; no chalk, no newsprint layout, no radio set in homes |
| 4 | Interaction | – | 1 | read by walking up; cannot buy, pick up, or tune anything |
| 5 | Sound | – | 0 | the radio is company in the sim only; nothing heard |
| 6 | Society | – | 2 | who reads is each person's own running worth; radios bought by worth; boards read the homes' purses |
| 7 | Seeds | – | 2 | pure from the plan, the year and the day |
| 8 | Time/state | – | 2 | a daily edition, yesterday's knocks, boards redrawn each year |
| 9 | Life | – | 2 | readers skip walks to a shut shop; what they read becomes their worry |
| 10 | Systems | – | 2 | 22 of 28 directed links |
| 11 | Collision | – | 1 | the board is a sign mesh; not checked as a solid |
| 12 | Performance | – | 2 | boards cached per year, the edition built once a day for boards in sight |
| 13 | Readability | – | 2 | short plain lines with one number each |
| 14 | Meaning | – | 2 | the town's macro made visible (rule 2): shortfall, rates, sickness, shops |
| 15 | Edge cases | – | 1 | off the plan there is nothing; a year with no notices prints little; no paper on a day the post is shut is not handled |
| 16 | References | – | 1 | the paper's price and round are shapes; no circulation or reading-share source |
| 17 | UI/UX | – | 1 | nothing to tap; text size on a tablet untested |

Average 1.47 (25 / 17). **Not passing** (Dimensions, Look, Interaction, Sound, Collision, Edge, References, UI under 2).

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
