# Next session (updated 2026-12-10)

**Start with [35-next-session.md](35-next-session.md)**, its last Results pass (fourteenth: Animals passes). Work goes system by
system: fix the faults, pass every pillar, prove it in play with `site/tests/play/systems.mjs --only=<system>` and its shots.

Open [START_HERE.md](START_HERE.md) first: it holds the state table, the work order (steps 1-8) and the rules.
The only live plan is [33-the-whole-plan.md](33-the-whole-plan.md). Older notes from this file are in git history
(commit f09e2e1 and before).

- Repo `~/music videos/n1m21n-room-integrate`, branch `world/p23-a`. Not pushed, not deployed (ask the owner first).
- Node checks first. In-game proof: the headless play gates in site/tests/play (puppeteer, Metal GPU); no Browser pane.
- Lab: `cd site && node tests/lab/run.mjs [case ...]`. Census: `node tests/lab/tools/wants.mjs`.
  Founded lots: `node tests/lab/tools/found.mjs` (`--check` for staleness), proof `node tests/founded-built.mjs`.
- Every new constant gets an allowlist row in `site/tests/lab/hardcode-allow.mjs`; hardcode case stays at 0 unreviewed.
- Owner rules: nothing is built unless an agent wants it; no culture baked in (plain, functional names);
  never tune a number to force a pass. Commit as n1m21n, no Claude lines.

## Progress on START_HERE's order
- Step 1 (tidy): done.
- Step 2 (light@4): not fixed; reason written down as bug B14 in board.mjs. Short form: the plain-names rename re-rolled
  the lot draw (lot seeds hash the road kind), so junction 4's traffic is a new draw, not broken code. On it an opposed
  turner can't find a gap that shared space accepts and holds a one-lane approach. Two fixes tried and reverted (they
  traded junction 4 for junctions 1 and 2). Next time: make the light cases run over several draws before any fix.
- Step 3 (walk into a founded grocer): done for grocers and clinics together. towngen.js gives each founded shop lot an
  interiors site (LOT_SITES; door from the shopfront, inside = shopfit.js from its planShop, streamed like kit A);
  buildings.js `hollowCols` leaves that column open. main.js: `walkinOf` makes them walk-ins with their trade's hours,
  `lotKeepers` stands a keeper at the counter while the inside is loaded and the shop is open. Proof:
  tests/founded-inside.mjs (every founded grocer and clinic with a kit building: door, inside, keeper spot, a clear
  walk from the street to the counter against the baked boxes) and renders founded-{grocer,clinic}-inside.png in
  build-cache/review/plan32. Not yet: the keeper is a seeded stranger (the founder is anonymous in found.js: step 6),
  no talk at the counter in the spiral town (openShop is street-world only), founded shops not on the Tab map.
  The clinic has its own fit-out in shopfit.js (reception desk, medicine cabinet, waiting bench, couch behind a screen).
- Step 4 (customers are agents): done for grocers. occupancy.js has no grocer row; `BY_AGENTS` types take their count
  from `agentsIn(f, simMin)`, which open/agents/visits.js answers from the agents' own days (day.js 'buying' segments at
  the lot they shop at). day.js now finds that lot from the household's plan lot (homeOf), and a child who makes no
  choice goes shopping only on a day a grown-up of the household chose to go out (the 55% coin flip is gone). Proof:
  tests/founded-visits.mjs on econ-1, 1118 visits in a week: 0 inside 21:00-09:00, peak 27 at 11:00, 14 at noon vs a
  2.9 mean hour; every visit chosen; none in a shut shop; occupancy count = agents. Render founded-grocer-noon.png.
  Not yet: the game does not pass agentsIn (occupancy_mount.js) until the game's people are on the plan (step 6), so
  until then a founded grocer in the game shows no customers. The lab still fails 3 of 14, the same 3 as before.
- Step 5 (clinics): done. Inside as step 3 (own fit-out). Patients are agents (open/agents/clinic.js): each person falls
  ill at their ward's disease prevalence (city_services.js; onset = prevalence / mean episode, episodes 3-7 days, WHO);
  each sick day the person, or a grown-up for a child, weighs the sick days care takes off (a quarter, WHO/UNICEF 2004)
  against the walk with an ill body, and goes to the first open sitting at the nearest founded clinic; that day they
  stay home. occupancy.js: clinic joins BY_AGENTS, its rate row is gone. Proof: tests/founded-visits.mjs (grocer and
  clinic): econ-1 has 676 illnesses a year, 654 seen; clinic visits only in sittings, 0 at 3 am, every patient ill and
  chose; occupancy = agents. Render founded-clinic-1200.png. Honest limits: the choice nearly always says go (walks
  are short and an ill day costs a lot), so it is a choice in form more than in outcome until there is a fee; there is
  no fee (no sourced price in kit.js yet); care does not yet feed back into the ward's disease; a sick worker who does
  not see a doctor still works the hours together.js chose (sickness is not in together.js).
