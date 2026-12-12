# Space and awareness: system card                            kind: system (34-direction.md section 0)

One line: Distance, routes, what is near, what each person knows of the map.

Status 2026-12-12: first card, written from the map's file list (15 files, 2929 lines) and what was run in the cloud. **Not scored** (pillars.json keeps `null`): a pillar is scored only from what was seen or measured, and no play run has looked at this system as a system yet.

## Files (largest first)
- `world/traffic_graph.js` (1128 lines): Directed traffic graph, A* routing, mixed-traffic IDM/MOBIL, two-wheeler strip filtering,
- `world/spaces.js` (344 lines): The town's acoustic spaces (research/open-world/18-room-acoustics.md, pillar 5): each one's real size and surfaces,
- `world/layout.js` (289 lines): Room layout solver. Pure maths (no three.js) so it can run in tests: given a room size, door, windows and a list of
- `spatial.js` (177 lines): Spatial sound for the room and the open world: Infinite's BinauralKernel (Woodworth ITD, head shadow, pinna back-cut,
- `open/agents/reach.js` (168 lines): Getting places in town, on foot, measured on the built world (plan 31: nothing about a trip is written in, it is the
- `open/route.js` (141 lines): Plan 22 R4: the way from one point to another over the town's road graph (the same roads traffic drives, towngen.js

## Measured
- Nothing run for this system as such; its routes were exercised by bonds-date (walks to the outings completed).

## Linked to (file imports, either way; from data.json)
buildings 59, society 14, play 14, shared 9, media 7, room 5, mind 4, markets 3, nature 3, money 3, municipal 3, body 2, politics 2, physics 2, animals 2, work 1, bonds 1

## Pillars: not scored
Still to be measured or seen. Next: pick the checks for each pillar, run them, and score only what they show.
