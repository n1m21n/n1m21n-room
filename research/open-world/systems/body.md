# Body: system card                            kind: system (34-direction.md section 0)

One line: what a person's body is and needs: its shape, energy, food, sleep, strain, health and warmth.

Status 2026-12-12: first card. Two pillars scored (Dimensions, Seeds) from tests/body.mjs; the rest not yet.

Files: `src/body.js` (the seeded body shape), `open/consume.js`, `open/agents/clinic.js` (sickness and the doctor),
`open/agents/jolt.js`, `open/agents/gait.js`, `open/agents/laws.js` (BODY, strain, cost), `sim/neuro`, `sim/hazard`, `sim/posture`.

## Measured
- `node tests/body.mjs`: 24 passed, 0 failed (2026-12-12). It draws 3,000 people across 12 sex and body types (m-average 537,
  f-lean 340, m-muscular 79, f-muscular 60, ...), so shapes are seeded and varied.
- Sickness is an agent choice, not a dice roll on screen: people fall ill at their ward's disease rate (city_services.js) and
  each sick day weigh care against the walk with an ill body (clinic.js header).
- `tests/body-basis.mjs`, `body-pin.mjs` and `health.mjs` need a browser; not run here.

## Decision (owner, 2026-12-12)
`src/body.js` takes its body measures from ANSUR II (a US Army survey) means and spreads. The owner said references are fine,
so it stays as the shape basis; it is a cited reference, not a tuning target for behaviour.

## Channels
| with | channel | state |
|---|---|---|
| body → municipal | a ward's disease sets whether the town founds a clinic, a toilet or a waste point (found.js) | built |
| animals → body | dog bites and the dogs' own scraps reach sickness (animals card) | built (animals card) |
| body → physics | a knock or a near-miss reaches the body | wanted, marked built in data.json |
| body → bonds | age; children wanted | planned |
| body → collision | a body's width and gait hold others apart | not seen |
| body → work | strain from work hours (strainAfter) | built (clinic.js, laws.js) |
| body → entertainment | a tired body weighs the walk to a place (together.js body()) | built |

## Pillars (scored only from what was measured)
Dimensions 3: 33 measures from a cited survey, each within its SD limit, stature means within 2.5 cm of the source
(tests/body.mjs). Seeds 3: same seed gives the same body; six types for both sexes; a type can be pinned (tests/body.mjs).
The other 15 are not scored. Next: a play run that watches a person fall ill, go to the clinic and recover, with a still
for each (Life, Readability, Edge cases from local stills; Sound from offline audio; Look from real-GPU colour, provisional).
