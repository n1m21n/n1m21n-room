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

## 1. rest (56% of all felt cost)
| hardcode | file | what it writes | what should decide it |
|---|---|---|---|
| DAY.commute for 119 workers | social/day.js DAY | 0.4 h each way | the walk to their workplace; the place is not built (city jobs: labourer 19, driver 17, mechanic 13, clerk 12, electrician 8, guard 8, ...) |
| DAY.workLen [8, 9.5] | social/day.js DAY | the longest day a worker can choose | the place's own hours: when its customers come (market: when buyers come) |
| DAY.workStart [8, 10] | social/day.js DAY | when work starts | when the place needs them (crowded.js already lets commuters pick an hour) |
| dayOf dice ×35 | social/day.js | waking, leaving, errand lengths | energy, job hours and commute |
| vacationOf | social/day.js | a trip away | tired and able to pay |
| RUSH ×63 | world/events.js | rush-hour table | when people leave (crowded.js) |
| WANT.money = 2 | open/agents/together.js | pay vs body, calibrated to ILOSTAT 48 h | a calibration to check, not a behaviour: keep, cite |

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
