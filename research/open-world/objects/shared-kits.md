# Shared building kits                       kind: kit family (building generator + one program per type)

One line: 7 kits build all 74 facility types in the town plan (`FACILITIES`, townplan.js). A kit knows how a kind of
building is built: its shell, rooms, doors, stairs, collision, light and acoustics. A **program** (one short data file
per type) says what this one is: its rooms and sizes, who works there, its hours, its sign and its era. The town hall
stays bespoke. Owner, 2026-12-06: yes to shared kits instead of one build per building.

Owner, 2026-12-06: every type fully enterable. The whole programme (systems, room kinds, every type's rooms, waves,
gate) is in [19-building-programme.md](../19-building-programme.md); this card stays the kit summary.

## The 7 kits and what each builds

| Kit | Form | Types (count) |
|---|---|---|
| **A. Public building** | 1–3 floors of masonry, rooms off a corridor or around a courtyard, a counter or waiting hall at the front | library, ward reading room, coaching centre, dispensary, health centre, nursing home, hospital, clinic, vet clinic, police outpost, police station, court and sub-jail, municipal council, taluka office, utility offices, post office, bank, co-op society, offices, office block, telephone exchange, old age home, orphanage, women's hostel (24) |
| **B. School** | classroom wings round a playground, a verandah corridor, a gate | anganwadi, nursery, primary school, secondary school, college, ITI (6) |
| **C. Hall** | one big room with a foyer (the town hall's code, generalised) | community hall, cinema, pool / gym / indoor hall (3) |
| **D. Shed and yard** | wide-span sheds, a fenced yard, a gatehouse, tanks and machines | fire station, bus depot, tram depot, goods yard, mandi and cold storage, slaughterhouse, fish landing, water works, sewage pumping station, sewage treatment plant, substation, dump and recycling yard, industrial estate, petrol pump, bus stand, interstate bus stand, railway station, jetty and boatyard (18) |
| **E. Market** | stalls (open, or under a hall roof) and shop rows; builds on shops.js / shopfit.js | weekly market (haat), covered market, kirana, chemist, hotel (5) |
| **F. Worship and rites** | a sanctum and a forecourt; ghats and grounds | hill temple, place of worship (temple, mosque, church, gurdwara by seed and ward), cremation ground, cemetery, dhobi ghat (5) |
| **G. Open ground** | landscape: paths, fences, trees, benches, small structures | tot lot, ward park, playing field, stadium, maidan, botanical garden, parking, auto stand, public toilet, hill water tank, ward water tank, waste collection point (12) |

24 + 6 + 3 + 18 + 5 + 5 + 12 = 73, plus the bespoke town hall = 74.

## How a kit works (the same for all 7)

1. **Program in**: the type's rooms (name, area, height, use), its plot from the plan, floors, era (1966 → today),
   staff, hours, sign text, and needs served. One file per type, about 30 lines.
2. **Layout**: the kit fits the rooms on the plot (corridor, courtyard, wings or yard), seeded, so 3 seeds give 3
   different post offices of the same kind.
3. **Build**: shell, facade, windows, doors (2.1 m), stairs (0.15 rise × 0.30 going), roof, sign, from kits/build.js
   and the materials library. Furniture from furniture.js by room use (counter, desks, beds, benches, shelves).
4. **Declared once, used everywhere**: every room becomes a collision box set (S3), a light set, an acoustic box
   (`roomsOf`, 18-room-acoustics.md) and its doors become portals, with no extra code per type.
5. **Life hooks**: staff and visitor slots, hours and states (open / closed / busy) for the sim and the economy.

A new type later = a new program file, then its own card and proof (the gate still applies per type, but most of the
work is already proven by the kit).

## Order

1. Finish the town hall step 5 (tickets, show nights, school hours): already queued, small.
2. **Kit A, public building**, proven on the library and the municipal council (the owner's next two), then the post
   office (the town hall's neighbour) as a third seed check.
3. Kit F (the hill temple, next in the owner's queue), then kit E (the weekly market), then B, D, G, C.

Each kit gets its own card in `objects/` from the template in 17-quality-pillars.md before building, and a proof sheet
after. This card scores the family plan.

## Pillars (plan score for the kit family, 0–3)

| # | Pillar | Plan | Evidence |
|---|---|---|---|
| 1 | Dimensions | 3 | each program's room areas come from norms (URDPFI 2014 for plots, NBC 2016 for rooms, doors, stairs), checked by a test against the hero's 1.75 m |
| 2 | Location | 3 | plots already placed by the town plan (catchments, band, road); the kit puts the entrance on the road side and service at the back |
| 3 | Look | 2 | the materials library and toon style carry over; each kit still needs its own day and night proof beside a reference |
| 4 | Interaction | 2 | counters, desks, beds and benches reuse the existing sit and use poses; queuing at a counter is new work in kit A |
| 5 | Sound | 3 | rooms and portals give acoustics for free; each kit lists its beds and foley in `sound-list.md` |
| 6 | Society | 3 | the program carries needs, staff, owner and price, written to the economy ledger |
| 7 | Seeds | 3 | layout, facade, wear and stock all seeded; 3 seeds side by side per kit |
| 8 | Time/state | 3 | hours, open / closed / busy, night lights, monsoon wet, era per program |
| 9 | Life | 2 | staff and visitor slots for the sim; real schedules per type come with each card |
| 10 | Systems | 3 | collision, light, acoustics, map icon and sign from one declaration |
| 11 | Collision | 3 | S3 boxes from the same room list; the walk-test points generated per room and door |
| 12 | Performance | 2 | instanced parts, one material set per kit, LOD shell for far views; measured per kit on the tablet tier |
| 13 | Readability | 3 | the sign, entrance and a silhouette rule per kit (a dome or shikhara for worship, a shed roof for D) |
| 14 | Meaning | 3 | the town's institutions show its 1966 → today story: the same kit ages by era |
| 15 | Edge cases | 2 | closed, night, crowded, a blocked door; each kit card lists its own |
| 16 | References | 2 | URDPFI 2014 and NBC 2016 named; quotes for each type to be collected on its kit card, text only |
| 17 | UI/UX | 2 | entering, prompts and counters on keyboard, mouse and touch; proven on each kit's first building |

Plan average 2.59 (44 / 17) over 17 pillars, none under 2. It may be built once the owner says yes to kit A's card.
