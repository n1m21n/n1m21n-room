# 19. The building programme: every facility fully enterable

One line: all 74 facility types, about 461 buildings in the town, every room walkable, used, lit, heard and lived in,
built from shared systems, a library of about 50 room kinds and 7 building kits, gated per type by the 17 pillars
(17-quality-pillars.md). Owner, 2026-12-06: "all fully enterable"; no lobby-only or outside-only tiers.

## 1. What "fully enterable" means (the definition of done for every type)

A building counts as done only when all of this is true and proven by the gate (section 9):

1. **Every room is reachable** from the entrance: doors 2.1 m, stairs 0.15 × 0.30, lifts where a real one has them,
   no room is only a facade. Staff-only rooms (a cell, a vault, a projection room, a kitchen) can still be walked into;
   the people in them react (asked to leave, ignored, stopped by a guard) instead of a locked wall.
2. **Every room has a use**: at least one thing the player can do in it (sit, read, buy, queue, pay, pray, wash, watch,
   work a machine, lie down), shown by a prompt on keyboard, mouse and touch.
3. **Every room is furnished for what it is**: furniture from its room kind, seeded so no two are the same.
4. **Every room is a collision set, a light set and an acoustic box**; every door is an acoustic portal (18).
5. **People are in it at the right times**: staff on a roster, visitors from real needs (the economy and the sim),
   seated crowds for shows and services.
6. **It has hours and states**: open, closed (shut, lights off, a watchman), busy, an event (a show, a court day, a
   market day, a festival), night lights, monsoon wet, its era (1966 → today).
7. **It sounds right**: a room tone per room kind, foley per use, a crowd bed that follows how many people are inside.
8. **Closed means closed**: outside its hours the front is locked (24-hour places never close). "Fully enterable" means
   every room is reachable whenever a real one would let you in.

## 2. The size of the job (measured, seed 1)

| | Count | Source |
|---|---|---|
| Facility types | 74 | `FACILITIES`, world/townplan.js |
| Footprint buildings (own plot on the plan) | 181 | `makeTownPlan(1).facilities` |
| Lot buildings (a shop-sized lot on a street) | 280 | `plan.lots` with a facility use |
| **Enterable buildings in the town** | **461** | 181 + 280 |
| Room kinds needed (section 5) | about 50 | 6 exist today (home rooms) + town hall rooms |
| Furniture pieces needed | about 120 | 34 exist (furniture.js) |
| Homes (2,348 lots) | separate track | the homes kit (units.js, rooms.js) already builds them |

Biggest repeats: tot lot 48, anganwadi 48, kirana 48, offices 39, place of worship 27, chemist 20, clinic 20,
nursery 20, primary school 16, ward park 16, waste point 16, public toilet 15. One-offs: 47 types appear once or twice.
Seed 1 could not place one of the 3 utility offices (`plan.missing`); fixed in phase 0.

Building 461 buildings one at a time is impossible. Building 74 types one at a time (the town hall's way) is about
74 × the town hall's work. The plan below makes the expensive things once: systems once, room kinds once (used by
many types), building kits once (used by every type in its family). A type is then a data file plus its proof.

## 3. The four layers

```
 SYSTEMS (once)        interiors runtime, use + queue, items + money, hours + events, people in buildings,
                       sound per use, signs + wayfinding, the gate
     ↓
 ROOM KINDS (~50)      counter hall, classroom, ward, cell, sanctum, workshop ... each with furniture, uses,
                       poses, staff and visitor slots, light, acoustic material, room tone
     ↓
 BUILDING KITS (7+1)   A public, B school, C hall, D shed and yard, E market, F worship, G open ground
                       (+ the town hall, bespoke): lay rooms on a plot, build shell, floors, stairs, facade
     ↓
 PROGRAMS (74)         one data file per type: rooms and sizes, floors, staff, hours, uses, items, sign, era
```

The room kind, not the building, is the real unit of reuse: a counter hall serves the post office, bank, taluka office,
railway booking, bus stand, telephone exchange, court registry and the hospital's OPD. Build it once, well.

## 4. Phase 0: one codebase and an automatic gate (before any building)

