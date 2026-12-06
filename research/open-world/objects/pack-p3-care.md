# Room pack P3, care                    kind: room kinds (doc 19 section 7), used by kits C and A

Eight room kinds for the town's clinics, hospital, nursing home, old age home, orphanage and hostels: **consult room,
ward, pharmacy, operating theatre, sample lab, dormitory, mess hall, big kitchen**.

Each kind is an entry in `site/src/world/kits/rooms_care.js`, written like P1 and P2:
- it takes the public look (distemper over an oil-paint dado; glazed tile to 1.5 m where it is wet) and the tall
  public windows;
- the new pieces live in `kits/furniture_care.js`;
- P1 and P2 pieces are reused (almirah, steel chair, office desk, bench, basin, glass cupboard, sacks, store rack, fridge).

Names: the room types are `consult_room, ward, pharmacy, operating_theatre, sample_lab, dormitory, mess_hall,
big_kitchen`. Room tone takes them through roomtone.js's aliases (sample_lab -> the lab's tone).

## 1 · Dimensions (metres; ceiling 3.2–3.6)

| Kind | W × D | Must hold | May hold |
|---|---|---|---|
| consult room | 3.5–5 × 3–4.5 | the doctor's desk with his chair behind and the patient's stool in front, an examination couch, a folding screen | a basin, an X-ray viewer, an eye chart, an almirah |
| ward | 7–12 × 6–8 | 4–16 beds, head to the wall, each with a locker and a drip stand; the nurse's table | a curtain between beds, a bench for visitors |
| pharmacy | 4–7 × 3.5–5 | a glass-front counter across the room with 1–2 serving places and a staff gap at one end, 2–4 medicine racks behind it | a fridge, a bench |
| operating theatre | 5–7 × 5–7 | the operating table in the middle with its lamp, an instrument trolley, an anaesthesia machine, a scrub sink | a glass cupboard |
| sample lab | 3.5–5 × 3–4.5 | 1–2 lab counters on the wall (microscope, centrifuge, tube racks), a collection chair | a fridge, a basin |
| dormitory | 6–10 × 5–8 | 4–16 iron cots head to the wall, each with a trunk at its foot | almirahs, a clothes line |
| mess hall | 8–14 × 6–10 | 2–6 long tables with benches both sides, a serving counter, a wash trough | a water cooler |
| big kitchen | 5–9 × 4–7 | a cooking range with big vessels, a preparation table, a washing trough | sacks, a store rack, a fridge |

Sizes, with their references in section 16:
- A hospital bed is about 0.9 × 1.95 m, 0.6 m high; beds stand about 1 m apart (2.4 m centres) with a 2 m aisle.
- An examination couch is about 0.6 × 1.8 m, 0.75 m high.
- An operating table is about 0.5 × 1.9 m; the team needs about 1.2 m clear round it.
- An iron hostel cot is about 0.8 × 1.9 m; a tin trunk about 0.75 × 0.45 × 0.4 m.
- A mess table seats about 0.6 m a person; benches 0.45 m high.
- Walkways stay at least 0.9 m wide; every point stays reachable from the door.

## 2 · Location
- The consult room, pharmacy and sample lab are by the hospital's or clinic's waiting room (P1).
- Wards and the theatre are deeper in, off a corridor; the theatre has no window to the street.
- Dormitory, mess and kitchen are the hostel's, orphanage's and old age home's; the kitchen is behind the mess.

## 3 · Look
- The public look: pale distemper, an oil-paint dado (green in hospitals), terrazzo or tiles; tile to 1.5 m in the
  theatre and the kitchen.
- Hospital: white-painted steel beds, blue-check sheets, steel lockers, drip stands, a green cloth screen.
- The theatre: a round lamp, steel trolleys, green drapes.
- Hostel: black iron cots, striped durries, tin trunks with names painted on.
- Mess and kitchen: long steel-topped tables, big aluminium degchis on a black range, a steel serving counter.
- Wear: chipped enamel on the beds, a soot mark over the range.

## 4 · Interaction (S2 verbs)

