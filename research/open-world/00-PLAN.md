# Open world, round 2: deeper people, a glitch tester, a softer look, living systems

Date 2026-12-04. Draft for sign-off on sections 1-7. Nothing built yet.
Research behind it, in this folder:

| File | What is in it | Rows |
|---|---|---|
| 01-phenomena.md | Checklist of what open worlds and life sims do, 19 categories, each row with cost S/M/L and whether it feeds his needs | 244 |
| 02-traffic-transit.md | Car following (IDM), lane change (MOBIL), signals (Webster), mixed Indian traffic, buses, metro | 539 lines |
| 03-crowds.md | Steering, ORCA, social force, walking groups, flow fields, daily schedules, crowd LOD | 482 lines |
| 04-money-food.md | Game economies, what people spend on (India CPI and US CPI baskets), earning, buying and selling, food to brain chemicals with evidence grades | 256 lines |
| 05-characters-assets.md | Parametric humans (MakeHuman, SMPL, MetaHuman), body measures by sex, somatotypes, face measures, free asset sources with licences | 227 lines |
| 06-weather-look-qa.md | Weather generators from real data, Mumbai and London climate tables, painterly rendering, an 18-test glitch suite | 242 lines |

Each file grows by adding rows, so a new idea lands as one more row in the matching table.

---

## 1. Goal

One world where every person, place and system is **a kit plus a seed**, and where his inner life shows on the outside.

- **People:** every head, face, neck and body part is a seeded parameter, with two sexes and fixed body types.
- **Systems:** traffic, crowds, money, weather, food and trains run on published algorithms and feed his motives and brain chemicals.
- **Tester:** an automatic suite catches broken physics, clipping, flicker, stuck things and dead objects before you ever see them.
- **Look:** the riso look gets softer and more painted.

## 2. Problem

| Area | Today |
|---|---|
| Bodies | 4 numbers: build, belly, shoulders, height. Women have the men's body, with shoulders x0.92 and less height. No chest, waist, hips, muscle, legs or neck shape. |
| Faces | Head shape is real 3D (9 sliders). Eyes, brows, nose and mouth are painted on a flat texture, so a profile shows no nose shape. |
| Tester | `tests/world.mjs` has 20 checks: boot, streaming, one wall, moves, rides, beach, night, frame time. Nothing looks for clipping, flicker, stuck people, cars driving through cars, NaN or vehicle flips. |
| Look | Hard 2-band toon, boiling ink hulls, offset fill plate, grain. Reads retro and sharp. |
| Traffic | 1-3 cars per street at constant speed. No following, no signals, no stopping for him, and cars can overlap. |
| Crowds | Walkers go straight along the sidewalk and sidestep. No groups, no destinations, no daily routine. |
| Money, weather, food, trains | No money. The sim has weather (`sim/weather.js`) and six brain chemicals (`sim/neuro.js`), but the open world uses neither. No train or subway. |

## 3. Scope

**In: six blocks, one branch each.** All are bound by one standard, "the kernel", below.

| Block | What gets built |
|---|---|
| P. People | Body field (sex, height, somatotype, 14 body regions), 3D nose, lips, jaw and neck, 6 body types, ANSUR-based ratios |
| T. Tester | `tests/glitch.mjs`: 14 detectors from 06, plus a planted-bug check proving each detector fires |
| L. Look | Soft ramps, paper wobble, colour bleed, broken outlines; then a watercolour pass if it stays cheap |
| S. Street life | IDM traffic with signals and crossings; ORCA crowds with groups and destinations; daily schedules |
| M. Money + food | Wallet, jobs, a priced catalogue of everything money buys (see below), buying and selling, food into brain chemicals |
| W. Weather + transit | Hourly weather from Mumbai climate data, with rain changing people and traffic; one metro line (elevated, then underground) he can ride |

**The kernel: one shape for every system, so everything is a version of everything.**

| Piece | Meaning | Example (traffic) |
|---|---|---|
| Kit | A parameter table, each row: name, distribution, range, unit, source | IDM: v0, T, a, b, s0 per driver |
| Seed | `childSeed(parent, slot)` picks values from the kit | Driver 17 on street (3,4) |
| Step | One pure `step(state, dt)` from a published model | IDM acceleration |
| Ledger | What changed and why, for the sim and the tester | Distance, stops, honks |
| Tests | Invariants the tester checks | Gap above 0 between cars |