### 0a. Integrate the branches
Today the work is split: `world/touch` (touch play, low tier), `world/eat` (items, satchel, eat and drink poses) and
`world/economy` (goods, recipes, minds, prices, plus algo-sim: 50k minds with 3-tier LOD, city services, ORCA crowds,
walk graph) are 23 to 66 commits behind `world/acoustics`, and `main` is 126 behind. Every system below needs all of
them at once.

1. New branch `world/integrate` from `world/acoustics`.
2. Merge in order: `world/touch` → `world/eat` → `world/economy` (1f640f0). Expected conflicts: open/main.js,
   open/ui.js, open/audio.js, world.html. Resolve by hand, keep both behaviours.
3. Fix `townplan.js` so every seed places every facility it asks for (`plan.missing` is not empty on seed 1).
4. Run every test under site/tests (parity, eat, crowd-flow, mind-lod, traffic-graph, city-services, econ-*,
   acoustics-perf) and the glitch test (its hitch and flicker fixes are in their own session; merged when it lands).
5. Proof: one sheet of the integrated build (laptop and phone), test table before and after. Owner yes, then this
   becomes the base of every later branch. Merging to `main` and deploying stay the owner's call.

**Rule from then on: open/main.js is the hot file.** Every system ships as its own module with a single `mount…()`
call; only the integration step touches main.js, so parallel branches never fight over it.

### 0b. The gate as a test, not my opinion
`site/tests/gate.mjs <type> [seed…]` builds one type on 3 seeds in a test scene and writes
`build-cache/review/buildings/<type>.json` (score + evidence per pillar) and `<type>.jpg` (the proof sheet):

| Pillar | What the gate measures itself |
|---|---|
| 1 Dimensions | every door ≥ 2.0 m clear, stair rise and going, ceiling heights, counters 0.9–1.05 m, against the 1.75 m hero |
| 2 Location | entrance faces the plan's road, service at the back, plot fits, no overlap with neighbours |
| 4 Interaction | every room has ≥1 use point; a bot walks to each and fires the prompt; counters queue |
| 5 Sound | every room has an acoustic box and a room tone; every door a portal; foley exists for every use |
| 6 Society | staff roster filled from the economy; prices from the ledger; needs served are recorded |
| 7 Seeds | same seed = same building (hash), 3 seeds differ (layout, facade, wear) |
| 8 Time/state | sim jumped to 03:00, 10:00, 19:00 and an event: doors, lights, people and signs change correctly |
| 9 Life | staff present in hours, visitors arrive and leave, nobody stuck for 5 sim-minutes |
| 10 Systems | collision, light, acoustics, map icon and sign come from the one declaration (no hand code) |
| 11 Collision | a walk bot reaches every room from the entrance; no stuck spot; no fall through floors |
| 12 Performance | build time per frame, draw calls, triangles, frame time on the low tier while inside |
| 15 Edge cases | closed, night, crowded, a blocked door, player inside at closing time, staff-only room entered |
| 17 UI/UX | prompt targets ≥ 44 px on touch, keyboard and mouse paths, the map shows the floor plan |

Pillars it cannot measure (3 look, 13 readability, 14 meaning, 16 references) are marked **needs review**. A separate
reviewer session (fresh, no stake in the build) scores those from the proof sheet against the type's references and
cannot raise a measured score. A type passes only with every pillar ≥ 2 and the average ≥ 2.5, never rounded up.
After 2 failed rounds on a pillar, the type stops and is reported.

## 5. Phase 1: the shared systems (parallel branches, one module each)

