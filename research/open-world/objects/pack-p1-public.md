# Room pack P1, public                    kind: room kinds (doc 19 section 7), used by kit A

Seven room kinds for the town's offices and counters: **counter hall, office, officer's cabin, records room, waiting
room, toilet block, store**. They are used by the post office, bank, taluka office, municipal council, police station,
court registry, hospital OPD, utility offices, telephone exchange and stations (about 70 buildings on seed 1).

Each kind is an entry in `site/src/world/kits/rooms_public.js`, written like the home rooms in `kits/rooms.js`:
- `planRoom(kind, seed)` is pure, so node can test it;
- `buildRoom` turns the plan into three.js;
- the new pieces live in `kits/furniture_public.js`.

## 1 · Dimensions (metres; ceiling 3.2–3.6, public rooms are taller than homes)

| Kind | W × D | Must hold | May hold |
|---|---|---|---|
| counter hall | 7–12 × 6–9 | a counter across the room with 2–5 windows, a staff gap with a flap at one end, queue rails, a token board | benches, notice board, clock, calendar |
| office | 5–9 × 4–7 | 2–6 office tables in rows, each with a chair and files; 1–3 steel almirahs | a records rack, a water filter, notice board |
| officer's cabin | 3–4.2 × 3–4 | officer's table (glass top, call bell), high-back chair, 2 visitor chairs | almirah, a photo frame, calendar |
| records room | 4–7 × 4–6 | 3–8 slotted-angle racks (about one per 5 m²) of files and cloth bundles, an aisle of 0.75 m or more | a table, a ladder |
| waiting room | 4–7 × 3.5–6 | 2–4 steel benches, a water cooler | notice board, clock |
| toilet block | 3–5 × 3–4.5 | 2–4 WC stalls, 2–3 basins, tiled to 1.5 m | a mirror strip |
| store | 2.5–4.5 × 2.5–4 | racks, cartons, sacks | a ladder |

Sizes, with their references in section 16:
- A Godrej-type steel almirah is 0.91 × 0.48 × 1.98 m.
- A counter is 1.0–1.05 m high for standing customers, with a screen up to about 2.1 m and a pass slot.
- A queue lane is about 0.9 m wide, with rails 0.9–1.0 m high.
- A WC stall is about 0.9 × 1.5 m.
- Walkways stay at least 0.9 m wide; every placed piece keeps its own clear zone (layout.js) and every point stays
  reachable from the door.

## 2 · Location
- Inside kit A buildings, on the ground floor where the public comes in.
- The counter hall and the waiting room are by the entrance.
- The office, cabin, records and store are behind the counter or upstairs.
- The toilet block is off the waiting room.

## 3 · Look
- 1960s–90s Indian government interiors:
  - cream or pale-green distemper over an oil-paint dado, about 1.2 m high, in green, blue-grey or brown;
  - terrazzo, red-oxide cement or Kota-stone floors;
  - tube lights and ceiling fans.
- Furniture:
  - steel almirahs in grey or green;
  - teak or laminate tables;
  - files tied with red cloth;
  - a white towel over the officer's chair back;
  - wall calendars.
- The look comes from the town's toon style and the home kits' finishes. A public palette replaces the home palette,
  so these rooms read as institutional, not as homes.
- Wear: the dado is scuffed at bench height, and the counter top is worn where hands rest.

## 4 · Interaction (S2 verbs)

| Kind | Use points |
|---|---|
| counter hall | each window: **buy** for the public (it is a queue front), **work** for staff (staff only) |
| office | each table: **work** (staff only) |
| officer's cabin | **work** at the officer's chair (staff only); **ring** the call bell; **sit** on the visitor chairs |
| records room | **work** at the racks (staff only) |
| waiting room | **sit** on the benches; drink at the cooler |
| notice boards (any room) | **read** |

Queue ids are namespaced per room, so two counter halls never share a line. Tills and prices are the building kit's
job (S3), not the pack's.

## 5 · Sound
- Room tone comes from S6's KINDS: counter_hall, office, cabin, records, waiting, toilet, store.
- Each kind gets an acoustic space in spaces.js, with a target RT60:
  - offices 0.4–0.8 s;
  - the counter hall 0.8–2.0 s and the waiting room 0.8–1.6 s (hard and lively; the hall foyer is 1.5–3 s);
  - the toilet 0.8–2.0 s (tiled, painted ply stalls);
  - records and store 0.4–0.9 s (paper and goods absorb).

