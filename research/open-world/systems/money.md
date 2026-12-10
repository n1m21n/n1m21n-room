# Money: system card                                    kind: system (34-direction.md section 0)

One line: every household has one purse, a year of needs against wages and savings, and the gap between them is the
pressure everyone else in the town reads.

Files: `open/agents/purse.js` (`purse`, `billsOf`, `gap`, `FOOD_SHARE`), `social/econ/econ.js` (the economy model:
wages, rents, loans), `social/econ/spatial.js`, `regimes.js`, `ideas.js`. Ledger: `social/town.js pay()` (T.flow).
Game: the person card's means, the grocer boards, the till (open/till.js) where he pays.

## Channels
| with | channel | state |
|---|---|---|
| shared → money | the rest-day sim charges each home's bills a day at a time from its purse (together.js), now the purse's own sum (purse.js billsOf) | built (34 W4), one sum 2026-12-09 (35) |
| money → politics | the ward rate and last year's debt are in the need (council.js rateDue, owesRate) | built (34 W15) |
| markets → money | a would-be grocer weighs the shop against what earners in the ward earn (found.js) | built |
| money → body | a day down sick is a day's pay lost (clinic.js sickDaysKnown) | built 2026-12-09 (35) |
| body → money | the clinic's fee is weighed against the purse (clinic.js) | built (34 W13) |
| money → media | the paper the home took is in its need (together.js papersKnown) | built 2026-12-09 (35) |
| media → money | the grocer board: homes short this year (world/priceboard.js) | built (34 W7) |
| animals → money | homes short of the year's need throw out fewer scraps (strays.js) | built (34 W12) |
| mind → money | the purse gap is a person's money stress; past the food share it is hunger (temper.js econOf → lod.js setEcon, fed daily) | built 2026-12-09 (35) |
| play → money | he pays at a till through the same ledger (open/till.js, town.js pay) | built |
| physics → money | a knock's repair bill is paid out of the household's money now, what it cannot pay it owes (purse.js spend, h.owes, read by the purse) | built (35 A) |
| money → nature | a labourer is not paid on a day of heavy rain (purse.js rainedOff) | built (35 A) |
| money → municipal, buildings | a private waste collector where the ward's point is not cleared; the building's upkeep (purse.js wasteBill, fabric.js upkeepOf) | built (35 A) |
| money → play | how far wages sit from the mean follows the economy slider (purse.js incOf, settings.js swing) | built (35 A) |
| money → space | each earner's commute: bus fare, fuel, a vehicle bought only out of room in the budget, and none while in debt (social/travel.js); the year's travel is next year's bill (h.trav) | built; the debt rule 2026-12-10 (35 money r1) |
| money → society | a renting home whose full week of pay cannot meet the floor and the rent moves to a cheaper home that fits, before it is priced out of town (town.js housing) | built 2026-12-10 (35 money r1) |
| money → mind | stress feeds back into what a person spends: above the floor a home spends its share of income only out of what the bills and a month's buffer leave (town.js households) | built 2026-12-10 (35 money r1) |
| open | technology and culture (wait for the owner) | open |

28 of 28 directed links on the map with the other built systems (2026-12-10), each with a use above.

