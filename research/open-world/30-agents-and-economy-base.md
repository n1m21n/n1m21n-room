# 30 · Agents and economy are the base (owner, 2026-12-08)

Status: signed off by the owner 2026-12-08. Run back to back from step 0.

> "It should be driven by the agent mind, agent consciousness, all of the world. Nothing should be hard coded."
> "Agent simulations, economy simulation, financial simulations ... that is the base that will drive it."

The game is not an open world that has people in it. It is an agent, economy and money simulation that we can walk
around in. Design can always improve later; the base has to be right first. This plan adds to plan 28 (the agent rule)
and slots into plan 29's engine order. Plan 29's source doc ("The Agent Engine", Claude Doc) could not be read from
this session; its steps are taken from plan 29's summary.

## The rule (continues plan 28's 1-8)
9. **Three sims are the base.** Agents (minds, days, ties), the economy (goods, stock, work) and money (wages, prices,
   savings, debts). Everything on screen reads them.
10. **The calendar changes wants, never the screen.** Workday, weekend, holiday, festival, rain: they change what
    agents want. Fewer cars on a festival morning happen because fewer drivers chose to drive, not because a table
    says so.
11. **A want is served end to end.** Need → plan → resources (money, stock, a vehicle) → the walk or drive → the act's
    animation → the result in the books. A missing link is the next thing to build (plan 28 rule 8).
12. **Tables only for physics, biology and calibration.** IDM ranges, grams, kcal, sunrise, the moon, each with a
    source. Real festival dates and shop hours are no longer allowed, not even as a check: they are behaviour
    (tightened by plan 31, owner 2026-12-08). A table that decides how many, when or how much is a bug.
13. **Keep what works, then build on top.** Finish the work in flight without breaking it. Then agents, then the
    economy, then the animation, characters and buildings that serve what agents want.
14. **Nothing is built until an agent needs it** (owner, 2026-12-08). The chain is always:
    need → the system around it → the economy around that → the objects and design → feedback. Feedback changes
    the needs, and new needs ask for new things. Police exist because people felt unsafe, a hospital because health
    kept falling, a temple or park because people needed peace of mind. A building, institution, service or object
    with no need behind it is a bug, the same as a table that decides how many.

> "If the agent needs something, then only we build the system around it > economy around > actual objects/design
> work > loop/feedback. This way their needs will evolve and hence we would need new things. Extrapolate to
> everything."

The owner's message said "peace of mind → hospitals" a second time; this plan reads it as places of peace (temple,
park, ghat, a quiet corner), since health already has the hospital. Say so if that reading is wrong.

## Needs build the town (rule 14 for everything)

How one need grows into a place. A ward's **pressure** for a need comes from the sims (who is sick, robbed, stressed,
hungry, far from work). When pressure stays high long enough and someone can pay (the town treasury from taxes, a
donor, a trader who sees custom), the smallest answer is born first (a healer, a watchman, a shrine). It hires people,
buys supplies and takes a lot. It grows a size only when the pressure is still there, and closes when it can't pay.
Real norms (URDPFI, Indo-HCM, CPHEEO) are the calibration check on the result, never the cause.