- Step 6 (game people on the plan): done. The game's town (makeTown on the game seed) is the census town, the same 549
  people, so the census run's choices are written to a file and the game reads them, with no economy run in the
  browser. tests/lab/tools/found.mjs now also writes src/world/households.js (each household's plan lot, each ward's
  disease). open/agents/game.js `gameOnPlan` calls onPlan from it; main.js calls it after makeTown. occupancy_mount
  passes `agentsIn` (day of the year), so founded grocers and clinics fill in the game. day.js: on the plan, a person's
  home legs are their lot (before, home was an old street chunk, so the plan's walk-to-work time was mixed and fell
  back to the default). found.js names a founder for every founding (`by`: the age and sex of one of the town's people
  in that trade that year, from those at work). The keeper at the counter is an agent selling there now, else the
  founder, else a successor once the founder is older than anyone in town at work. SELLS moved to found.js
  (together.js re-exports it). Proof: tests/game-on-plan.mjs on n1m21n: 109/109 households on a lot; agent 9 goes home →
  founded grocer 40 m away → home; 105 agent-visits inside founded grocers at noon over a week (it was 0 in the game);
  occupancy counts = agents; 211 open founded places at noon all have a keeper (6 agents, 205 founders/successors).
  Render build-cache/review/plan32/game-grocer-noon.png. The vite build passes. founded-visits, founded-inside and
  founded-built pass. Limits: the street walkers in the spiral town are not yet drawn from these days (only the people
  inside places are); 205 of 211 keepers are founders, because the sampled town has 23 sellers for 197 shops.
- Step 7 (parks, 33 B): done. Grounds had relief 0 because nobody went: each agent picked a ground alone, so no
  one met (a coordination failure). Fix by law L7 (a shared cue): the full moon (laws.js FULL_MOON) is the day
  everyone knows. together.js gives each ground a per-moon-day expectation `metM`; on the full moon it starts at
  the share of an agent's tie weight whose people know that ground, and it is learned per moon day (L4). 'ward
  park' joins AGENT_KINDS, so the table no longer builds parks: the agents found them. Census belonging (MEET=0 →
  with grounds): econ-1 .2506→.1884 (22 grounds), econ-2 .2352→.1663 (7), econ-3 .2633→.1847 (7), econ-4
  .0983→.1163 (18, rises), econ-5 .1489→.1397 (4); it falls on 4 of 5 seeds. found.mjs regenerated: the game seed
  keeps 10 grounds. Map: tests/lab/tools/grounds-map.mjs → build-cache/review/plan32/grounds-n1m21n.png.
  game-on-plan, founded-built and the vite build pass. Limits: park occupancy in the game still comes from the
  table rows in occupancy.js; dayOf does not show ground visits yet; econ-4 rises (more grounds, thinner meetings).
