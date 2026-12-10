# 31 · Agent theory: the first principles under plans 28 and 30 (2026-12-08)

Status: sections 1-7 signed off by the owner 2026-12-08. Runs back to back from section 8.

> "yes yes ... everything is built on top of that, if not we are not gonna do it"

**The hard rule:** everything in the world stands on physics, biology, calibrated numbers and these ten laws.
A feature that cannot be built that way is not built.

> "if the agents want they should have it, it's not necessary, why are u hardcoding it"
> "go even more fundamental in agent theory"

Plan 30 step 2 was going to wire people's days to a festival table. That is the same mistake one level down: a
calendar is something people make together, not something the world hands them. This plan asks what the smallest
set of laws is from which holidays, rush hours, prices, shops and buildings all fall out, and makes every later
step an instance of those laws.

## 1. Goal
One agent theory, about ten laws, that every behaviour in the town derives from. A thing on screen is either
physics, a number calibrated to a real source, or the result of agents following these laws. Nothing else.

## 2. Problem
- **Three minds, not one.** The room character runs a full brain (`sim/`: drives, reward, memory, neuro). Street
  people run `mind_lite`. The 50k town runs schedules written by archetype (`social/day.js`: wake 6.5 for
  shopkeepers, `day % 7 >= 5` for the weekend, 9 random holidays). The far town has no mind at all.
- **Social facts are written in, not grown.** The week, the weekend, festivals, school terms, opening hours,
  rush hours, wedding seasons and prices are tables (60 behaviour sites in the plan 30 scan).
- **Rule 12 was too loose.** It allowed "real festival dates" as calibration. A date on which people choose to
  rest together is behaviour, not physics. This plan tightens rule 12.

## 3. Scope
- In: the laws, one agent core used at every distance, the three ways agents affect each other, how a convention
  becomes a norm, then an institution, then a building, and the lab checks for each.
- Out: art, animation and the street look. They read the sims and do not change here.
- Reorders, does not cancel: plan 30 steps 2-5 become instances of these laws (section 8).

## 4. Existing constraints
- It runs in the browser. Up to 50k people far away, about 150 lite minds, and 12 full minds near the player
  (`open/lod.js` tiers).
- Deterministic: the same seed gives the same town. Lab runs headless in node in seconds.
- Keep what works (rule 13). `sim/` is the most complete mind and becomes the reference. `mind_lite` and the
  tier 2 arrays become cheaper steps of the same laws.
- Peer files get additive edits only: space.js, temper.js, 28-agents-rule.md.

## 5. Hypothesis: the laws

**Inside one agent**
| # | Law | In one line | Allowed constants |
|---|---|---|---|
| L1 | Body | Physics drains a few body stores: energy, food, sleep pressure, health, bladder. | Biology, with a source |
| L2 | Drives | A small fixed set of universal drives: the body stores plus safety, belonging, status, autonomy, curiosity and meaning. People differ only in setpoints and gains, which come from their traits. | Drive list; ranges calibrated |
| L3 | Value | An act or plan is worth the expected drive relief minus its costs (time, money, effort, risk, delay), discounted. One choice rule: softmax over values, with temper as the noise. | None |
| L4 | Expectation | Agents do not know values. They hold expectations learned from what happened, update them on surprise (prediction error), and cache habits. Memory is where expectations live. | Learning rates calibrated |

**Between agents**
| # | Law | In one line |
|---|---|---|
| L5 | Others change value | Almost every act's worth depends on what others do. There are only three shapes (below). |
| L6 | Knowing others | Agents know others only by seeing and talking, with a lag: beliefs, not truth. |
| L7 | Focal points | To line up with others you need a shared cue. Cues come from physics (sunrise, the moon, the season, harvest, the monsoon) or from shared memory (what we did last time). |
| L8 | Convention → norm → institution | A choice that keeps paying off when repeated becomes what people expect. Breaking it costs belonging and status, which is a felt drive, not a rule. When keeping a norm alive gets costly, agents hand it to a role (a council, a priest, a shop sign). An institution is just agents acting in a role. |
| L9 | Things are frozen choices | A building, road or service is an agent's investment. It is built when the expected value of serving a recurring want, summed, beats the cost for someone with money. It decays when nobody uses it. |
| L10 | One mind at every distance | The same laws run near and far. Far agents decide less often (once a day, in bulk); near agents decide every second. Detail changes, rules never do. |