People, cars, shops, prices, foods, weather days and trains all use this one shape.

**What money can do, the catalogue.** Twelve categories from the CPI baskets in 04:

1. Food at home
2. Eating out and street food
3. Transport: fares, fuel, auto and taxi
4. Rent and housing
5. Utilities
6. Clothing and shoes
7. Personal care
8. Health
9. Phone and internet
10. Fun: cinema, gigs, music gear
11. Gifts and social
12. Savings

Each item gets: price band, where it is sold, how often, and which motives and chemicals it moves. Ways to earn:

- Job shifts
- Gigs and busking (he is a musician)
- Selling things
- Interest on savings

**Out for now:** police and crime, an NPC memory of him, animals, the phone UI, deploying.

## 4. Existing constraints

| Constraint | Effect |
|---|---|
| Browser, three.js, about 150 ms/frame on swiftshader today | Every block reports its frame-time cost. Real-GPU timing needs your laptop. |
| One shared rig (`man.glb`) for everyone | Body shape has to deform that mesh (the head morph already does this) instead of loading new models |
| Seeds are deterministic | Same seed gives the same person, street, price and weather day. Tests rely on it. |
| Downloads need your yes | Asset list below; nothing fetched yet |
| SMPL is non-commercial; Mixamo's web-build terms are unclear; CMU and Bandai mocap lean research-only | Not used |
| Climate data: Open-Meteo free tier is non-commercial; ERA5 is CC BY 4.0 | Monthly tables from ERA5, with credit |
| Nothing deploys without you; world.html stays dev-only | Same as round 1 |
| Original world, not a copy of any game | Research is used for systems, never for looks or places |

## 5. Hypothesis

- **H1, people:** a body field driven by sex, height and somatotype makes the 6 body types and both sexes readable at a glance in silhouette. Cost stays within 20% of today's spawn time.
- **H2, tester:** 14 detectors catch at least 9 of 10 planted bugs, with no false alarms on clean code over 3 runs.
- **H3, look:** soft ramps, wobble and bleed read as painted, not retro, for about +1 ms on a real GPU.
- **H4, systems:**
  - IDM and ORCA remove all car-car and person-person overlaps.
  - The economy stays bounded: over 30 sim days he neither goes broke nor hoards.
  - Weather matches Mumbai's monthly rain days within 20%.

## 6. Baseline (recorded once, 2026-12-04, branch `world/seed-foundation` at `84583dc`)

| Measure | Value |
|---|---|
| Seeded body parameters | 4 (build, belly, shoulders, h), 6 presets |
| Sex differences in body | 2 (shoulders x0.92, height range) |
| Face parts in 3D | head shape and ears; nose, eyes, mouth and brows are 2D paint |
| Glitch detectors | 0 (world.mjs: 1 wall collision check) |
| world.mjs | 20/20 pass; about 149 ms/frame on swiftshader |
| sim.mjs / montecarlo | 54 pass / PASS |
| Traffic overlaps | not measured (no check exists) |
| Systems | money 0, weather in open world 0, food 0, transit 0 |

## 7. Success metrics

| Block | Pass when |
|---|---|
| P | A 48-person sheet in front, side and back views where you can name sex and body type for each. At least 30 seeded body/face parameters. Body ratios inside ANSUR ranges. Spawn time at most +20%. |
| T | 14 detectors. Plants 10 known bugs (clip a prop, flip a car, freeze a walker, z-fight a wall, NaN a bone, etc.) and catches at least 9. Zero false alarms on clean code across 3 runs. Runs in under 5 min. |
| L | An A/B stills sheet (today vs soft). You pick. At most +15% frame time on swiftshader. |
| S | 10-minute soak: 0 car-car overlaps, 0 person-person overlaps above 10 cm. Cars stop at red and for him. Visible lanes and groups on a stills sheet. |
| M | At least 60 priced items across all 12 categories. The money ledger balances to the paisa. Monte Carlo over 30 days: no bankruptcy and no hoarding in 95% of runs. Each food moves the chemicals its evidence grade allows. |
| W | Over 50 sim-years, monthly rain days within 20% of Mumbai ERA5. People open umbrellas or shelter and fewer go out. He can ride the metro between two stations end to end. |

All blocks keep world.mjs, sim.mjs and montecarlo green.

---

## 8. Method (proposed)