| # | System | What it does | Builds on | New module(s) |
|---|---|---|---|---|
| S1 | **Interiors runtime** | each building's plan is data; its interior is built when you come within 30 m of a door, time-sliced (≤ 4 ms a frame), freed at 60 m; at most 3 live; big buildings stream per floor; lit windows at night from the plan when not built | kits/build.js, layout.js, footprint.js, doors.js | world/interiors.js |
| S2 | **Use and queue** | use points declared by furniture (sit, lie, read, buy, pay, post, pray, wash, watch, work, ring, call); counters form queues with slots; the player can join a queue; refusals (closed, full, staff only, wrong item) | acts.js poses, open/ui.js prompt, eat's consume.js | open/use.js, open/queue.js |
| S3 | **Items and money** | world/eat's items and satchel extended with documents: ticket, stamp, letter, receipt, library book, prescription, ration card, token, certificate; tills and prices from the economy ledger | items.js, satchel.js, social/econ | open/items.js (extend), open/till.js |
| S4 | **Hours, states, events** | each program's hours by weekday and era; open / closed / busy; shutters and lights; events: show night, court session, market day, school day, exam, festival, wedding booking, fire alarm | sim clock, econ calendar | world/hours.js, world/events.js |
| S5 | **People in buildings** | staff come from minds with a job at that facility id (econ); visitors from needs (city_services); inside the building you are in, people are tier 0/1 bodies walking to use points; elsewhere they are tier 2 counts; seated crowds are instanced | open/lod.js, mind_lite.js, crowd_flow.js, society | world/occupancy.js |
| S6 | **Sound per use** | room tone per room kind (made with Infinite), foley per use point, crowd murmur by occupancy, through the room bus | spatial.js, spaces.js, audio.js | world/roomtone.js, sound-list.md |
| S7 | **Signs and wayfinding** | sign boards (English, Hindi, Marathi by era), room labels on doors, counter numbers, token boards; the map shows the floor plan of the building you are in | open/ui.js map | world/signs.js |
| S8 | **Touch everywhere** | world/touch merged (phase 0) and every new prompt and queue tested on the phone layout | open/touch.js | (no new module) |

S1–S7 touch different files, so they run as 5 parallel sessions in their own worktrees from `world/integrate`
(S1, S2+S3, S4, S5, S6+S7), each with its own small card and gate. Each one is proven in a grey-box test room before
any real building uses it: the proof for S2+S3 is "queue at a grey counter, buy a stamp, it is in the satchel, the
clerk says next".

## 6. Phase 2: the town hall as the vertical slice

The town hall is the one building every system meets in first. It does not pass today (honest scores: interaction,
sound, society, time, systems, life, edge cases and UI at 1). With S1–S8 in, its widened last step:

- **Audience**: seated crowd (S5) fills the house by the event (S4); ushers; the foyer fills before the show.
- **Performers**: the school's practice room runs a schedule; on show nights performers walk green room → wings → stage.
- **Ticket**: a counter (S2) sells a ticket item (S3) at the ledger price; the usher checks it at the house door.
- **Show sound**: the performance through the house acoustics; applause; the foyer hears it through the portal.
- **Hours**: office hours, school hours, show nights, closed at night with a watchman.
- **Touch**: every prompt above on the phone.

It must pass the gate in full, all 17 pillars, before any kit starts. Every later building copies how it was done.

## 7. Phase 3: the room-kind library (about 50)

Each room kind is one entry like the home rooms in kits/rooms.js: furniture to place (and against which wall), clear
zones, use points, staff and visitor slots, light (tube, fan, window), acoustic material, room tone, wear, era swaps.
Built in packs, each pack proven in a grey test building with the gate before a kit uses it.

| Pack | Room kinds | Used by (examples) |
|---|---|---|
| **P1 Public** | counter hall (grilles, queue rail, token board), office (desks, almirahs, file stacks), officer's cabin, records room (steel racks), waiting room (benches, water cooler), toilet block (stalls, basins), store | post office, bank, taluka, municipal, police, court, hospital OPD, stations |
| **P2 Learning** | classroom, staff room, lab (sinks, stools), workshop (benches, machines), reading room, book stacks, creche (mats, cots, toys) | schools, college, ITI, library, anganwadi, coaching |
| **P3 Care** | consult room (desk, couch, screen), ward (beds, curtains, drip stands), pharmacy counter, operating theatre, lab (samples), dormitory (cots, trunks), mess hall, big kitchen | clinic, hospital, nursing home, old age home, orphanage, hostel |
| **P4 Order** | lock-up cell, courtroom (bench, dock, witness box, gallery), judge's chamber, armoury / vault, guard room / gatehouse | police, court and sub-jail, bank, depots |
| **P5 Trade** | stall (plinth, awning, goods), shop (exists: shops.js), shed (sacks, crates, scale), cold room, auction floor, hotel lobby, guest room, restaurant | haat, covered market, mandi, fish landing, hotel |
| **P6 Faith and rites** | sanctum (by faith), prayer hall (mandap, nave with pews, mosque hall with mats, darbar hall), ablution / wash, langar, pyre shelter, chapel, washing pens and drying lines | temples, mosque, church, gurdwara, cremation ground, cemetery, dhobi ghat |
| **P7 Works** | garage bay (pits, vehicles), control room (panels, phones), plant room (pumps, pipes, gauges), machine hall (exchange racks, switchgear), platform (benches, clock, stall), weighbridge | fire station, depots, water works, sewage, substation, telephone exchange, stations, jetty |
| **P8 Play** | sports hall, gym, pool and deck, changing room, auditorium (generalised from the town hall: flat floor, raked, screen), projection room, pavilion, kiosk / booth, glasshouse, bandstand | cinema, community hall, pool and gym, stadium, fields, parks, parking |

