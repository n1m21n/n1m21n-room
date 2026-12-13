# The hero and the townspeople                          kind: character (stage 2 of the plan in STATE.md)

One line: one rig (41 bones, no toe bone in the source file; `anim/toes.js` adds toes), cloned; a seed makes each
townsperson. Files: `open/rig.js` (the hero's poses), `crowd.js` (townspeople), `acts.js` (arm solves),
`anim/`, `clips/`, `body.js`.

This card scores the open world only. The hero walks on the room's planted-foot gait (`loco.js`) on level ground and on
the fitted stride (`rig.walk`) on steps. Townspeople still use a sine walk.

## Sizes (pillar 1)
`body.js` draws each body from ANSUR II means and spreads (33 measures, `tests/body.mjs`). Hero 1.75 m.

## Moves: what there is and what is missing

| move | hero | townspeople | checked by |
|---|---|---|---|
| walk, run | planted feet, gait on distance; fitted stride on steps | sine pose | none in the open world |
| start, stop, turn on the spot | from the planted gait | none | none |
| sit, stand up | yes, trunk tips forward half way | seated pose | `tests/play/seats.mjs` |
| get on and off a two-wheeler | walk up, leg over, reverse | appear seated | `tests/play/mounts.mjs` |
| ride | hands on grips, feet on pegs or pedals | same, saddle set to the leg | `tests/play/riders.mjs` |
| car door, drive | yes | seated at the wheel | `tests/play/mounts.mjs` |
| carry | some items in hand | bag, tote, cup, phone as fixed parts | none |
| talk | wave and a line of text | stand, face him, head and hands move; no mouth | none |
| use a counter, fridge, shelf | clips (`use.js`) | partly | `tests/play/use-verbs.mjs` |

## Score (built), 0 to 3, 2026-12-12 (self-graded, never rounded up)

| # | pillar | score | evidence |
|---|---|---|---|
| 1 | Dimensions | 3 | 33 measures from a cited survey, within 1 SD (tests/body.mjs) |
| 2 | Location | n/a | a person is wherever their day takes them (scored on places) |
| 3 | Look | 2 | seeded faces, hair, clothes; flat colour, no wear, no cloth folds |
| 4 | Interaction | 1 | skating walk, no start/stop/turn, no talking movement, stiff sit transitions |
| 5 | Sound | 1 | his footsteps only; townspeople make none; no voices |
| 6 | Society | 3 | every townsperson has a job, home, money and day from the sim |
| 7 | Seedability | 3 | same seed, same person (tests/body.mjs) |
| 8 | Time and state | 2 | tiredness changes the gait; no rain or night behaviour in the pose |
| 9 | Life | 2 | they walk, queue, sit, sell by schedule; few reactions to him |
| 10 | Systems | 2 | wave answers from their own day; a knock reaches the body only as a fall |
| 11 | Collision | 2 | people do not pass through walls; hands and feet are not kept out of props |
| 12 | Performance | 2 | ~11 meshes a head, merged; no instancing |
| 13 | Readability | 2 | people read at 30 m; what they are doing often does not |
| 14 | Meaning | 2 | the town dresses its own way |
| 15 | Edge cases | 2 | fixed this week: children no longer ride adults' vehicles; short riders reach the pedals |
| 16 | References | 1 | room benchmark cites talks and papers; open-world poses have no side-by-side |
| 17 | UI/UX | 2 | wave works by key and tap |

Average over 16 scored: 2.00. Fails the gate (needs every pillar 2+ and 2.5+): Interaction, Sound, References are under 2. Scored before the planted
gait, the talk movement and townspeople footsteps; those pass their checks but have not been looked at, so no re-mark yet.

## Re-score from stills, 2026-12-13 (cloud; GitHub run 49076796791, stills read from the job logs)

Looked at: getting into a sedan (walk up, open, sit, swing legs, shut), 11 car seats, the talking mouth (a, o, shut) on two
townspeople, 11 use clips front and side, a townsperson sitting out, and riders parking at home and walking in (kerbstop).

| # | pillar | was | now | evidence |
|---|---|---|---|---|
| 4 | Interaction | 1 | 1 | better: car entry reads in order; mounts 15/0; riders get off at the kerb and walk into their house (stills). Still poor: in all 11 use clips the feet move 6 to 12 cm after he arrives (use-verbs, 11 fails); at the wheel the balls of the feet sit 6 to 7 cm off the pedals (seats, 10 warns); a person sitting out has the stool hidden under the clothes, so from the front they read as sitting on air |
| 5 | Sound | 1 | 1 | voices and townspeople's footsteps are built but not heard from here (no audio in a cloud run) |
| 13 | Readability | 2 | 2 | the mouth now opens to a and o while talking (stills); the use clips at a bare box still do not say what is being used (no paper to read, no sink to wash at) |
| 16 | References | 1 | 1 | still no picture of ours beside a reference |

The other 13 stand as scored on 2026-12-12. Average over 16 scored: still 2.00; fails the gate on Interaction, Sound and
References. Working now: a use waits until both feet are down before he reaches (the clip used to start mid-step).

## Re-score, 2026-12-13 later (GitHub run on fa53cd7)

| # | pillar | was | now | evidence |
|---|---|---|---|---|
| 4 | Interaction | 1 | 2 | use-verbs 76 checks, 0 fail (was 11 fails: the clip started with the last stride's heel still up, so the ankle came down 3 cm under it; a use now waits for both heels down); mounts 15/0; seats 128/0; sit-out stool now shows behind the calves (side and street stills). Not 3: at the wheel the ankles sit 5-6 cm forward of where they are aimed (13 soft warns, hidden inside the car); townspeople still walk on a sine pose |

Average over 16 scored: 2.06. Still fails the gate on Sound (1) and References (1).

## Order of work (lowest first)
1. Planted feet for townspeople near him (the hero has them).
2. References: ours beside the reference for walk, sit, ride, talk (stills from the gates).
3. A mouth for talking.
4. Sit and stand transitions; getting on and off for townspeople near him.

## References: walking (2026-12-13)

Sources (quoted, under 15 words each):
- Men 20-59 in daily life, Geriatr Gerontol Int 2020 (doi 10.1111/ggi.13931), table 2: "Walking speed (m/s) 1.35-1.38; cadence 114.7-117.7 steps/min; step length 70-72 cm."
- Hollman et al. 2011, Gait Posture (PMC3104090), adults 70+: men about 1.15 m/s, 103 steps/min, 66 cm; women 1.08 m/s, 112 steps/min, 57 cm.
- Alexander 1976 (Nature, dinosaur speeds): stride / leg length = 2.3 (v² / g · leg)^0.3, for walking animals of any size.

Ours beside them (`build-cache/review/fundamentals/character-gait.jpg`): his legs are adult (hip 0.93 m, foot 26 cm), but the
gait clock took 139 steps a minute of 59 cm at 1.37 m/s, a fifth quicker and shorter than the measured men. The clock
now takes the step from his own leg length by Alexander's rule (`src/loco.js`, no figure from the table as input):
124 steps a minute of 67 cm at 1.37 m/s, 131 of 73 cm at his walking speed 1.6 m/s, about the same as before at a run.
A child's shorter legs now give quicker steps at one speed. The table is only the check afterwards.
Not yet compared: sitting down and standing up, a seated driver's knee and hip, a rider on a bicycle.
