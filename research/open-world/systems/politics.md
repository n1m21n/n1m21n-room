# Politics and tax: system card                       kind: system (34-direction.md section 0)

One line: who decides for the town, what it takes from each household, what it pays for, and whether people go along.

Files: `social/econ/politics.js` (the 60-year history: grievance, legitimacy, council by trust, a tax in grain), and
`open/agents/council.js` (today: the ward rate that keeps the public places, paid day by day from household purses).

## Channels (out of 14 others, both ways)
| with | channel: what flows | state |
|---|---|---|
| shared → politics | each day's bills include the ward rate (together.js), and a short purse skips it | built 2026-12-09 |
| markets → politics | founding a public place is weighed against the rate it would add (found.js) | built 2026-12-09 |
| politics → society | the rate is set by the ward's people (pop) and its places | built 2026-12-09 |
| politics → mind | legitimacy from how often people were short (census money want) | built 2026-12-09 |
| play → politics | at a ward-kept place he reads its board: the rate a head, what came in, what is owed (main.js rateNotice) | built 2026-12-09 |
| municipal → politics | public places run on what was collected; a shortfall shuts them that share of days (upkeep.js keptOn, gate tests/council.mjs) | built 2026-12-09 |
| politics → media | the ward that paid under 90% of its rate goes in the paper (council.js setFunded, paper.js) | built 2026-12-09 |
| money → politics | a household's year needs its ward rate plus last year's arrears (purse.js, council.js rateDue, owesRate) | built 2026-12-09 |
| markets → politics (real) | founding now weighs the council's actual added rate per head (found.js addedRate) | built 2026-12-09 |
| media → politics | the paper prints the rate and the council's year | open |
| politics → physics, nature, animals, space, buildings, body | roads, drains, strays, zoning, the council office itself | open |

## Pillars (0 missing · 1 poor · 2 good · 3 AA+ reference)
| # | pillar | before | after | evidence |
|---|---|---|---|---|
| 1 | Dimensions | 1 | 2 | rate = the real keep of each place (rent + staff pay, kit.js) over the ward's people; no invented % |
| 2 | Location | 1 | 1 | the council office is a plain box in the plan; the rate is per ward |
| 3 | Look | 0 | 0 | nothing seen yet: no office, no notice, no collector |
| 4 | Interaction | 0 | 1 | he reads the board at a kept place; nothing to do about it yet |
| 5 | Sound | 0 | 0 | none |
| 6 | Society | 2 | 2 | needs served (health via sanitation), who pays (every household), what is lost if unpaid |
| 7 | Seeds | 2 | 2 | pure from the plan and the census |
| 8 | Time/state | 1 | 2 | daily in the town of now, yearly legitimacy |
| 9 | Life | 0 | 1 | people pay or fall short; nobody works at the council yet |
| 10 | Systems | 0 | 1 | 4 of 28 links (map) |
| 11 | Collision | n/a | n/a | no body of its own |
| 12 | Performance | 2 | 2 | one sum per ward per day |
| 13 | Readability | 0 | 1 | the board line; no sign drawn |
| 14 | Meaning | 2 | 2 | the town pays for what it chose to found (plan 32) |
| 15 | Edge cases | 0 | 1 | short purse skips (arrears kept); empty ward = zero rate; no places = zero |
| 16 | References | 1 | 1 | needs a cited municipal property-tax share |
| 17 | UI/UX | 0 | 1 | a toast on laptop and iPad, no detail view |

Before: average 0.6. After: 1.25. **Not passing.** Next to lift: Look (an office with a notice), Life (a clerk and a
collection round), References, Municipal (hours cut by shortfall), Media (the paper prints it).

Measured (tests/council.mjs, seed n1m21n): the founded set keeps one place on the rate (ward 15's phone booth, 3,000 a
year over 2,253 people, 1.3 a head); the year took in 8 from the sampled households, nothing owed. The rate is real but
small until the wards found toilets, waste points and parks (46,000-50,000 a year each).

