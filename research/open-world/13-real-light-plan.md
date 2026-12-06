# Plan 13: real light, drawn world

Status: sections 1-7 written 2026-12-06 for the owner's sign-off. Work starts after plan 12 step 2 (closed interior cells), because indoor light needs ceilings and walls first.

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

## 7. Success metric
| Gate | Bar |
|---|---|
| Owner pick | Ours beside the reference stills for street day, dusk, night, rain, field, room: you call them "the same kind of light", in our style |
| Frame | Each system costs ≤ 2 ms at spawn on the M2; all of plan 13 together ≤ baseline × 1.3 |
| Bounce | Shade luminance varies by what faces it (≥ 15% difference between shade beside a lit wall and open shade); room corners darker than room centres |
| Air | Far layers move toward the sky colour with distance (monotonic on the probe script) |
| Weather | Wet ground darker and sharper-highlighted than dry on the same material; dry back within the dry-out time |
| Correctness | 0 page errors; the glitch tester's shadow-swim, shadow-detach and flicker stay clean; no new light leaks indoors (pixel probe on 20 rooms) |

Sections 8-12 (method, options, benchmarks, critique, next steps) are written after 1-7 are signed off.
