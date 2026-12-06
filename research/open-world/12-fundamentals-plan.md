# Plan 12: fundamentals first (shared systems, from GTA V references)

Status: sections 1-7 signed off by the owner 2026-12-06; steps 1 (camera rig) and 2 (interior cells) done 2026-12-06, step 3 (which lots open) done 2026-12-06 on `world/lots`. Everything left is in section 12. Plan 11 stays the ledger of *what* must match; this plan is *how*: a few shared systems, each built once and used by every building, street, zone and body. Pictures: `build-cache/review/fundamentals/` (ref-gtav-*.jpg beside ours-*.png, made by `site/tests/parity/views.mjs`).

## 1. Goal
Make the world read as a AAA open world (GTA V level) by getting a small set of fundamentals right once, as shared systems. When one interior is right, every interior is right; when walking one flight is right, every flight is right; the same for streets, fields, camera and animation.

## 2. Problem
We fixed symptoms shot by shot (P1.1-P1.5) on top of foundations that differ from how open-world games are built:

| Area | GTA V (reference sheets) | Ours now (views.mjs) | Root cause in code |
|---|---|---|---|
| Interiors | Closed rooms: full walls, ceiling with lights, outside seen only as glare through windows and doors | No ceiling, his floor's walls cut to 1 m, the whole street drawn around the room; fans hang in open sky | `buildings.js:461` interiors cut low by design (dollhouse); the room is built inside the live street |
| Indoor camera | Close third person, eye height, pulls in at walls | 9 m out, pitch 0.95 rad, top-down | `main.js enter()` sets `cam.want = 9`, pitch >= 0.95 to see over the cut walls |
| Street camera | Behind him, never inside props | Street eye view stuck behind a crate; bushes fill the near frame | camera collision is a ray march outdoors only, no near-prop fade |
| Which places open | Few chosen interiors (shops, homes, bars); most frontages closed | Every lot enterable, each built on entry the same cut way | no "interior cell" concept: interior = the facade building with floors cut |
| Farmland | Large fenced parcels (tens to hundreds of metres), dirt yards, farmsteads, tracks, fences, power lines, windmills | 9-18 m crop strips inside one chunk, a bush hedge at the path, a ring of trees | `nature.js planNature` lays fields per chunk; no zone-scale layout or density table |
| Density | Each area has its own measured mix (props per street metre, buildings per hectare) | Hand-picked counts in each generator | numbers live in generators, not one table |
| Animation | One blended state machine, IK on every surface | Each state sets its pose outright; IK added per case | no shared locomotion graph (ledger D4.06) |

## 3. Scope
In: interior cells (shell, ceiling, openings, lighting, which lots open), one camera rig for every context, one density table per zone with generators reading it, zone-scale country layout (parcels, fences, farmsteads, tracks), one locomotion/animation graph with blends on top of the P1 body (IK, collision). Each built once and applied everywhere.
Out: art style (ours stays), guns/gore/online (plan 11), new sim features. Plan 11 rows are not re-decided here; this plan changes the order and the shared code they sit on.

## 4. Existing constraints
- M2 8 GB laptop, browser target: an interior cell must load in the same budget as today's room build (no frame over ~50 ms).
- Our own box collision world (P1.1) and the body work (P1.2-P1.5, commit af448f7) stay; they are already shared and pass their tests.
- Sim drives everything (rooms have use spots the sim reads; plan 11 "sim way").
- References: stills only from the GTA wiki (no video playback in my tools); animation references need video frames (see 5, H5).
- Tests in `site/tests/parity/`; no edits under `src/` while a parity run is going.