## Round 1 (35 politics r1, 2026-12-10): the council pays for itself; re-audit

The card above was written before the fourth and fifth passes. Re-audited against what is built now, then one structural gap closed.

- Found: the rate paid only for the places a ward founded. This seed founded none (no booth, toilet, waste point or park), so nobody paid anything, and the council office on the square, with 25 staff on its roster (world/occupancy.js), cost nobody anything. tests/council.mjs already failed on it ("no ward keeps a place").
- Built: the council office's year is its roster at its trades' pay (kit.js OCCUPATIONS; an officer at an accountant's, a peon at a labourer's: ROLE_PAY, a shape) plus its lot's rent: 1,126,000 tha. It is a town rate: the same share on every head in every ward, inside the ward rate the purse already pays (council.js councilKeep, wardRates .town).
- Built, Life: the office pays its clerks out of what the town's rate brought in last year (setFunded keeps townFunded). On the share of days it fell short nobody sits at the window: the counter is shut and says why (council.js officeOpen and officeDay, useworld.js shut). When it is open, the counter's first line gives the ward's rate a head, the part of it that keeps this office, the share the town paid, and how many homes still owe. The kept-place board line splits places from the office.
- Reference (politics-refs.mjs): property tax a head a year in smaller municipal corporations, FY 2022-23, from the City Finance Portal (MoHUA) as tabled by IMPRI: Jaipur Rs 189, Ujjain 344, Agra 404, Varanasi 571; metros Hyderabad 1,461, Ahmedabad 2,128. Ours: **Rs 200 a head** (all of it the office on this seed), inside the small-city band. Nothing was tuned to it. The RBI's 2024 report on municipal finances puts property tax at about 0.12% of GDP (via the Urbanomics summary); not checked here.
- Measured: the town paid 96.3% of its rate; the counter is open 352 of 365 days; 52 homes still owe. council.mjs and politics-refs.mjs pass.

| # | pillar | was | now | evidence |
|---|---|---|---|---|
| 1 | Dimensions | 2 | 2 | the rate is the real keep of each place and the office's roster at trade pay, over the ward's people |
| 2 | Location | 1 | 2 | the council office on the town square (townplan.js, 4,000 m2), its counter hall, offices, cabins and records (kits/public.js) |
| 3 | Look | 0 | 2 | its civic face: portico on columns, a flag, a brown band, a name board readable at 30 m (civicface.js, tests/civic-face.mjs) |
| 4 | Interaction | 1 | 2 | the counter: a token, a birth certificate, a morning's survey job (till.js), the birth errand (errands.js); the boards at kept places; a shut window on unpaid days |
| 5 | Sound | 0 | 2 | recorded room tones in the counter hall (fans) and the offices (roomtone.js), the till at the counter. The card said none; it was there |
| 6 | Society | 2 | 2 | every head pays the same share, a short home owes it, the ward that paid least goes in the paper, each ward's ask goes in weekly |
| 7 | Seeds | 2 | 2 | pure from the plan and the census |
| 8 | Time/state | 2 | 3 | arrears carried year to year; last year's paid share sets this year's kept days and office days; general body meetings on the 1st and 3rd Wednesday; the tax rush before the year's end (events.js) |
| 9 | Life | 1 | 2 | 25 staff in office hours; the clerks are paid only out of what came in, so the window is empty on the days the rate did not pay for |
| 10 | Systems | 1 | 3 | 30 directed links on the map, both ways with every built system and the room |
| 11 | Collision | n/a | n/a | no body of its own |
| 12 | Performance | 2 | 2 | one sum per ward a year, cached; one hash a day for the office |
| 13 | Readability | 1 | 2 | the counter's line (rate a head, the office's part, the town's paid share, homes owing); the board splits places from the office |
| 14 | Meaning | 2 | 2 | the town pays for what it chose to found and for the office that collects it |
| 15 | Edge cases | 1 | 2 | no plan, a ward with nobody, a town that paid nothing (shut every day, says why), a ward paying 40% (council.mjs, politics-refs.mjs) |
| 16 | References | 1 | 2 | the rate a head against the City Finance Portal's small-city band, in band; ROLE_PAY a shape |
| 17 | UI/UX | 1 | 2 | the counter card on the shop card, the same on touch; the board as a toast. Not checked at iPad size |

