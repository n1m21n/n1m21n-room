# Room pack P6, faith and rites            kind: room kinds (doc 19 section 7), used by kit F and the cremation ground, cemetery and dhobi ghat

Seven room kinds: **sanctum, prayer hall, ablution, langar, pyre shelter, chapel, washing pens**. The prayer hall
picks its faith by seed: a temple **mandap**, a **mosque hall** or a gurdwara's **darbar hall**.

Each kind is an entry in `site/src/world/kits/rooms_faith.js`, written like P1–P5:
- it uses the public look; the pyre shelter and the washing pens open on their whole front (`shutter: true`, as P5);
- the new pieces live in `kits/furniture_faith.js`;
- earlier pieces are reused (cooking range, wash trough, serving counter, steel bench, bucket, almirah, tube light,
  painting, plant). The pew is the court's gallery bench (P4).
- Flat pieces (mats, durries, langar strips) are laid last in a grid, only on free floor.

## 1 · Dimensions (metres)

| Kind | W × D | Ceiling | Must hold | May hold |
|---|---|---|---|---|
| sanctum | 2.6–4 × 2.6–4 | 3.2–3.8 | the shrine plinth on the far wall; the bell by the door; no window | 1–2 lamp stands |
| prayer hall | 8–13 × 7–11 | 4.0–5.0 | mandap: the shrine and 2+ durries; mosque: mihrab, minbar, 12+ mats; darbar: the palki and 2+ durries | lamps, the bell, an almirah |
| ablution | 3–6 × 3–5 | 3.0–3.4 | a wudu bench of taps; a water tank on a stand | a second bench, buckets |
| langar | 8–13 × 6–10 | 3.6–4.4 | the cooking range; the plate-wash trough; 3+ jute strips in rows facing each other | the serving counter |
| pyre shelter | 5–8 × 4.5–6.5 | 4.2–5.0 | the open front; the pyre platform in the middle; the wood stack | benches for the family, a bucket |
| chapel | 6–9 × 8–13 | 4.0–5.0 | the altar, the cross over it, the lectern, 4+ pews either side of an aisle | a painting, a plant |
| washing pens | 6–10 × 4.5–7 | 3.4–4.0 | the open front; 3+ dhobi pens; 1+ drying lines | bundles of washing |

Sizes: a prayer mat about 0.7 × 1.15 m in rows about 1.25 m apart; a pew about 0.5 m deep, rows about 1.0 m apart;
a langar strip about 0.6 m wide, rows about 1.5 m apart; a dhobi pen about 1.5 m square with its tank and stone.

## 2 · Location
Sanctum and mandap: the temples. Mosque hall and ablution: the mosque. Darbar hall and langar: the gurdwara. Chapel:
the church. Pyre shelter: the cremation ground. Washing pens: the dhobi ghat.

## 3 · Look
Stone plinths, a draped figure under a little canopy with marigolds and lamps (no deity drawn, only the shape); a
green or blue mihrab arch; a palki under a cloth canopy; white durries; a plain wooden cross; black water tanks.

## 4 · Interaction (S2 verbs)

| Kind | Use points |
|---|---|
| sanctum | **pray** before the shrine; **work** beside it (staff only, "tend the lamp") |
| prayer hall | **pray** on every mat or durrie place; **work** at the minbar ("give the sermon") or the palki ("read") |
| ablution | **wash** at each tap |
| langar | **sit** on the strips ("sit and eat"); **work** at the range; **wash** at the trough |
| pyre shelter | **pray** before the platform; **work** behind it (staff only, "tend"); **sit** on the benches |
| chapel | **pray** at the altar; **sit** in the pews; **work** at the lectern ("read the lesson") |
| washing pens | **work** at each pen (staff only, "beat the clothes") |

## 5 · Sound
Room tone from roomtone.js KINDS (pyre shelter and washing pens: open air). Acoustic spaces and their target RT60:

| Space | Target | Result |
|---|---|---|
| sanctum | 0.8–2.0 s | 1.14 s |
| prayer hall | 1.0–2.2 s | 1.68 s |
| ablution | 0.6–1.4 s | 1.12 s |
| langar | 0.6–1.4 s | 1.20 s |
| pyre shelter | 0.3–0.9 s | 0.84 s |
| chapel | 1.2–2.4 s | 2.04 s |
| washing pens | 0.3–0.9 s | 0.80 s |

## 6–17
- Society: priest, imam, granthi, sevadars, the dom, the dhobis as staff; the public prays, sits, eats and washes.
- Seeds: size, door, faith of the hall, lamps, cloth colours, mat and pew counts.
- Time and state: services and langar at S4 hours; the pyre is shown laid, never lit or occupied.
- Meaning: the town's places of worship and last rites, drawn plainly and with respect.
- Edge cases: a hall that cannot fit its mats or durries re-plans (8 attempts).
- UI/UX: prompts "pray", "sit and pray", "sit and eat", "wash", "read", "tend the lamp".

## Score (plan), 0–3
Dimensions 3, Location 2, Look 2, Interaction 3, Sound 3, Society 2, Seeds 3, Time 2, Life 2, Systems 3, Collision 3,
Performance 2, Readability 2, Meaning 3, Edge cases 2, References 2, UI/UX 3.
