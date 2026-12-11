# Particles, force fields, instancing, hair

Two particle systems exist in Blender: the legacy particle system (emitter / hair, on a mesh) and
geometry nodes points / instances / hair curves (geometry-nodes.md). Legacy is quick for physics-driven
emission with force fields; GN is better for art-directed, deterministic and scripted work. Items marked
*(check your Blender version)*: hair moved to Curves objects in 3.3+ and the legacy system may be
reduced in 5.x.

## Contents

- Legacy particle system
- Force fields
- Collision for particles
- Instancing objects and collections
- Hair
- FX recipes
- Checks

## Legacy particle system
```python
o = bpy.data.objects["FX_emitter"]
ps_mod = next((m for m in o.modifiers if m.type == "PARTICLE_SYSTEM"), None)
if ps_mod is None:
    ps_mod = o.modifiers.new("Particles", "PARTICLE_SYSTEM")
ps = ps_mod.particle_system; p = ps.settings
p.type = "EMITTER"                        # or "HAIR"; read enum_ids(p, "type")
p.count = 2000; p.frame_start = shot_start - 24; p.frame_end = shot_end; p.lifetime = 48
p.lifetime_random = 0.3
p.emit_from = "FACE"; p.use_emit_random = True
p.normal_factor = 1.0                     # initial speed along normal (m/s)
p.factor_random = 0.3
p.physics_type = "NEWTON"                 # NO / NEWTON / KEYED / BOIDS / FLUID
p.effector_weights.gravity = 1.0
p.render_type = "OBJECT"; p.instance_object = bpy.data.objects["FX_leaf"]   # or "COLLECTION"
p.particle_size = 0.05; p.size_random = 0.4
p.use_rotations = True; p.rotation_mode = "VEL"; p.angular_velocity_factor = 2
ps.seed = 7                               # fixed seed: deterministic
```
| Setting | Meaning | Start |
|---|---|---|
| count | total over the emission range | 500-5000 typical; 200k max on 8 GB |
| frame start / end | emission window | start in pre-roll so the shot opens full |
| lifetime | frames alive | 24-96 |
| emit from | verts / faces / volume | faces + random for even coverage |
| velocity normal / object / random | initial speed | 0.5-3 m/s |
| physics Newtonian | gravity, drag, forces | default |
| Boids | flocking (birds, fish) | rules: separate, flock, goal |
| Keyed | particles travel between target systems | logos forming |
| display percentage | viewport fraction | 10% while working |
| seed | random sequence | fixed; change only for variation, never per chunk |
| vertex group density / length | where to emit | paint masks |

## Force fields
Add as empties (or on any object `o.field`): `bpy.ops.object.effector_add(type="WIND")` (read enum).
| Field | Does | Key settings | Use |
|---|---|---|---|
| Wind | constant push along local Z | strength 1-20, flow 0-1, noise 0-2 | flags, capes, blowing leaves, smoke drift |
| Turbulence | 3D noise push | strength 1-10, size 0.5-2 m, flow | wobbly, organic motion |
| Vortex | spin around Z | strength 1-10, falloff | tornado, swirling dust, magic |
| Force | radial push / pull | negative = attract | explosion push, black-hole pull |
| Drag | slows | linear / quadratic | settle particles |
| Harmonic | spring to a point | strength, damping | bobbing |
| Curve Guide | follow a curve | free, falloff | streams along a path (magic trails) |
| Texture | push from a texture | texture | stylised patterns |
- Falloff: shape (sphere / tube / plane), min / max distance; without max distance a field affects
  the whole scene.
- Weights: each sim (cloth, particles, fluid, rigid) has `effector_weights` per field type and an
  effector collection; limit fields to the systems that should feel them.
- Key the strength on beats (film-direction): gust lands on the downbeat.

## Collision for particles
- Collider needs a Collision modifier (`COLLISION`): `o.collision.damping_factor` 0-1 (0.3 bouncy, 0.9
  dead), `friction_factor`, `use_particle_kill` to kill on hit, `thickness_outer` 0.01-0.05 m.
- Fast particles tunnel through thin colliders: thicker collider or more subframes (`p.subframes` 2-5).

## Instancing objects and collections
- Render as Object (one) or Collection (random pick, `use_collection_pick_random` or count-weighted).
- Instances share mesh data: 10k instanced leaves cost little memory; realised (made real) copies do not.
- Instance origin = particle position: put the source object's origin where it should attach (leaf
  stem); source object at world origin, hidden from render (keep it in a hidden collection).
- Rotation: `rotation_mode` VEL (follow velocity), NOR (surface normal), random phase / factor for
  variety; `use_rotation_instance` *(check your Blender version)* to keep the source's own rotation.
- Per-instance colour variation: Object Info -> Random in the material (model-3d procedural-and-layered.md).
- Make real (`bpy.ops.object.duplicates_make_real()`) only when a later step needs editable objects.

## Hair
| System | Version | Data | Notes |
|---|---|---|---|
| legacy particle hair | all | `p.type = "HAIR"`, hair_length, children (simple / interpolated), hair dynamics | still works; grooming in particle edit mode |
| hair curves (Curves object) | 3.3+ | `bpy.data.hair_curves` / Curves object, sculpt-curves mode, GN hair node assets (3.5+) | the modern path; GN modifiers for clump, curl, noise, frizz *(check your Blender version)* |
- Strand counts: guide strands 500-5k, children / interpolated x 10-100 at render; 8 GB: <= 500k
  rendered strands.
- Shading: Principled Hair BSDF (Cycles; melanin 0.1 blond - 0.9 black, roughness 0.2-0.4); Eevee
  renders hair as strips; toon films usually model hair as solid sculpted masses (model-3d sculpting.md).
- Hair dynamics: legacy hair dynamics or GN simulation zone hair; bake like cloth.
- Fur on a stylised character: short clumped curves + toon shader, or skip: a textured, shaped mesh
  reads more graphic.

## FX recipes
| Effect | Recipe |
|---|---|
| falling leaves / petals | emitter plane above frame, count 200-800, Turbulence 2 + Wind 1, rotation random, instance collection of 3-5 leaf shapes |
| dust motes | volume emission, lifetime long, Brownian 0.05, gravity 0, tiny emissive spheres; on twos for toon |
| sparks | emitter on contact, velocity 3-8 m/s random 0.5, lifetime 8-20, gravity 1, emissive stretched instance (scale along velocity) |
| debris after impact | emit on impact frame only (frame_start = frame_end = hit), Newtonian, collision floor |
| snow | large plane emitter, gravity 0.1, turbulence 1, size random |
| magic trail | particles along an animated emitter + Curve Guide, short lifetime, emissive, size over life via GN or texture |
| rain | stretched instance along velocity, high count, motion blur off for toon (lines instead) |

## Checks
- Seed fixed; a re-bake gives identical frames (diff two bakes of frame N).
- Count printed; viewport display 10%; render count only at final.
- Instances' source objects hidden from render; no stray source at world origin in the still.
- Particles baked (`bpy.ops.ptcache.bake_all(bake=True)`) to disk (caching-and-render.md).
