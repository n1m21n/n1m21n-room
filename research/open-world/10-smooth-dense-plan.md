# Open world: smooth, dense, no overlaps

As of 2026-12-05. Branch `world/society`, checkpoint `fb9ed82` (local, not pushed or deployed).

Order: A, then B, then C, then D. Smoothness comes first because B and C add buildings and people.

## Where we are

The world loads in 3.9 s and draws about 460 calls a frame on desktop, down from 8.6–14 s and about 2,200.

| Measure (desktop, headless Chrome) | Before | Now |
| --- | --- | --- |
| Time until you can walk | 8.6–14 s | 3.9 s |
| Time until you can walk, CPU slowed 4× | 22 s | 13.9 s |
| Draw calls per frame | ~2,200 | ~460 |
| Typical frame | 33 ms | 17 ms |
| Frame time at the 95th percentile | 67 ms | 33 ms |
| Stutters over 50 ms in a 15 s walk | 33 | 15 |
| Time to create one person | ~20 ms | ~10 ms |

What changed:

- Streets build in small steps across frames instead of in one go.
- Baked street ground and the old lane share one material per surface type (per-vertex colour) instead of one per colour.
- People out of view or past 75 m are hidden; past 18 m they lose collars, ears, laces and fine outlines.
- The outline mesh for skinned parts uses the fast weld path.
- New loading card that shows each step and a progress bar.

Still open: with the CPU slowed 4×, frames still stall for 100–500 ms while streets and people are built.

## Block A: smooth everywhere

Goal: a weak laptop holds about 30 fps while walking.

| Step | What changes | Done when |
| --- | --- | --- |
| A1 | Build each person over several frames: body, then face, then clothes, then outline | No frame spends more than ~8 ms creating people |
| A2 | Split the last big street steps (shops, piece merging) into smaller ones | No single build step over 10 ms on desktop |
| A3 | Automatic quality: after 2 s of slow frames, lower the resolution, then shadows, then far outlines; raise them again when frames are fast | CPU slowed 4× holds ~30 fps with no stall over 100 ms |
| A4 | Skip animating people who are hidden or far away | People cost per frame drops ~30% |

Check: `node tests/walk-perf.mjs` and `node tests/walk-perf.mjs --slow`.

## Block B: a close, cluttered city

Goal: straight streets where everyone lives close together, with about twice the buildings and two to three times the people.

| Step | What changes | Done when |
| --- | --- | --- |
| B1 | Straight roads: remove the curves from the street shapes | Every street is straight in screenshots |
| B2 | Denser streets: narrower plots, buildings wall to wall, more 3–5 storey flats over shops, lanes a few metres narrower, less setback | ~2× buildings per street, no gaps of empty ground |
| B3 | More clutter: stalls, parked bikes, laundry, wires, signs | Street screenshots look full |
| B4 | More people (2–3× per street): chatting groups, sellers, sitters, people in doorways, kids | ~40 people visible from a busy spot, Block A checks still pass |

Check-in: screenshots of 3 streets after this block.

## Block C: nothing goes through anything

Goal: no object, vehicle or person ever overlaps another.

| Step | What changes | Done when |
| --- | --- | --- |
| C1 | When the city is generated, every object reserves its footprint; a new object that would overlap is moved or dropped | Test over 20 streets finds 0 prop/building overlaps |
| C2 | Cars and bikes look ahead for solid things and brake or steer around them | 2-minute test: no vehicle inside a building, stall or person |
| C3 | People keep to free space and walk around props and each other | Test finds 0 people inside an object |
| C4 | One overlap test that runs on every build and names each collision with its position | Runs on every build and passes |

Check-in: screenshots after this block.

## Block D: ship

1. Walk tests on desktop and with the CPU slowed 4×, plus screenshots of 3 streets.
2. Remove the debug counters, commit, push, deploy, and check the live site.

The slow-step counter stays, but only runs with `?steps=1`, which `tests/walk-perf.mjs` sets.

## Results (2026-12-05, local, before push)

| Step | Result | Met? |
| --- | --- | --- |
| A1 | People built over several frames; desktop walk's worst people frame 25 ms, one 104 ms frame at 4× | Mostly |
| A2 | Worst build step on desktop 20 ms (shop), most 10–12 ms | No, close |
| A3 | Auto quality drops one level at 4×; 4× holds 32 fps, 3 frames over 100 ms (worst 217 ms) | Mostly |
| A4 | Hidden and far people skip animation; the ~30% drop was not measured on its own | Done, unmeasured |
| B1 | Streets straight | Yes |
| B2 | ~1.8× buildings, on main streets only | Partly |
| B3 | Stalls, bikes, wires, signs, bunting added | Yes |
| B4 | 26–28 people in view in a gali, 12–13 on main and market streets (goal ~40) | Partly |
| C1 | Footprint reservation plus retaining walls; `tests/overlap.mjs` over 10 seeds, 40 streets: 0 overlaps | Yes |
| C2 | Cars park on one kerb, ride their own lane, one queue per direction; 2-minute traffic test: no car in a solid, parked car or person. Thin test: only 2 moving vehicles on seed `one` | Yes, thinly |
| C3 | Walkers sidestep props, keep personal space, yield and turn back; glitch test 0 people inside objects or each other on both seeds | Yes |
| C4 | Overlap test runs in `npm run build` | Yes |
| D1 | Desktop walk: 59 fps, p95 16.8 ms, worst 67 ms, 4 frames over 50 ms | Yes |

Still failing in `tests/glitch.mjs`, also failing at checkpoint `fb9ed82`:
- **flicker:** 1.18% of pixels, against 0.79% at the checkpoint; up slightly with density.
- **hitch:** jungle and beach chunk builds of 100–1100 ms.

## Needs a yes

- Touch controls for phones (a move stick, drag to look). Without them the world opens on a phone, but you can't walk around.
