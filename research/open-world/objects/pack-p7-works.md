# Room pack P7, works            kind: room kinds (doc 19 section 7), used by kit E (the works: depot, fire station, waterworks, power house, exchange, station, weighbridge)

Six room kinds: **garage bay, control room, plant room, machine hall, platform, weighbridge cabin**.

Each kind is an entry in `site/src/world/kits/rooms_works.js`, written like P1–P6:
- it uses the public look; the garage bay and the platform open on their whole front (`shutter: true`, as P5);
- the new pieces live in `kits/furniture_works.js`;
- earlier pieces are reused (workbench as the mechanic's bench, tool board, office desk, steel chair, records rack,
  notice board, steel bench, water cooler, tube light, wall clock, calendar).
- Every work point in this pack is staff only.

## 1 · Dimensions (metres)

| Kind | W × D | Ceiling | Must hold | May hold |
|---|---|---|---|---|
| garage bay | 7–12 × 8–12 | 4.5–5.5 | the open front; 1–2 vehicles (truck, fire engine or bus by seed); a service pit; the mechanic's bench | tool board, tyre stacks, oil drums |
| control room | 4–7 × 4–6 | 3.2–3.6 | the control panel along the far wall; the duty desk with phones and log | chairs, a records rack, a notice board |
| plant room | 5–9 × 4–7 | 3.6–4.4 | 2–4 pump sets; the pipe run on the far wall; the gauge board; the switchgear | oil drums |
| machine hall | 8–14 × 6–10 | 3.6–4.2 | 4+ exchange racks in rows with 1.2 m aisles; the switchgear; the lineman's desk | – |
| platform | 10–16 × 4.5–7 | 4.0–5.0 | the open track side; 3+ steel benches; the tea stall; the station clock | the timetable board, a water cooler |
| weighbridge cabin | 3–4.5 × 3–4 | 3.0–3.4 | the desk (under a window when there is one); the weight readout | a records rack, a chair |

Sizes: a truck or bus about 2.4 × 6–7 m, 3 m high; a service pit about 1 × 4.5 m; an exchange rack about 2.2 × 0.5 m,
2.2 m high; a pump set about 0.8 × 1.6 m on its plinth.

## 2 · Location
Garage bay: the bus depot, the PWD yard and the fire station. Control room: the fire station, the power house and the
waterworks. Plant room: the waterworks and the power house. Machine hall: the telephone exchange. Platform: the railway
station. Weighbridge cabin: the mandi and the octroi post.

## 3 · Look
Bare concrete and green-painted steel; a red fire engine or a cream-and-blue bus; grey panels with lamps and dials;
blue pumps on concrete plinths; grey racks; a round white station clock over the platform; a black weight readout.

## 4 · Interaction (S2 verbs)

| Kind | Use points |
|---|---|
| garage bay | **work** in the pit ("go under") and at the bench ("fix a part") |
| control room | **work** at the panel ("watch the panel") and the desk ("take a call", "write the log") |
| plant room | **work** at each pump ("check the pump") and the switchgear ("throw the switch") |
| machine hall | **work** on both faces of each rack and at the switchgear |
| platform | **sit** on the benches; **buy** tea at the stall (a queue); **work** behind it ("pour the tea") |
| weighbridge cabin | **work** at the desk |

## 5 · Sound
Room tone from roomtone.js KINDS (garage, control room, plant room, machine hall; platform and weighbridge: open air).
Acoustic spaces and their target RT60:

| Space | Target | Result |
|---|---|---|
| garage bay | 0.6–1.5 s | 1.18 s |
| control room | 0.4–0.9 s | 0.46 s |
| plant room | 1.2–3.0 s | 1.87 s |
| machine hall | 0.6–1.4 s | 1.30 s |
| platform | 0.3–1.0 s | 0.64 s |
| weighbridge cabin | 0.3–0.8 s | 0.51 s |

The plant room's target is wider and higher than the others: an untreated concrete pump house rings for 2–3 s.

## 6–17
- Society: drivers, mechanics, linemen, pump operators, the station master and the chaiwala as staff; the public waits,
  sits and buys tea.
- Seeds: size, door, vehicle type and count, pump count, rack rows, bench count, which extras appear.
- Time and state: shifts at S4 hours; vehicles out of the bay at some hours (later, with traffic).
- Meaning: the works that keep the town running, seen from inside.
- Edge cases: a bay too small for a vehicle beside its pit, or a hall too short for four racks, re-plans (8 attempts).
- UI/UX: prompts "go under", "fix a part", "watch the panel", "take a call", "check the pump", "throw the switch",
  "buy tea", "sit".

## Tests
`node site/tests/pack-p7.mjs --seeds=60`: 60 seeds of every kind, all OK (plans, determinism, sizes, must-haves,
reach, use points, staff-only work, tea queue, shutter fronts, mesh budget, room tone, acoustic space).

## Score (plan), 0–3
Dimensions 3, Location 2, Look 2, Interaction 3, Sound 3, Society 2, Seeds 3, Time 1, Life 2, Systems 3, Collision 3,
Performance 2, Readability 2, Meaning 2, Edge cases 2, References 2, UI/UX 3.
