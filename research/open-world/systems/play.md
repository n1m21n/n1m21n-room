# Play: system card                            kind: system (34-direction.md section 0)

One line: What the player sees and does: camera, controls, walkers, cars, HUD.

Status 2026-12-12: first card, written from the map's file list (26 files, 10448 lines) and what was run in the cloud. **Not scored** (pillars.json keeps `null`): a pillar is scored only from what was seen or measured, and no play run has looked at this system as a system yet.

## Files (largest first)
- `open/main.js` (3311 lines): The open world (world.html): one seed -> an endless city of seeded streets, a beach and the sea to the south, the
- `look.js` (949 lines): "riso room" look: flat 2-band toon fills (fill plate) + boiling ink hulls (ink plate),
- `acts.js` (833 lines): Activities: what the man does at a station (sit and type, sleep, think at the window, play keys / guitar, read,
- `open/townlife.js` (780 lines): Life on the spiral town's roads (2026-12-07, owner: "where are the cars, where are the people"): moving traffic and
- `creator.js` (660 lines): The character creator: every person in the lane is built from HIS parts, the way a game's creator works.
- `crowd.js` (655 lines): Crowd: everyone in the lane is a version of HIM. One rig (media/man/man.glb), cloned; a seed picks the rest.

## Measured
- Local headless Chrome, software GL (2026-12-12): `tests/play/cinema.mjs` 4 checks, 0 fail; the cinema was heard once at its door in each evening hour; `tests/play/tour.mjs` on six buildings: 2 checks, 0 fail, stills made.
- Cloud run 48896523528 (profile, a fast runner): street 16.1 ms busy per frame, driving 15.1, standing 12.9, 445 draw calls with the cull on.

## Linked to (file imports, either way; from data.json)
buildings 59, room 39, media 14, space 14, physics 13, society 11, mind 10, markets 9, nature 7, body 6, shared 6, municipal 4, politics 2, money 2, animals 2, collision 1, entertainment 1, work 1

## Pillars: not scored
Still to be measured or seen. Next: pick the checks for each pillar, run them, and score only what they show.