**The three shapes of L5**
| Shape | Others doing the same makes it... | What grows from it | Example in town |
|---|---|---|---|
| Together | worth more | conventions: the week, a rest day, festivals, market day, language, school hours | A day off is worth more when your family and friends are off too |
| Crowded | worth less | spreading in time and space: rush hours that flatten, a second route, a new shop | Leaving at 9 costs more when everyone leaves at 9, so people learn to leave at 8:30 |
| Exchange | worth something only if the other wants what you have | work, trade, prices, money, specialisation | Wages and prices settle where both sides still say yes |

**The holiday, derived and not written**
- The value of a day off = rest relief + belonging × the share of my ties also off − the lost wage (L3, together shape).
- Nobody can be off together without a cue (L7): the full or new moon, the end of harvest, the start of the rains,
  the date it happened last year.
- Repeated, a day that paid off becomes expected (L8). Working on it costs belonging. The council makes it
  official only after most people already take it.
- Even the **week** can grow this way: the moon's quarter (about 7.4 days) is the natural cue for a shared rest
  day. The `day % 7` weekend goes away.
- The language table keeps only the names (Diwali, Eid, Founding Day). Which grown day gets which name follows
  faith and season. Dates are never written down.

**Literature behind it** (for section 8)
- Homeostatic reinforcement learning: Keramati & Gutkin 2014, already in `sim/reward.js`.
- Conventions: Lewis 1969; Young 1993 (adaptive play, stochastic stability).
- Focal points: Schelling 1960.
- Norms: Bicchieri 2006.
- Institutions: Ostrom 1990.
- Crowding: Vickrey 1969 (the bottleneck model) and Arthur 1994 (El Farol).
- Exchange and money: Menger 1892; Kiyotaki & Wright 1989.

## 6. Baseline (recorded once, 2026-12-08, commit e803935)
| Measure | Now |
|---|---|
| Behaviour sites in the scan (`tests/lab/cases/hardcode.mjs`) | 60 |
| Kinds of mind | 3 (full brain, lite mind, archetype schedule) |
| Holidays | 9 random draws plus 11 table festivals |
| Weekend | `day % 7 >= 5`, written in |
| Rush hours | the RUSH table in `events.js` plus departure times by archetype |
| Prices | the price list in `till.js`, the FEES and MARGIN tables |
| Lab | 12 cases, 3 failing (light@2-4, kept as step 3 targets) |

## 7. Success metric
| # | Check (lab, headless) | Pass |
|---|---|---|
| M1 | Behaviour sites | 0. Only physics, calibration (with source), shape, tool and mind tags remain |
| M2 | One mind | Every person runs the same law code at every tier; tiers differ only in step size |
| M3 | No want, no day off | A calm, loose-knit town (low stress, few ties) grows no shared days off in 5 sim years |
| M4 | Conventions grow and hold | A normal town grows shared rest days, and at least 80% of them fall on the same cue year after year by year 5 |
| M5 | Week grows | A shared weekly rest day appears with no `% 7` in the code |
| M6 | Crowds spread | Raising the felt cost of delay flattens the commute peak (peak/mean falls) with no table change |
| M7 | Prices clear | Unsold stock pushes the price down, queues push it up; no price list decides how much |
| M8 | Feedback builds | A need that keeps coming back leads to someone building for it (plan 30 rule 14), and an unused place closes |

## 8. Method
| Step | Builds | Laws | Replaces (backlog rows) | Lab |
|---|---|---|---|---|
| T1 | `open/agents/laws.js`: drives, value, softmax choice, expectation update. Pure, seeded, cheap enough for 50k a day | L1-L4, L10 | none yet; every later step calls it | unit checks inside the together case |
| T2 | `open/agents/together.js`: workers choose each day to work or rest. The value of resting rises with the share of their ties who rest. Expectations are keyed on cues they can see: the moon's day (29.53 d) and the sun's season | L5 together, L6, L7 | day.js holidaysOf, vacationOf, kindOfDay weekend; events.js festivalsOf dates | M3, M4, M5 |
| T3 | day.js reads T2: a person's day starts from their own choice, not their archetype | L3 | day.js dayOf chains, DAY | the light@ cases keep passing |
| T4 | crowded: departure times learned from felt delay (plan 30 step 3) | L5 crowded | roadspec DENSITY, townlife PTURN, events RUSH | M6, light@2-4 |
| T5 | exchange: wages, prices, opening hours from both sides (plan 30 step 4) | L5 exchange | till FEES/priceList, econ MARGIN, hours SHAPE, occupancy HOURS | M7 |
| T6 | norms, roles and buildings (plan 30 steps 4b, 5) | L8, L9 | townplan FACILITIES, kit TARGET_POP, LAND | M8 |