## 5. Hypothesis
| # | If | Then |
|---|---|---|
| H1 | Every interior is a closed cell (floor, full walls, ceiling, openings as portals) and the outside is hidden while inside except through openings | The "outside visible from the bathroom" class disappears from every building at once |
| H2 | One camera rig with context presets (street, interior, vehicle) and collision against the box world | Dollhouse view and camera-inside-props go away everywhere; indoor shots look like the GTA sheets |
| H3 | Only chosen lots open (shops with a business, homes he has a reason to visit), each opening a cell; the rest are closed frontages | Interiors can afford real detail (ceiling lights, wall dressing) in the same budget |
| H4 | A per-zone density table (measured from references) drives every generator, and the country is laid out at zone scale (parcels across chunks) | Farmland and streets read right without hand-tuning each generator |
| H5 | One locomotion graph (walk, run, stairs, sit, crawl, ride, drive) with 0.15-0.3 s blends, sharing the P1 IK | Pops and per-case pose fixes stop; new moves cost one graph node each |

## 6. Baseline (recorded once, 2026-12-06, seed default, `views.mjs` + plan 11 `p1b/baseline.json`)
| Measure | Now |
|---|---|
| Interiors with a ceiling over his floor | 0 of 3 viewed (shop, house ground, house upstairs); by code 0 of all |
| Outside drawn while inside (views) | 3 of 3 |
| Indoor camera | 9 m out, pitch 0.95 rad |
| Camera inside a prop (plan 11 R0 lens-inside) | 7.2% of frames |
| Field size | 9-18 m strips, one chunk deep; reference parcels ~50-200 m |
| Body probes inside the world | 0.7% (13 of 1889) |
| Landings on free floor | 93 of 97 (shop entries 0.4 m high) |
| State changes with a blend | 0 (ledger D4.06) |

## 7. Success metric
| Fundamental | Pass |
|---|---|
| Interiors | 100% of opened rooms have a ceiling and full walls; 0 outside pixels drawn while inside except through openings (pixel probe on 20 rooms); owner picks ours vs reference side by side as "same kind of picture" for shop, cafe, home, bathroom |
| Camera | Indoors 2-3.5 m out, pitch under 0.4 rad; lens inside geometry 0% of frames on the plan 11 camera course; no cut over 1 m on doors/floors |
| Density | Every generator count comes from the zone table (allowlist scanner: 0 literals outside it); country parcels >= 40 m with fences and tracks; owner signs the farmland and street sheets |
| Animation | Every state change blends 0.15-0.3 s; body probes stay <= 0.7% inside; foot slide within 10% |
| Overall | Plan 11 shots 1-5 pass and the reference-vs-ours sheets are signed off by the owner |

## 8. Methodology (after sign-off)
One fundamental at a time, in this order, each on its own branch: camera rig -> interior cells -> which lots open -> density table + country layout -> locomotion graph. For each: reference sheet first, then the shared system, then apply to every user of it, then the side-by-side sheet and its test. Video references for animation: YouTube frames grabbed in the browser at set times (stills only, nothing downloaded).

## 9. Step results

### Step 1: camera rig (2026-12-06, branch world/fundamentals)
One module, `site/src/open/camrig.js`, used for every context; `main.js cameraStep` only picks the pivot and the context. Framing measured from GTA V on-foot stills (parity/footage.md: he fills ~40% of the frame height, a little left of centre, lens just above his head looking ~0.13 rad down).

| Part | What it does |
|---|---|
| Presets | street 4.3 m / 0.14 rad / shoulder 0.42 m / 55 deg; interior 2.8 m / 0.2 rad / 0.34 m / 60 deg; vehicle its own distance, 0.24 rad; sprint +0.6 m, +5 deg. Applied on a context change; drag and zoom still work after |
| Collision | 5-ray lens cast (centre + 4 at 0.22 m) from his head through the shoulder against the box world, indoors and out; pulls in at once, eases out ~0.5 s. Replaces the outdoor-only 2D march |
| Room bound | inside, the lens stays in the building footprint, floor to ceiling (glass and doorways have no boxes) |
| Lift | pulled in close, the lens rises up to 0.45 m and aims a little higher, so it looks over his shoulder |
| Near plane | any box the cast slipped past pushes the lens out |
| Glide | a pivot jump over 0.8 m (door, floor, mount) glides over 1 s; on a door the lens swings behind him; teleports cut |
| Dollhouse | `enter()` no longer sets 9 m / 0.95 rad |

