---
name: sim-3d
description: "3D physics, simulation, particles and procedural FX, Blender-first (bpy, Blender MCP, headless bakes) with craft valid in any 3D app: rigid bodies and destruction, cloth and soft bodies, fluids, smoke and fire (Mantaflow), particles, hair and force fields, geometry nodes (scatter, instancing, procedural modelling, simulation zone), caching and baking for chunked renders on a low-RAM Mac, and stylised FX (toon smoke, sims on twos, Grease Pencil effects). Use when asked for \"cloth sim\", \"rigid body\", \"make it fall / collide / shatter\", \"particles\", \"hair\", \"smoke\", \"fire\", \"fluid\", \"wind\", \"scatter\", \"geometry nodes\", \"bake the sim\", or when a sim explodes, jitters, passes through colliders, differs between render chunks, eats RAM or looks too realistic for a stylised film."
---

# sim-3d: physics, particles, procedural FX

Part of the film library; hub = film-studio (owner rules: stills first, one Blender render instance on
8 GB, no master without the owner's go, no downloads without asking). Safe bpy (version check, lookups by
type, enums read not hardcoded, context, depsgraph) lives in `../anim-3d/references/setup.md`; meshes must
pass model-3d cleanup first. Items marked *(check your Blender version)* moved across 4.x / 5.x.

## Core rules
1. **Applied scale, clean mesh, real size.** Sims use object scale and metres: scale (1,1,1), 0
   non-manifold for colliders / rigid bodies, 1 unit = 1 m. A 10 cm cup at 10 m scale falls 10x too slow.
2. **Bake before render, always.** Every sim (rigid, cloth, fluid, particles, GN simulation zone) is
   baked to a disk cache for the full shot range + 10-frame pre-roll, then rendered from the cache.
   Never simulate during a render.
3. **One bake, many render chunks.** Chunked / parallel renders read the same cache; a sim recomputed
   per chunk diverges at chunk boundaries. Fixed seeds everywhere.
4. **Pre-roll.** Start the sim 10-48 frames before the shot's first frame (cloth settles, smoke fills,
   particles already emitting); `frame_start = shot_start - preroll`.
5. **Low first, then up.** Block at low resolution / quality (fluid res 32-64, cloth quality 5, 100
   particles) for timing; raise only after the owner approves the motion.
6. **Fix explosions with steps, not stiffness.** Raise substeps / quality steps (x2) and collision
   thickness before lowering stiffness or mass ratios; mass ratio between touching objects <= 10:1.
7. **Collision geometry is a proxy.** Simple convex / box shapes for rigid bodies, low-poly collider
   proxies (hidden at render) for cloth and fluids; never a 100k-face hero mesh as a collider.
8. **Time is directed, not physical.** Use time scale, keyframed forces and animated passive objects to
   hit beats (film-direction): a fall must land on the musical hit; a sim that is "correct" but late is wrong.
9. **Cache paths are project paths.** `//cache/<shot>/<sim>` relative to the .blend, never `/tmp`;
   delete stale caches when settings change (the cache does not know).
10. **Memory budget on 8 GB.** Fluid domain res <= 128 (smoke) / 96 (liquid), particle count <= 200k,
    cloth <= 20k verts per object, one bake at a time, nothing else rendering.
11. **Stylised films get stylised sims.** Hold sims on twos, simplify shapes, toon-shade meshes made from
    sims; a photoreal smoke plume in a flat toon world breaks the style (stylised-fx.md).
12. **Prefer procedural (geometry nodes) when it must be art-directed.** Scatter, growth, swirling
    particles, simple dynamics: GN + simulation zone is deterministic, scriptable and versionable.

## Adapt to the project
Read: BRIEF §7 (style: realistic or toon; stepped motion on twos?), shot list (which shots need sims,
duration), anim-3d defaults (fps, engine), machine (8 GB Mac).