The hardcoding ratchet (`tests/lab/cases/hardcode.mjs`) drops after every step and never rises.

## 9. Trajectories
| Route | Pros | Cons | Verdict |
|---|---|---|---|
| A. Give everyone the room's full brain (`sim/`) | Richest minds | ~78 features and a GRU per person: far too slow for 50k | No: breaks L10's cost |
| B. A small shared core, three step sizes; `sim/` and `mind_lite` call it over time | One rule set; cheap far away; keeps what works | `sim/` and `mind_lite` get moved onto it one by one | **Yes** |
| C. Simulate groups (wards, crafts) instead of people | Cheapest | No individual minds: holidays become a group table again | No: breaks L10 |

What-ifs:
- If nothing lines up (no shared days in 5 years), the together value is too weak against the wage. Look at the
  numbers before touching anything. Never add a calendar.
- If everyone rests on every day of one cue, fatigue and the wage have to push back. That is the exchange shape's
  job, so T5 may come before tuning T2.

## 10. Results
**T1 and T2, first run (2026-12-08, lab case `together`)**
| Check | Result | Bar | Status |
|---|---|---|---|
| Lone worker's hours | 50.5 h/week (pay weight 2) | 48 ± 4 | pass |
| Calm town: shared days | sync 1.09 | < 1.5 | pass |
| Normal town: shared days | sync 1.09 | ≥ 3 | fail |
| A week grows | strongest repeat 32 d, r 0.10 | 6-9 d, r ≥ 0.3 | fail |

- Rest alone does not line up. That holds even with belonging pulled 50× harder (diagnostic only, not kept):
  rest goes up, but sync stays at 1.1-1.4. Two rounds with nothing new, so this route stops here.
- Why: belonging relief is a deficit, and a deficit resets after any rest. Resting alone with family and retired
  friends already fills most of it. The pull to match others is much smaller than the noise of a single choice.
- What history says: shared rest days grew out of things that need numbers on the same day, not out of rest. Market
  days (the Roman eight-day nundinae, the weekly haat) and assemblies for worship. In both, the value of going
  rises with how many others go.

### T2b (2026-12-08): the market and the square
Two rounds, nothing tuned. Fifth year of the default town, 154 workers, 29 sellers, 103 households.

| Round | What changed | Out (sync) | Rest (sync) | Sellers / buyers (sync) | Hours/week |
|---|---|---|---|---|---|
| 1 market | sellers and shoppers choose each day; takings = buyers / sellers | - | 1.0 | 1.0 / 1.0 | 45.6 |
| 2 square | friends met only at the square; value rises with turnout; learn only when you go | 0.9 | 1.0 | 0.8 / 1.1 | 44.4 |
| 2, trip 3/6/10 h | diagnostic only, not kept | 1.0 / 1.1 / 0.9 | 1.0 / 1.1 / 1.0 | - | 41 / 39 / 39 |

Nothing lines up. Households shop about 5.5 days a week, and about 60% of adults are at the square every day.
Even a 10-hour trip leaves turnout flat.

### Decision (2026-12-08, by the agents' manager, delegated by the owner)
Route (c). One dense town grows no shared days off or week, and that is kept as the honest result. M4 and M5 stay
in the lab as open targets, revisited only when the world has a ring of towns for travelling sellers. No threshold
act is built until an agent needs one (plan 30 rule: need > system).

### T3 (2026-12-08): day.js reads the agents
- `together.js townRest(T)`: four years settle, then T.year is kept day by day (rest bit, square bit), ~180 ms.
- day.js: a worker works unless they chose to rest; errands happen on the days they chose the square; a household's
  rest day is a day all its workers rest. `holidaysOf` (9 seeded days), the `% 7` weekend and `DAY.errand` are gone.
  Schools keep their own timetable (events.js) until T6.
