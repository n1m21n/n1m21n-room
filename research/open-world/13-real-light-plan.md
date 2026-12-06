# Plan 13: real light, drawn world

Status: sections 1-7 signed off by the owner 2026-12-06; sections 8-12 written the same day. Plan 12 step 2 (closed interior cells) is done (d52e42b), so indoor light has ceilings and walls to work with. Baseline recorded 2026-12-06 (section 6). Step 1 (probes) done 2026-12-06: kept in rooms, failed the bounce bar outdoors after two rounds (section 10). Steps 2 (air), 3 (PCSS), 4 (surfaces, wet) 5 (shafts, bloom with halation, motes) 6 (reflections A) and 7 (wind field) done the same day. Step 8 sheets made 2026-12-06 (`sheets/light-s8.png`, `sheets/s8-refs.jpg`); owner picks 2026-12-06 (one pair at a time): kept everything except PCSS (old shadow filter back, `?pcss` for contact hardening); mornings and dusk made cool and gloomy (`?nogloom`); far things keep 40% of their shape through the haze (`?nokeep`); denser woods and jungle; lamp streaks kept.

Owner's ask (2026-12-06): GTA makes the world look like a photo of the real world. We want an artistic world that does not lack realism: shadows, lighting, forms of ray tracing, textures, grain, dust. As much realism as we can, in an artistic sense.

The rule this plan follows: **the world stays drawn, the light behaves like real light.** Shapes, palette, marks, ink and paper stay ours. How light bounces, how air fills with haze, how surfaces wear, get dusty and wet, and how a lens sees bright things follow physics.

Builds on `design/materials-light-PLAN.md` (Blocks M, D, N, 2026-12-05): 30 procedural materials with roughness, metal, relief and wear on every part; a real sun path with a 2048 shadow map; sky fill; contact darkening; filmic shoulder and eye adaptation; 16 night lamps and the moon. That plan put GI, reflections and weather out of scope. This plan brings them in.

## 1. Goal
Every frame reads as a real place in real light, while staying a drawing. When one light system is right (bounce, air, wet, lens), it is right everywhere: street, field, room, day and night.

Reference games (stylised shapes, real light):
| Game | What to learn |
|---|---|
| Tiny Glade | Bounce light traced against a simple copy of the world; soft colour bleeding in toy shapes |
| Valheim | Low-detail models, but height fog, sun shafts and night light carry the realism |
| Sea of Thieves | Cartoon forms, physically lit water, sky and clouds |
| Arcane (series) | Painted textures under film lighting: rim light, bloom, dust in beams |
| Ghost of Tsushima | Wind through everything, particles in the air, colour-graded atmosphere |
| Breath of the Wild / Tears | Aerial perspective: far hills take the sky's colour in layers |