New furniture (about 90 pieces) is added to furniture.js per pack, each with real sizes and a reference. Vehicles in
depots and stations (fire engines, buses, trams, boats) start as props from vehicles.js; driving them is not in scope.

## 8. Phase 4: the 7 kits and every type's program

Each kit: a card in `objects/` (17-quality-pillars.md template) → owner yes → build the kit on its first type →
the gate passes it → the rest of its types are program files, each gated → one sheet per kit to the owner.

**In town** = buildings on seed 1. **Rooms** = room kinds (× how many). **Uses** = what the player can do.

### Kit A, public building (24 types, 110 buildings)

| Type | In town | Floors | Rooms | Staff | Uses | Hours |
|---|---|---|---|---|---|---|
| library | 1 | 2 | counter hall (issue desk), book stacks ×3, reading room ×2, cabin, records, toilets | librarian, 2 clerks, peon | join, borrow and return a book, read, sit | 9–20, shut Mon |
| ward reading room | 3 | 1 | reading room, book stacks, toilet | attendant | read the papers, sit | 7–11, 16–20 |
| coaching centre | 10 | 1–2 | classroom ×2–4, office, waiting | 2–6 teachers, front desk | enrol (fee), sit in a class | 7–21 |
| dispensary | 4 | 1 | waiting, consult, pharmacy, store, toilet | doctor, compounder | queue, consult, get medicine | 9–13, 17–20 |
| health centre | 1 | 2 | counter hall (OPD), consult ×3, lab, pharmacy, ward (6 beds), records, toilets | 3 doctors, nurses, lab tech | register, consult, test, medicine | OPD 9–13, emergency 24 h |
| nursing home | 2 | 2–3 | lobby, consult ×2, ward ×2, operating theatre, pharmacy, kitchen | doctors, nurses | as above, visit a patient | 24 h |
| hospital | 1 | 3 | counter hall (OPD), waiting, consult ×6, ward ×4, theatre ×2, lab, pharmacy, records, mess, big kitchen, store | ~40 | register, consult, test, buy medicine, visit a patient | 24 h, OPD 9–14 |
| clinic | 20 | 1 | waiting, consult, pharmacy shelf | doctor, assistant | consult, pay | 10–13, 18–21 |
| vet clinic | 1 | 1 | waiting, consult (steel table), kennel ward, pharmacy | vet, helper | ask, buy | 9–17 |
| police outpost | 2 | 1 | office, cell, toilet | 2 constables | report, ask the way | 24 h |
| police station | 1 | 2 | counter hall (front desk), cabin (SHO), office, records, cell ×2, armoury, barracks dorm, mess | ~20 | file a report, pay a fine, visit the lock-up | 24 h |
| court and sub-jail | 1 | 2 | courtroom ×2, judge's chamber, registry counter, bar room, records, cell ×4, mess, gatehouse | judges, clerks, lawyers, guards | sit in the gallery, file, pay | court 10:30–17 weekdays, jail 24 h |
| municipal council | 1 | 2 | council chamber (horseshoe), citizen counter hall, office ×3, cabin ×2, records | ~25 | pay tax, get a certificate, attend a meeting | 10–17:45, meeting nights |
| taluka office | 1 | 2 | counter hall, office ×3, cabin, records | ~15 | land record, certificate | 10–17:45 |
| utility offices | 2 | 1 | counter hall (bill pay), office, store | clerks, linemen | pay a bill, complain | 10–17 |
| post office | 3 | 1 | counter hall (counters, PO boxes), sorting room, cabin, parcel store, back yard | 4–8 + postmen | buy a stamp, post a letter or parcel, savings | 9–17, Sat half |
| bank | 10 | 1 | counter hall (cash cages), cabin, vault, office, ATM lobby | 5–8, guard | deposit, withdraw (game money), ATM | 10–16, ATM 24 h |
| co-op society | 2 | 1 | ration shop counter, office, store | secretary, clerk | buy ration, pay dues | 9–13, 16–19 |
| offices | 39 | 1–3 | office ×2–4, cabin, waiting, pantry | 5–20 | visit, deliver | 9:30–18:30 |
| office block | 1 | 4–6 | lobby, lift and stairs, office floors (varied tenants), toilets per floor, terrace | 100+ | visit a tenant, ride the lift | 8–20 |
| telephone exchange | 1 | 2 | counter hall (bills, PCO booths), machine hall, control room, office, plant (generator) | ~10 | pay a bill, call from a booth | 24 h, counter 10–17 |
| old age home | 1 | 2 | lobby, rooms / dorm, mess, kitchen, prayer corner, sick bay, verandah, office | wardens, cook | visit, eat, play carrom | 24 h, visits 10–18 |
| orphanage | 1 | 2 | office, dorm ×2, classroom, mess, kitchen, play hall | warden, cooks, teacher | visit, donate, play | 24 h, visits 10–17 |
| women's hostel | 1 | 3 | gate and warden's office, rooms / dorm, mess, kitchen, common room | warden, cook | visiting room; beyond it the warden stops men (edge case) | 24 h, curfew 21:30 |