## 6 · Society
- Staff slots: one per table, window and officer's chair.
- Visitors take the bench seats and queue slots.
- S5 reads these from the use points; there are no separate lists.

## 7 · Seeds
- Size, door and windows.
- Palette: dado colour, wall, floor.
- How many windows and tables, and their order.
- Wear, and the dressing (towel, photo frame, calendar).
- Same seed, same room. Three seeds on every sheet.

## 8 · Time and state
- Counter windows can be shut with a "closed" board; S4 drives it per building.
- The tube lights follow the building's lights state.

## 9 · Life
S5 walks staff to their **work** points and visitors to the benches and lines (existing contract).

## 10 · Systems
From the one plan, with no hand code:
- collision, from the plan footprints;
- use points, from the furniture;
- room tone, from the kind;
- acoustics, from the space;
- light, from the tube lights and the fan.

## 11 · Collision
- `allReachable` holds for every room on every seed.
- The staff side of the counter is reached only through the gap.

## 12 · Performance
- Budget per room: about 120 draw calls before baking, and under 40k triangles.
- Rooms are baked by the building kit as the hall is.

## 13 · Readability
- The counter windows carry numbered boards.
- The token board says "TOKEN … COUNTER …".
- The cabin door has a name board; the toilet has its sign.
- Sign text is the building kit's job, because it names the building.

## 14 · Meaning
These are the rooms where the town meets its state: the line at the window, the officer behind the glass-topped
table and the bell, the records in red cloth. They should feel ordinary and slightly tired, not new.

## 15 · Edge cases
- A window is closed: the board is up and the prompt shows "closed".
- The line is full: refused (queue.js cap).
- The staff side: staff only.
- A room too small for its must-haves: re-plan up to 8 attempts, then throw (planRoom).

## 16 · References (text)
- Godrej Interio steel almirah, the "Storwel" type: about 1980 × 914 × 483 mm (the common government-office cupboard).
- Counter heights: standing service counters are commonly 1000–1100 mm; seated counters 750 mm (ergonomics
  handbooks, for example Panero and Zelnik, *Human Dimension and Interior Space*, 1979).
- Queue lanes: barrier systems typically use about 0.9–1.0 m posts and lanes of about 0.9 m or more.
- WC compartments: commonly about 0.9 × 1.5 m (Neufert, *Architects' Data*). Basins about 0.6–0.7 m apart.
- Indian government offices: tables in rows facing the door, almirahs on the walls, files tied with red cloth
  ("red tape"), an oil-paint dado. This is common practice and widely photographed. Sizes are taken from the
  references above, not from photos.
- Game reference: the post office and bank interiors of open-world games, where you queue at a window and the clerk
  serves you. Counters there are readable from the door.

## 17 · UI/UX
- The prompts come from S2, with ≥ 44 px targets on touch.
- A window shows "closed" or "join the line".
- The staff side shows "staff only".

## Score (plan), 0–3

| # | Pillar | Plan | Why |
|---|---|---|---|
| 1 | Dimensions | 3 | real sizes for every must-have; clear zones and reach from layout.js |
| 2 | Location | 2 | by role in the building; the building kits place them |
| 3 | Look | 2 | a public palette and dado; it needs the sheet to judge |
| 4 | Interaction | 3 | every kind has a use |
| 5 | Sound | 3 | tone and acoustic space per kind |
| 6 | Society | 2 | slots come from use points; the building sets the staff count |
| 7 | Seeds | 3 | |
| 8 | Time/state | 2 | the closed board; S4 drives it per building |
| 9 | Life | 2 | the S5 contract, proven in the grey test building |
| 10 | Systems | 3 | |
| 11 | Collision | 3 | |
| 12 | Performance | 2 | budget set, measured on the sheet |
| 13 | Readability | 2 | numbered windows; names come from the building |
| 14 | Meaning | 3 | |
| 15 | Edge cases | 2 | |
| 16 | References | 2 | text references; no photos used |
| 17 | UI/UX | 3 | S2 prompts |
