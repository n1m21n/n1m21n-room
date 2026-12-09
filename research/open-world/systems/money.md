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
| money → physics, nature, municipal, buildings | a knock's repair bill, a crop or a flood's cost, a public payroll, rent from the building's size and state | open: no repair price, harvest or building condition yet to read |
| money → mind | stress feeds back into what a person spends | open: spending is the floor of living, not chosen |

14 of 28 directed links on the map (35).

## Pillars
| # | pillar | before | after | evidence |
|---|---|---|---|---|
| 1 | Dimensions | – | 2 | floor of living, child share, rents and loans from kit.js; food share 0.4 (Engel, check: true) |
| 2 | Location | – | 1 | money lives in homes and tills; no bank, no wage paid at a place |
| 3 | Look | – | 1 | seen only as words: the card's means, the board's "short this year" |
| 4 | Interaction | – | 2 | he pays at tills through the town ledger; prices quoted before he says yes |
| 5 | Sound | – | 0 | no coins, no till bell |
| 6 | Society | – | 2 | every household's purse drives rest days, shops founded, dogs, rates and mood |
| 7 | Seeds | – | 2 | deterministic per seed; econ-1..5 runs |
| 8 | Time/state | – | 2 | a year's need, bills a day at a time, debt carried to next year |
| 9 | Life | – | 2 | short homes drop the paper, worry, feed fewer dogs; sick days cut pay |
| 10 | Systems | – | 1 | 14 of 28 directed links |
| 11 | Collision | – | n/a | money has no body |
| 12 | Performance | – | 2 | per household, reading only caches (no purse inside purse) |
| 13 | Readability | – | 1 | "short" and means only; no breakdown of where a home's money went |
| 14 | Meaning | – | 2 | the one pressure everyone in town feels, readable at three scales |
| 15 | Edge cases | – | 1 | negative money is clipped to 0, which hides debt; the town-wide ledger is not checked (rule 3) |
| 16 | References | – | 1 | food share flagged to source; the floor of living is a shape |
| 17 | UI/UX | – | 1 | readouts only; no purse view for a household |

Average 1.44 (23 / 16, Collision n/a). **Not passing** (Location, Look, Sound, Systems, Readability, Edge, References, UI under 2).

## Lift list
1. Edge: the ledger check (rule 3: town money in = out + held) and debt kept as debt, not clipped.
2. Readability and UI: a household's purse on the person card (needs, bills, what is left), the same numbers the sim uses.
3. Sound: a till bell and coins when he pays.
4. Location: wages paid at the workplace on pay day, rent paid at the door.
5. Systems: rent from the building (buildings), repair bills for knocked things (physics).

## Pattern register (rule 8)
| scale | pattern to see | held back |
|---|---|---|
| person | a sick week shows as a shorter purse, then a worry | |
| ward | a ward with falling wages goes short on its rate, its park shuts, its dogs grow | |
| town | the share of homes short follows a skewed spread, not a bell (rule 6: spread over econ-1..5) | held back: not yet measured |