### Kit B, school (6 types, 92 buildings)

| Type | In town | Floors | Rooms | Staff | Uses | Hours |
|---|---|---|---|---|---|---|
| anganwadi | 48 | 1 | creche room, small kitchen, toilet, verandah | worker, helper | sit in, midday meal | 9–13 |
| nursery | 20 | 1 | creche classroom ×2–3, office, toilet, play yard | 2–3 teachers | sit in, play | 9–13 |
| primary school | 16 | 1–2 | classroom ×5–8, staff room, headmaster's cabin, store, midday-meal kitchen, toilet block, playground | ~10 | sit a class, eat, play | 7:30–13 (two shifts in older bands) |
| secondary school | 6 | 2–3 | classroom ×12–20, lab ×2, library, staff room, cabin, office, toilets, ground | ~30 | sit a class, lab, library | 7:30–17, exams |
| college | 1 | 3 | classroom ×20, lab ×4, library, staff room, cabins, admissions counter, canteen, small auditorium, ground | ~80 | enrol, attend, canteen | 8–17 |
| ITI | 1 | 2 | workshop ×4 (fitter, electrician, welder, motor), classroom ×4, office, store | ~25 | attend, use a machine | 8–16 |

### Kit C, hall (3 types, 8 buildings)

| Type | In town | Rooms | Staff | Uses | Hours |
|---|---|---|---|---|---|
| community hall | 4 | flat-floor hall and stage, big kitchen, store, dressing room, toilets | caretaker | book it (wedding event), attend | events |
| cinema | 2 | foyer and ticket counter, auditorium (screen), projection room, snack counter, toilets | clerk, projectionist, ushers | buy a ticket, watch a show, snacks | 12, 15, 18, 21 |
| pool, gym and indoor hall | 2 | entry counter, sports hall, gym, pool and deck, changing ×2 | coach, lifeguard | pay entry, swim, work out, play | 6–22 |

### Kit D, shed and yard (18 types, 21 buildings)

