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

## Order of work (lowest first)
1. Planted feet for townspeople near him (the hero has them).
2. References: ours beside the reference for walk, sit, ride, talk (stills from the gates).
3. A mouth for talking.
4. Sit and stand transitions; getting on and off for townspeople near him.
