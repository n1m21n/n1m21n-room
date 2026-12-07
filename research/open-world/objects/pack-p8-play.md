# Room pack P8, play            kind: room kinds (doc 19 section 7), used by the cinema, community hall, pool and gym, stadium, fields, parks

Ten room kinds: **sports hall, gym, pool, changing room, auditorium, projection room, pavilion, kiosk, glasshouse,
bandstand**. The auditorium picks its form by seed: a **flat-floored hall** with a stage, a **raked hall** with a stage
(a riser a row), or a **cinema** (raked, a screen on the far wall).

Each kind is an entry in `site/src/world/kits/rooms_play.js`, written like P1–P7:
- it uses the public look; the pavilion, the kiosk and the bandstand open on their whole front (`shutter: true`);
- the new pieces live in `kits/furniture_play.js`;
- earlier pieces are reused (steel bench, water cooler, notice board, steel chair, shower, basin, bucket, station
  clock, wall clock, calendar);
- the court lines and the gym mats are flat, laid only on free floor.

## 1 · Dimensions (metres)

| Kind | W × D | Ceiling | Must hold | May hold |
|---|---|---|---|---|
| sports hall | 13–17 × 19–24 | 7–9 | a 6.1 × 13.4 court down the long way; the net; a hoop at each end; 2+ benches; the scoreboard | – |
| gym | 6–10 × 5–8 | 3.4–4.0 | 2+ weight benches; the dumbbell rack; the mirror | up to 4 mats, a water cooler |
| pool | 13–17 × 20–26 | 5–7 | the basin (up to 10 × 20) with a deck of 2.5 m+ all round; the lifeguard's chair; 2+ benches | a clock |
| changing room | 4–7 × 4–6 | 3.0–3.4 | 1–2 locker banks; a bench with its coat rail; a shower in a corner | a basin |
| auditorium | 12–18 × 16–24 | 6–8 | 6+ seat rows in two blocks (centre and side aisles, a cross aisle by the door); the stage, or the screen | a screen over the stage |
| projection room | 3–5 × 2.5–4 | 3.0–3.4 | 1–2 projectors at the ports; the reel rack; no window | a chair |
| pavilion | 8–14 × 4–6 | 3.4–4.0 | the open field side; 3+ benches on the back wall; the scoreboard | a water cooler, a notice board |
| kiosk | 2.6–3.4 × 2.6–3.4 | 3.0–3.2 | the open front; the counter with its grille | a notice board |
| glasshouse | 6–12 × 5–9 | 3.6–4.6 | 3+ benches of pots, worked from both sides; 3–5 windows | a bucket |
| bandstand | 6–9 × 6–9 | 3.6–4.4 | the open front; 3+ chairs with music stands in an arc facing out | – |

Seat rows: seats 0.55 m wide, rows 1.05 m apart with 0.5 m clear between them; a raked row stands 0.15 m above the one
in front of it.

## 2 · Location
Sports hall, gym, pool, changing room: the club and the school. Auditorium and projection room: the cinema and the
community hall. Pavilion: the stadium and the fields. Kiosk: the cinema, the stadium and the maidan. Glasshouse and
bandstand: the parks.

## 3 · Look
Painted court lines on a coloured court; a white backboard with a red square; blue water inside a white coping, lane
ropes; steel lockers in green, grey or khaki; red, blue or green cinema seats; teak stage with wing curtains and a
pelmet; a white screen in a black frame; olive projectors with two reels; terracotta pots on slatted benches.

## 4 · Interaction (S2 verbs)

| Kind | Use points |
|---|---|
| sports hall | **sit** on the benches (the game itself comes with S4 events) |
| gym | **work** on each bench ("lift") and mat ("stretch"), open to all |
| pool | **sit** on the benches; **work** at the lifeguard's chair (staff only, "keep watch") |
| changing room | **sit** on the bench; **wash** at the shower and the basin |
| auditorium | **sit** at every seat (on its riser); **work** at the stage lip (staff only, "perform") |
| projection room | **work** at each projector (staff only, "run the reel") |
| pavilion | **sit** on the benches |
| kiosk | **buy** at the counter (a queue, "buy a ticket"); **work** behind it (staff only, "sell") |
| glasshouse | **work** at each bench (staff only, "tend the plants") |
| bandstand | **sit** at each stand ("play") |

## 5 · Sound
Room tone from roomtone.js KINDS (pavilion, kiosk and bandstand: open air). Acoustic spaces and their target RT60:

| Space | Target | Result |
|---|---|---|
| sports hall | 1.2–2.2 s | 1.63 s |
| gym | 0.5–1.1 s | 0.71 s |
| pool | 1.5–3.0 s | 1.91 s |
| changing room | 0.5–1.3 s | 0.95 s |
| auditorium | 0.9–1.6 s | 0.99 s (the house empty: the worst case) |
| projection room | 0.3–0.8 s | 0.56 s |
| pavilion | 0.3–0.9 s | 0.85 s |
| kiosk | 0.2–0.7 s | 0.53 s |
| glasshouse | 0.6–1.6 s | 0.76 s |
| bandstand | 0.2–0.8 s | 0.52 s |

## 6–17
- Society: coaches, the lifeguard, attendants, projectionists, gardeners, the band as staff; the public watches, sits,
  swims, buys tickets.
- Seeds: size, door, court colour, the auditorium's form, seat colour, row and bench counts, pot plants.
- Time and state: matches, shows and band days at S4 hours; the pool is shown still.
- Meaning: where the town plays, watches and listens.
- Edge cases: a hall too short for six rows, or a pool hall too tight for the deck, re-plans (8 attempts).
- Performance: an auditorium seat row is one back panel, a cushion a seat and legs at every other seat (~28 meshes a
  row; max 1178 a room, under 1600).
- UI/UX: prompts "lift", "stretch", "keep watch", "perform", "run the reel", "buy a ticket", "tend the plants", "play".

## Tests
`node site/tests/pack-p8.mjs --seeds=60`: 60 seeds of every kind, all OK (plans, determinism, sizes, must-haves and
the auditorium's by form, reach, use points, staff-only work except the gym's, the ticket queue, shutter fronts, mesh
budget, room tone, acoustic space).

## Score (plan), 0–3
Dimensions 3, Location 2, Look 2, Interaction 2, Sound 3, Society 2, Seeds 3, Time 1, Life 2, Systems 3, Collision 3,
Performance 2, Readability 2, Meaning 2, Edge cases 2, References 2, UI/UX 3.