| Type | In town | Rooms | Staff | Uses | Hours |
|---|---|---|---|---|---|
| fire station | 1 | engine bays, watch room, crew dorm, mess, office, drill tower, store | crew in shifts | visit; the fire alarm event | 24 h |
| bus depot | 1 | garage bays with pits, workshop, office, spares store, canteen, gatehouse | mechanics, drivers | — | 24 h |
| tram depot | 1 | track bays, workshop, control room, office, gatehouse | — | — | 24 h |
| goods yard | 1 | goods shed, loading platform, office, weighbridge, store | porters | — | 6–22 |
| mandi and cold storage | 1 | auction yard shed, agents' shop row, cold room ×2, weighing, canteen, gatehouse | traders, porters | buy wholesale, watch the auction | 5–13 |
| slaughterhouse | 1 | lairage shed, cutting floor, cold room, office, wash | butchers | — | 4–10 |
| fish landing | 1 | auction floor, ice plant, cold room, net shed, boats at the jetty | fishers | buy at the auction | 4–10 |
| water works | 1 | pump house, filter beds with walkways, lab, control room, office, chlorine store | operators | — | 24 h |
| sewage pumping station | 2 | wet well and pumps, control room, gatehouse | 1–2 | — | 24 h |
| sewage treatment plant | 1 | blower house, tanks with walkways, lab, control room, office | operators | — | 24 h |
| substation | 1 | control room, switchgear hall, transformer yard (fenced walkways), office | operators | — (danger signs; edge case) | 24 h |
| dump and recycling yard | 1 | sorting shed, weighbridge, scrap store, office, gatehouse | ragpickers, kabadiwala | sell scrap | 6–18 |
| industrial estate | 1 | workshop units ×8–12 (textile, press, foundry by seed), office, canteen, gatehouse | shifts | visit a unit | 8–20 |
| petrol pump | 3 | forecourt canopy and pumps, cashier kiosk, small shop, toilet | attendants | buy | 6–23 |
| bus stand | 1 | booking counter hall, bays (platform), waiting, enquiry, canteen and shops, toilets, office | ~15 | buy a ticket, wait | 5–23 |
| interstate bus stand | 1 | as the bus stand, bigger, plus drivers' rest dorm and cloak room | ~25 | buy a ticket, wait | 24 h |
| railway station | 1 | booking counter hall, waiting rooms ×2, platforms ×2 and footbridge, station master, signal cabin, parcel office, stall, toilets | ~20 | buy a ticket, wait | 24 h |
| jetty and boatyard | 1 | boat-building shed, workshop, rope store, office, jetty | boatwrights | watch, ask | 6–18 |

### Kit E, market (5 types, 80 buildings)

| Type | In town | Rooms | Staff | Uses | Hours |
|---|---|---|---|---|---|
| weekly market (haat) | 1 | 60–120 stalls (open), committee booth, toilets | traders | buy, haggle | market day 8–20 |
| covered market | 1 | stall rows under the hall (vegetables, fish, meat), shop ring, office, cold store | traders | buy, haggle | 6–21 |
| kirana | 48 | shop (exists, shops.js), store behind, the family's home above (homes kit) | owner and family | buy | 7–22 |
| chemist | 20 | pharmacy shop, store | chemist | buy medicine | 8–23 |
| hotel | 10 | lobby, guest rooms ×6–30, restaurant, big kitchen, toilets, terrace | manager, cooks, waiters | eat, rent a room and sleep | 24 h |

### Kit F, worship and rites (5 types, 31 buildings)

| Type | In town | Rooms | Staff | Uses | Hours |
|---|---|---|---|---|---|
| hill temple | 1 | sanctum, mandap, forecourt and bell, shoe stand, priest's room, steps, prasad counter | priest, helpers | pray, ring the bell, take prasad | 5–12, 16–21 |
| place of worship | 27 | by seed and ward: temple (sanctum, mandap); mosque (prayer hall, ablution, minaret stair); church (nave, altar, vestry); gurdwara (darbar hall, langar, shoe and hand wash) | priest / imam / pastor / granthi, helpers | pray, sit, eat at the langar | by faith |
| cremation ground | 1 | pyre shelter and platforms, prayer shelter, wood store, register office, wash | attendants | attend (quiet; an event) | dawn–dusk |
| cemetery | 1 | chapel, caretaker's hut, walkable grave rows | caretaker | visit | 6–18 |
| dhobi ghat | 1 | washing pens, drying lines, ironing shed, store | dhobis | drop off and pick up laundry | 6–18 |

### Kit G, open ground (12 types, 118 places)

On open ground "fully enterable" means every structure on it can be entered and used.

