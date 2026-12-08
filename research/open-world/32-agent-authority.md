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

## Step 2 done: food sellers (grocer, weekly and covered market out of the table)
A seller opens on the lot that would win the most buyers from where they shop now (buyers go to the nearest), if the
margin on their food (FOOD_SHARE of the floor of living, the grocery margin) beats the rent and the ward's median
earning; a shop that no longer pays is closed. Game seed: 1960s 9 open, then 34 / 27 / 42 / 69 / 96 / 83 a decade
with 19 / 14 / 19 / 30 / 45 / 38 closed; 195 standing for 50,000 (table: 1 per 1,000, ~50).
| 5 seeds | table | step 1 | step 2 |
|---|---|---|---|
| total felt | .2888 | .3046 | .2958 |
| home to nearest food seller | | | median 24-29 m, worst 104-146 m |
The larder want does not move yet: the daily agents (together.js) still live on the old street town. Next: put them
on the plan so their trips are to these sellers.

## Still not the agents' (the handover order follows the census)
| what | where | which want would decide it |
|---|---|---|
| rest of market group (wholesale, cold storage, hotel, industry) | townplan FACILITIES | food (spoilage), money (jobs) |
| education group | FACILITIES | money (skill speeds earnings) |
| play, culture group | FACILITIES | belonging |
| utility group (water, sewage, waste) | FACILITIES | health (sanitation risk) |
| safety, civic, transport | FACILITIES | not measured yet: measure first, then hand over |
| how many people, how many turns | townplan POP, SPIRAL | households arriving and building |
| lot size, floors | townplan BANDS | what each household can afford to build (econ builds houses) |
| coverage figures (1800 a clinic ...) | city_services.js | the place's own capacity (staff hours x visits) |
| who is in a building, when | occupancy STAFF/VISIT/HOURS | the agents' own days (together.js) |
| signs, festivals, faith rooms, dress | signs.js, events.js, kits | plain defaults; only what agents want |

## Step 3 (2026-12-09): the daily agents live on the plan

The daily agents (together.js: work hours, shopping, meeting ties) moved from the old street town to the plan.

- **Homes:** a household's home is its lot (spatial.js).
- **Choosing a lot:** a household now picks its own lot, which used to be a random draw. Among the free lots built by that year, it takes the one nearest the ties it has already housed (graph.js ties, weighted by the tie). A household with no tie housed yet takes any free lot.
- **Walks:** measured along the plan's streets, on the crowd_flow walk graph with Dijkstra.
- **Shops:** a household shops at the nearest shop the agents opened (found.js). A shop holds food on any day its keeper opens it. Buyers come in its hours, so the fill is the share of the town's sellers who opened that day.
- **Meeting:** there is no single square. Each person may go to their own shop or to any shop their ties use. They learn how many ties they find at each and go where it pays after the walk.
- **The plan has no outdoor seats:** the street sit-out option is gone on the plan until something builds seats.
- `onPlan(T, E, plan)` (reach.js) switches a town to the plan. The census uses it, and `PLAN=0` gives the old street town.

### Census on the plan, 5 seeds (econ-1..5)

| want | old street town | plan |
|---|---|---|
| belonging | .014–.049 | .117–.233 (top on 4 of 5) |
| larder | .041–.043 | .099–.107 |
| lonely share of adults | 0–3.6% | 7.7–16.9% |

How I got there:

- **Random lots:** 95% lonely. Kin lived far apart.
- **Lots near ties:** 76% lonely. Shops are ~25 m apart, so even neighbours used different ones.
- **Choosing where to meet:** about 15% lonely.

**Reading:** the plan town gives the agents no common place where many ties turn up. The old town had one square for everyone.

**Next want:** belonging, a place to meet. Hand the play/culture group (parks, common, halls) to the agents, so meeting places are founded where ties converge.

**Not yet wired:**
- The game's TOWN still runs the daily agents on the old street town (main.js does not call onPlan).
- Non-shop jobs have no place on the plan, so their commute is the old guess.