Found on the way (shared fixes): flat pieces (signs, panes) baked with a zero box axis became slabs up to 2 m deep; `solids3d.add` now gives them their normal and 1 cm. Walk-through parts (foliage) lost their mark in the colour batch; the bake now merges them apart, tagged `phys: 'none'`, so the body probe skips bushes as it skips wheat.

| Measure (plan 11 course, `baseline.mjs --only=body,shots,landing`) | Before (p1b) | After |
|---|---|---|
| Lens inside geometry | 10.7% (203 of 1889) | 0.1% (6 of 6010) |
| Spells where the world hides him | 11 | 3 |
| Camera cut over 1 m: doors / floors / mount / dismount | all | 16/99, 1/73, 0/28, 0/28 |
| Shot 1 (dollhouse) | fails (9 m, 0.95 rad) | passes (2.8 m, 0.2 rad) |
| Body probes inside | 0.7% | 0.6% |
| Landings (`landing.mjs`) | 93/97 | 93/97 (shop entries still 0.4 m high) |

Left: the 16 door cuts are where the door frame blocks the lens' path in (the cast pulls in at once); the home entries land him against the front wall, so the lens sits close; both belong to step 2 (entry spots and cell portals). Auto-follow (D5.06), look-behind (D5.14) and first person (D5.13) are not built yet. Sheet: `build-cache/review/camrig/before-after.jpg`.

### Step 2: interior cells (2026-12-06, branch world/fundamentals)
The room he enters is built as a closed cell by the same `buildBuilding` every building uses (`opts.cell`): his floor keeps full walls, and `cellLid` closes it with the skin's band at the slab line all round, a slab over every unit, and the stair shaft carried up through the slab (sides, lobby slab, the next flight or the roof hatch walls). Nothing is per-building.

| Part | What it does |
|---|---|
| Cell | `buildBuilding(b, { interiors: f, cell: true })`: no cut walls, a lid over his floor, shaft sides extended down through the slab |
| Entry spots | homes: well inside the lobby (1.1-2.6 m past the door, short of the stairs); shops: as deep as 2.6 m, stepping back toward the door until clear of shelves (S3.push) |
| Camera | `CAM.MIN` 0.6 -> 0.3; a last line-of-sight check from lens to his head drops the lift and walks the lens in until he is in view |
| Test | `tests/parity/cells.mjs`: 20 rooms (homes every floor + a shop), 240 rays up + 72 level from his head against the room's boxes; a leak is a ray out through the ceiling, the slab band or the shaft top |

| Measure | Before (step 1) | After |
|---|---|---|
| Rooms with a ceiling and full walls | 0 | 20 of 20 (cells.mjs, 0 gaps) |
| Lens under 1.2 m (cells.mjs) | - | 0 of 20 |
| Lens inside geometry (plan 11 course) | 0.1% | 0.2% (10) |
| Spells where the world hides him | 3 | 1 |
| Body probes inside | 0.6% | 0.4% |
| Shot 1 (dollhouse) | passes | passes |

Left: the shopfront is now a full wall, so in a shallow shop the lens holds at 0.54 m (hit at 1.68 m); the remaining 16 door cuts; shop landings 0.4 m high; shots 3 and 4 fail as before (stairs sole, bike pose). Indoor shading is flat (no bounce, no window light): that is plan 13. Sheet: `build-cache/review/cells/before-after.jpg`.

### Step 3: which lots open (2026-12-06, branch world/lots)
Owner pick: one home building per street (seeded) opens like a friend's place; shops open only with a running business (`TOWN.biz[..].open`); every other door is shut. One rule in `main.js markOpen(p)`, set on the plan before the street is built, so what he sees is what opens; `opens(lot, sh)` is the one question every door, `trip()` and test asks. `?openall` brings back the old behaviour (work only).

