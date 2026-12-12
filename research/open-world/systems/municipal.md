# Municipal services: system card                            kind: system (34-direction.md section 0)

One line: Clinics, schools, roads, water, rubbish, opening hours.

Status 2026-12-12: first card, written from the map's file list (6 files, 736 lines) and what was run in the cloud. **Not scored** (pillars.json keeps `null`): a pillar is scored only from what was seen or measured, and no play run has looked at this system as a system yet.

## Files (largest first)
- `world/hours.js` (231 lines): S4 hours and states (research/open-world/19-building-programme.md section 5; the hours are section 8's tables).
- `world/civicface.js` (222 lines): Plan 21 C1 (research/open-world/21-pillar-lift.md, pillars 13 and 17): the civic face of a kit A building, so a clinic
- `social/econ/city_services.js` (165 lines): Full-city civilization & municipal infrastructure layer (Plan 15 §3, §10):
- `open/agents/upkeep.js` (90 lines): 34 W4b · municipal upkeep: the places a ward keeps (a public toilet, a waste point, a ward park, a phone booth) and
- `open/hours_stub.js` (23 lines): Stand-in for S4's world/hours.js until it merges: the same two exports with the same signatures, so use.js and till.js
- `world/founded.js` (5 lines): What the agents founded, per world seed (written by tests/lab/tools/found.mjs; do not edit by hand)

## Measured
- `node tests/hours.mjs`: 1003 of 1003 checks pass over 75 types.
- `node tests/civic-face.mjs`: PASS, 57 types, each signed, each door clear, no two alike.
- `node tests/council.mjs`: PASS.
- Founded places: 57 game rooms, with grocers 247, clinics 15, ward parks 2 standing at the end of the run (tests/lab/tools/found.mjs).

## Linked to (file imports, either way; from data.json)
buildings 7, society 5, markets 4, play 4, space 3, shared 3, body 2, politics 2, nature 2, media 2, money 2, animals 2, mind 2, physics 2

## Pillars: not scored
Still to be measured or seen. Next: pick the checks for each pillar, run them, and score only what they show.