- Step 8 (larder, 33 D): done, mixed. The plan filled every shopper by the town-wide share of sellers who opened
  that day (about 0.49 of each trip's gap). Now a shop is open on its keepers' days: a seller keeps the shop nearest
  their home; a shop no seller of the sample keeps opens like the town's sellers did that day. A trip to an open shop
  fills the larder; a shut one fills nothing. Each shopper learns, per shop and per sky cue, whether it is open
  (L4, L6). A shopper who finds it shut may walk on to another shop they know if the expected food is worth the
  extra walk (L1, L2). Census larder on 5 seeds: town share → keepers' days → + walk on: econ-1 .1053/.0924/.1189,
  econ-2 .1101/.1154/.0862, econ-3 .1349/.1228/.1004, econ-4 .1035/.0855/.0659, econ-5 .1088/.0831/.0648; mean
  .1125 → .0998 → .0872. Falls on 4 of 5 seeds; econ-1 (the default wants seed) rises (fewer shop trips: 28.5k vs
  34k). Trips that found the shop open: about 49% → 66%. The game: together.js keptBy/shutOn; day.js sends a buyer
  whose shop is shut that day to the nearest open one; game.js keeperOf returns null (shut) on those days.
  game-on-plan proves it: 16 kept shops shut on 33 of 112 noons, 0 agents inside a shut one. Picture
  tests/lab/tools/opening-days.mjs → build-cache/review/plan32/opening-days-n1m21n.png (open 67% of days). Limits:
  the game opens a kept shop for the whole day when any keeper works (the census is by day too); econ-1 not explained.
- Step 9 (exchange, 31 T5): prices done for the clinic; wages written as the reason. The clinic is now paid by the
  visit (clinic.js townSick): its fee is its year's rent and doctor's pay (found.js yearlyPrice) over the visits it
  gets (its ward's people over the ward's clinics × illnesses a head a year × the share of the ill who come). The
  share who come is the patients' answer to the fee, so both sides settle at a fixed point (SETTLE, a tool row). Each
  ill person weighs the fee as the rise in their household's money want after what it already paid this year. econ-1:
  fee 20 a visit; 685 of 685 illnesses seen (uptake 1.00); 13 of 115 households feel the fee at all, the largest by
  5.9e-3 against care worth 0.84. Reason visits = illnesses: the fee is a thousandth of a year's needs, and only
  households below the floor feel money at all. Picture tests/lab/tools/clinic-fee.mjs →
  build-cache/review/plan32/clinic-fee-econ-1.png. founded-visits passes and checks the fee is priced.
  Together hours: the lab case fails at 21.8 h vs 48, the same at step 6's commit (372402b), so steps 7-8 did not
  move it. Reason (scratch diagnosis): purses hold about 0.02 years of needs, so pay is wanted, but nobody on the
  other side wants a shift covered. A worker takes any length of day, and the body law prices a whole day above its
  pay. The employer as an agent (offers, a shift to fill, pay per hour) is the missing half of the exchange; that
  is the next T5 build and was not done here. Opening hours from both sides: step 8 (keepers' days).
- Step 10 (close step 5's gaps): care already lowers the ward's disease, because recover() recounts the founded
  clinics into healthCov. Census 'health' on econ-1: 0.0925 with no places founded, 0.0317 with the agents' 14
  clinics. Sickness now enters together.js: an ill agent (clinic.js sickOn, on the plan) weighs any work with a body
  at its limit (strain at least BODY.weekHours), the same price its walk to the clinic pays. So an ill worker works
  39-41% of ill days on econ-1..5 (1.8-2.2k ill worker-days); no rule tells them to stay home. Also fixed a step 8
  regression: the per-shop open expectation (c.F) started at zero, so every new shop looked shut and belonging rose
  (econ-1 0.40 at d479635). Each shop's expectation is now the agent's general one (a.F, learned at every shop)
  plus an offset learned only there. Census after the fix: belonging .1150/.1263/.1847/.0956/.1042, larder
  .0533/.0770/.0838/.0527/.0560 (econ-1..5), shop trips that found the shop open 70.8% (econ-1). game-on-plan
  passes. Picture build-cache/review/plan32/step10-health.png.
- Step 11, group 1 (utility: sanitation → health): 'public toilet' and 'waste collection point' are now AGENT_KINDS,
  and the table places none. They are found.js KINDS weighed like the clinic. A ward founds one when the disease it
  takes off at the source is worth more than its rent and a labourer's pay (the roster's attendant and sweeper have
  no pay row), shared per head as a rise in money want. Relief runs the services' own model: city_services now
  exports sanitationOf and riskOf, and each ward keeps the counts and the non-sanitation part of its risk. Census
  'health': econ-1..5 table .0317/.0320/.0285/.0291/.0318 (mean .0306) → agents .0300/.0317/.0292/.0311/.0306
  (mean .0305); econ-1 with nothing founded .1067. The agents found 3 toilets per seed and no waste point where the
  table put 15 toilets and a point per ward, so the row holds with far fewer places. Belonging mean .1252 → .1127
  (noise: the freed lots move shops). Game seed (found.mjs): 203 grocers, 14 clinics, no toilet and no ward park.
  Grounds stopped paying for themselves once step 10 fixed the shop expectation and belonging fell, so step 7's 10
  grounds are gone; this is the agents' answer, not undone by hand. occupancy.js rows for toilets stay: nobody walks
  to a toilet as an agent yet, so its visitors are still the table's. Picture plan32/step11-sanitation.png.
  Left in step 11: education (money), culture (belonging); measure safety, civic, transport first.
- Step 11, measured before handing over (stopped for the owner's call):
  - Education (money): no want reaches a school. city_services' eduCov only sets w.skillMul, which nothing reads.
    Schooling (town.js schoolAndWork) is dice at 15 and 18 (era, household riches, conscientiousness) and never
    looks at a school. Handed over as it stands, the agents would found no school (zero relief) and every school
    would leave the town. The missing piece is the household's stay-in-school choice: future pay by education
    (OCCUPATIONS) against the child's lost wage and the walk to the nearest school in reach.
  - Culture (belonging): the only path is the meeting ground (meet.js). After step 10, belonging is low enough that
    no ground pays for itself on econ-1 or the game seed. Temples and halls also serve faith, which is no want yet,
    so handing them over now would empty the town of them.
- Step 11, decided by what the agents want (owner: "up to you - what do agents want"). Census econ-1, share of felt
  cost: belonging 33%, larder 25%, warmth 13%, food 11%, money 10%, health 7%, rest 1%.
  - Education: no daily agent goes to school (together.js has no school trip), so no agent needs a school. Schools
    stay in the table; the stay-in-school choice is not built.
  - Culture → belonging, the top want. Diagnosis (scratch bel.mjs, econ-1): 9 of 249 adults have no adult tie in
    town and feel belonging at 1.0, about a quarter of the row. The rest have about 10 ties but share a shop with 0.8
    of them (kin live in other wards), so trips meet few ties. Ties come only from kin, building neighbours and
    coworkers (social/graph.js), and meeting never makes one.
  - Tried: a tie's home as a place to go (visit; the host meets the visitor too; prior = the tie's weight, learned
    by going). Agents chose it 0.12 times a person a week and belonging did not move (.1541 → .1609). Under L3 (plan
    31: belonging relief is the share of all one's ties met) one tie in ten relieves a tenth. Reverted: no agent needs
    it.
  - What would move belonging is law-level: (a) friendship from repeated co-presence (Hall 2019: about 50 h together
    for a casual friend, 90 h for a friend), or (b) satiation in L3 (Baumeister & Leary 1995: a few close bonds meet
    the need). Both change plan 31's laws, and (a) also needs more co-presence than a 249-adult sample gives. Not done;
    flagged for the owner.
  - Safety, civic, culture and transit cover: nothing an agent does reads them (no want, no trip, no cost), so no
    agent needs those places. They stay in the townplan FACILITIES table until one does (step 13).
- Step 12, cars from trips (31 T4.2). `day.js tripsUnderway(T, day, hour)` gives person-hours of travel legs (to
  and from work, school, college, shop, clinic, errands, outings) in the hour round `hour`, cached per quarter hour.
  roadspec DENSITY is now the count at a weekday 11:00. townlife opens each road at DENSITY × trips now / trips at
  11:00 (the median of the week's seven days at 11, open/main.js tripsNow). Each tick sets T.want from the same share.
  Cars come in, or leave when there are too many, only at a seam he cannot see. The far crowd's cars scale by the
  same share.
  - Game seed: no cars from 1-4 h (no trips), 2.0× the 11:00 count at 8:30 (to work 20, to school 14), a second
    peak about 1.4× at 14:30, and empty by 21:30. Test `node tests/traffic-trips.mjs`, picture
    build-cache/review/plan32/traffic-trips-n1m21n.png.
  - The lab traffic and light cases build townlife without `trips`, so the share is 1 and they run as before (not
    rerun). Walkers still use DENSITY at every hour: who is out walking (sitting out, walks, play) is the crowd
    (crowdAt), not trips. Making street walkers follow crowdAt is left.
  - Allowlist: the DENSITY row is now "which roads the trips take (the split by road kind)". Trips have no route
    yet, so that split stays in the backlog.
  - Next: step 13, norms and buildings (townplan FACILITIES, kit TARGET_POP and LAND from agents).
- Step 13, measured before building (stopped for the owner's call):
  - Town size: `migration` brings `targetPop(year) - pop` × 0.3 newcomers a year (kit TARGET_POP 130 → 210 → 300).
    Room does not bound it: the game seed in 2026 has 297 people, 118 homes (9 empty, 540 beds) and 194 of 202 plots
    open. Jobs do not bound it either: `startJob` makes a job for anyone looking (85% a year), with no employer. So
    "in-migration follows jobs and room" needs a labour market first (employers, each job a post someone pays for).
    That changes the town's size, and with it the plan, households.js, founded.js and every census.
  - Facilities: under "nothing is built unless an agent wants it", the safety, civic, culture, play and most education
    kinds have no reader. Taking them off the plan removes the police station, schools, temples, town hall and cinema
    from the game.
- Step 13, town size from room (owner: "your choice"; chose: housing market first, keep the facilities). kit TARGET_POP
  is gone. The jobs are the city's around the ward: a 300-person ward never runs out of them, so room and rent bound
  the town (Rosen–Roback in one ward). town.js `housing` and `migration`, kit HOUSING:
  - Rents move with vacancy off the natural rate (Rosen & Smith 1983: 6%, 0.8% a point, marked check). Prices follow
    rents. Builders are free to enter: a walk-up starts while prices are over cost (index > 1, DiPasquale & Wheaton
    1992) and fewer homes stand free than the natural rate.
  - A free home is shown up to 12 times a year. A would-be mover takes it when the expected pay of their schooling
    (Harris & Todaro 1970) less its rent beats what that work earns where they are (NSS 2011-12 rural/urban MPCE 0.54).
  - A renter household whose rent passes the same line on expected pay, with savings under a year's rent, leaves
    ("priced out").
  - The 1966 town is its built homes let at the natural rate (founders fill to it).
  - Result (`node tests/town-room.mjs`, picture build-cache/review/plan32/town-room.png): game seed 340 → 1309
    people, econ-1 367 → 1498. Rent index settles about 2.25× 1966, vacancy 5-6.5%, about 70 walk-ups built, about
    720 households priced out over 60 years (median migrant stay 4 years). makeTown takes 1.0 s (was 0.3 s).
  - Census econ-1: 1049 adults (was 249). Belonging 33% → 29.5% of felt cost, money 10% → 4.2%, lonely adults 4.5%.
  - founded.js/households.js regenerated: 200 grocers, 39 ward parks, 14 clinics. game-on-plan, founded-visits and
    traffic-trips pass.
  - founded-visits now counts visits that overlap a seeded event (a fire alarm, events.js) apart from visits on a
    keeper's day off: 2 in the game seed's week. Agents do not see events.js yet; that dice table is still backlog.
  - Backlog 56 → 54 (TARGET_POP and the migration gap). Facilities: unchanged, they stay until an agent reads them.
  - Left in step 13: townplan FACILITIES (each kind born from a want: next is schools, since day.js sends children
    to school but no want reads it), townplan LAND/BANDS/POP (the plan's 50,000 is still a table).
- Step 14 (B14, light@1 and light@4). The light cases now run on 6 rolls of the traffic's own dice (lab world.mjs
  `traffic(at, { draw })`: childSeed(world, 'draw'+d), the same town; draw 0 is the game's) and each gate reports its
  worst draw. Fixes, all in the agents' own rules (no per-case code):
  - space.js: a reserved way across holds an entering body only if its holder gets there within the critical gap
    (HCM 2010 Exhibit 19-10, 4.1 s) or before the entering one is through; one already in the box holds it always.
    A claim a body already stands in holds it only where going on takes it deeper in (no self-hold).
  - space.js `yields`: one turning across others' way is planned after them (Vienna Convention art. 18).
  - townlife.js sneakers (HCM ch. 18): the head turner standing at the line for a gap as its green ends may still go
    on red once the way across opens (its room in shared space). traffic.js: a stop may hold all but one (`but`).
  - townlife.js: one signal a junction times both roads alike (its walk crosses the wider road); before, each road
    timed it by its own width, so a wide road ran the narrow road's red.
  - townlife.js road ends: rounds go in the order they came (the head of its lane within 15 m of its start takes its
    place), a later one in another lane keeps 1 m behind one already waiting (out of its sweep), and the inner car
    further on goes first. Who waits on whom is followed through chains, so no wait-loop.
  - Result over 10 draws × 4 junctions (`scratchpad draws` in the commit's picture): 39/40 pass; overlap 0 and no
    loops anywhere. The miss: junction 1 draw 6, flow 0.54 (speed settles at about 2.2 m/s after minute 2 and holds
    for 12 minutes: congestion round the dead-end stub of road 7, not a seize-up; the same plateau before the fixes).
    The lab runs draws 0-5. Picture build-cache/review/plan32/light-draws.png.
- Step 14b (owner: "has the economy progressed so much that they all have cars?"). Vehicles now come from the
  economy (social/travel.js, run in stepYear after households()). Each year a household weighs, for each worker,
  walking, the bus, or a bicycle, two-wheeler or car of its own: felt hours (walk, cycle and wait time count 2×,
  WebTAG) at half the wage (VOT), plus fares or fuel, plus the vehicle's instalment (price over its life). It buys on
  instalments only while all instalments stay within half its income (FOIR) and takes the dearest model it can carry.
  The day rides it (day.js legs carry `mode`, the commute is km / speed); ridesUnderway(T, day, hour) gives the
  vehicles out now. townlife spawns only those (rideOf: one ridden this hour, or one the town owns), main.js
  makeTraffic too, and the far stand-ins take the owned two-wheeler share. Prices, speeds and rates in kit.js MODES,
  MODELS, VOT, WORK_DAYS, JOB_KM, FOIR, ACTIVE_W, each with its source row.
  - Found and fixed: main.js made TOWN after setTownWorld(SPIRAL), which leaves makeTown no homes: the game's town had
    0 people since the spiral became the default. TOWN is now made first (as found.mjs and game-on-plan make it).
    The lab world (tests/lab/world.mjs) builds the same town and hands its rides to the traffic.
  - Result (`node tests/vehicles.mjs`, picture build-cache/review/plan32/vehicles.png): ways to work: two-wheeler 77.6% (NHTS 2025 urban 52.3%), cycle 15.2% (5.8%),
    walk 3.8% (13.5%), bus 3.3% (bus, auto, train 23%), car 0% (5.7%). Households own a two-wheeler 81%, a bicycle
    33%, a car 0% (HCES 2023-24 urban: car about 14%). Mean time to work 17.6 min (NHTS urban 27).
  - Open: no one buys a car because in town traffic a car is no faster than a scooter and the commute is the only
    use weighed. Cars need the trips that carry a household together (outings, shopping, school runs) and the
    comfort of a closed car; the bus is too rare because autos and trains are not modelled. JOB_KM is the check row
    that misses (17.6 vs 27 min).
  - Backlog 54 → 52 (TWOSHARE, townlife#open). makeTraffic stays backlog for its count (2-4 vehicles a grid street).
  - tests/town.mjs: 14 fails (13 before: the population bands, stale since step 13). New: mc8 60+ share 0.06 at the
    band's edge.
  - Lab after the change (now on real owned traffic: the earlier traffic passes ran with no cars at all):
    traffic@1-4 pass; light@2, @3 pass; light@1 fails discharge 1077 (bar 1080, draw 0) and flow 0.53 (draw 5);
    light@4 fails discharge 1034 (draw 2, 79% of queued green behind a turner). Cause: the queues are now mostly
    two-wheelers, each 0.4 PCU (Indo-HCM 2017), but they still queue single file one per lane slot. Real two-wheelers
    stand two or three abreast at the line and filter up. Next for vehicles: two-wheelers share a lane's width
    (space.js claims by body width, not by lane), not a lower bar.
  - Parked vehicles too: a kerb bay or a pay-and-park lot holds only kinds the households own (towngen
    `standingNow`, main.js passes social/travel.js fleetOf(TOWN)), weighed by how many the town owns; with no car in
    town the car bays and lots stand empty. Not by hour: the parked cars are planned inside the people's own day
    (reach.js plans chunks), so asking who is out now from there loops. How many stand at a kerb is still dice
    (backlog towngen.js#parked). tests/vehicles.mjs 7/7 (the new check: every parked kind in the cells round the
    lab junctions is owned).
- Step 14c (cf7fb0a): two-wheelers share a lane's width at the line (space.js claims by body width); every light,
  traffic, space and hardcode lab case passes.
- Step 15 (food, end to end; the census's top want was the larder at home, 31% of felt cost).
  - Sim (together.js restDays): each founded grocer has a shelf in kg. It restocks each open morning to expected demand
    plus a newsvendor cushion (CUSHION = probit(margin / (margin + loss)), GROCER margin 15%, loss 2% a day; Arrow,
    Harris & Marschak 1951) and sells off it, so a shopper can find it short. A household brings home what its
    biggest way of carrying holds (kit.js MODES load: cycle 25 kg, two-wheeler 30 kg, car 100 kg; on foot 12 kg), so
    its larder holds that many days. The kept year records each shelf by morning (shelfOn) and each household's
    larder by evening (larderOn).
  - Census after (wants.mjs): larder 0.0717 → 0.0406 (31% → 19.9% of felt cost). Belonging is now the top want at
    34.1%. Shops found open 74.2%; got what they came for 72.0%; shelves held 95.3% of the kg asked for. The 12 kg
    walking load was about 85% of the old larder want. Caveat: the household's vehicle may be out with the commuter.
    The keepers' wholesale money is not modelled.
  - Game: every home lot with a kit building is walk-in (towngen.js HOME_SITES, homeInsideSteps; streamed like kit
    A). Its street door stands open (buildings.js `ajar` when hollow). Its kitchen has a larder spot (use 'open',
    larder: lot id) at the room plan's own standing spot for the fridge or counter with the most floor round it.
    main.js onLarder says what the household living there has (game.js householdsAt, together.js larderOn) and takes
    any groceries from the satchel into it. A founded grocer's counter is a till (till.js FEES.grocer: rice, flour,
    dal, veg, a week's food) that sells off that morning's sim shelf less what was bought today, and refuses once
    it is bare.
  - Room planner fixes found on the way (layout.js, affects every room in the game): the door zone runs a body past
    the open leaf (PAST 0.6 m); open door leaves are solid in the plan (leafRects); reach floods with a body
    (BODY 0.22 m), not a point. Before this, about half the row-house kitchens could not be walked into.
  - Proof: tests/homes-food.mjs (home door, inside, larder and a clear walk from the street to it for every home
    lot; grocer shelves; a till selling a shelf down to bare; larders for the lived-in households). Picture
    build-cache/review/plan32/home-larder.png. Also passing: founded-inside, the hardcode case, vite build.
  - Open: game-on-plan fails "278 households not on a plan lot" (209 of 487 lived-in). It already failed at
    cf7fb0a, so the households file needs regenerating with found.mjs. Homes on plain blocks (no kit building) are
    not walk-in. The larder needs a kitchen on the ground floor (none were upstairs in the test).
- Step 16 (belonging, then talk and news). Evening calls: done (tests/calls.mjs). Then the communication layer:
  - Phone: together.js PHONE; a lonely person may ring a tie from the nearest street booth (bit 10) before calling
    or instead of it; a talk counts half a meeting at both ends. Booths are not placed by hand: meet.js boothRounds
    trials one booth per ward near its lonely people and keeps it only if the felt relief beats its upkeep past the
    noise bar (Z95). found.mjs saves them as founded.js BOOTHS; towngen.js stands FURN.phone_booth on the nearest walk.
  - Post: LETTER; a letter is written at home and walked to the post office box (bit 11), read days later at both
    ends. reach.js PLANNED lets agents walk to the planning table's post offices. day.js: 'to the post box',
    'posting a letter', 'to the phone', 'on the phone'. lettersOn(T, day) gives the readers (for a postman round).
  - Word of mouth: WORD.trust; visits, talks and letters pass what each knows about places (met, food) at half weight.
  - Notice board: every ward park has one (towngen.js, a use point); who comes to the ground learns which shops open.
  - Census line: "phone and post (step 16)" in wants.mjs. Picture build-cache/review/plan32/talk-pieces.png.
  - Paper: together.js PAPER; a person keeps a running worth of the walks to a shut shop a paper would have saved
    and takes it while that beats the price (bit 12, paperOn). A reader learns which shops open and stays home if
    theirs is shut and no other is worth it.
  - Rounds: agents/rounds.js roundsOn(T, day): from the nearest post office, the post at 10:00 and the paper at 5:30,
    nearest door next along the streets (reach.js walkPath). main.js roundWalkers draws each walker near the player
    (satchel / paper). Proof in tests/calls.mjs ("rounds" line). Map: build-cache/review/plan32/rounds-map.png.
  - Radio: together.js RADIO; on an evening in, a set is a little company (0.1 of a meeting). Each household keeps a
    running worth of the evenings it would ease and buys a set when that worth over the set's life beats its price;
    it lasts its years, then they choose again (bit 13 radioOn, radioIn per household). Result: 485 of 487 homes buy
    one, because the worth is far above the price, so the choice is not close (worth checking against the era).
    towngen.js HOME_OWNS.radio puts FURN.radio_set on the living room coffee table of owning homes; using it plays the
    cafe programme from the set (main.js onRadio, soundSpace speakers). Picture plan32/radio-set.png.
  - Open: BOOTHS empty until found.mjs is rerun; walkers and the radio sound not yet seen or heard in a browser;
    only 3 of 20 tested walk-in homes have a household (the stale households file).

- Order step 16 (plain defaults, 33 F): done. tests/plain-words.mjs scans src and tests for a list of culture-specific
  words and any Devanagari: 0 hits. Signs are one plain script (signs.js scriptsFor -> ['en']); roads after trees;
  'hill temple' is 'hill shrine'; the holidays keep their dates and lengths under plain names (lights festival,
  spring festival, moon feast, harvest fair, midwinter...); worship hours by pattern (dawn, daylong, weekly, early);
  faith rooms and pieces renamed (plinth / niche / canopy halls, shared kitchen, small hall), the hung cross is a
  framed plaque; town hall shows and music rooms plain; the crowd's default is 'everyday' (style 'lane' keeps the
  old wrap, dot and head covers). Left as written: price calibration notes in social/kit.js (rupee and lakh sources)
  and the research docs, which are history. The founding rerun kept 1 street phone (BOOTHS) and refreshed
  households; calls.mjs: 5 calls from the booth, 6 radio sets stand of 20 owned walk-in homes.
- Order step 17, first block (plan 26 D5 weather, from the warmth want, #3 in the census): src/world/sky.js rainOn is the
  one sky (society wet season + a draw per day). together.js weighs it: anyone out in the rain feels a warmth deficit of
  how hard it rains (RAIN), less what an umbrella keeps off (UMBRELLA); each adult buys one when it beats the price;
  kept bit 14 = out under it (umbrellaOn, umbrellaOf). Census: warmth row adds the rain chill, rain line added. The game
  reads the same sky (main.js liveRain), and a walker whose sim went out under an umbrella carries one (crowd.js
  carry 'umbrella', pedestrians.js passes it). Gate tests/rain.mjs (node): pass. Measured, not tuned: every adult owns
  an umbrella, so wet days cut walkers only 5-6% (plan 26 asked -40%); 100% of walkers out in rain have one up (asked
  60%). A shared sky also lines people up: belonging cost 0.052 -> 0.036 with rain on (RAIN=0 gives the old number).
  Not done in D5: puddles, drips, hawkers covering up, raincoats, play/states.mjs (browser, ask first).
- Order step 17, second block (plan 26 D8 town life, from the belonging want): the sim's meetings with ties now show
  in the game. together.js keeps bit 15 on a kept day when someone went out and found ties there (a shop or a ward
  park ground) and metOn(T, id, day) gives the place. social/day.js walks them there in the evening ('to the park' /
  'to the shops', 'meeting friends', the walk home); ties at one place that day are joined into groups and each group
  gets one hour (DAY.meet, 5-7 pm), so they arrive together. The meeting replaces the chance afternoon and evening
  strolls on those days. visits.js counts 'meeting friends' inside the lot, so occupancy and bodies follow. Also fixed
  hoursOn: it read bits 2-15 as hours once bit 14/15 were set (5000-hour work days); it is now masked to bits 2-7.
  Gate tests/meet.mjs (node): 8254 person-days over 14 days at 68 places, all walked there, 94% of tie pairs at a place
  are there together, 730 of 730 places count them. The game town keeps no ward parks: the step 13 run had 39,
  but since steps 15-16 (calls, phone, post, radio) the wards' rounds drop them (meet.js), so every game meeting is at
  a shop. That is the agents' answer, not undone; the same code walks people to a park if a seed keeps one.
- Step 17 D8 talk to anyone (24 M3 part): wave (key 6) near a town walker and they answer from their own day
  (social/talk.js talkOf: the act now or where they are off to, friends met or to meet and where, the friend they
  call on by name, the umbrella out in the rain). Gate tests/talk.mjs (node): 1206 of 1206 answers match dayOf,
  468 of 468 who met friends say so, 420 of 420 calls name the friend. The walker stops and turns to face him for 6 s
  (pedestrians.js talk); a second wave in that time asks the way (talk.js wayOf: the place their day takes them, else
  their nearest grocer; left / right / straight on from his facing, minutes by reach.js walkHours). The reply carries how
  they felt last night (together.js moodOn, kept per day: alone, short of money, worn out; said once past MOOD.says).
  Schedules you can see: a founded shop has a roll-down shutter (towngen.js lotShutter, SHUTTERS), down while its
  door is shut by the hours or none of its keepers is at work there now (main.js shutters, keeperOf, each quarter hour,
  within SHUT.near). doorState folds the keepers in, so a shut shop also cannot be entered and shows shut on the map.
  Shove: already there (main.js personContact, walking into someone knocks them by impulse). Follow: asking the
  way (wave twice) pins the place they name on his map (main.js talkNear, setPin).
  Shopping you can see (from the larder want, #2): a walker whose day had a 'buying' segment already over carries the
  grocery bag (main.js boughtBy, lookPid; the umbrella wins on a wet day).
  Tired gaits (D7, from the rest want): a walker's step, stoop and arm swing follow how worn out the sim says they
  ended yesterday (crowd.js genPerson o.tired, TIRED; main.js tiredOf, moodOn worn), after every draw so faces stay.
  Windows by household (D15 part): a home lot's night glow lights only while one of its household is in and awake by
  their own day (towngen.js glow userData.home; main.js setSky litHome via game.js agentsIn, each quarter hour).
  Not yet: a walker who walks along with him; visible schedules; nothing seen in a browser yet (ask first).