| Need agents feel | Signal the sims already have | System (smallest → largest) | Economy around it | Objects and design | Feedback: what it changes, what new need it makes |
| --- | --- | --- | --- | --- | --- |
| Health falling | `town.js` health, `city_services` disease and sickLoad, age | healer → clinic → health centre → hospital | fees, doctors' and nurses' wages, the chemist's stock | clinic room, beds, ambulance, chemist shelf | fewer deaths, longer lives → elder care, more people → housing |
| Safety (vigilance) | theft and fights from poverty and crowding (not yet a signal: build it) | watchman → beat constable → police post → station | wages from taxes, fines | chowki, uniform, jeep, barricades | less theft; arrests → a court; jams on busy roads → traffic police |
| Peace of mind | `mind_lite` stress, grief from deaths in the household | quiet corner → shrine → temple, park, ghat | donations, the priest's living, flower and sweet sellers | shrine, temple, benches, trees | calmer moods; festivals gather there → crowds → stalls, traffic, parking |
| Hunger | econ hunger, household stock | hawker → kirana → market → mandi | stock, prices, wages, credit at the shop | cart, stall, shop shelves, sacks | fed; surplus money → eating out → dhaba, chai stall |
| Getting places | trips in `day.js`, distance to work | path → road → buses, autos → signals | fares, fuel, mechanics, the bus company | roads, vehicles, stops, signals, petrol pump | the town can spread → more roads; jams → signals, flyover |
| Clean water, waste gone | `city_services` sanitation, econ wasteOut | well → tank → water works; heap → sweeper → waste yard | water tax, sweepers' wages | handpump, tanker, pipes, bins, truck | disease falls → health pressure falls |
| Learning | children in households, craft skill | an elder teaches → school → college, ITI | fees, teachers' pay | school room, slates, uniforms, bus | skilled jobs → new trades → new shops |
| Money kept safe, credit | savings, debts in `town.js` | moneylender → co-op → bank | interest, loans | ledger, counter, safe, ATM | homes and shops built on loans; debt stress → peace-of-mind pressure |
| Company, belonging | ties in plan 29 step 6 | a bench → chai stall, adda → community hall | the stall's trade | bench, stall, hall | ties grow; gatherings make festivals bigger |

The same chain holds for anything not in this table: name the need first, then the signal that measures it. If there
is no signal, building the signal is the first step, not the building.

## Where the game is today (audit by reading the code, 2026-12-08)

| What you see | Comes from today | Should come from |
| --- | --- | --- |
| Cars and two-wheelers on a road | `world/roadspec.js` DENSITY per road class × length (townlife.js 117). No hour, no kind of day: 3 am and a festival look like a Monday | Agents whose day has them on that road now, in their own vehicle |
| Walkers on the spiral town's roads | The same DENSITY table (townlife.js 132) | Agents on foot on that road now (`social/day.js` crowdAt, which the old street world already used) |
| A walker's mind | `lod.js` minds are told where the body is (main.js ~2171): the mind follows the body | The body follows the mind's plan |
| Holidays in people's days | `day.js` kindOfDay: its own random rest days; it never sees festivals | One calendar: `world/events.js` festivals + the town's rest days, read by day.js |
| Shop open hours | `world/hours.js` table per type and era | The shopkeeper's day; hours.js stays as the real-world check |
| Prices at counters | `open/till.js` FEES, base price ± 15% seeded | The town's money and stock |
| The economy | `social/econ/` (goods, recipes, trade, ideas, politics) runs only in node tests; the game never runs it | Runs with the game, feeding stock, wages and prices |
| Errands | `open/errands.js`: a hand-written list, for the player only | Townspeople's own wants; the player's errands are their asks |
| Festivals | `events.js` real dates (fine: a fact, like the weather) | What people do on them comes from their wants (outings, temple, shopping) |
| Police, hospitals, temples, schools, ~75 facility kinds | `world/townplan.js` FACILITIES by URDPFI norm (one per ward, n per town), placed up front; `social/econ/city_services.js` couples all of them to the sims | Born from ward pressure when someone can pay (rule 14); FACILITIES becomes the norm check. `social/econ/ideas.js` already invents institutions only when a need triggers: grow from that pattern |

Already agent-driven, keep and build on: `social/town.js` (about 300 people, 60 years of households, jobs and money,
every coin through pay()), `social/day.js` (a chain per person from archetype, household and kind of day, incl.
vacations and outings), `open/mind_lite.js` (motives, acts), `agents/space.js` + `agents/temper.js` (plan 28 bodies).

The surface went backwards once: the old street world's walkers followed the town's day; the spiral town's roads
switched to the density table.

