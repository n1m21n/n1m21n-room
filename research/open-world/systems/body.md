# Body: system card                            kind: system (34-direction.md section 0)

One line: what a person's body is and needs: its shape, energy, food, sleep, strain, health and warmth.

Status 2026-12-12: first card, written from what was read and run in the cloud. **Not scored** (pillars.json keeps `null`):
a pillar is scored only from what was seen or measured, and no play run has looked at this system yet.

Files: `src/body.js` (the seeded body shape), `open/consume.js`, `open/agents/clinic.js` (sickness and the doctor),
`open/agents/jolt.js`, `open/agents/gait.js`, `open/agents/laws.js` (BODY, strain, cost), `sim/neuro`, `sim/hazard`, `sim/posture`.

## Measured
- `node tests/body.mjs`: 24 passed, 0 failed (2026-12-12). It draws 3,000 people across 12 sex and body types (m-average 537,
  f-lean 340, m-muscular 79, f-muscular 60, ...), so shapes are seeded and varied.
- Sickness is an agent choice, not a dice roll on screen: people fall ill at their ward's disease rate (city_services.js) and
  each sick day weigh care against the walk with an ill body (clinic.js header).
- `tests/body-basis.mjs`, `body-pin.mjs` and `health.mjs` need a browser; not run here.

## Found, for the owner
- `src/body.js` takes its body measures from ANSUR II (a US Army survey) means and spreads. The game rules say no averages
  or national figures as inputs; real figures are only checks. This predates this card. Decision for the owner: keep as a
  shape basis, or derive the measures from the town's own people.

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

## Pillars: not scored
Everything still to be seen in play: Look (the shapes on screen), Interaction (sit, sleep, eat poses), Sound, Life,
Readability (how a sick or tired person reads), Edge cases. Next: a play run that watches a person fall ill, go to the
clinic and recover, with a still for each.