## Pillars
| # | pillar | before | after | evidence |
|---|---|---|---|---|
| 1 | Dimensions | 2 | 2 | floor of living, child share, rents and loans from kit.js; food share 0.4 (Engel, check: true); a month's buffer and a quarter of debt a year [est] |
| 2 | Location | 1 | 2 | money changes hands at real counters: the post office, the grocers, the clinic and the police outpost tills (open/till.js), in the buildings on the plan; rent is the home's own (map rent) and the commute's cost runs on the real km to work (travel.js). No wage paid at the workplace, no bank |
| 3 | Look | 1 | 2 | the coin pill on the HUD and the shop card's purse, the grocer price boards on the street; the person card's purse line. No coins in the hand, no notes |
| 4 | Interaction | 2 | 2 | he pays at tills through the town ledger; prices quoted before he says yes |
| 5 | Sound | 0 | 2 | a recorded till sound at every sale (audio.js fx 'till', media/amb); the card said none, it was there. No coin foley in the hand |
| 6 | Society | 2 | 3 | measured on the history run (money-debt.mjs, town.mjs mc over 12 seeds): 15% of homes in debt (12-18% by seed; was 91%), wealth Gini 0.86 (was 0.96); an over-rented home moves to a cheaper one; the paper drops out of short wards (media-town) |
| 7 | Seeds | 2 | 2 | deterministic per seed (town.mjs same seed same hash; econ M8 same economy) |
| 8 | Time/state | 2 | 3 | debt is carried year to year and worked down (a quarter a year), a month of bills kept in hand, last year's travel is this year's bill, the purse's debt share falls as it is paid |
| 9 | Life | 2 | 2 | short homes drop the paper, worry, feed fewer dogs; sick days and rain cut pay; a home in debt buys no vehicle |
| 10 | Systems | 1 | 3 | 28 of 28 directed links with every built system, each with a real use in the channel table (technology and culture wait for the owner) |
| 11 | Collision | n/a | n/a | money has no body |
| 12 | Performance | 2 | 2 | per household, reading only caches; the purse parts add six sums, no new loop |
| 13 | Readability | 1 | 2 | the person card's purse line: what the home needs this year, biggest part first (living, rent, rate, upkeep, debt...), what it has and what it owes, the same sums the sim uses |
| 14 | Meaning | 2 | 2 | the one pressure everyone in town feels, readable at three scales |
| 15 | Edge cases | 1 | 3 | debt no longer clipped: it is a bill in the purse (a home 117k in debt needs 79k this year, 50k cleared); the books balance to the coin (town.mjs, money-debt.mjs); stale pay is no longer read as income; a home whose full pay cannot meet floor and rent moves; no vehicle bought in debt; no earner at all still falls short (left open, below) |
| 16 | References | 1 | 1 | food share flagged to source (check: true); the floor of living, the buffer and the debt rate are estimates. Not raised |
| 17 | UI/UX | 1 | 2 | the purse line sits in the person card's grid (same on touch: a tap opens the card); the wallet pill shows coins and the bag. Not checked at iPad size |

After money round 1 (2026-12-10): [2,2,2,2,2,3,2,3,2,3,2,2,3,2,3,1,2], Collision n/a = 36/16 = **2.25: not passing** (References 1; average under 2.5).
The debt bug, found and fixed: the history run spent 40% of income above the floor whatever the purse held, read last year's pay as this year's, kept the year's travel out of the bills and never pulled members' savings to clear the household's debt. Nine homes in ten ended in debt (median -246,762) and the purse clipped it to 0. Now 15%, median +4,069; the books still balance to the coin. town.mjs: 939 passed, 14 failed (was 938/15; the failures are its population band of 250-350 people, which the town outgrew before this change). econ.mjs M4 and M8 fail the same before and after.
Round 2 needs: References to 2 (a source for the floor of living and the food share), and four more 3s (Seeds, Life, Readability, UI are the nearest).

Money round 2 (2026-12-10): the town against MoSPI's HCES 2023-24 fact sheet (urban India).
- Found: earners worked only for the floor of living, so 9 in 10 spent exactly the floor; consumption Gini 0.07 against the survey's 0.284. The floor (7e3, Rs 5,833 a month) sat near the urban median, not a floor.
- Fixed: the floor is the urban poorest 5% (Rs 2,376 a month = 2,851 tha); earners also work for what their home spends above it (LIVING.share 0.4, left untuned); food a head is the survey's urban mean (FOOD, Rs 2,776 a month) for grocers' takings and the price boards; FOOD_SHARE 0.397 from the survey.
- Result over 5 seeds (money-hces.mjs): mean Rs 7,574-7,970 a head a month (survey 6,996), Gini 0.257-0.269 (0.284), poorest 5% Rs 2,049-2,166 (2,376), richest 5% Rs 17,108-18,184 (20,310). Debt 6% of homes, wealth Gini 0.69 (was 0.90), books exact.
- Rescored: Dimensions 3 (every money size in rupees against one survey, level and both tails), Seeds 3 (each of 5 seeds lands in the survey band, each different), References 2 (floor, food, food share sourced; BUFFER, DEBT_PAY [est] and HOME, PLOT, SITE_RENT, BUSINESSES still check: true).
- [3,2,2,2,2,3,3,3,2,3,n/a,2,3,2,3,2,2] = 39/16 = **2.44: not passing**. Every pillar is at 2 or more; the average is short by one point.
- Round 3 needs one more 3. Nearest: Life (the day sim's purse counts only the floor, so a home that wants more does not work more days: make together.js restDays read the same wants), then Interaction (haggling or credit at a till), then UI (check the purse line at iPad size).