| Part | What it does |
|---|---|
| Homes | one home building per street, picked from a child seed of the chunk; every other block door says "private home - locked" |
| Shops | open = the business on that site is running; a shut shop says "<name> - shut, no business here" |
| Shut front | `shops.js`: the roller shutter right down over window and door to the step, backed (nothing through the slat gaps), padlocked hasps; no window display, no pavement goods, no spill light; a flex banner on it reads TO LET. The front's other traits keep their seeded draws |
| Tests | `parity/opens.mjs` (new): per street, 1 open home, open shops = running businesses, every shut front stopped 96 of 96 rays from the pavement (open fronts must let rays in: the control), E at shut doors never enters. `parity/streets.mjs` (new): `eachOpenLot` visits street after street, so `cells.mjs` and `landing.mjs` test open lots only and still reach their counts |

| Measure | Before (step 2, every door opens) | After |
|---|---|---|
| Open home buildings per street | all (4-9) | 1 on 8 of 8 streets |
| Open shops | 30 of 30 | 13 of 30 = the 13 running businesses |
| Shut fronts with the shutter fully down | - | 17 of 17 (0 of 1632 rays reach the glass) |
| Shut doors that let him in | - | 0 of 4 tried; open doors 2 of 2 |
| Cells (`cells.mjs`, open lots) | 20 rooms, 0 gaps | 20 rooms, 0 gaps, lens under 1.2 m 0 |
| Landings (`landing.mjs`, open lots) | 93/97 | 34/35 (the miss: shop entry Good Food, 4 cm above the floor and touching a shelf box: step 2 left-over) |
| Glitch (`glitch.mjs`) | 2 known fails (flicker 0.76%, jungle hitches) | the same 2 (flicker 0.46%, jungle chunk builds over 100 ms); nothing new |

Picture: `build-cache/review/fundamentals/shutfront-before-after.jpg` (`tests/parity/shutfront.mjs`). Found for the next round: a closed-shop look needs hours as well as a business (ledger D6.08 "hours"); a business that closes during play keeps its door open until the street is rebuilt (`markOpen` runs once per plan).

## 10-11
Benchmarks and critique are written as the remaining steps land.

## 12. Everything left (written 2026-12-06)
Branch state: `world/lots` holds everything (plan 12 steps 1-2, plan 13, step 3 WIP), 92 commits ahead of `main`, not merged, not pushed, not deployed.

| # | Work | Done when |
|---|---|---|
| 1 | ~~Finish step 3~~ done 2026-12-06 (section 9): `opens.mjs` 8/8 streets, cells 20/20, landing 34/35, glitch at baseline; picture waiting for the owner's pick | All pass, owner pick, step 3 row written |
| 2 | Step 3 left-overs from steps 1-2: shop lens held at 0.54 m (shopfront now a full wall), 16 door camera cuts, shop landings 0.4 m high, shots 3 (stairs sole) and 4 (bike pose) | Lens >= 1.2 m in shops, door cuts <= 2, landings on floor, shots 3-4 pass |
| 3 | Owner decision: merge `world/lots` into `main`, push, deploy | On a yes |
| 4 | Step 4: density table + country layout. Measure GTA V street and farmland stills; one zone table; every generator reads it (allowlist scanner, 0 literals outside); parcels >= 40 m with fences, tracks, farmsteads across chunks | Section 7 density row passes, owner signs farmland and street sheets |
| 5 | Step 5: locomotion graph. YouTube frames for walk/run/stairs/sit/crawl/ride/drive; one graph with 0.15-0.3 s blends on the P1 IK | Every state change blends; body probes <= 0.7%; foot slide <= 10% |
| 6 | Plan 12 close: plan 11 shots 1-5 re-shot, reference-vs-ours sheets | Owner signs off |
| 7 | Plan 11 Block P2 (motion): get-on/off animations, vehicle feel, people and traffic react, surface sounds and indoor reverb (camera P2.1 is done by step 1) | D7, D8, D9, D14 pass |
| 8 | Plan 11 Block P3 (shell): HUD, pause/settings, map, save, streaming pop-in, onboarding/gamepad; new items wait for the owner's yes | D10-D16 pass, owner's 20-minute play test, deploy on a yes |

Small open items kept on the side: plan 13 outdoor bounce (needs a per-wall sunlit term, not a probe grid); the wind probe can't see JS-moved laundry; dense woods cost ~100 ms more jungle chunk build (owner kept them); camera auto-follow, look-behind and first person not built.
