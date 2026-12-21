# Next session (paused 2026-12-21)

Branch `claude/sleepy-hopper-8l65s5`. Work follows the /goal (17 pillars, linked systems, interiors, 0 playtest blockers, lively streets, frames, look D3).

## Done and pushed
- 0 unlinked pairs in the complexity map; camera/rain fixes; ride guard; clerk/tree fixes.
- Streets: buses (cars.js `bus` style, travel.js CABS), live road reach ON/OFF 70/100, a place's pull on walkers (`drawOf` in occupancy.js, `pull` in townlife.js): railway station now has walkers.
- Bot: `hours` and `streetdiag` journeys, richer diagnostics.

## In the working tree (committed with this note, unverified)
- Yard folk: towngen.js pushes `g.userData.yardFolk` at each pad gate; `spawnYardFolk` in world/visitors.js; main.js streamPeople spawns them near. Result so far: none appear, because the old spot (3-5 m inside the gate) hit `pierces(foot…)` for walk-in public buildings. Next: move the spots beside the gate (lateral 6-8 m, 2 m in), recheck with a node-in-page count of `c.yard` near water works / slaughterhouse / substation, then look at a still.

## Next steps
1. New from Naman: remove the GTA-style "mark a spot and follow the route" feature; let people mark a place on the map and teleport straight there (like the room's teleport). Teleport must work for every building and facility, landing on a safe walkable spot outside the front door (never in a solid or under a floor). Add it to the playtest bot to check every landing.
2. Buses at the bus stand and cars at the station still sparse; markets (weekly/covered) positions not found yet for the hours journey.
3. Bot blockers: police outpost door, fire station ride-in-solid, garden hero-in-solid/camera-in-solid/slab edge, shrine landing, town hall hero-in-solid, doors in schools/sewage/old age home/community hall.
4. Interior kits per building; yards (tanks, pylons, trucks, people); frame times (iPad/laptop); Look D3; pillar scores with real evidence; update STATE.md.
5. Ask Naman before pushing to main or merging. Never deploy.
