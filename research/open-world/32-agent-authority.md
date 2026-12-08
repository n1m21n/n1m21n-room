# Plan 32: the agents hold the city (2026-12-09)

Owner: "agent driven development: sims in the city have full authority and power over the city."

Rule: nothing stands in the town unless the agents founded it, and they found a place only when it takes more off a
want they feel than it costs them. A place that reaches no measured want is never founded. Each handover takes a
group out of the planner's table (townplan `AGENT_GROUPS`) and gives it to `open/agents/found.js`.

## How a founding works (found.js)
- Each year, each ward weighs one more place of each kind it knows how to run.
- relief = the want it lowers, per person-day, from the services' own model run on to where it settles (deficit squared).
- cost = the lot's yearly rent + its staff's pay, shared per head of the ward, felt as a rise in each household's
  money deficit (squared, the census's own money want).
- Best kind with relief > cost is founded (one per ward a year) on the home lot nearest the ward's households.
- The game builds the same lots: `tests/lab/tools/found.mjs` runs the game's seed and writes `world/founded.js`;
  `found.mjs --check` fails when it is stale.

## Step 1 done: health
| | table (before) | agents (now) |
|---|---|---|
| health places | dispensaries, health centre, nursing homes, hospital, ~20 clinics, chemists, vet | 14-15 clinics, founded 1967-76 |
| health felt (5 seeds) | .0308 | .0321 |
| health with none founded | | .087-.100 |
| clinic within 400 m (game seed) | 90%+ target | 97% |
Chemist and vet are gone: no want the agents feel reaches them.
Total felt cost rose ~5% (warmth, food): the town's layout changed with the big health footprints gone, not the
founding (same rise with founding off). It is the next want to work on, not tuned away.

## Still not the agents' (the handover order follows the census)
| what | where | which want would decide it |
|---|---|---|
| market group (grocer, markets, cold storage) | townplan FACILITIES | food, larder (spoilage, trips) |
| education group | FACILITIES | money (skill speeds earnings) |
| play, culture group | FACILITIES | belonging |
| utility group (water, sewage, waste) | FACILITIES | health (sanitation risk) |
| safety, civic, transport | FACILITIES | not measured yet: measure first, then hand over |
| how many people, how many turns | townplan POP, SPIRAL | households arriving and building |
| lot size, floors | townplan BANDS | what each household can afford to build (econ builds houses) |
| coverage figures (1800 a clinic ...) | city_services.js | the place's own capacity (staff hours x visits) |
| who is in a building, when | occupancy STAFF/VISIT/HOURS | the agents' own days (together.js) |
| signs, festivals, faith rooms, dress | signs.js, events.js, kits | plain defaults; only what agents want |