| Type | In town | Structures | Staff | Uses | Hours |
|---|---|---|---|---|---|
| tot lot | 48 | slide (climbable), swings, see-saw, benches | — | play | dawn–dusk |
| ward park | 16 | kiosk, gardener's shed, toilet, bandstand, paths | gardener, guard | walk, sit, buy a snack | 6–10, 16–21 |
| playing field | 3 | pavilion (changing, store) | groundsman | play (later), sit | dawn–dusk |
| stadium | 1 | walkable stands, pavilion (changing, commentary box), ticket kiosk, toilets | staff on match days | watch a match (event) | events |
| maidan | 1 | shelter, kiosk; fairs use kit E stalls | — | walk, fair (event) | always |
| botanical garden | 1 | glasshouse, nursery shed, gatehouse, office | gardeners | walk, buy a plant | 7–18 |
| parking | 4 | attendant booth, barrier | attendant | pay parking | 7–23 |
| auto stand | 8 | shelter, booth | drivers | hire an auto (later) | 5–24 |
| public toilet | 15 | toilet block (men, women), attendant booth | attendant | pay and use | 5–23 |
| hill water tank | 1 | valve chamber, stair to the top (walkable roof, view) | — | climb | always |
| ward water tank | 4 | valve chamber, ladder | — | climb | always |
| waste collection point | 16 | walk-in enclosure, bins | sweeper | throw waste | always |

Plus the **town hall** (bespoke, 1). Total: 110 + 92 + 8 + 21 + 80 + 31 + 118 + 1 = **461**, matching the plan;
343 roofed buildings and 118 open-ground sites whose structures are all enterable.

## 9. Order and waves

| Wave | What | Runs as | Ends with (owner sees) |
|---|---|---|---|
| 0 | integrate branches; townplan fix; gate.mjs; reviewer session set up | 1 session, then 1 for the gate | one sheet: the integrated build, tests before and after |
| 1 | systems S1–S7 in grey-box rooms | 5 parallel sessions (S1, S2+S3, S4, S5, S6+S7) | one clip: queue, buy, pay, a clerk who says next, on the phone |
| 2 | the town hall passes in full | 1 session | the hall's full gate sheet |
| 3 | room packs P1 then P2–P8 | 2–3 parallel sessions, one pack each | one sheet per pack (every room kind, 3 seeds) |
| 4a | kit A on the library, municipal council, post office; then its other 21 types | 1 session for the kit, then programs in parallel | kit A sheet |
| 4b | kit F (hill temple first), kit E (haat first) | parallel once P5, P6 are in | one sheet each |
| 4c | kit B, kit D, kit G, kit C | parallel by kit | one sheet each |
| 5 | whole-town pass: walk every type at night, in monsoon, on a crowded day; town perf on the low tier | 1 session | the town sheet and a walk clip |

The owner's queue order (town hall, library, council, temple, market) is kept: the library and council open kit A,
the hill temple opens kit F, the haat opens kit E.

## 10. Performance (pillar 12): the budget for 461 interiors

- **Only what you can see is built.** Exteriors use one shell per building (instanced windows, one material set per kit,
  a far LOD box with lit windows at night). Interiors exist only within 30 m of a door; at most 3 live; per floor in
  big buildings; freed at 60 m. A building's interior is pure data until then.
- **Build cost is spread**: ≤ 4 ms a frame while building (time-sliced), measured by the gate on every type.
- **Per interior, low tier**: ≤ 150 draw calls, ≤ 150k triangles, furniture instanced per kind, room clutter halved
  on the low tier, real-time lights capped (the rest baked in vertex colour or emissive).
- **People**: bodies only inside the building you are in and its neighbours (tier 0/1); everyone else is a count.
- **Sound**: one room convolver live, two in a doorway (measured: 4.1 % of the audio thread, 18-room-acoustics.md).
- Each kit's sheet carries the frame time inside its biggest building on the low tier (the iPad stand-in), and a real
  iPad check before the town pass.

## 11. Owner review points (one image, one question each)

1. This plan: yes, start wave 0?
2. Wave 0: the integrated build sheet.
3. Wave 1: the queue-and-buy clip.
4. Before kit F and kit D: how to show worship of four faiths, the cremation ground, the jail and the slaughterhouse
   (each its own question when its kit card is written).