| Block | Method | Source in research |
|---|---|---|
| P | Extend `headMorph` into a body field: smooth falloff regions on the rest mesh (neck, shoulders, chest, breast, waist, belly, hips, glutes, thigh, calf, upper arm, forearm), moved by sex, fat, muscle and height. Six types are somatotype presets plus jitter: lean, average, athletic, muscular, heavy, slight. Nose, lips, jaw and neck become 3D regions of the face mesh. Same mesh, so no extra draw calls. | 05 A1-A3 |
| T | Puppeteer bot walks, drives and rides fixed routes per seed. Per frame: NaN scan, capsule and box overlaps, below-floor, stuck and jitter windows, vehicle up-vector, energy cap. Static camera double-render for flicker. Frame-time histogram. Each detector has a planted-bug twin. | 06 C |
| L | Compositor: soft 3-step ramp, edge wobble from paper noise, pigment bleed at fill edges, ink hulls with varying width and breaks, grain lowered. Watercolour edge darkening after that if cheap. Kuwahara only after a phone test. | 06 B |
| S | IDM per car with MOBIL lane changes. Webster-timed signals at crossings. Two-wheelers filter. ORCA plus light social force for people, Moussaid walking groups, crossing waits. Daily activity chain per person. Near agents fully simulated; far ones counted per street. | 02, 03 |
| M | Item catalogue as a kit table. Wallet and ledger beside `life.js`. Shops have hours and stock; prices drift with bulk buying (Sugarscape-style). Food rows: hunger, chemical deltas, onset, duration, crash, all with evidence grade. | 04 |
| W | Daily Markov wet/dry with gamma rain amounts from monthly ERA5 tables, then an hourly temperature curve. It drives `sim/weather.js` states, rain, puddles, umbrellas and traffic speed. Metro: one line on a fixed timetable, 3-5 min headway, stations with platforms and doors. | 06 A, 02 §7 |

## 9. Trajectories

| Option | Pros | Cons | What if |
|---|---|---|---|
| A. Deform his one rig (proposed for P) | One mesh, no downloads, keeps his look | Big body changes stretch the skin weights | If stretching shows, add 2-3 rest-pose variants made in Blender |
| B. Swap to a MakeHuman or Quaternius base | Real anatomy targets | New look, 122 MB download, everyone stops being "a version of him" | Use only as a reference for proportions |
| C. Painterly as post only (proposed for L) | One pass, whole world at once | Can smear faces | Mask faces out of the filter |
| D. All systems at full detail everywhere | Simple | Frame time | LOD tiers from 03 §8 |

## 10. Benchmarking

Filled in after each block, linked back to sections 6 and 7.

## 11. Critique

- **Unverified numbers:** some research values are marked unverified. The ANSUR means, Indian price bands and SFM constants must be checked against primary sources before they become kit defaults.
- **Food chemistry:** food effects on mood are mostly weak evidence. The sim must use small deltas, graded, so it does not teach myths.
- **Tester limits:** swiftshader cannot judge real-GPU flicker or cost, so those checks need one run on your laptop.

## 12. Next steps

1. Your sign-off on 1-7 (and changes).
2. Your yes on downloads (below).
3. Order: T first (so every later block is checked), then P, L, S, M, W.

---

## Assets to gather (your yes needed; nothing downloaded)

| # | File | Source | Size | Licence | Why |
|---|---|---|---|---|---|
| 1 | Universal Animation Library [Standard].zip | quaternius.itch.io/universal-animation-library ($0, name your price) | 15 MB | CC0 | Reference and retarget source for idle, walk, run, jump, punch, kick, sit and more. Answers pose questions. |
| 2 | Universal Base Characters [Standard].zip | quaternius.itch.io/universal-base-characters ($0) | 122 MB | CC0 | Male and female reference bodies to calibrate the body field |
| 3 | Kenney Train Kit | kenney.nl/assets/train-kit | about 5-15 MB (site shows no size; checked before keeping) | CC0 | Train, tram, track and station parts for the metro |
| 4 | Kenney City Kit (Roads), City Kit (Commercial) | kenney.nl | about 5-15 MB each (same) | CC0 | Signals, crossings, kerbs and shopfront props for traffic and shops |
| 5 | Kenney Food Kit | kenney.nl | about 5-15 MB (same) | CC0 | Food items for the money and food catalogue |

Everything goes in `assets/third_party/<pack>/` with its licence file. They are references and part sources, restyled by our toon look, never shipped as-is.