## 2. Problem (what is missing after Blocks M, D, N)
| Layer | Have | Missing | Effect on the picture |
|---|---|---|---|
| Bounce light | Flat sky fill on up faces, one warm ground-bounce colour | Light carried from lit walls and ground into shade; dark inside corners; colour bleeding (a red wall warms the paving next to it) | Shade looks flat and uniform, rooms will look lit by nothing |
| Interior light | None (rooms have no ceiling yet; plan 12 step 2) | Light through windows and doors, ceiling lamps, darker deep corners | Indoors reads as outdoors with walls |
| Sun shadows | Hard terminator, PCF wider with distance | Penumbra that grows with the gap between caster and receiver (sharp at a foot, soft at a roof's edge) | Shadows look stamped |
| Air | Distance haze to one colour | Layers taking the sky's colour (aerial perspective), low valley mist, height fog, sun shafts through dust, glare at windows from inside | Depth reads only by fading |
| Surfaces | Wear: grime rising from the ground, rain runs, sun fade | Dust on top faces and ledges, worn edges, dirt in creases, wet after rain with darker albedo and sharper highlight, puddles | Surfaces look clean and new |
| Reflections | Fresnel sky tint on smooth faces | Wet roads, shop glass and water reflecting the street | Rain and glass look painted on |
| Lens and film | Filmic shoulder, eye adaptation, grain setting, paper | Bloom with halation on bright lights and sun on glass, dust motes in beams, slight edge softness | Bright things do not glow; night has no atmosphere |
| Motion | Not reviewed in this plan | Wind field moving grass, trees, cloth, signs, dust | Still air reads as a model |

## 3. Scope
In: light probes with one bounce traced against our box world (solids3d), interior light (windows, doors, ceiling lamps) on the plan 12 cells, contact-hardening sun shadows, aerial perspective + height fog + sun shafts, dust / edge wear / crease dirt / wetness in the shader, screen-space reflections on wet and glass surfaces only, bloom with halation, dust motes, one wind field shared by plants, cloth and props. All inside the existing toon shader (look.js) and compositor, under both print and paint looks.
Out: hardware ray tracing (none in WebGL), photo textures, a switch to three.js standard materials (rejected in the materials plan, route 2), weather simulation itself (rain timing comes from the weather plan; this plan only draws wet), new art style.

## 4. Existing constraints
- M2 8 GB, browser (WebGL2 via ANGLE Metal). Frame today 20-35 ms by view (materials plan §10); every new pass priced on the same page, on vs off.
- The box world (~11.8k boxes in 9 chunks, 2k ray queries in 5 ms) is the only thing we can trace on the CPU; the GPU sees triangles only.
- Kit + seed only: no per-asset painting; every new input (dust, wetness, probe) comes from data the kits and the sim already make.
- The print vs paint pick is still open; both must work.
- Owner picks for Blocks M, D, N sheets are still pending; this plan does not re-decide them.

## 5. Hypothesis
| # | If | Then |
|---|---|---|
| H1 | Each chunk bakes a grid of light probes (sky + sun + one bounce, traced against its boxes, on a worker) and the shader reads them | Shade gets direction and colour; inside corners darken; rooms get light from their windows, at under 1 ms a frame |
| H2 | Air is one pass: aerial perspective toward the sky colour by distance, height fog, and screen-space sun shafts | Depth reads in layers like the references; dusk and morning gain mood |
| H3 | Dust, edge wear, crease dirt and wetness are computed in the shader from position, normal, height and the weather state | Every surface ages and weathers at once, no textures |
| H4 | Reflections only where they matter (wet ground, glass, water), screen-space, at half resolution | Rain and shop glass read real at a price the frame can carry |
| H5 | Bloom + halation + dust motes in the compositor | Lights and sun glints glow like film; night gains atmosphere |

## 6. Baseline (to record once, before any change)
- Sheets from fixed spots and hours (spawn, market, old gali, a field, a room after plan 12 step 2) at 08:00, 12:00, 17:30, 21:00, beside the reference stills for the same kind of scene.
- Frame ms and draw calls per view (`mat-ab.mjs --price` style, passes on vs off on the same page).
- Shade measures from a probe script: luminance in shade vs lit on the same material (today one flat ratio), corner darkening at wall-floor joints (today 1.0 = none indoors), far-hill colour distance to the sky colour by depth.

### Recorded 2026-12-06 (`site/tests/light-probe.mjs --tag=base`, print look, day 190, 1100x680, M2 Metal GPU)
Measures are read from the drawn frame: the same frame in look.js debug modes (`uDbg`: albedo, sun visibility, normal, distance) through `world.grab`, with ink, grain and paper mottle off. Light = picture / albedo luminance (linear). Raw numbers: `build-cache/review/light-base.json`; sheet `build-cache/review/sheets/light-base.png`.

| Scene | Frame ms (8 / 12 / 17:30 / 21 h) | Lit over shade, up faces (8 / 12 / 17:30) |
|---|---|---|
| spawn | 18.5 / 20.1 / 19.8 / 19.8 | 3.6 / 5.5 / 2.5 |
| market | 29.9 / 27.2 / 28.0 / 27.3 | 3.3 / 6.1 / - |
| old gali | 24.6 / 23.1 / 25.4 / 25.4 | 2.0 / 5.1 / 4.7 |
| field | 15.6 / 15.2 / 15.5 / 13.8 | 3.6 / 5.3 / 2.3 |
| room | 24.8 / 22.0 / 24.8 / 22.5 | 1.06 / 1.02 / 1.02 |

| Measure | Baseline | Bar (section 7) |
|---|---|---|
| Shade beside a wall (< 1 m) over open shade (> 2.5 m) | 0.50-1.02 where both are seen (spawn 17:30 0.57, market 17:30 0.97, field 0.65 / 1.02 / 0.50): shade beside walls is darker (contact term), never lifted by a lit wall | ≥ 1.15 |
| Room floor edge (< 0.3 m from a wall) over room centre (> 1 m) | 0.99 / 1.00 / 1.00 / 0.96: no corner darkening | < 1 (corners darker) |
| Sun reaching a room floor | 0.54 at every hour: indoors the sun shadow runs at half strength (`main.js` frame: `inside ? shadowOn * 0.5`), so half the sun comes through the ceiling, the same at 08:00 and 17:30 | 0 under a ceiling; sun only in window patches |
| Room light contrast (lit over shade) | 1.02-1.06: lit by nothing in particular | (part of the owner pick) |
| Air: colour distance to the horizon sky by depth band (0-20, 20-60, 60-120, 120-250, 250+ m) | Flat to 120 m, falls only past it (haze starts at 55 m, full at 200 m); falls band after band in 3 of 12 scene-hours (market 8, 17:30, 21) | Falls with depth (monotonic) |
| Page errors | 0 | 0 |

Not measurable here: spawn has no sky in frame (air n/a); at 21:00 sun visibility reads 1 everywhere (the moon keys without a shadow at day 190), so night shade is judged on the sheet.

## 7. Success metric
| Gate | Bar |
|---|---|
| Owner pick | Ours beside the reference stills for street day, dusk, night, rain, field, room: you call them "the same kind of light", in our style |
| Frame | Each system costs ≤ 2 ms at spawn on the M2; all of plan 13 together ≤ baseline × 1.3 |
| Bounce | Shade luminance varies by what faces it (≥ 15% difference between shade beside a lit wall and open shade); room corners darker than room centres |
| Air | Far layers move toward the sky colour with distance (monotonic on the probe script) |
| Weather | Wet ground darker and sharper-highlighted than dry on the same material; dry back within the dry-out time |
| Correctness | 0 page errors; the glitch tester's shadow-swim, shadow-detach and flicker stay clean; no new light leaks indoors (pixel probe on 20 rooms) |

## 8. Methodology
One system at a time, each on `world/light`, in the order of section 12. For each:
1. Reference stills for that layer beside our baseline sheet (same scene kind, same hour).
2. Build it once in `look.js` (shader or compositor), behind one setting (`Q` flag + `shared` uniform) so it can be priced on vs off on the same page.
3. Gate (keep only if better): its section 7 bar passes on the probe script, its cost is ≤ 2 ms at spawn (`mat-ab.mjs --price` style), and the glitch tester stays clean. Failing twice with nothing new: stop and write it up (no third round).
4. Sheet: baseline vs now at the four hours, print and paint looks; the owner picks.

What already exists and is reused, not rebuilt:
| Piece | Where | Used by |
|---|---|---|
| Sun shadow map 2048, ±40 m, texel-snapped | `look.js makeSunShadow` | contact-hardening shadows, sun shafts, dust motes |
| Top-down height map 1024, ±24 m | `look.js makeContactMap` | crease dirt, dust on ledges, puddles (low spots) |
| Box world, ~11.8k boxes, ray queries | `src/open/solids3d.js` | light probes (bounce traced on the CPU) |
| Material props (rough, metal, bump, wear) | `world/materials.js matProps` | wetness, edge wear, reflections |
| Fill plate (HalfFloat, MSAA) + compositor | `look.js makeCompositor` | bloom, halation, motes; needs a depth texture for screen-space passes |

Found while reading: the fill plate has no depth texture, so any screen-space pass (shafts, SSR, fog by depth) first needs one (`rtF.depthTexture`). Fog, aerial perspective and haze can instead be done per fragment in the toon shader, which already knows its distance to the camera.

## 9. Solution options (per layer)
| Layer | Option | Pros | Cons | Pick |
|---|---|---|---|---|
| Bounce | A. Probe grid per chunk (1 probe / 2 m outdoors near the ground, 1 / 0.75 m in a room), L1 spherical harmonics, sky + sun + one bounce traced against S3 boxes with the parts' colours, baked on chunk load / room entry, read from a 3D texture | Exact against our world; colour bleeding; costs ~0.3 ms to read; rooms get window light for free | Bake time per chunk; boxes are coarser than meshes; moving things (him, cars) not in it; leaks through 0.12 m walls if a probe lands in a wall | **A** |
| | B. Screen-space GI / GTAO | No bake, sees everything on screen | Shimmers, misses off-screen light, 2-4 ms, fights flat toon fills | as a fallback for AO only |
| | C. More hand ambient terms | Free | Not real light; the problem stays | no |
| Interior light | Probes (A) see the sky through window/door boxes' gaps; ceiling lamps join the existing 16-lamp list when inside; a window "sun patch" from the sun shadow map already works once the lid casts | One system indoors and out | Needs the lid and walls on the caster layer (check) | **A + lamps** |
| Sun shadows | A. PCSS: blocker search (16 taps) then filter width from caster distance | Sharp at the foot, soft at roof edges, like the references | ~0.8 ms; noise at grazing angles | **A** |
| | B. Keep distance-widened PCF | Free | Looks stamped (today) | no |
| Air | A. Per fragment in the toon shader: aerial perspective (blend toward the sky colour by distance, per channel), height fog (exponential in height), valley mist from the height map | Cheap, no depth texture, consistent everywhere | Sky itself must take the same function | **A** |
| | B. Depth-texture post pass | One place for all air | Needs the depth texture; doubles work with A | later, only for shafts |
| Sun shafts | A. Ray-march the sun shadow map along the view ray (8 dithered steps, half resolution) | Real shafts through windows, trees, gali gaps | Needs the depth texture + a half-res target, ~1.5 ms | **A** |
| | B. Radial blur from the sun's screen position | Cheap | Only when the sun is on screen; fake indoors | no |
| Surfaces | Shader terms from data we have: dust on up faces and ledges (normal.y, height map shelter), edge wear (bump derivatives), crease dirt (contact term), wetness from a weather uniform (darker albedo, lower roughness, puddles in height-map low spots) | No textures, every surface at once | Must stay readable under the print look's flat fills | **all** |
| Reflections | A. Analytic: sky + lamp streaks (vertical, Arcane-style) on wet ground and glass, from the lamp list | Cheap, painterly, no depth | Doesn't reflect buildings | **A first** |
| | B. Half-res SSR on wet/glass only | Reflects the street | Depth + normal targets, 2-3 ms, edge artefacts | only if the owner pick fails with A |
| | C. Planar mirror at ground height | Exact | A whole extra scene render | no |
| Lens | Bloom (threshold over 0.9, 5-mip blur), halation (red-weighted bloom near bright edges), dust motes (instanced points lit by the shadow map near the camera) | Standard, ~1 ms | Bloom can wash the print look's paper white | **all, gentle** |
| Wind | One field (`uWind`, noise of position + time + gust) used by every vertex shader that sways (foliage, cloth, signs, wheat) | One system; trees and cloth agree | Vertex cost on dense foliage | **yes** |

What-if:
| If | Then |
|---|---|
| Probe bake per chunk > 50 ms | Spread it over frames on chunk load; rooms (small) bake at entry in one go |
| Probes leak light through thin walls | Push probes out of boxes (S3.push) and weight each probe by visibility to the shaded point (one ray per corner) |
| All of plan 13 > baseline × 1.3 | Drop to half-res for shafts and bloom; probes update less often; phones keep today's path |
| The owner picks print and it flattens the new light | Keep the light in the fill plate; tune the print's coverage and paper tint rather than the light |
| The glitch tester flags flicker from shafts or motes | Fix the seed per frame-pair (the paint look's "on twos") or blue-noise dither |

## 10. Benchmarks against the baseline
Filled per system as it lands: each row links back to section 6 (baseline value) and section 7 (bar).
| System | Bar (section 7) | Baseline | Result | Cost (ms) | Kept |
|---|---|---|---|---|---|
| Step 1 probes: room edge over centre | < 1 (corners darker) | 0.96-1.004 | 0.78-0.97 | room +3 ms median (one 58 ms outlier at 21h) | yes, rooms |
| Step 1: sun on a room floor through its windows | ~0 from walls (full shadow indoors) | 0.54 (shadow halved inside) | 0.078 | 0 | yes |
| Step 1 probes: shade beside a wall over open shade | >= 1.15 | spawn 0.57, market 0.97, field 0.65/1.02/0.50 | round 1: 0.25-0.60; round 2 (sun ray x4): spawn 0.32, market 0.45, field 0.33/0.48/0.25 | spawn -1 to -4 ms (noise) | no: off outdoors |
| Step 1: shade beside a sunlit wall | >= 1.15 | not measurable | not measurable (under 20 samples beside open shade at every spot) | - | - |
| Step 1: correctness | 0 errors, glitch clean, no new leaks | glitch: flicker 0.79%, 21 hitch frames | 0 errors; glitch the same two fails (flicker 0.77%, 24 hitch frames, all chunk builds); cells.mjs 20 rooms, 0 gaps | - | yes |
| Step 2 air: colour distance to the horizon falls band after band | monotonic | 3 of 12 scene-hours (air off, same build) | 6 of 12 (market 8, 17.5, 21; gali 8, 12; field 17.5); round 2 (noon x1.4) the same within 0.01, not kept | within noise (field 12: 18.4 -> 18.2 ms) | yes |
| Step 2 air: correctness | 0 errors, glitch clean | flicker 0.77%, chunk-build stalls | 0 errors; flicker 0.77%, same stalls | - | yes |
| Step 3 PCSS: of shadowed ground within 6 px of sun, the share in the soft edge, caster under 1 m / over 4 m | far clearly softer than near; glitch clean | old filter: spawn 8h 0.57 / 0.84, market 8h 0.18 / 0.39, field 17.5h 0.57 / 0.76 | round 2: spawn 8h 0.40 / 0.90, market 8h 0.12 / 0.56, field 17.5h 0.48 / 0.53 (round 1, spread 0.02: far edges sharper than the old filter, market +6-15 ms) | market 35-36 vs 35-37 ms | yes |
| Step 4 surfaces + wet: median ground albedo within 30 m (mode 1), and p98/p50 of the lit picture on it (sharper highlight) | wet darker and higher than dry on the same spot; dry back within the dry-out time; no cost | dry (step 4 on): spawn 0.29 / 1.60-2.83, market 0.43-0.45 / 1.07-1.55, gali 0.20 / 2.03-3.61, field 0.09 / 2.23-2.80 | `wet=1`: albedo darker 8 of 8 (spawn 0.14-0.21, market 0.14, gali 0.08, field 0.06); highlight higher 6 of 8 (misses spawn 12h 2.83 -> 2.32, gali 8h 3.61 -> 2.84); dries 1 -> 0 in 240 s; wets to 0.64 in 40 s of rain | `?nosurf` same build: spawn 17-20 vs 20-23, market 39-41 vs 41-43 ms (no cost) | darker yes; highlight 6/8 |
| Step 5 shafts: lit air over shadowed air along the view (off vs on, same build) | visible beams, field and city; <= 2 ms | none (no depth texture) | round 1 (60 m, 8 steps) a warm wash, field 17.5h washed out; round 2 (40 m, 12 steps, lit minus 0.55 x shadowed): market 8h shadowed air -6/255, gali 8h p99 +38, field 17.5h mean +6.7 | `priceAB` -1.4 to +0.1 (below noise) | yes |
| Step 5 bloom + halation: glow on the brightest 10% | lamps, awnings, sun glints glow; paper not washed | nothing over 1.0 glows | round 1 (threshold 1.0) caught nothing; round 2 (0.9 soft knee, 5 mips, red-weighted tint = halation): field 12h mean +6, glow on awnings and lamps | -0.6 to +0.6 | yes |
| Step 5 motes: sun-lit dust near the lens | warm specks in sun only, never dark | none | round 1: dark specks (additive alpha read as ink coverage); round 2 (colour only): 22-1149 px brighter, 0 darker | noise | yes |
| Step 5: correctness | 0 errors, glitch clean | flicker 0.76%, chunk stalls | 0 errors; flicker 0.76%, same stalls | - | yes |
| Step 6 reflections A: wet (`wet=1`), off vs on, same build; lower half of the picture | lamps streak on wet ground at night, sky sheen by day; owner pick on rain | flat dark wet ground | round 1 (tall lobe): a broad warm wash over the night road, no streaks (market 21h +57k px brighter); round 2 (lobe 0.012+0.08 r wide, 0.12+0.5 r tall): vertical streaks at spawn 21h (sodium) and market 21h (LED), faint in the gali; day: far road sheen, market 8h p99 +8 | `priceAB` -0.3 to +0.7 at night, -0.06 / +0.21 by day | yes (owner pick open) |
| Step 7 wind: share of pixels that change when the wind clock moves 0.5 s (`--motion`), on vs `?nowind` | foliage, cloth, signs move together; <= 1 ms | nothing moves but a sine breeze on cloth | field 12h 3.0%, 17.5h 2.0% (off: 0); spawn 0-0.01%; gali 0 (its laundry is moved in JS each frame, which the probe's still frames do not step) | `priceAB` -0.7 to +0.8 (noise) | yes |
| Step 8 total: every plan 13 system at once (`--ab=all`), off vs on, same build, 5 scenes x 8/12/21h | total budget x1.3 | base frame 14-30 ms | -0.3 to +3.5 ms (worst market 21h +12%, field 12h +11%); the separate-run s8 numbers (up to 59 ms) were machine load (36% free memory) | -0.3 to +3.5 | yes |

Step 1 notes (2026-12-06, branch world/light). `src/open/probes.js`: a 32x8x32 toroidal grid (street 2 m within 24 m, rooms at their own spacing), 26 rays to 10 m against the box world plus a sun ray from each hit, box colour packed in the solids flags; L1 luminance + mean colour; validity-weighted so probes inside walls drop out; gain against the baked volume's own mean near the ground; budget 1.5 ms a frame, 0 ms once settled. Indoors it gives darker corners and the window light reads (sheet `build-cache/review/sheets/light-s1b.png`, 17.5h room). Outdoors it failed twice: at 2 m spacing each probe beside a wall loses half its sky, and the bounce off a 0.4-0.5 albedo wall never pays that back, so the probe acts as ambient occlusion and darkens shade by walls 30-50%. Kept on in rooms only; `?probes=street` turns it back on for work.

Step 2 notes (2026-12-06, branch world/light). `look.js air()`, one function for every toon face, its unlit faces and (as a dither) the ink hulls: light from a face dies along the ray per channel (blue 2x red, so far things go blue-grey before they go pale), the air adds the horizon colour plus the sky's own sun glow toward the sun, and a height fog integrated along the ray (densest low down: a morning mist that lifts by ~9:30, a thin one at dusk). The old far wall stays, moved out to 100-215 m, only to hide the edge of the built ring. Off indoors. `?noair` gives the old haze. The misses: noon street and field within 0.01 of flat (the near band is road and figures, not air), field at 08:00 (the warm ground already matches the warm horizon), the gali at 17:30 (the far band is the lit street end), and nights, where every band is near black. On the sheet (`build-cache/review/sheets/light-air1.png`) the morning mist and the layered depth down the market and gali are the visible gain; noon changes little.

Step 3 notes (2026-12-06, branch world/light). `look.js sunShadow`: 8-tap blocker search over 12 texels, the edge half-width = (receiver - blocker depth) x map depth x the sun's spread (0.04, drawn wider than the real 0.009 for haze and sky), clamped 0.7-16 texels, then a 16-tap golden-angle disc; the taps spin by the shadow texel, so the pattern is fixed in the world and does not crawl (glitch flicker 0.78% against 0.77%, shadow swim/detach clean). Fully blocked searches skip the filter, which is what brought the cost back to the old filter's. `?nopcss` gives the old 3x3. Near-caster edges are sharper everywhere (feet, planter rims, bollards); far edges are softer in the city. In the field the measure cannot see the trees' canopies (foliage has no boxes), so its far number is the trunk's, not the leaves'. Sheets: `build-cache/review/sheets/light-pcss2.png`, close-up `light-pcss2-zoom.png`. The owner pick on the look is still open (bar: owner sheet).

Step 4 notes (2026-12-06, branch world/light). All in `look.js toonFrag`, inside the wear block, behind `uSurf` (`?nosurf` turns it off): dust on faces that look up and stand 0.25 m or more off the ground, more under cover (height map), washed off when wet; chipped paint on raised relief of wear materials; the contact term now stains the colour as well as darkening the light (crease dirt); wet (`uWet`, from `main.js WET`: rain from the climate read once a second, wets with a 40 s time constant, dries linearly in 240 s, 0 indoors, `?wet=1` holds it) darkens open faces (rough, porous ones most: x0.55-0.85), drops roughness to 0.14, and lays puddles (roughness 0.03) in the paving's low noise spots. One extra height-map sample. At game distance the dry terms are quiet: crease dirt reads where paving meets walls and crates, dust on awnings and ledges only up close (`sheets/s4-surf-crops.png`). Wet reads as darker and a little glossier but not yet wet: the sun highlight is a mirror term, seen only looking toward the sun, which is why 2 of 8 spots miss; reflections (step 6) are what make it read. Print look not checked separately. Glitch: same two fails as baseline (flicker 0.76%, jungle chunk hitches). Sheets: `sheets/light-s4wet.png` (dry vs wet), `sheets/light-s4dry.png` (step 3 vs step 4 dry).

Step 5 notes (2026-12-06, branch world/light). The fill plate now carries a depth texture. All in `look.js makeCompositor`, each with a `?no` flag (`?noshafts`, `?nobloom`, `?nomotes`) and off on debug grabs. Shafts: a half-res pass rebuilds each pixel's world position from depth, marches 12 jittered steps up to 40 m through the shadow map with dust that thins with height (7 m scale) and a forward-scattering phase (g 0.45), and the compositor adds lit air minus a little shadowed air in the sun colour, clamped -0.12/+0.22. Beams read in the gali and between trunks at dusk; at noon they are quiet. Bloom: a 5-level down/up chain on the exposed fill, soft threshold at 0.9, Karis-weighted against fireflies, tinted warm-red on the way back (that tint is the halation, no separate pass). Motes: 1600 points wrapped in a 16x5x16 m box round the lens, each lit by one shadow tap and the same phase (g 0.6), so they show only in sun and toward it; drawn into the fill plate adding colour only (adding alpha made them ink-dark). Costs are from `world.priceAB(name)` (`light-probe --ab=shafts|bloom|motes|surf`): same frames, alternating off/on, GPU-synced medians; separate runs vary 20 ms with machine load, so earlier between-run costs were not used. Print look not checked separately. Sheets: `sheets/light-s5b.png` + `s5b-diff.png` (shafts), `light-s5c.png`, `light-s5d.png` (step 5 off vs on, 12h, 21h), `s5f-motes-zoom.png`.

Step 6 notes (2026-12-06, branch world/light). Reflections A only (B, screen-space, waits for the owner's rain pick). In `look.js toonFrag`, behind `uRefl` (`?norefl`): the old sky-in-the-surface term now takes the sky along the mirror ray (horizon colour low, sky colour high, the sun's glow toward the sun) instead of one flat sky colour, so wet ground and glass go pale toward the far end and warm toward a low sun. `lampRefl` mirrors each of the 16 night lamps (already sent for Block N) as a lobe round the mirror ray: on wet ground (`wetR` from the step 4 wet term) it is tall and narrow, the vertical streak a lamp makes on a wet road; on glass and other smooth upright faces it stays a small glint. It only runs at night on faces under roughness 0.45. Nothing reflects buildings or people (that is B). Round 1's lobe was too tall and summed into a wash; round 2 narrowed it. Glitch runs dry, so it did not exercise the streaks; same two fails as baseline. Sheets: `sheets/s6a-refl.png` (off vs round 1: market 21h, gali 21h, market 8h), `sheets/s6b-refl.png` (off, round 1, round 2 at 21h; the framing drifts between runs because the sim moves him).

Step 7 notes (2026-12-06, branch world/light). One wind field, `look.js WIND` (JS) and `windGLSL` (shader), the same gust formula in both: a slow travelling gust along the wind direction plus a fast per-place flutter, scaled by strength. `main.js windTick` eases strength toward 0.3 + 0.55 x rain (with a slow swell), swings the direction slowly, and sets 0 indoors; `?nowind` holds it off, `?wind=` holds a value. Plants and crops carry a per-vertex `aSway` (0 at the foot, rising with the square of height, set by `parts.js` from the plant's height; stubble 0), and the toon, hull, ink-depth and sun-shadow-caster shaders all offset by it, so outlines and shadows move with the leaves (the contact map does not). Cloth and bunting in `city.js` read `WIND.at` at their own spot, so they swing with the same gust that bends the trees there. Signs are not hooked up (they are baked rigid). No sheet: stills do not show motion; the measure is the moved-pixel share. Glitch: same two fails as baseline (tests run calm, so the clock is still).

Step 8 notes (2026-12-06). `world.priceAB('all')` turns air, PCSS spread, surfaces, shafts, bloom, motes, reflections and wind off and on together (probes stay, rooms only); it times the compositor frame, not the sun shadow map pass. Against the GTA V sheets: the market, gali and fields now have layered air (morning mist, dusk glow) and soft shadows; the gap that is left is indoors: the reference homes are warm, lamp-lit and furnished, ours is a cool, dim, empty stairwell (furnishing is plan 12; warm daytime interior lamps would be light work). Rain and the PCSS look are still owner picks.

## 11. Critique
- **The style can lose.** Real bounce and soft shadows push toward a render; the toon terminator and the ink keep it drawn. Every sheet shows both looks, and the owner's pick decides, not the numbers.
- **Boxes are not the world.** The probe trace sees ~11.8k boxes, not triangles; round things (trees, people) bounce as boxes. Fine for diffuse bounce at 2 m spacing; wrong for anything sharp, which is why reflections don't use it.
- **The metrics can be gamed.** "Shade varies ≥ 15%" passes with noise; the probe script reads it at fixed spots beside a lit wall vs open shade, not anywhere.
- **Cost is the real limit.** The frame is already 20-35 ms on the M2. If the total budget (×1.3) fails, lens and wind are the first to go, light and air the last.
- **Order risk.** Rooms look flattest right now, so probes come first, but they are also the biggest piece. If probes stall twice, air and surfaces (cheap, visible) go next so the work still shows.
- **Bounce at street scale needs a different source (learned in step 1).** With box walls of albedo 0.4-0.5 and sky as the main fill, a probe grid mostly measures lost sky. Outdoor lift beside lit walls needs either a one-bounce from the sunlit face itself (a per-wall term in the shader, not a grid) or a brighter wall albedo; a third probe round would only retune the same physics.
- **Open picks pile up.** Blocks M, D, N sheets are still waiting on the owner; plan 13 sheets go in the same review, not a separate one.

## 12. Next steps
| # | Step | Done when |
|---|---|---|
| 0 | Baseline: sheets (spawn, market, old gali, field, a room) at 08:00, 12:00, 17:30, 21:00, priced, and a shade probe script (`tests/light-probe.mjs`) | Section 6 has numbers |
| 1 | Bounce probes + interior light (H1): done 2026-12-06, kept in rooms, bounce bar failed outdoors (section 10) | Bounce bar + no new indoor leaks |
| 2 | Air: aerial perspective, height fog, mist (H2, in shader): done 2026-12-06, 6 of 12 monotonic against 3 (section 10) | Air bar |
| 3 | Contact-hardening shadows (PCSS): done 2026-12-06, glitch clean, owner sheet open (section 10) | Glitch tester clean, owner sheet |
| 4 | Surfaces: dust, edge wear, crease dirt, wet (H3): done 2026-12-06, wet darker 8 of 8, highlight 6 of 8, no cost (section 10) | Weather bar |
| 5 | Depth texture, then sun shafts + bloom + halation + motes (H5): done 2026-12-06, each within noise of 0 ms (section 10) | ≤ 2 ms each |
| 6 | Reflections A (H4): done 2026-12-06, lamp streaks on wet ground, under 1 ms (section 10); B only if the owner asks | Owner pick on rain |
| 7 | Wind field: done 2026-12-06, plants and cloth on one gust, signs left rigid, within noise (section 10) | Foliage, cloth, signs move together |
| 8 | Full sheet beside the references; ship / iterate / abandon per system: sheets made 2026-12-06, total +3.5 ms worst (section 10) | Owner pick |

Plan 12 step 3 (which lots open) continues after plan 13 step 1, so the light that rooms get is built before more rooms open.
