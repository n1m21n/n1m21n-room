# Room pack P2, learning                    kind: room kinds (doc 19 section 7), used by kits B and A

Seven room kinds for the town's schools, college, ITI, library, anganwadi and coaching classes: **classroom, staff
room, lab, workshop, reading room, book stacks, creche**.

Each kind is an entry in `site/src/world/kits/rooms_learning.js`, written like P1 (`rooms_public.js`):
- it takes the same public look (distemper over an oil-paint dado) and the same plan and build path;
- the new pieces live in `kits/furniture_learning.js`;
- the P1 pieces (steel chair, almirah, notice board, records rack) are reused.

## 1 · Dimensions (metres; ceiling 3.2–3.6, the creche 3.0–3.4)

| Kind | W × D | Must hold | May hold |
|---|---|---|---|
| classroom | 6–9 × 5.5–7.5 | a blackboard on the front wall, a teacher's table, 8–20 two-seat desk-benches in columns facing the board | a cupboard, charts, a clock |
| staff room | 4.5–7 × 4–6 | a long staff table with 4–10 chairs, 1–2 almirahs, a notice board | a cupboard, a water filter |
| lab | 7–10 × 6–8 | 2–4 long lab benches with a sink each and stools, a demonstration table at the front, 1–3 glass cupboards of jars | a blackboard, a chart |
| workshop | 7–12 × 6–9 | 2–4 workbenches with vices, 1–3 machines (lathe, drill press), a tool board | racks of stock |
| reading room | 6–10 × 5–8 | 2–4 reading tables with chairs both sides, 1–2 newspaper stands, the librarian's issue desk by the door | a silence board, a clock |
| book stacks | 5–9 × 5–8 | 3–8 double-sided stacks with aisles of 0.9 m or more, shelves on the walls | a step stool |
| creche | 4–6 × 4–5 | floor mats, 2–5 cots, a low toy shelf | small chairs, a low table, charts |

Sizes, with their references in section 16:
- A two-seat desk-bench is about 1.1 × 0.75 m with the bench fixed to it; desk top about 0.7 m, bench 0.42 m.
- A blackboard is 2.4–3.6 × 1.2 m, its bottom edge 0.85–1.0 m up.
- Columns of desks keep aisles of 0.6 m or more; the front desk sits 2 m or more from the board.
- A lab bench is 0.9 m high, 0.75 m deep; a workbench 0.85 m.
- A library stack is about 0.5 m deep (double-sided), 2.0 m high; aisles 0.9 m or more.
- A cot for an infant is about 0.65 × 1.25 m.
- Walkways stay at least 0.9 m wide, except desk aisles (0.6); every point stays reachable from the door.

## 2 · Location
- Classrooms, labs, the staff room and the workshop are in kit B buildings (schools, college, ITI), off a verandah.
- The reading room and the stacks are in the library (kit A); the issue desk is by the reading room's door.
- The creche is the anganwadi's main room, or a room off a hospital or a factory.

## 3 · Look
- The same government interior as P1: cream or pale-green distemper over an oil-paint dado, terrazzo, red-oxide or
  cement floors, tube lights and ceiling fans.
- Classrooms: a black or green-black board with chalk writing, wooden desk-benches dark with use, charts on the walls.
- Labs: black-topped benches, white sinks, gas taps, glass cupboards with jars.
- Workshops: grey-green machines, a pegboard of tools, an oily floor patch under the lathe.
- The library: teak tables, wooden stacks of cloth-bound books, newspapers on slanted stands.
- The creche: bright mats, painted cots, toys, alphabet charts.
- Wear: initials scratched into desk tops, chalk dust under the board.

## 4 · Interaction (S2 verbs)

| Kind | Use points |
|---|---|
| classroom | **sit** at each desk seat; **work** at the teacher's table (staff only); **read** the blackboard |
| staff room | **sit** at the table; **work** at it (staff only) |
| lab | **work** at each bench place ("do the experiment"); **wash** at each sink |
| workshop | **work** at each bench and machine |
| reading room | **sit** at each chair; **read** the papers at the stand; **work** at the issue desk (staff only) |
| book stacks | **read** at each stack face ("take down a book") |
| creche | **sit** on the small chairs; **watch** at each cot ("look in on the baby") |