[2,2,2,2,2,2,2,3,2,3,n/a,2,2,2,2,2,2] = 34/16 = **2.13: not passing**. Every pillar is at 2 or more; six more 3s are needed.
Round 2 needs, nearest first: References (collection efficiency against a source; the council's other income), Society (who is behind on the rate, by income, against a source), Readability and UI (a council notice board at the office, checked at iPad size), Life (clerks walking to the office from their homes; the general body meeting deciding something the town feels).

## Round 2 (35 politics r2, 2026-12-10): the general body lets the poorest off; who falls behind; the notices

- Built, Life: the year's last general body meeting writes off the rate arrears of every home that was short on more than half its days (council.js RELIEF, a shape: councils run one-time settlements, the line is ours). Those homes owe nothing going into the next year. The town carries the cost: the write-off goes onto next year's rate, shared out like the office's keep (wardRates .town). The paper prints it on the council's day ("General body: rate arrears of N homes ... written off ..."). Measured on seed n1m21n: 15 homes let off, 629 tha in all, most in ward 3.
- Built, Society (tests/politics-society.mjs): who pays the rate, who falls behind and who is let off, by pay a head in fifths. 437 homes on the rate. The poorest fifth is behind 47.1% of the time and the richest 0.0%. Every home let off is in the poorest fifth (17.2% of it). The same rate a head is 0.13% of a poor home's pay and 0.03% of a rich one's. A flat charge on heads is regressive on income, for the same reason a property tax is: shelter is a bigger share of a small budget. The test checks all three directions; no source number is matched.
- Built, Readability: a notice board on a stand at the council office's street door (council.js councilStands and noticeLines; reach.js now lists the planned council office as a place). It shows the rate a head and the office's part, last year's paid share and the lowest ward, how many homes are behind, the write-off, the week's loudest ask, and how many days until the general body meets (the 1st and 3rd Wednesday, 6 pm, open to the public). Press E beside it to read it; the prompt reads "read the council notices". It is redrawn daily, the way the paper stand is.
- Reference, OFF: collection against demand. Karnal Municipal Corporation collected Rs 11.73 crore of a Rs 25 crore demand in 2024-25 (The Tribune), 47%. Ours is 96%: every home that can pay does, and nobody here dodges or disputes a rate. This is printed as a report line in politics-refs.mjs and left open. The fix is willingness to pay: a home that trusts the council less, or sees its ask ignored, puts the rate off.

| # | pillar | r1 | r2 | evidence |
|---|---|---|---|---|
| 6 | Society | 2 | 3 | arrears and write-off by income fifth, measured and gated (politics-society.mjs); the poor carry a bigger share of pay |
| 9 | Life | 2 | 3 | the general body decides something the town feels: the poorest homes' arrears go, and next year's rate goes up by it |
| 13 | Readability | 2 | 3 | the notice board at the office door, read with E: rate, paid share, behind, write-off, ask, next meeting |
| 14 | Meaning | 2 | 3 | the town pays for what it founded, for the office that collects it, and for the homes that could not pay |
| 16 | References | 2 | 2 | rate a head in the small-city band; collection 96% against Karnal's 47%, OFF (open) |

[2,2,2,2,2,3,2,3,3,3,n/a,2,3,3,2,2,2] = 38/16 = **2.38: not passing**. Two more 3s are needed.
Round 3, nearest first:
- References: willingness to pay, so collection comes down toward the Karnal band; the council's other income (grants).
- Edge cases: a town where nobody is let off, a write-off larger than the office's keep.
- UI/UX: the notices read at iPad size.
- Interaction: an errand to pay the arrears at the counter.

## Round 3 (35 politics r3, 2026-12-10): homes put the rate off. Politics PASSES

- Built, References: whether a home that can pay the rate does (council.js willOf, WILL). Each day a home with the cash pays on a share of days. That share comes from:
  - its grown-ups' sense of duty (conscientiousness);
  - what its ward paid last year (what the neighbours did);
  - the share of days the council's office was open last year (whether it sees what the rate buys).
  - Compliance rising with trust in the council's services is the shape the IMPRI note on citizen participation and property tax argues.
  - The weights are ours, set so the town settles near Karnal Municipal Corporation's 47% (Rs 11.73 crore of Rs 25 crore in 2024-25, The Tribune). The row is tagged C.
  - The loop is stable: it settles at (base - norm - seen) / (1 - norm - seen) = 0.5 of days before purses run short. A new game with no year behind it starts from that share, not from a perfect year.
- Measured (politics-refs.mjs, seed n1m21n, the year run four times on last year's shares): **48% → 47% → 46% → 46%** of the rate due, against Karnal's 47%. Gated within 15 points and settled within 5.
- A day put off is not a day short. The general body's write-off still goes only to homes that could not pay (purse .putOff and .shortDays). A home that dodges is not let off.
- Society, re-measured (politics-society.mjs): the poorest fifth leaves 61% of its rate unpaid, 21% of days for want of the cash. The richest leaves 50%, all of it put off. 17 homes let off, all in the poorest fifth. "Behind" is now the share of the rate unpaid: once homes put the rate off, every home owes something.
- Edge cases added (politics-refs.mjs):
  - Will stays a share at every extreme: 0.01 for a careless home in a town that paid nothing, 1.00 for a dutiful home in a town that paid all.
  - A home with nobody grown gets no negative will.
  - A year with nobody let off prints no write-off.
  - A write-off ten times the office's keep goes onto next year's rate in full. The rate cache is now keyed on the write-off.
- Knock-on, open: at 47% collected the office pays its clerks on 47% of days, so the window opens 175 of 365 days. A real council has state grants on top of its own rate. Next: the council's other income, so the office is not shut half the year.

| # | pillar | r2 | r3 | evidence |
|---|---|---|---|---|
| 15 | Edge cases | 2 | 3 | no plan, an empty ward, a town that paid nothing, will at both extremes, nobody let off, a write-off ten offices big |
| 16 | References | 2 | 3 | rate a head in the City Finance Portal small-city band; collection settles at 46-48% against Karnal's 47%; the mechanism's shape from IMPRI |

[2,2,2,2,2,3,2,3,3,3,n/a,2,3,3,3,3,2] = 40/16 = **2.50: passes**. Every pillar is at 2 or more.

## Physical round (35, 2026-12-10): the counter's line and the clerks who walk in
Built, not just simulated (owner: "Build physical first"):
- **Line at the counter** (world/occupancy.js makeLive, LINE): when every window and bench is taken, a visitor stands
  in one line behind the counter nearest the door, a body every 0.7 m toward the door, facing the window; the head
  takes the first window that frees, the rest step up; at most 14 stand, the rest turn back.
- **Who comes** (council.js counterAt, VISITS): the council's callers are no longer a flat rate. Each home comes to pay
  its rate twice a year, as many of those visits as its paid share (together.js townRest .payers); 40% of them in the
  property-tax rush (doy 59-89). March weekdays: 54 in the office at the busiest hour, July 23; halve what homes pay and
  the year's visits go 419 -> 189.
- **Clerks are townspeople** (council.js clerksOf, day.js, game.js staffAt): the office's 25 posts (STAFF) go to the
  nearest townspeople of each trade with no shop of their own. They walk from home before 10:00 and leave after 17:45
  on the days the rate paid for, and stay home on the others; the staff inside are those of them at work now, by name.
  Two weeks: 99 walks in, 125 home days on unpaid days, 9 inside at noon on an open day.
- Test: tests/politics-counter.mjs (rush, will, line, clerks). PASS.
Scores unchanged: Look and Interaction stay 2 until the hall is seen in the game (no browser run this round).
