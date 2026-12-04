# Asset vet log

Naman's verdicts on the catalog sheets (`bench.html?mode=catalog`). Each remake goes back on a sheet for another vet.

## Round 1, 2026-12-04

| Asset | Verdict | What to change |
|---|---|---|
| Street lamp | remake | reads as a block; needs a real post, base, bracket and lantern |
| Street tree | remake | blobs on a stick; rebuilt with the plants |
| Benches (street + country) | remake | slabs; needs slats, cast ends, armrests |
| Fruit stall | remake | crate cart, real produce types (not balls) |
| Fruit types | remake | each fruit its own shape: apple, orange, banana bunch, melon, mango, grapes |
| Rocks | remake | one lump; needs faceted boulders with cracks and clusters |
| Boats | remake | a block; needs a real hull with sheer, ribs, oars |
| Fields | remake | flat slabs; needs rows, furrows, stalks |
| All trees (9 species) | restyle | look broken: crowns must read as one mass in clumps, trunks with branches |
| Grass, bushes | remake | |
| Bicycle, scooter | keep | |
| Motorbike | remake | |
| Cars (hatch, sedan, taxi, van) | rebuild as a kit | one car kit from fundamentals (wheelbase, track, body profile, greenhouse, wheels) so seeds give many car types |
| Buildings | rebuild | German brutalist architecture (refs to collect first) |
| People | keep for now | |
| Café, furniture, shopfronts, interiors | no verdict yet | |

## Remake order

1. Street props: lamp, bench, fruit stall and fruit.
2. Nature props: rocks, boat, fields.
3. Plants: trees, grass, bushes.
4. Car kit and motorbike.
5. Brutalist buildings (refs and measure sheet first).

## Checkpoint, 2026-12-04

- Done: street lamp, bench, fruit stall and fruit (`src/world/assets/street.js`), wired into the world.
- In progress: rocks, boats, fields (`src/world/assets/nature.js`). Registered, catalogued and wired into `open/nature.js`. Sheets not yet viewed and sizes not yet checked.
- Resume: `node tests/bench-stills.mjs --assets=nature/rock,nature/boat,nature/field --modes=hero,variants`, fix what the sheets show, then plants, car kit and motorbike, brutalist buildings.
