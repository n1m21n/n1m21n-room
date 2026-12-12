# Society: system card                            kind: system (34-direction.md section 0)

One line: People, households, homes, the day of each person.

Status 2026-12-12: first card, written from the map's file list (17 files, 3518 lines) and what was run in the cloud. **Not scored** (pillars.json keeps `null`): a pillar is scored only from what was seen or measured, and no play run has looked at this system as a system yet.

## Files (largest first)
- `world/crowd_flow.js` (817 lines): Pure algorithmic crowd steering, spatial hash, ORCA + anisotropic Social Force,
- `social/town.js` (810 lines): The town: about 300 people with family trees, households in real home units, jobs, businesses and money, grown
- `world/occupancy.js` (468 lines): S5, people in buildings (research/open-world/19-building-programme.md section 5). Pure logic, no three.js:
- `social/day.js` (310 lines): A day in town: one activity chain per person (sleep, home, school, work, shop, the street, an outing), built from
- `world/events.js` (196 lines): S4 events (research/open-world/19-building-programme.md section 5): the town's calendar of things that happen at a
- `world/occupancy_view.js` (144 lines): S5 view (world/occupancy.js draws nothing): what a live building's people look like.

## Measured
- `node tests/bonds-date.mjs`: every outing marked with a partner is in the partner's own day too, 548 of 548.
- `node tests/council.mjs`: PASS (rates, kept days per ward).

## Linked to (file imports, either way; from data.json)
shared 18, space 14, play 11, room 10, politics 7, entertainment 6, markets 5, municipal 5, buildings 5, work 4, nature 4, money 4, physics 4, body 3, animals 3, mind 3, media 2, bonds 2, collision 1

## Pillars: not scored
Still to be measured or seen. Next: pick the checks for each pillar, run them, and score only what they show.