| Kind | Use points |
|---|---|
| consult room | **work** at the doctor's chair (staff only); **sit** on the patient's stool; **lie** on the couch |
| ward | **lie** on each bed; **watch** at each bed's side ("visit"); **work** at the nurse's table (staff only) |
| pharmacy | **buy** at each serving place (a queue front); **work** behind the counter (staff only) |
| operating theatre | **work** at the table, trolley and machine (staff only); **wash** at the scrub sink |
| sample lab | **work** at the counters (staff only); **sit** in the collection chair ("give a sample") |
| dormitory | **lie** on each cot |
| mess hall | **sit** at the benches; **buy** at the serving counter ("take a plate", a queue); **wash** at the trough |
| big kitchen | **work** at the range and table (staff only); **wash** at the trough |

## 5 · Sound
- Room tone from S6's KINDS: consult, ward, pharmacy, theatre, lab, dormitory, mess, kitchen.
- Acoustic spaces in spaces.js, with target RT60s:
  - the consult room 0.4–0.8 s; the ward 0.6–1.2 s (hard floors, beds and curtains);
  - the pharmacy 0.5–1.0 s; the theatre 0.6–1.2 s (tile and steel); the sample lab 0.5–1.0 s;
  - the dormitory 0.5–1.0 s (bedding); the mess hall and big kitchen 0.8–1.6 s (hard, steel and people).

## 6 · Society
- Staff slots: the doctor's chair, the nurse's table, the pharmacy counter, the theatre places, the lab counters, the
  kitchen places.
- Patients take the stool, couch, beds and collection chair; residents the cots and benches.

## 7 · Seeds
Size, door, windows, palette; how many beds, cots and tables; sheets and trunk colours; the names on the trunks.

## 8 · Time and state
- The building's hours (S4) open the consult room, pharmacy and lab; wards and dormitories are lived in all day.
- Meals at the mess come at S4's meal times.

## 9 · Life
S5 walks doctors and nurses to their work points, patients to the stool and beds, residents to cots and benches.

## 10 · Systems
From the one plan: collision, use points, room tone, acoustics and light, as in P1.

## 11 · Collision
- `allReachable` holds for every room on every seed; every use point stands near a reached floor cell.
- The pharmacy's staff side is reached only round the end of the counter.

## 12 · Performance
The P1 budget: meshes before baking under 1600.

## 13 · Readability
- The consult room's couch and screen, the ward's rows of beds, the theatre's lamp and the kitchen's degchis read from
  the door.
- The pharmacy carries a green cross board; the names on doors are the building kit's.

## 14 · Meaning
The rooms where the town is looked after: the doctor behind his desk with a queue outside, the long ward with fans
turning, the hostel's cots in a row with a trunk at each foot, the mess at dinner. Clean but worn, and busy.

## 15 · Edge cases
- A room too small for its must-haves: re-plan up to 8 attempts, then throw (planRoom).
- A ward that fits fewer beds: at least 4.
- A blocked bed side: the plan rejects it (reach).

## 16 · References (text)
- Hospital beds, ward spacing and theatre clearances: Neufert, *Architects' Data*; Indian Public Health Standards
  (IPHS) guidelines for district hospitals (bed spacing, ward sizes).
- Couch, desk and cot sizes: Panero and Zelnik, *Human Dimension and Interior Space* (1979).
- Hostel mess and kitchen: common Indian hostel practice (long tables, benches, degchis on a range).
- Game reference: hospital and dormitory interiors in open-world games, where rows of beds read from the door.

## 17 · UI/UX
- S2 prompts, ≥ 44 px targets on touch: "see the doctor", "lie down", "visit", "buy medicine", "give a sample",
  "take a plate", "wash".
- The staff places show "staff only".

## Score (plan), 0–3

| # | Pillar | Plan | Why |
|---|---|---|---|
| 1 | Dimensions | 3 | real sizes; spacing and reach from layout.js |
| 2 | Location | 2 | the building kits place them |
| 3 | Look | 2 | the public look plus each room's pieces; the sheet judges |
| 4 | Interaction | 3 | every kind has its uses |
| 5 | Sound | 3 | tone and space per kind |
| 6 | Society | 2 | slots from use points |
| 7 | Seeds | 3 | |
| 8 | Time/state | 2 | the building's hours |
| 9 | Life | 2 | the S5 contract |
| 10 | Systems | 3 | |
| 11 | Collision | 3 | |
| 12 | Performance | 2 | budget set, measured by the test |
| 13 | Readability | 2 | |
| 14 | Meaning | 3 | |
| 15 | Edge cases | 2 | |
| 16 | References | 2 | text references; no photos used |
| 17 | UI/UX | 3 | S2 prompts |
