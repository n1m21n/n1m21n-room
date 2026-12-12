# Room studio: system card                            kind: system (34-direction.md section 0)

One line: The music room and its character, the lab tools.

Status 2026-12-12: first card, written from the map's file list (27 files, 13508 lines) and what was run in the cloud. **Not scored** (pillars.json keeps `null`): a pillar is scored only from what was seen or measured, and no play run has looked at this system as a system yet.

## Files (largest first)
- `main.js` (964 lines): n1m21n room: play as the man. The room is home; its doorway leads to the gallery halls.
- `city.js` (866 lines): The city: one walkable alley (a narrow Indian mixed-use lane), riso-ink, south of the house (portal). Exteriors only.
- `loco.js` (246 lines): Locomotion: planted-foot gait for the puppet (walk, run, start, stop, turn on the spot, idle weight shift).
- `anim/clips.js` (205 lines): Clips as data: keyframes in src/clips/*.json, tagged, played on the puppet. Adding an animation = adding a file.
- `social/prices.js` (194 lines): The town's price book. No price here is copied from a country or a survey: each one is the work it takes to make the
- `anim/bvh.js` (191 lines): BVH motion capture -> a clip for this puppet (see ../clips/README.md for the clip format).

## Measured
- Nothing run for this system yet.

## Linked to (file imports, either way; from data.json)
play 39, buildings 25, mind 21, society 10, media 9, markets 6, space 5, body 4, physics 3, politics 2, animals 1, nature 1, shared 1, money 1

## Pillars: not scored
Still to be measured or seen. Next: pick the checks for each pillar, run them, and score only what they show.
