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
| money → life | a home works days for what it wants above the floor as well as for the floor: the day sim's purse reads the same wants as the history run (town.js wantsOf, together.js payWorth), and the person card says how much of it the home spent | built 2026-12-10 (35 money r3) |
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

Money round 3 (2026-12-10): Life, and References against sources.
- Life: the day sim's purse (together.js restDays) counted only the floor, so a home that wanted more did not work more days. It now reads town.js wantsOf, the same wants incomes works for: a coin short of a want is felt at 0.4 of a coin short of the floor (WANTS.weight, a shape), and a home spends out of its wants day by day above a month's buffer. Paired run, same earners with and without (money-life.mjs, n1m21n, 821 earners): town 17.4 -> 19.3 h/week; the rise against want/need, Spearman 0.44; lowest quarter +0.7 h/week, highest +3.8; floor shortfall 0.0188 -> 0.0190 (unchanged); homes spent 5.1% of what they wanted. The person card's year line says "spent Xk of the Yk it wanted above the floor". A year of rest 7-13 s.
- DEBT_PAY sourced: a home in debt pays up to half its income a year (RBI Master Direction on microfinance loans, 2022: repayments capped at 50% of household income); was a quarter of the debt [est]. Same cap in the purse (purse.js). money-debt: 5% of homes in debt, wealth Gini 0.65, books exact; money-hces still passes on all 5 seeds (mean Rs 7,613-8,186, Gini 0.252-0.265).
- BUFFER (a month of bills in hand) not replaced: no sure source found. It stays a shape (S).
- Ours beside each reference (money-refs.mjs, 5 seeds; OFF = outside the band, open):
  - rent share of spending about 50% against HCES 2023-24 urban 6.58% (MoSPI press note): OFF
  - homes owned 4% against Census 2011 urban 69.2% (Housing in India compendium): OFF
  - HOME rental yields 4.48-4.52% against ANAROCK Q1 2024 2.9-4.45%: OFF, just above
  - shop gross output Rs 13.2 lakh a year against ASUSE 2023-24 Rs 4.92 lakh per establishment: OFF (2.7x)
  - value added a worker Rs 3.0 lakh against ASUSE Rs 1.50 lakh: OFF (2.0x)
  - start capital Rs 3.4-3.8 lakh against ASUSE fixed assets Rs 3.24 lakh per establishment: in band
- Found: rent is not set by HOME but by the housing equilibrium. Newcomers come and renters leave at rent <= (1 - HOUSING.origin) x pay, so rent settles near 46% of pay whatever HOME says (rebasing HOME tripled the town and rent share went back to 50%; origin 0.70, the PLFS rural/urban pay ratio, shrank it and left the share at 43%). HOUSING.origin 0.54 is a rural/urban MPCE ratio used as a pay ratio, though urban MPCE already includes rent. Fixing it needs a housing round (ownership, the origin rule), not a money constant. PLOT and SITE_RENT have no sure source yet (no construction-cost table read).
- town.mjs 938 passed, 15 failed (baseline 939/14): the one new failure is mc10 building 112 of 203 plots (cap is half); the rest is the old population band and the 3 s budget. media-town passes.
- Rescored: Life 2 -> 3 (a paired causal run, and the card line). References stays 2: ours now stands beside every reference, but rent, tenure and the shop sizes miss by 2x and more.
- [3,2,2,2,2,3,3,3,3,3,n/a,2,3,2,3,2,2] = 40/16 = **2.50: passes**. Every pillar at 2 or more; average 2.50. Systems passing: physics, media, money (3 of 15).
- Open for money: References to 3 needs the housing round (rent share, tenure) and the shop sizes.

## Physical round (35, 2026-12-10): the A-frame and the change on the counter
- **A-frame chalkboard** (world/priceboard.js AFRAME, signs.js board hand): the grocer's board now stands on the
  pavement as two chalk panels hinged at the top in a timber frame on four legs, 1.0 m tall, faces 12° apart, the same
  lines on both faces, set across the pavement so they read up and down the street. The chalk is by hand: each line a
  little off level, a dry double stroke, faint smears of old chalk. tests/physical-props.mjs: 20 of 20 built right.
- **Change on the counter** (world/kits/shopgoods.js till): a steel dish of coins by the register (some stacked, the
  rest spilled), a short pile of folded notes under a coin. On every till (grocers, chemists, kiosks).
Not yet: coins in the hand when he pays. Scores unchanged until seen in the game.

## The price book (2026-12-11, owner's order: no outside or national figures)
Every money number now comes from the town itself (`social/prices.js`, an allow row each).
- A day of plain work is 75 tha (the size of the coin). Everything else is counted in that work.
- Food, fire, cloth, pots, building, vehicles and fuel are the labour the recipes take (`econ/goods.js`).
- Trade pay is plain pay plus what its years of learning have to earn back. Rent is the bank rate on the home plus wear.
- Each town draws its own soil, woods, bank rate, land price and countryside pay from its seed.
- What a home wants above the floor, keeps in hand, pays on a debt, hands into the pot, and what an hour on the road is
  worth to a person now follow its people's temper. They replace LIVING.share, BUFFER, DEBT_PAY, CONTRIB, VOT and FOIR.
- `money-hces.mjs` and `money-refs.mjs` (checks against Indian surveys) are removed. `money-prices.mjs` replaces them:
  five seeds, each with its own prices, every shop able to keep its keeper, 99-100% of homes meeting the floor.
- Against before, over 12 seeds (town.mjs): 1,124 people (1,296), 46 shops (52), 3% of homes in debt (5%), wealth
  Gini 0.73 (0.67), 6% of homes owned (4%). Books balance.
- The scores above that rest on survey figures (Dimensions, Seeds, References) have not been scored again.
- Still leaning outside: the council's collection weights are set to one city's rate (council.js WILL), and the birth,
  marriage and schooling rates over the years (kit.js ERA) cite censuses. Neither is a price.