## 5 · Sound
- Room tone comes from S6's KINDS: classroom, staff_room, lab, workshop, reading_room, stacks, creche.
- Each kind gets an acoustic space in spaces.js, with a target RT60:
  - the classroom 0.5–1.0 s (ANSI S12.60 asks 0.6 s; a plaster ceiling and a full class sit near the top);
  - the staff room, reading room and stacks 0.4–0.8 s (books and people absorb);
  - the lab 0.6–1.2 s and the workshop 0.8–1.8 s (hard tops, steel, concrete);
  - the creche 0.4–0.9 s (mats on the floor).

## 6 · Society
- Staff slots: the teacher's table, the issue desk, the staff-room work places.
- Pupils take the desk seats, bench places and the creche's chairs; readers take the reading chairs.
- S5 reads these from the use points.

## 7 · Seeds
- Size, door and windows; palette (dado, wall, floor).
- How many desks, benches, stacks and cots; the board's chalk; the charts; the wear.
- Same seed, same room. Three seeds on every sheet.

## 8 · Time and state
- The building's hours (S4) open and shut the rooms; the board's chalk is the day's lesson.
- The tube lights follow the building's lights state.

## 9 · Life
S5 walks pupils to the desk seats at the school's hours and the teacher to the table (existing contract).

## 10 · Systems
From the one plan: collision, use points, room tone, acoustics and light, as in P1.

## 11 · Collision
- `allReachable` holds for every room on every seed.
- Every desk seat is reachable (its sit point stands in an aisle or at the bench's open end).

## 12 · Performance
- The same budget as P1: about 120 draw calls after baking, under 40k triangles; meshes before baking under 1600.

## 13 · Readability
- The blackboard carries chalk writing; the lab's sinks and taps, the vices and the stacks read from the door.
- The library has a SILENCE board; the room names on the doors are the building kit's.

## 14 · Meaning
The rooms where the town's children and readers sit: rows of desk-benches worn by forty years of pupils, the lab's
jars, the hush of the reading room with its newspapers. Ordinary, used, a little short of money.

## 15 · Edge cases
- A room too small for its must-haves: re-plan up to 8 attempts, then throw (planRoom).
- A class with fewer desks than seats wanted: the desks fill what fits, at least 8.
- A desk seat that is blocked: the plan fails and re-plans (needsReach).

## 16 · References (text)
- Desk-benches and classroom layout: common Indian school practice (dual desks in columns facing the board);
  furniture heights from ergonomics handbooks (Panero and Zelnik, *Human Dimension and Interior Space*, 1979).
- Classroom acoustics: ANSI/ASA S12.60 (0.6 s for classrooms under 283 m³).
- Library stacks: aisles of about 0.9 m and stacks about 0.5 m deep, double-sided (Neufert, *Architects' Data*).
- Lab benches: 0.9 m high, 0.75 m deep (Neufert).
- Cots: infant cots about 0.6–0.7 × 1.2–1.3 m (common cot sizes).
- Game reference: school interiors in open-world games, where a class of desks faces a board and you can sit in one.

## 17 · UI/UX
- The prompts come from S2, with ≥ 44 px targets on touch: "sit down", "read the blackboard", "do the experiment",
  "take down a book", "look in on the baby".
- The staff places show "staff only".

## Score (plan), 0–3

| # | Pillar | Plan | Why |
|---|---|---|---|
| 1 | Dimensions | 3 | real sizes for every must-have; aisles and reach from layout.js |
| 2 | Location | 2 | by role in the building; the building kits place them |
| 3 | Look | 2 | the public look plus each room's own pieces; the sheet judges |
| 4 | Interaction | 3 | every kind has its uses |
| 5 | Sound | 3 | tone and acoustic space per kind |
| 6 | Society | 2 | slots from use points; the building sets the staff count |
| 7 | Seeds | 3 | |
| 8 | Time/state | 2 | the building's hours; the board's chalk |
| 9 | Life | 2 | the S5 contract |
| 10 | Systems | 3 | |
| 11 | Collision | 3 | |
| 12 | Performance | 2 | budget set, measured by the test |
| 13 | Readability | 2 | board, sinks, stacks read from the door |
| 14 | Meaning | 3 | |
| 15 | Edge cases | 2 | |
| 16 | References | 2 | text references; no photos used |
| 17 | UI/UX | 3 | S2 prompts |