- Town at 11:00 over 14 January days: ~100 at work every day, school shut on its own closed day, no weekend dip.
- Lab: hardcode backlog 60 -> 59 (schoolDay added as a T6 row), 0 unreviewed; light@2-4 unchanged (already open,
  T4's job); play-hud 24 checks, 0 fail.

### T4 (2026-12-08): the crowded shape, by the agents' manager
**T4.1 departures (`open/agents/crowded.js`, lab case `crowded`).** 1800 commuters due at 9:00 through one lane at
saturation flow (1800/h), 300 days, nobody told when to leave. Costs are Small 1982 (early 0.61, late 2.4 of an hour
in the car).

| Felt cost of delay (alpha) | Peak/mean departures | Vickrey's prediction | Rush length | Mean delay |
|---|---|---|---|---|
| 1 | 2.59 | 2.56 | 0.92 h (theory 1.0) | 12.1 min |
| 1.5 | 1.90 | 1.69 | 1.0 h | 9.0 min |
| 2 | 1.61 | 1.44 | 1.0 h | 7.0 min |
| 3 | 1.44 | 1.26 | 1.0 h | 5.2 min |
| road with room for all | - | - | - | 0.1 min |

The textbook rush grows on its own and flattens when delay hurts more (M6 passes). Not yet wired to the town's
own commuters (T4.2, done 2026-12-10 below).

**T4.3 turns from routes (`open/agents/routes.js`, in `townlife.js`).** The `PTURN = 0.35` dice is gone. Each driver
goes to a lot drawn by floor area (ITE) and turns where the shortest road way turns. Finding: the drivable network is
only the spiral, the radials and 4 locals (158 of 822 nodes joined); 191 cross and 64 local roads stop 6-22 m short
of it (bug B12). Agents want to reach those streets: the next piece of world to build (plan 28 rule 8).

| Case | Before (dice) | After (routes) |
|---|---|---|
| light@1 | pass, stuck 39 s | fail, stuck 61.5 s (bar 60) |
| light@2 | fail, discharge 1061, flow 0.56 | pass, 1485, 0.83 |
| light@3 | fail, stuck 80, flow 0.38 | fail, stuck 73, discharge 1026, flow 0.55 |
| light@4 | fail, discharge 987 | pass, 1145, 0.80 |
| traffic@1-4, space@1-3 | pass | pass |
| hardcode backlog | 59 | 57 |

- Junction 3 is a T: cars on the ending road must turn, so 74% of its queued green has a turner at the head by
  geometry; the rest wait on a full exit lane (diagnostic `tests/lab/tools/_turners.mjs`). Not a dice problem.
- Tried and dropped: a temper patience rule for any blocked turn (give up, drive on, re-route). It fired once at
  junction 3 and pushed junction 1 to 125 s. Removed. No bar was moved.
- Left for T4.2: cars on a road from trips under way (`roadspec DENSITY`, `townlife update:dice`, `open`), and
  `events RUSH`.

**T4.2 the town's own rush (2026-12-10, `crowded.js townRush`, test `site/tests/rush.mjs`).** The sim's riders to
jobs out of town (two-wheeler, cycle, car; walkers, bus riders and in-town jobs do not queue) each keep one employer
start (8-10) and leave by the way out nearest home: the 8 radials' outer ends and the highway's two ends. Each way out is
a Vickrey bottleneck of its lanes at 1800 pcu/h (HCM), two-wheelers 0.5 pcu (IRC:106), every rider standing for
plan people / sim people (~40). `commute()` learns each one's departure over 200 days.

| Seed n1m21n | Value |
|---|---|
| Riders queuing at a way out | 729 of 1393 commuters |
| Leaving per half hour from 6:30 | 1 · 12 · 120 · 180 · 201 · 158 · 57 |
| Peak over mean | 1.93, busiest 8:30-9:00 |
| Median queue at a way out | 0.3-1.1 min, longest at the way out with the most riders |

The queues are short: eight radials are a lot of road for 56,000 people. Nobody was told when the rush is. The day
(`day.js`) now sends each rider off at their learned hour and wakes them an hour before (`DAY.ready`), so
`tripsUnderway` (and the cars `townlife.js` puts on a road) rise and fall with it: 0 at 6:00, 130 person-hours in the
peak hour, day 100. Still a table: `roadspec DENSITY` (the split of those trips by road kind), and `events RUSH`, which
are office queues (bill days, OPD mornings), not the commute; they wait on the service-queue work.

## Wants census (2026-12-08)

Owner rule: measure what the agents want, solve the top want end to end (sim, place, design, actions, animation), measure again.
Tool: `node site/tests/lab/tools/wants.mjs [seed]`. One unit: felt cost per person-day = deficit² (L2), each deficit capped at 1
(fully deprived), averaged over the last year (econ: last 5 years), times the drive weight where one exists (reward.js).

| rank | want | felt/person-day (econ-1) | share econ-1 / town-2 / town-3 |
|---|---|---|---|
| 1 | rest (body strain) | 0.425 | 53% / 54% / 53% |
| 2 | food at home (larder) | 0.109 | 13% / 11% / 15% |
| 3 | shelter (a roof) | 0.098 | 9% |
| 4 | food (enough to eat) | 0.064 | 8% |
| 5 | health (not sick) | 0.073 | 7% |
| 6 | belonging | 0.069 | 6% / 11% / 10% |
| 7 | warmth | 0.053 | 5% |

Not measured yet: safety, status, fun, hygiene, bladder, focus, meaning, autonomy, getting places.

What the top want looks like (econ-1): 85 of 171 workers carry at least a week of strain. They work 47 h/week and rest 23%
of days; the rest work 42.5 h and rest 31%. Only 8 of the 85 are in debt, so it is not poverty: the body law lets strain
grow without end (no limit, no sickness, no collapse) and the daily choice underweights it. 10 adults (4%) have no ties
outside their house, so nothing ever resets their loneliness.

Why strain stays high (checked): it does not grow without end, it settles. For the 85 strained workers a work day costs the
body 1.20 and the pay is worth 1.37, so they keep working; for the others it is 0.16 vs 0.29. The choice works as written.
The body has one way to recover, a night's sleep (50 h a week), and a 47 h week plus trips is over it. In life people also
recover by day: breaks, a nap, a chai, shade, a shorter trip. None of that exists in the sim yet, so that is what rest needs.

Rest, round 1 (owner: "if the agents want it, give them; if not, don't"): no break is written in. Each worker now picks
how long to work each day, from nothing to the whole day in half hours; pay goes with the hours. Result (econ-1 / town-2):
rest felt 0.425 → 0.283 / 0.299, still the top want (44%); workers a week or more strained 50% → 29%. Days off fell from
~27% to 2%: people now cut days short instead (8 h is the most common pick at 23%, then 7 h 18%, 6 h 14%). Hours 43/week, below
the 48 real people report: the lab's together case now fails hours too. Nobody tuned to pass. What is missing is the other
side of the deal: here an employer takes any length of day. In life a shop has to open and a shift has to run, and that
is the employer's choice (T5 exchange), not a rule to write in.

Rest, round 2 (owner: "everyone has agency; bring their wants to the physical world"): the choice now pays the walk to work
on any day worked (DAY.commute both ways), and is made in two steps: whether to work at all stays a noisy pick (so sellers
keep trying the square), the length is the best one for how the person feels that morning (noise in the morning, not per
option: per-option noise let 19 near-equal lengths crowd out the day off). Result (econ-1 / town-2 / town-3): days off
29 / 27 / 28%, work days mostly whole (8-9 h about half of all worker-days), rest felt 0.42 / 0.46 / 0.39, back where it
began. Finding: free to choose, workers who live on their one wage still pick whole days. Rest hurts because of money,
not because the day is badly cut. Hours 36-39/week vs 48 reported (lab together fails hours). The chosen length is now
the length people are seen at work in the game day (day.js reads hoursOn).
Next for rest: the money side. Who lives on one wage, and what else could they choose (a second earner, credit, a better-paid
trade, cheaper food)? The employer as an agent (T5) is still to come.

Rest, round 3 (census asks again): money added to the census (town's own floor of living + rent + loan due vs earnings
+ savings). Only 3-4% of people fall short (felt 0.017, last of 8). The tired workers' households have more children (74 vs
26) and students (31 vs 11), fewer pensions, and almost no idle adults (7 in 84 households): no second earner to call on.
They are not short of needs; they value a day's pay at its log worth to someone who lives on their wage, and they choose
the strain. Map check: homes are 0-2 chunks from a market site, so the 1 h trip is shopping time, not walking. 154 of 171
workers are paid from outside town (ext:wages): no workplace, no employer agent, so neither commute nor pay per hour
can come from the world yet.
Decision: every lever for rest (pay per hour, which trade, shift length, where work is) needs the other side of the job
as agents. Next build: the labour market (T5 exchange). Employers with wants (output, a shift covered), places of work
on the map, workers choosing among offers. Then re-run the census.