5. Wave 2: the town hall's full gate sheet.
6. Every room pack and every kit: its card before building, its sheet after.
7. Wave 5: the town walk.

## 12. Risks and what is done about each

| Risk | Done about it |
|---|---|
| Merging touch, eat and economy breaks things | wave 0 first, full tests before and after, nothing builds on a broken base |
| 461 buildings look the same | seeds for layout, facade, wear, stock; eras per band; 3 seeds on every sheet; the reviewer looks for sameness |
| The town gets slow | interiors as data until near; per-type perf in the gate; low tier measured every kit |
| The sim cannot staff 461 buildings | staff are tier 2 counts until you are inside; only the building you are in has bodies |
| I score my own work kindly | the gate measures 13 of 17 pillars; a separate reviewer scores the rest; never rounded up |
| main.js conflicts between parallel sessions | systems are modules with one mount call; only integration touches main.js |
| Sensitive places shown badly | owner's call per place before its kit; quiet, respectful, no gore |
| Scope creep (driving buses, trains, real films) | vehicles are props; "later" uses are marked; each needs its own owner yes |
| One Chrome at a time on this Mac | gate runs are queued, memory checked first, Chrome closed after |

## 13. What this does not cover

Homes (2,348 lots; the homes kit already builds them), driving vehicles, running trains and trams, villages, and the
world outside the town. Each is its own plan.

## 14. Pillars (plan score for the programme, 0–3)

| # | Pillar | Plan | Evidence |
|---|---|---|---|
| 1 | Dimensions | 3 | room sizes from NBC 2016 and URDPFI 2014 per room kind; the gate measures doors, stairs, ceilings, counters |
| 2 | Location | 3 | all 461 placed by the town plan; entrance to road; `plan.missing` emptied in wave 0 |
| 3 | Look | 2 | materials and toon style carry over; sameness across 461 is a real risk, only seeds and reviews guard it |
| 4 | Interaction | 3 | every room ≥ 1 use; 12 verbs, queues and refusals in S2; a bot proves every prompt |
| 5 | Sound | 3 | the room bus exists and passes; room tone per kind and foley per use in S6 |
| 6 | Society | 3 | staff from the economy's jobs, prices from the ledger, needs from city services |
| 7 | Seeds | 3 | every layer seeded; same seed equal, 3 seeds differ, tested |
| 8 | Time/state | 3 | hours per type, events, eras in S4; the gate jumps the clock |
| 9 | Life | 2 | staff and visitors from the 50k-mind LOD, seated crowds; but that LOD has never run inside the world yet (wave 0) |
| 10 | Systems | 3 | one declaration per room gives collision, light, acoustics, sign, map |
| 11 | Collision | 3 | a walk bot reaches every room in every type |
| 12 | Performance | 2 | the budget is set but unmeasured for 461; proven kit by kit |
| 13 | Readability | 3 | signs, entrances and a silhouette per kit; floor plan on the map |
| 14 | Meaning | 3 | the town's institutions tell its 1966 → today story through eras |
| 15 | Edge cases | 3 | closed, night, crowded, blocked, staff only, inside at closing, per type |
| 16 | References | 2 | norms named; the per-type references (text only) are collected on each kit card |
| 17 | UI/UX | 2 | touch is still on its own branch until wave 0 |

Plan average 2.71 (46 / 17) over 17 pillars, none under 2. Wave 0 may start once the owner says yes.

## Open items from the glitch tester (2026-12-06)

- **One slow build step.** Street and jungle chunks now build a few generator steps a frame in test mode, like the live game. The `[hitch]` check passes, but the worst single step is still about 470 ms (a street or jungle piece that cannot be split further). Wave 0 should find it with `?steps=1` and split it. Needs frame-time numbers for pillar 12.
- **No 6 m street.** The town has no road of 6 m or more, so traffic never spawns in the normal world and the car detectors (overlap, stuck, flipped, speed) only run in planted-bug mode, where cars are allowed on 4.4 m streets. If real traffic returns, remove that override in `makeTraffic` and the matching one in `tests/glitch.mjs`.
