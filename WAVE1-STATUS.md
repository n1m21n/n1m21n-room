# S4 hours, states, events — status (branch claude/s4-hours-38de35)

## Done
- c999562 `site/src/world/hours.js`, `site/src/world/events.js`: hoursFor (74 types, weekday, era 1966–today, band), stateAt(facility, simMin) -> {open, busy, event, lights, parts, closing, wet}, nextEvent, eventKindsOf. Events: show night, court session, market day, school day, exam, festival, wedding booking, fire alarm (+ show, meeting, match, rite).
- 9880a6b World effects, town hall first: kit state parts (shut doors + CLOSED board, watchman + lamp at night, show-night bulbs, monsoon wet); `site/src/open/hoursfx.js` mountHours toggles them and gates lamps; `lights.js` pickLights skips gated-off lamps; `towngen.js` registers parts; `main.js` one import + one mount.

## Tests
- `node tests/hours.mjs` 937/937 (03/10/19 + event jumps for every type, eras, calendar, speed)
- `node tests/hours-world.mjs` 24/24 (grey box: parts and lamp gates at 03, 10, 19, show night, monsoon, fire alarm)
- `node tests/gate.mjs` still runs (town hall 17/51, unchanged)

## In progress
- Stills: `node tests/hours-stills.mjs http://localhost:5247` -> `build-cache/review/hours/` (waiting for the one Chrome slot).

## Next
- Hand-over note in the shared notes folder; report.
- Gate (integrator, gate.mjs not touched here): pillar 8 can jump the clock with stateAt/nextEvent/eventKindsOf and check declared state parts; pillar 15 can test closed, night watch, closing (last 15 min), fire alarm evacuation.

## Caveats
- mountHours does not pass the world UI holidays (T._hol) to stateAt; it uses the festival calendar only.
- Light gates are keyed by type (one town hall); a second building of a type needs per-building keys.
- The watchman is a grey-box figure; S5 people can replace him.
