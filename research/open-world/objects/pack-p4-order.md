# Room pack P4, order                    kind: room kinds (doc 19 section 7), used by kits B and D

Five room kinds for the town's police station, court and sub-jail, bank and depots: **lock-up, courtroom, judge's
chamber, armoury, guard room**.

Each kind is an entry in `site/src/world/kits/rooms_order.js`, written like P1–P3:
- it takes the public look and the tall public windows (none in the armoury);
- the new pieces live in `kits/furniture_order.js`;
- P1–P3 pieces are reused (officer's desk, office desk, steel chair, almirah, bookshelf, bench, cartons, painting).

Names: the room types are `lockup, courtroom, judge_chamber, armoury, guard_room`. Room tone takes them through
roomtone.js (lockup -> cell, judge_chamber -> chamber, armoury -> vault; gatehouse -> guard_room).

## 1 · Dimensions (metres; ceiling 3.0–3.6)

| Kind | W × D | Must hold | May hold |
|---|---|---|---|
| lock-up | 3.5–5 × 3–4.5 | a barred front across the room with a gate at one end; a cement platform inside; the sentry's bench outside | a durrie, a water pot, a notice board |
| courtroom | 8–13 × 8–11 | the judge's bench on a dais off the far wall; the steno's table below it; a witness box and a dock; 1–2 bar tables for the lawyers; 2–5 rows of gallery benches | an almirah, a clock, a fan |
| judge's chamber | 3.5–5 × 3.5–5 | the officer's desk with two visitor chairs; 1–2 bookshelves of law books | an almirah, a photograph |
| armoury | 3–5 × 3–4.5 | 2–4 rifle racks, a steel safe, the register table | ammunition boxes, a second safe |
| guard room | 3.5–5 × 3–4.5 | the duty table, a charpai, a key board | a rifle rack, an almirah, a bench |

Sizes, with their references in section 16:
- A lock-up is about 2.5 × 3 m behind bars of 20 mm rod at about 120 mm centres, 2.4–2.7 m high; the gate 0.9 m.
- A judge's dais is 0.3–0.45 m high; the bench 2.5–3.5 m long; the witness box about 0.9 × 0.9 m with a 1.1 m rail.
- A charpai is about 0.9 × 1.9 m, 0.45 m high; a rifle rack holds 6–10 rifles a metre.
- Walkways stay at least 0.9 m wide; every point stays reachable from the door.

## 2 · Location
- The lock-up and guard room are the police station's; the guard room also the jail's gatehouse and the bank's.
- The courtroom and judge's chamber are the court's (the chamber behind the courtroom).
- The armoury is behind the police station's guard room, and the bank's strong room is a vault of the same kind.

## 3 · Look
- The public look: pale distemper, an oil-paint dado (police khaki-brown or green), cement or terrazzo floors.
- Lock-up: black-painted bars, a bare cement platform, a striped durrie, a clay pot.
- Courtroom: dark teak, a red-cloth judge's bench, a high-backed chair, the scales of justice board over it, wooden
  benches with backs.
- Armoury: steel racks of rifles, a green safe, no window.
- Guard room: a charpai, a wall of keys, a duty register.

## 4 · Interaction (S2 verbs)

| Kind | Use points |
|---|---|
| lock-up | **lie** and **sit** on the platform; **work** at the sentry's bench ("keep watch", staff only) |
| courtroom | **work** at the judge's bench and the steno's table (staff only); **watch** in the witness box ("give evidence") and the dock ("stand trial"); **sit** at the bar tables and the gallery |
| judge's chamber | **work** at the desk (staff only); **sit** in the visitor chairs; **read** at the bookshelves |
| armoury | **work** at the register table (staff only) |
| guard room | **work** at the duty table (staff only); **lie** on the charpai |

## 5 · Sound
- Room tone from S6's KINDS: cell, courtroom, chamber, vault, guard_room.
- Acoustic spaces in spaces.js, with target RT60s:
  - the lock-up 0.8–1.8 s (bare cement, steel); the courtroom 0.8–1.4 s (speech, wood, a crowd);
  - the judge's chamber 0.4–0.8 s (books); the armoury 0.6–1.4 s (steel, small); the guard room 0.5–1.0 s.

## 6 · Society
- Staff slots: the sentry, the judge, the steno, the armourer's register, the duty officer.
- The public takes the gallery; lawyers the bar tables; the accused the dock and the lock-up.

## 7 · Seeds
Size, door, windows, palette; how many gallery rows, racks and benches; bar and cloth colours.

## 8 · Time and state
- The court sits in S4's office hours; the lock-up and guard room are kept day and night.

## 9 · Life
S5 walks the judge, steno, lawyers and public to their places, the sentry to the bench, the guards to the charpai.

## 10 · Systems
From the one plan: collision, use points, room tone, acoustics and light, as in P1.

## 11 · Collision
- `allReachable` holds on every seed; every use point stands near a reached floor cell.
- The lock-up's inside is reached only through its gate.

## 12 · Performance
The P1 budget: meshes before baking under 1600.

## 13 · Readability
- The bars read from the door; the judge's raised bench, red cloth and scales board read at once; the racks of rifles.

## 14 · Meaning
The rooms where the town keeps order: the barred cell with a durrie on the floor, the slow court with its crowd on the
benches, the judge above it all, keys on a board in the guard room. Plain, worn, official.

## 15 · Edge cases
- A room too small for its must-haves: re-plan up to 8 attempts, then throw (planRoom).
- A courtroom with only 2 gallery rows still holds; fewer fails.

## 16 · References (text)
- Court and police buildings: CPWD works manuals and state police building norms (lock-up sizes, bars); Neufert,
  *Architects' Data* (court rooms).
- Furniture sizes: Panero and Zelnik, *Human Dimension and Interior Space* (1979).
- Game reference: police station and courtroom interiors in open-world games, where the bars and the bench read first.

## 17 · UI/UX
- S2 prompts, ≥ 44 px targets on touch: "keep watch", "give evidence", "stand trial", "sit", "lie down".
- The staff places show "staff only".

## Score (plan), 0–3

| # | Pillar | Plan | Why |
|---|---|---|---|
| 1 | Dimensions | 3 | real sizes; spacing and reach from layout.js |
| 2 | Location | 2 | the building kits place them |
| 3 | Look | 2 | the sheet judges |
| 4 | Interaction | 3 | every kind has its uses |
| 5 | Sound | 3 | tone and space per kind |
| 6 | Society | 2 | slots from use points |
| 7 | Seeds | 3 | |
| 8 | Time/state | 2 | the building's hours |
| 9 | Life | 2 | the S5 contract |
| 10 | Systems | 3 | |
| 11 | Collision | 3 | |
| 12 | Performance | 2 | measured by the test |
| 13 | Readability | 2 | |
| 14 | Meaning | 3 | |
| 15 | Edge cases | 2 | |
| 16 | References | 2 | text references; no photos used |
| 17 | UI/UX | 3 | S2 prompts |
