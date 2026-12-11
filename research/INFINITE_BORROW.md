# What the game can borrow from Infinite

Written 2026-12-11 on branch `claude/inspiring-hamilton-u6vbyb`. Infinite read at commit `ee5bb22` (`n1m21n/Infinite`, read only, nothing pushed to it).

## Result

Infinite is a C++ desktop app (about 660k lines, 403 node types, MIT, same author as the game). Very little of it runs in a browser as it stands. Only two parts do: the sample generator, built to wasm, and a few JavaScript files on its website. Everything else is a port, algorithm by algorithm.

Because of that, most of the ideas on the list are weaker than they sound. Rigging, IK and animation layers: the game already has two-bone IK, foot lock and layers. Blender-style geometry nodes: Infinite has none. It has 22 mesh modifier operations (Array, Solidify, Bevel, Inset, Extrude and the like), not a geometry-nodes graph. The game's seeded building kits in JavaScript already do the same job. The Field language is a 24,000-line compiler, a poor fit for a game that bans unexplained constants.

**Top five, in the order I would do them:**

1. **Sound maker.** Infinite's Generate Samples engine, already compiled to wasm, renders seeded loops (pads, textures, effects) with the same seed giving identical samples. I ran it in plain Node here. It can feed shop and room beds and the day's radio programme with original music, so no third-party audio is needed. Small effort.
2. **Picture A/B gate.** Infinite's harness scores two screenshots with a perceptual metric (FLIP) against a saved baseline. The game's frame-rate work (merging people's meshes, dropping small parts) needs a "looks the same" proof, and the buildings goal wants before/after. Small to medium effort. It does not replace scoring by eye.
3. **Cloth.** Infinite's cloth is checked against Blender on seven scenes. A small JavaScript version could drive stall awnings, curtains, flags and washing lines, which feeds markets and the look. Small to medium effort. The cost per frame on an iPad is unmeasured.
4. **Material-correct impact sounds.** Modal resonators (Metallic, Resonator Bank) make a pot, shutter or cutlery ring by its size and material. The game's impacts today are one-shots plus simple voices. Medium effort, and I have not heard any of it.
5. **Deterministic rigid bodies for loose props** (falling goods, thrown items, debris). Infinite's solver gives the same result every run at any frame rate. Medium effort. It does not fix the collision goal, which is about people, vehicles and animals against walls.

For the buildings goal, Infinite offers almost nothing beyond what the materials session is already porting. I would not expect it to move the buildings score.

Nothing is integrated. I need Naman's go-ahead before starting any of these.

## How this was checked

- Read: `README`, `docs/OVERVIEW.md`, `docs/STATE.md`, `ARCHITECTURE.md`, the Field manual, and the headers, sizes and top comments of the modules listed below.
- Ran: two small proofs in Node (below). Nothing was built from Infinite's C++ and no app was run. No audio was listened to and no picture was seen, so every sound or look claim is unverified.
- Game side read: `STATE.md`, the 17 pillars, `site/src/` layout, `world/kits`, `world/acoustics.js`, `instruments/`, `sfx.js`, `open/audio.js`, `physics.js`, `anim/`.
- Line counts are from `wc -l`; effort sizes are my estimates: S under a day, M a few days, L a week or more.

## Already borrowed, or assigned elsewhere

| Piece | Where |
|---|---|
| Convolution reverb (impulse design) | `site/src/world/acoustics.js` |
| Binaural kernel | `site/src/spatial.js` |
| Piano, String, Wind and Drum Sequencer synths, rendered offline to sprites | `site/src/instruments/voices.js`, `tools/instruments/render_nodes.py` |
| Room tones rendered headless through the infinite MCP tools | `research/open-world/18-room-acoustics.md` |
| Museum touch gestures | `BRIEF.md` D8 |
| Renderer pieces (Render3D path tracer and passes, PBR, tonemap, thin film, sheen, hair, denoise, HDR, clustered lights, IES, Shade nodes, Field materials, MeshWear curvature and cavity) | Materials and reflections session. Listed in the ledger, left to it. |

## Ranked list

Value is to the game's open goals (buildings, speed, system links, collision, the 17 pillars). Effort is for the port. "Proof" says what I ran.

| # | Candidate | Value | Effort | Proof |
|---|---|---|---|---|
| 1 | Generate Samples wasm as sound maker and radio programme | medium-high | S | ran in Node |
| 2 | FLIP and baseline picture gate | medium-high | S-M | not run |
| 3 | PBD cloth | medium | S-M | not run |
| 4 | Modal impact sounds | medium | M | not run |
| 5 | Deterministic rigid bodies | medium-low | M | not run |
| 6 | Bevel and Inset for chamfered edges on kits | low-medium | S-M | not run |
| 7 | Expression globals as an ordered signal bus (idea, not the language) | low-medium | S | ran |
| 8 | Website ambient and water audio (pure WebAudio) | low-medium | S per channel | not run |
| 9 | Shader and CRT embeds as live screens | low-medium | S-M | not run |
| 10 | Halftone and dither as riso post passes | low | S | not run |
| 11 | OU "drift" for small living variation in sound and light | low | S | not run |
| 12 | Gerstner ocean | low | S | not run |
| 13 | L-system plants | low | S-M | not run |
| 14 | Palette extraction (Oklab k-means) | low | S | not run |
| 15 | Mesh decimate for far levels of detail | low | M | not run |
| 16 | Field language to JavaScript | not now | L | not run |

## Candidate cards

### 1. Generate Samples (wasm), as sound maker and radio programme
- **What and where:** `wasm/` builds the engine (`SampleStyles` → `OfflineGraph` → master) to `website/gen/infinite_gen_wasm.{js,wasm,data}` (2.9 MB wasm, 324 KB data). 60 styles, parts such as FX, Foley, Textures, Pads, Plucks, Percussion. The taste gate (`RoleCritic`, `NeuralSampleGen`) redraws takes it dislikes.
- **Serves:** pillar 5 (Sound) and 7 (Seedability: same seed, same sound) for every building and room; the media system. The game already has a day's radio programme (`open/agents/paper.js`, `open/audio.js`). I did not trace what audio it plays. If it leans on other artists' music, this gives original programme music instead.
- **Fit with riso:** sound only. Seeded loops are the audio version of a risograph run: same plates, small variation.
- **Size:** S. A node script in `tools/` renders a catalogue (key, scale, seed per place) to mp3 under `/media/gen/`, like `tools/instruments/render_nodes.py`. A browser worker (`website/gen/gen-worker.js`) already exists if rendering must happen live.
- **Licence:** MIT code, and the website says output is free for games with a credit line, which `voices.js` already carries. The bundled drum kit is generated by `tools/make-drumkit.py`, also MIT.
- **Caveats:** styles are genre names, some with place names (keep them as internal ids, never shown: the game bans national and culture-specific names). The parts are electronic in character. Whether "Foley" sounds like foley is unheard. The game already has 95 CC0 recordings for that, so I would use this for pads, textures, beds, stingers and programme music.
- **Proof (ran):** `research/infinite-borrow-proofs/gen_wasm.cjs`. In Node 22 here, each of Foley (6.8 s), FX (3.9 s), Textures (7.7 s) and Pads (7.7 s) rendered, peak 0.39 to 0.89, same seed identical on a second run in all four. Each render took about 1 to 4 s on this cloud machine (the script times two renders, 2 to 8 s). iPad live speed is unmeasured, so render ahead of time first.

### 2. FLIP and baseline picture gate
- **What and where:** `tools/blender-ab/` (`harness.py`, `metrics.py`, `baseline*.json`). It renders the same scene two ways, scores the pair with FLIP (NVIDIA's perceptual difference) and fails when a score drifts more than 0.01 from the saved baseline. The Blender half needs a Mac with Blender; the scoring half only needs two PNGs and `pip install flip-evaluator`.
- **Serves:** goal 2 (speed work must not change the picture) and goal 1 (before and after shots). The play gates already download stills from GitHub runs; this would compare them to the last accepted ones.
- **Fit with riso:** the misregistration and grain are seeded, so a fixed seed and fixed time give a stable still. Rough edges may need a looser threshold.
- **Size:** S-M. A Python step after the `tour` or `profile` gate, with baselines in the repo (small PNGs or hashes).
- **Licence:** MIT. `flip-evaluator` is BSD-3 by my memory; check before adding it.
- **Caveat:** a number does not replace the owner's rule "score only what was seen". It only flags change.
- **Proof:** none yet.

### 3. PBD cloth
- **What and where:** `src/nodes/SimulationNodes.{h,cpp}`, `ClothNode` (2,141 lines for the file, which also holds particles). Position-based dynamics, with seven cloth cases (`cloth_box`, `_deer`, `_drape`, `_drape_stiff`, `_drop`, `_hammock`, `_swing`) held against Blender in `tools/blender-ab/baseline_physics.json`.
- **Serves:** Look (pillar 3) and Time and state (8: wind moves it) on stall awnings, shop curtains, flags, washing, a sari on a line. Markets and nature gates exist to see it.
- **Fit with riso:** a flat two-band fill with an ink hull reads folds well. If the ink hull is a separate cloned mesh it must be updated every frame. I did not check how `look.js` makes hulls.
- **Size:** S-M. The cloth part is a grid of springs; a JS version is a few hundred lines, with a cap on how many run near the player.
- **Risk:** CPU per frame on an iPad (unmeasured). Only simulate cloth within a short distance.
- **Licence:** MIT.
- **Proof:** none yet.

### 4. Modal impact sounds
- **What and where:** `src/nodes/MetallicNode.{h,cpp}` (489 lines), `src/audio/dsp/ResonatorBankKernel.cpp`, `ShapeResonatorKernel.cpp` (332), `MeshModalSolver.cpp` (675). A body's ring comes from its modes; size sets pitch, material sets decay.
- **Serves:** pillar 5 (foley per interaction) and 11 (contact). `open/audio.js` `impact()` has bands (brush, bump, hit, fall, crash) and a material tag; this would add size- and material-correct ringing for pots, shutters, trays, glass.
- **Size:** M. A small bank of decaying sines (an AudioWorklet or scheduled oscillators) with mode ratios per material. Not the mesh solver, which is overkill.
- **Risk:** many simultaneous impacts on an iPad; cap the voices.
- **Licence:** MIT.
- **Proof:** none yet. `tests/impact-sound.mjs` already checks loudness bands in Node, so a modal version could be added there.

### 5. Deterministic rigid bodies
- **What and where:** `src/nodes/RigidBodyNode.{h,cpp}` (960 lines): sequential impulses at a fixed 1/120 s step, box, sphere and convex hull colliders, fixed contact order, no threads, no random numbers. Eight scenes are held against Blender in `baseline_physics.json` (`rb_stack` 0.004 and `rb_stick` 0.0007 are tight; `rb_tilted_hull` 0.21 and `rb_drop` 0.14 are the loosest).
- **Serves:** pillar 11 for things that should move, and the existing `debris` gate and `open/thrown.js`.
- **Does not serve:** the collision goal, which is people, vehicles and animals, not loose props.
- **Size:** M for a JS port, or use Rapier (MIT or Apache, about 2 MB wasm; check its licence and size). Infinite's advantage is exact repeatability at any frame rate.
- **Licence:** MIT.
- **Proof:** none yet.

### 6. Bevel and Inset
- **What:** `src/core/BevelInset.cpp` (561 lines), and the Geometry Op list: Transform, Array, Subdivide, Solidify, Extrude, Wireframe, Triangulate, Normals, Explode, Twist, Smooth, Mirror, Screw, Delete, Decimate, Bevel, Inset, UV Project, Fur.
- **Serves:** Look on kits: chamfered counters, door frames and plinths that catch the key light. Array, Mirror and Solidify the kits already do by hand (`box`, `tiledBox`).
- **Size:** S-M for Bevel alone on boxes (the kits are mostly boxes, so a box-specific bevel is simpler than the general one).
- **Proof:** none.

### 7. Expression globals as a signal bus
- **What:** `src/core/ExprGlobals.cpp` (120 lines) and `Expression.cpp` (92 lines). Named values, each an expression over time and the globals above it in a list, evaluated once a frame in order. A cycle is impossible by construction. A failing one keeps its last good value.
- **Serves:** system links in the sense of one place where "the day", "rain" and "hush" are computed and every system reads them. I did not audit how the game does this today (`world/events.js` and `sim/world.js` may already).
- **Warning:** the game's rule is that nothing is hardcoded without an allow row. Expressions held as data contain constants, so each one would need a row. If used, compute the signals in code and keep only the ordered, no-cycle, keep-last-good pattern.
- **Size:** S. Fully written as a 60-line proof.
- **Proof (ran):** `research/infinite-borrow-proofs/expr_globals.mjs`. Signals `hour`, `day`, `rain`, `hush` computed in order; a deliberately broken `bad = hush / (day - day)` reports "divide by zero" and the others carry on; a parameter `lerp(0.2, 0.9, rain)` read 0.802 at the end.

### 8. Website ambient and water audio
- **What:** `website/piano/ambient-engine.js` (1,187 lines): 12 procedural WebAudio channels (rain, vinyl, pebbles, waterfall, thunder, noise colours, crickets, leaves, fire, drips, cafe murmur, bowls and chimes), plus `water-audio.js` (182 lines: splash, swim, underwater low-pass). Pure browser JavaScript, no build.
- **Serves:** pillar 5 beds. The game already has `nature-sound.js` (89 lines) and many CC0 loops, so only gaps matter: fire crackle, pebbles and the underwater filter are the likely ones.
- **Size:** S per channel. Credit line already covered.
- **Proof:** none; not read beyond the headers.

### 9. Shader and CRT embeds as live screens
- **What:** `website/embeds/` has 238 standalone pages of procedural art (CRT and VHS, brutalist facades, caustics, cymatics and so on), written as Infinite sketch or pixel kernels.
- **Serves:** the in-game TV (`telly.js`) and wall screens, since the art gallery is empty on cloud machines (art pictures are not in the repo). Meaning (pillar 14) and the media system.
- **Size:** S-M each: draw to a canvas and use it as a texture while the player is near.
- **Risk:** one running shader per screen costs GPU time; only the nearest one, never on phones.
- **Proof:** none; I read the head of one page only.

### 10. Halftone and dither as riso post passes
- **What:** the `halftone`, `dither` and `posterize` entries in `src/core/FilterDefs.cpp`. The halftone is about 12 lines of GLSL (rotated dot grid, per-channel angle offsets for colour).
- **Serves:** Look, if the owner wants a tonal ramp as dots. The game's riso look (`look.js`) already has misregistration, coverage and grain. This is a taste decision, not a gap.
- **Size:** S. The materials session owns shading; this is a post pass.

### 11. OU drift
- **What:** `PredictionNodes.cpp` (1,744 lines). The `DriftNode` is an Ornstein-Uhlenbeck walk per parameter, built to learn from a user's gestures. The learning is not needed; the walk is a few lines.
- **Serves:** small living variation in lamp flicker, crowd murmur level, wind. Low; the game has seeded noise already.

### 12. Gerstner ocean
- **What:** `OceanNode.cpp` (106 lines). A sum of travelling waves.
- **Serves:** only if the town has open water in view. I did not check the sea in `world/sky.js`/`horizon.js`.

### 13. L-system plants
- **What:** `LSystemNode.cpp` (310 lines). The game's `world/kits/trees.js` (386 lines) already makes seeded trees; the gain is variety only.

### 14. Palette extraction
- **What:** the Palette node (Oklab k-means from a reference picture). Small. The game's palette is fixed in `textures.js` `PAL` by design.

### 15. Mesh decimate
- **What:** `MeshDecimate.cpp` (294 lines, quadric error). The speed problem is draw calls, not triangles, so the gain is small. three.js has `SimplifyModifier` already.

### 16. Field language
- **What:** `src/core/field/` (24,399 lines): lexer, parser, 4,408-line typed IR, bytecode VM, GLSL and Metal backends, and an element backend. The expression subset (`Expression.cpp`) already runs on it.
- **Why not now:** a port is L. The language would also put constants into data. The two parts worth having are card 7 and, for shaders, nothing the game lacks.

## Coverage ledger

Every major module, looked at and either carded above or marked not useful.

| Module | Verdict |
|---|---|
| `src/audio/dsp` convolution, binaural, HRTF | borrowed already |
| `src/audio/dsp` reverb (algorithmic) | not useful: native `ConvolverNode` already used; algorithmic is a cheaper fallback only if iPad CPU needs it |
| `src/audio/dsp` filters, EQ, dynamics, limiter, delay, chorus, flanger, phaser, drive, saturator | not useful: WebAudio has native biquad, compressor and delay; bus mastering is covered |
| `src/audio/dsp` spectral (Spec Blur, Spectrum Slide, pitch shifters, frequency shifter, Spectral Field), PaulStretch, Wave Terrain, Granular, Wavetable, Molder, Slicer | not useful for now: the game has no recorded source to transform; revisit only for stretching generated beds |
| `src/audio/dsp` Resonator, Metallic, Mesh modal | card 4 |
| Synth nodes: Piano, String, Wind, Drum Sequencer | borrowed already (as sprites). A live waveguide in an AudioWorklet would add continuous control but costs iPad CPU: not recommended |
| Synth nodes: Analog, FM, Equation, Oscillator, Partials, Sampler, Looper, MPC, VMPC | not useful: Generate Samples (card 1) already uses them under the hood |
| Generate Samples, SampleStyles, NoteGen, RoleCritic, NeuralSampleGen | card 1 |
| Note nodes (Arpeggiator, Chorder, Quantizer, Humanizer, Bouncing Balls and so on), `NoteTheory`, drum patterns | not useful: the game has its own composer (`instruments/composer.js`) with seeded pieces and a groove library |
| Prediction nodes (Drift, Predictive Notes, Rhythm and so on) | card 11 for Drift only; the rest learn from a user's hands |
| Spatial Mixer, HeadTracker | Spatial Mixer overlaps the borrowed binaural kernel; check width and elevation only if needed. Head tracking is Apple-native: not reachable from the web |
| Transport, Arrange (timeline and session), MIDI import | not useful as code. A radio schedule needs the idea only, and the game has a day clock and `programmeOn` |
| Modulation, Mod Matrix, Curve and MSEG editors, LFO, Envelope, Pattern, CV nodes | not useful: the game's systems are agents with wants, not a modulation matrix |
| Expression, ExprGlobals | card 7 |
| Field language and its hosts (Modifier, Primitive, Pixel, Effect, Synth, Graph, Notes, Spectral Field, Patcher) | card 16 |
| Geometry ops, Edit Mesh, Mesh, Subdivide, Solidify, Array, Mirror | card 6 (Bevel, Inset); the rest the kits do by hand |
| Boolean Union, Difference, Intersect | not ported: if arches or round openings are wanted, use `three-bvh-csg` (MIT) rather than port |
| Voronoi, Delaunay, Distribute Points, Instance on Points | not useful: Infinite's Rust path itself uses the `delaunator` package, available on npm; instancing is `InstancedMesh` in three.js |
| BVH and `TriBvh` | not useful: `three-mesh-bvh` (MIT) covers it. `physics.js` loops over every triangle, but only in the dev test runner |
| Skinning, Armature, RigPose (IK), glTF import | not useful: the game has two-bone IK, foot lock, layers and its own rig; three.js has a glTF loader |
| Rigid bodies | card 5 |
| Cloth, Soft body | card 3 |
| Particle System, Point Trails, Fluid, Ocean, Reaction Diffusion | Ocean card 12. Particles, fluid and reaction diffusion: not useful (the game has weather and effects code of its own; fluid has an open "divergence above its bound" bug in Infinite's own `STATE.md`) |
| L-System, Supershape, Metaballs, Fur, Text 3D, Sweep, Revolve, Curve ops, Sculpt, Decimate | L-System card 13, Decimate card 15, rest not useful |
| MeshWear (curvature and cavity), Shade nodes, Field materials, Render3D family, Scene, `engine/rhi` (Metal, Vulkan), LightClusters, IES | renderer: left to the materials and reflections session |
| Image effects and filters (53 effects, 42 compositing nodes) | halftone and dither card 10; rest not useful: they run as GL passes inside Infinite, the game has its own composite |
| Palette node | card 14 |
| Scene 2D and View 2D (layers, paint, text, vector) | not useful: could author sign textures, but the game's `signs.js` builds them in code |
| Sketch and Sketch 3D (quickjs-ng JavaScript) | not useful as code: its host API is only about 20 functions and the scripts (`art/sketch3d_car.js`, `_f1`, `_grass_maze`) are parameterised shapes, the same pattern as `world/kits`. The scripts could seed a car variant, but `kits/cars.js` already exists |
| Hand, Face and Pose tracking (ONNX), Remove Background, Optical Flow | not useful: webcam control is optional in the brief and needs a camera permission; keep out |
| Projection, NDI, Syphon, Spout, OSC, MIDI out | not useful: desktop video and show-control outputs |
| VST3 and AU hosting, `src/plugin`, scanner | not useful: native plugin hosting |
| Platform layer (`src/platform`), installer, packaging, self-update, licence, extensions, share bundles, `worker/`, signup | not useful: product plumbing |
| CLI, headless, RPC, MCP (12 tools), Python SDK, `tools/npm/infinite-engine` | already used for room tones (needs the Mac); no new borrow |
| Terminal, Chat panel, agent docs and skills | not useful: editor features |
| i18n (6 languages) | not useful: UI strings for the app |
| `tools/blender-ab`, `tools/parity`, `tools/crawl`, `tools/hygiene`, `bench/`, `tools/scale-budget`, determinism checks | A/B scoring is card 2. A UI crawler and design ratchet resemble the game's own `ui-hygiene` and hardcode checks: no new borrow |
| Rust kernels and tools (`rust/`) | not useful: Delaunay, audio features, MIDI ingest for the desktop app |
| `website/` pages: `museum.js` | borrowed already |
| `website/`: `bird.js`, `kinetic.js`, `vjs.js`, `mxrack.js`, `visualizer/` | not useful: page chrome and a VJ demo |
| `website/` ambient engine, water audio | card 8 |
| `website/` piano engine (2,070 lines), `piano/world.js` (1,091, three.js lakeside scene with Poly Haven CC0 scans) | not useful: the game has its own instruments and world; the water-reflection `Water` is stock three.js |
| `website/` embeds | card 9 |
| `website/3d/studio-3d.js` | not useful: text logo maker |
| `assets/` (templates, drumkit, example patches, models) | the drumkit is generated and MIT (used by card 1). `u2netp.onnx` is a background-removal model: not useful |
| Docs, research, plans | read for facts only |

## Things I cannot confirm

- Whether the game's ink hulls survive a moving mesh (needed for cloth).
- Whether the radio programme plays third-party audio today.
- How fast the wasm generator runs on an iPad.
- Whether Generate Samples' foley sounds good. Nobody has listened yet.
- The FLIP library's licence.

## Suggested order

1. Card 1: render a small catalogue (a bed for each of three place kinds, one programme loop) with fixed seeds, so Naman can listen before anything else is built.
2. Card 2: add the picture gate to the `profile` and `tour` runs, since speed work is in progress.
3. Card 3: cloth on one market stall awning and one curtain, then measure on a phone.
4. Card 4 and card 5 after the buildings scores move.

## Proofs in this branch

- `research/infinite-borrow-proofs/gen_wasm.cjs`: `node gen_wasm.cjs <Infinite>/website/gen`
- `research/infinite-borrow-proofs/expr_globals.mjs`: `node expr_globals.mjs`