| Setting | Default | Change when |
|---|---|---|
| rigid substeps / solver iterations | 10 / 10 | fast thin objects, stacks: 20-40 / 20 |
| cloth quality / collision quality | 5 / 2 | jittery, fast motion: 10-15 / 4-5 |
| cloth self-collision | off | folding, layered garments: on, distance 0.003-0.01 m |
| fluid resolution (preview / final) | 32 / 96 smoke, 32 / 80 liquid | close-up: 128 if RAM allows |
| particles (preview / final) | 10% / 100% via display percentage | - |
| pre-roll | 24 frames | cloth on character: 48 (start from rest pose) |
| sim on twos | off for realism | toon / stepped style: on (stylised-fx.md) |
| cache | disk, `//cache/<shot>/` | - |
| volume render | Eevee volumes for toon / previews | realistic fire: Cycles |

## Workflow
1. Decide per shot: real sim, GN procedural, or keyframed fake (a cheat that reads is cheaper).
2. Prepare: clean meshes, applied scale, collider proxies, collections `SIM_<shot>` (model-3d).
3. Block at low res with pre-roll; play / still sheet at 4-6 key frames; time to the beat.
4. Owner checks timing on a low-res playblast or still sheet.
5. Raise quality; bake to `//cache/<shot>/`; save the .blend; record bake settings in BRIEF §9.
6. Shade (volume / mesh / particles) and A/B still under the shot light.
7. Render from cache in chunks (caching-and-render.md); check chunk boundaries (frame N-1 vs N).

## Common mistakes
| Symptom | Root cause | Fix | Caught by |
|---|---|---|---|
| objects fall in slow motion / too fast | unapplied scale or wrong units | apply scale, metres, gravity -9.81 | drop test (1 m in ~0.45 s) |
| rigid bodies jitter at rest / sink | low substeps, mesh shape, margins | convex hull / box, substeps 20, margin 0.001-0.04 | 100-frame rest test |
| objects pass through each other | thin colliders, fast motion, few substeps | thicker collider, more substeps, CCD-like by speed down | still at contact frames |
| cloth explodes / spikes | quality too low, intersecting at start, tiny collision thickness | quality x2, start from non-intersecting pose, thickness 0.01-0.02 m | frame-by-frame first 10 frames |
| cloth passes through body | collider too thin / dense, low collision quality | proxy collider, outer thickness 0.01-0.02, quality 4-5 | turnaround still |
| smoke blocky / pixelated | domain res too low | raise res or use noise upres; smaller domain | 100% still |
| fluid leaks through walls | effector thin, low res | effector thickness >= 2 voxels, raise res | side still |
| sim differs between render chunks | each chunk re-simulated / unbaked | bake once to disk, render from cache | frame N-1 vs N at boundary |
| bake fills the disk / RAM | high res + all cache types | resolution budget, modular cache, delete old caches | Activity Monitor + `du` |
| realistic smoke in a toon film | default volume shading, smooth motion | mesh smoke + toon ramp, on twos | style A/B still |
Full table: `references/mistakes.md`.

## Related skills

Pairs with anim-3d, model-3d, compositing, design-style, colour-and-light, environment-design, film-studio (hub).

## References
| File | Read when |
|---|---|
| `references/rigid-body.md` | falling, stacking, collisions, constraints, hinges, breakage, cell fracture |
| `references/soft-and-cloth.md` | soft bodies, cloth, garments, flags, pinning, self-collision, pressure, explosions |
| `references/fluids-smoke-fire.md` | Mantaflow liquid, smoke, fire: domain / flow / effector, resolution, cache, shading |
| `references/particles-and-hair.md` | emitters, hair, force fields, collisions, instancing, hair curves |
| `references/geometry-nodes.md` | scatter / instancing, procedural modelling, simulation zone, driving from python |
| `references/caching-and-render.md` | bake paths, determinism, chunked renders with sims, memory on 8 GB |
| `references/stylised-fx.md` | toon smoke / fire / water, stepped sims on twos, Grease Pencil FX |
| `references/mistakes.md` | before any bake, before rendering a sim shot |

Related: anim-3d `toon-npr.md` (toon shading of sim meshes), anim-3d `render.md` (CLI chunks),
`../compositing/references/blender-compositor.md` (passes, Cryptomatte for FX elements), model-3d (clean,
applied-scale meshes).

## Case studies (examples)
- None yet: ek-pinjare-mai is 2D (its fx2d.py draws effects as 2D shapes, which is the reference for the
  stepped, graphic look stylised-fx.md aims for). When a 3D sim shot lands, add: sim type, resolution,
  bake time per frame, cache size, owner notes.