## Order (merged into plan 29)
0. **Keep.** Finish plan 29 step 3 (traffic on space.js) and commit. Nothing below starts until traffic@1-4 and
   space@1-3 pass.
   Until step 3 the roads carry the DENSITY table's load, which is past critical density (about 9 vehicles per 100 m
   per lane on road 0, critical about 4.5). So the lab tests the machinery at two loads: the table's (no wait-loops,
   no overlap, nobody stuck for good) and one below critical (queues discharge near saturation flow). The load is a lab
   input standing in for agent demand, never a game rule.
1. **Hardcoding scanner (tool).** Lists every literal on the screen side that decides how many, when or how much,
   each tagged physics, calibration (with source) or behaviour. Allowlist, not greps. The behaviour rows are this
   plan's backlog; the count goes in the tracker.
   **Need audit, same tool:** every building, institution, service and placed object names the need that justified
   it and the signal that measures it. Rows with no need are backlog too.
   **Done 2026-12-08.** `site/tests/lab/tools/hardcode.mjs` + `hardcode-allow.mjs`, lab row `hardcode` (ratchet).
   638 sites: shape 424, calibration 66 (some marked check: an estimate to source), physics 46, tool 32, mind 10
   (dice inside one agent's own choice), behaviour 60. Backlog by step: 2 (calendar, lit windows, who is home) 11,
   3 (trips, PTURN, DENSITY) 5, 4 (prices, stock, vehicle ownership, reserves) 18, 4b (town size, rings, land use,
   facilities, which shop opens) 11, 5 (staff, visitors, busyness, parked cars) 15. Needs: 59 of 74 facilities have a
   signal; 15 have none yet (safety: police, fire, court; vet, post, telephone, substation, petrol pump, hotel, old
   age home, orphanage, women's hostel, goods yard, jetty). Safety is the first signal to build (theft and fights).
2. **One calendar.** day.js reads festivals and holidays from events.js. Lab: a festival day changes people's chains.
3. **Bodies follow minds** (plan 29 step 4, lab town of 50 for a full day from data). Road windows ask "who is on
   this road now, and how" instead of DENSITY. Lab: one road at 9:00 on a Monday vs a festival. Cars drop; beach
   and temple walkers rise. No line in townlife.js names a holiday.
   **Congestion is felt, not capped** (owner, 2026-12-08: "if there are too many cars, agents would avoid travelling at
   that time since it would affect their mood"). A trip's time lost and stress go into the person's memory; the next
   day's plan weighs them: leave earlier or later, walk or ride instead, combine errands, or skip the trip. Traffic
   settles where people stop choosing to add to it (the departure-time choice of Vickrey's bottleneck model, played
   day to day). No density cap, critical-density rule or "too many cars" check exists anywhere in the code; the lab
   shows the peak spreading over a week of days. Driver choices on the road (wait for a jammed turn or go on and turn
   later) come from the driver's temper (plan 28), not a fixed distance.
4. **Economy live** (new, before plan 29 step 5). The economy steps weekly with the game (or a seeded snapshot at
   load). Shops hold stock; prices and wages come from it; till.js FEES become the calibration check.
   Lab: a family's week: wages in, groceries out, ledger whole to the coin.
4b. **Needs grow the town** (rule 14). Ward pressures from the sims (health, safety, peace of mind first); a
   facility is born smallest-first when pressure holds and someone pays, hires, buys supplies, takes a lot, and
   grows or closes by its own books. The 60-year history run decides which facilities stand when the game loads.
   Lab: a town with no clinic → sickness rises → a healer, then a clinic, appears → deaths fall → the clinic's
   books balance; a calm, safe town grows no police station.
5. **Errands both ways** (plan 29 step 5, buildings as offers). A townsperson wants groceries → walks or drives →
   queues → the buy animation → stock falls → home → eats. The player's errands come from these wants.
6. **Then plan 29 steps 6-9** (ties, gatherings, town dials, animals and weather) on the same base. Only then new
   animation, characters and buildings, picked by what agents want and can't do yet.

Each step: a lab case in `site/tests/lab/cases/` first (node, seconds, outcomes not code paths), then one browser
play gate. Cost: chains for 300 people are pure data; only bodies near the player are Full detail.