Next: rest, end to end. Before building, find why strain keeps rising when the choice should stop it (law or weight), then what
rest needs in the world (places to sit and sleep in the day, shade, chai stalls, actions and animations for them).

## 11. Critique
- The together shape was modelled as deficit relief. The real together shape is turnout: an act worth more the
  more people do it on that day (a market, a feast, a match). T2 needs acts like that, not stronger belonging.
- The exchange shape supplies the strongest one: a seller's day is worth the buyers present, and a buyer's trip
  is worth the sellers present. So T5 (exchange) partly comes before T2 can pass, as the section 9 what-if said.

- T2b shows why. Meeting friends at the square is worth relief(b, b(1 - met)), which is concave in turnout: the
  first friends met count most. With concave returns the spread-out day is stable, so there is nothing to line up
  on. Shared days need increasing returns: an act that is worth little until enough come (a match needs two teams,
  a feast needs a cook-fire's worth of people, a seller needs a threshold of buyers).
- The market supplies that threshold only when sellers cannot sell every day where they are. In a town this dense a
  daily market clears, which is what towns have. Periodic markets (and market weeks of 4 to 8 days) grow where
  sellers circle several places, each too thin to support them daily (Stine 1962, threshold and range; Skinner
  1964 on Chinese market weeks; Hill 1966 on West African market rings).
- So "no week" is the honest prediction for this town on its own. A week needs a ring of places, or an act with a
  real threshold.

### Rule 7 (2026-12-09): what each household knows (34 §6 rule 7, W1 first block)
- `open/agents/known.js`. A household knows a place of a kind when it is within NEAR (400 m, Perry 1929, a check row)
  of home by the streets (walked), when a household it is tied to walks past it (told: graph.js ties), when it opened
  in their own ward and they take the paper (read), or, knowing none, the one a neighbour points to (asked). It goes to
  the nearest place it knows. Cached per year and per founded count, so a new place is learned the next year.
- Wired: `clinicOf` (clinic.js: the sick choose and walk to the clinic they know), the way-asking line (talk.js
  `wayOf`: the grocer they know), and the person card's new `clinic` row (how far, and how they know it: round the
  corner / a friend uses it / saw it in the paper / a neighbour pointed us).
