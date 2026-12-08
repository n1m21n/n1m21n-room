# Hardcodes, ranked by the want they distort (2026-12-08)

The process: measure wants (tests/lab/tools/wants.mjs, 4 s), take the top want, find the hardcodes that feed it, replace
each with the real place or the agent's own choice, re-run the census. A hardcode is done when the number it wrote is now
read off a built place or chosen by an agent, and the census says whether that place meets the want.

Source of the list: `node tests/lab/tools/hardcode.mjs --all` (57 behaviour sites) plus the calibration tables that
decide behaviour.

## Done
| hardcode | was | now | census |
|---|---|---|---|
| CARRY.tripHours | 1 h | walk home → market and back (reach.js) | rest .421→.405, larder .050→.047, belonging .064→.054 |
| DAY.commute (35 workers with a real place) | 0.4 h | walk home → workplace | (same run) |
| stall count | unlimited | the built street's 9 stalls; extra sellers carry CARRY.kg | 4+ stalls meet larder; agents want no more |
| WANT.money = 2 | pay vs body knob | each earner works the share of the day the household's bills still need; purse pays daily, a shortfall is felt; look-ahead 7 d (lowest felt of 1-365 d) | money .54→.13; 21 h/wk (ILOSTAT 48 check now fails, honestly) |
| shelter census | 'no house of its own' = no roof | the home door the household lives in (owned, rented, built) | shelter .125→0: all 18 'roofless' rented a real home |
| disease heap | dug earth (spoil, 5.3 t) bred disease | rotting organic waste only | health .074→.053 |
| FIELD_WK cap | the town's own fields only; land ran out (fieldLeft 0, 33 of 116 households hungry) | farmland in rings out to the quarry's distance, ring k = (2k-1)× area, k haul steps (the country zone horizon.js already paints) ; drought cuts yield per labour, not area | food .051→.019, health .053→.028, warmth .024→.043; total felt .259→.212. econ M3 pit 5/10 (was 10/10), M4 build 0/10 (was 2/10), M8 3.5 s |

## 1. rest (56% of all felt cost)
| hardcode | file | what it writes | what should decide it |
|---|---|---|---|
| DAY.commute for 119 workers | social/day.js DAY | 0.4 h each way | the walk to their workplace; the place is not built (city jobs: labourer 19, driver 17, mechanic 13, clerk 12, electrician 8, guard 8, ...) |
| DAY.workLen [8, 9.5] | social/day.js DAY | the longest day a worker can choose | the place's own hours: when its customers come (market: when buyers come) |
| DAY.workStart [8, 10] | social/day.js DAY | when work starts | when the place needs them (crowded.js already lets commuters pick an hour) |
| dayOf dice ×35 | social/day.js | waking, leaving, errand lengths | energy, job hours and commute |
| vacationOf | social/day.js | a trip away | tired and able to pay |
| RUSH ×63 | world/events.js | rush-hour table | when people leave (crowded.js) |

## 2. shelter (10%)
plotBuilding, planBuildingSteps (house kind), spatial.assign (which lot), econ.ensureH (salvage), townplan BANDS/LAND/POP.

## 3. food / larder (8% + 6%)
LOCAL_SHARE, WOUT, shops.planShop (which shop opens), till FEES/priceList, satchel PRICE, STALL.kgPerDay (to cite).

## 4. health (7.5%)
townplan FACILITIES (198 numbers): each facility should be born from ward pressure.

## 5. belonging, fun
day.outingOf, visitors.planVisitors, street.galiLife (chai stall opens where people gather).

## Look only (no want depends on them yet)
parked cars, lit windows, shop shelves and heaps, traffic density, occupancy STAFF/VISIT/HOURS: each should read the
agents (who is home, who is on shift, the shop's stock) but no measured want changes with them, so they come after.