- Plan town: 14 clinics, 487 households. The median household knows 4 (p90 6), none knows all. 102 households go to a
  clinic that is not the nearest on the map, a median 274 m further. Grocers are dense enough that walking covers
  them: 484 of 487 households walk past their nearest. `site/tests/known.mjs` passes (partial, sourced, matters,
  no ties gives no told places).
- Not yet: the market choice in together.js still starts from `marketOf` (the nearest). Moving it onto known.js
  changes the lab sim's shop candidates; the candidates already add ties' shops, so the gap there is small.
  T4 crowded is still open (below).

## 12. Next steps
- T2b done (above): market and square built, no line-up, stopped after two rounds.
- T3 done. Next: T4, crowded (plan 30 step 3). Handover, 2026-12-08 (nothing of T4 written yet):
  1. `open/agents/crowded.js`: Vickrey's bottleneck played day to day. Each commuter picks a departure slot by
     softmax over expected cost = felt delay + early/late schedule cost (Small 1982 weights, a calibration row),
     learning each slot's delay only from their own trips (L4, L6). Capacity is saturation flow (~1800 PCU/h a lane,
     HCM, already `SAT` in tests/lab/watch.mjs). Lab M6: raise the felt cost of delay -> peak/mean of departures falls.
  2. Demand on the roads: vehicles on a road at an hour come from trips under way (day.js chains + crowded.js), not
     `roadspec DENSITY`. Open question to settle first: the town has ~350 people but the spiral city's roads are many
     km; check what the far crowd stands for before mapping trips onto roads.
  3. Turns follow each trip's route, not `townlife PTURN = 0.35` (light@2-4 fail with 51-72% of green held behind a
     turner); wait-or-go at a jammed turn comes from the driver's temper (plan 28).
  4. Backlog rows this clears: townlife PTURN, turnTo, update:dice, open; roadspec DENSITY; events RUSH.
  Gates: light@2-4 pass, traffic@1-4 and space@1-3 stay green, hardcode backlog drops below 59, one play gate.
