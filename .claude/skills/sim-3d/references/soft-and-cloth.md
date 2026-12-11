# Soft bodies and cloth

Cloth = a mesh of springs (tension, compression, shear, bending) solved per step; soft body = a
mesh that keeps its volume / goal shape while wobbling. Both are modifiers whose position in the stack
matters. Items marked *(check your Blender version)*.

## Contents

- Mesh prep
- Cloth settings
- Soft body
- Common explosions and fixes
- Directing cloth

## Mesh prep
| Rule | Value |
|---|---|
| applied scale, real size | a flag 1.5 x 1 m, a cape ~1.2 m long |
| even quad grid | edge length 1-3 cm (garments), 3-6 cm (flags, tablecloths) |
| vertex count | 2k-20k per cloth object on 8 GB |
| no intersections at frame 1 | cloth starts outside every collider by >= collision distance |
| Subdivision after Cloth | sim the low cage, smooth after (stack: Cloth -> Subdivision -> Solidify) |
| Solidify after Cloth | sim single-sided, thicken after |
| Armature before Cloth | garment follows the rig, then sims |

## Cloth settings
```python
cl = o.modifiers.get("Cloth") or o.modifiers.new("Cloth", "CLOTH")
s = cl.settings; c = cl.collision_settings
s.quality = 5                       # steps per frame
s.mass = 0.3                        # kg per vertex-ish (vertex mass)
s.tension_stiffness = 15; s.compression_stiffness = 15
s.shear_stiffness = 5; s.bending_stiffness = 0.5
s.air_damping = 1.0
s.vertex_group_mass = "pin"         # pin group (weights 1 = fixed)
c.collision_quality = 2; c.distance_min = 0.015
c.use_self_collision = False; c.self_distance_min = 0.005
cl.point_cache.frame_start = shot_start - 48; cl.point_cache.frame_end = shot_end
```
| Fabric | mass | tension / compression | shear | bending | air |
|---|---|---|---|---|---|
| silk | 0.15 | 5 | 5 | 0.05 | 1 |
| cotton (default-ish) | 0.3 | 15 | 5 | 0.5 | 1 |
| denim | 1.0 | 40 | 40 | 10 | 1 |
| leather | 0.4 | 80 | 80 | 150 | 1 |
| rubber | 3 | 15 | 15 | 25 | 1 |
| flag | 0.2-0.3 | 15 | 5 | 0.1-0.5 | 1-2 |
(Blender's own presets are a starting point; values scale with vertex density: denser mesh = softer.)

### Quality and steps
- `quality` (steps per frame) 5 default; 10-15 for fast motion, thin colliders, stiff fabrics.
- `collision_quality` 2 default; 3-5 for characters.
- Doubling quality ~doubles bake time; raise until artifacts stop, no further.

### Pinning
- Vertex group `pin`, weight 1 = fixed to the object / armature, 0 = free; paint a gradient (1 -> 0
  over 2-4 cm) to avoid a hard crease at the pin line.
- Pin stiffness (`s.pin_stiffness`) 1 default; raise to stop pinned verts sliding.
- Hook / armature-driven pins: pin follows the deformed position from modifiers above Cloth.

### Collisions
- Colliders: `o.modifiers.new("Collision", "COLLISION")`; settings on `o.collision`:
  `thickness_outer` 0.01-0.02 m, `thickness_inner` 0.2 (stops push-through on fast moves),
  `cloth_friction` 5 (higher grips).
- Character collider = hidden low-poly proxy (1-5k faces), slightly inflated (Displace 3-5 mm), skinned
  to the same rig; not the subdivided hero mesh.
- Self-collision on for folds, layered garments, cloth falling onto itself; costs 2-5x.
- `distance_min` (cloth to collider) 0.01-0.02 m; `self_distance_min` 0.003-0.01.

### Pressure, shrink, sewing
- Pressure (`s.use_pressure`, `s.uniform_pressure_force` 1-10): balloons, pillows, inflatables; closed
  mesh needed.
- Shrinking (`s.shrink_min`): tighten a garment to the body during pre-roll.
- Sewing springs (`s.use_sewing_springs`, loose edges between panels): pull flat pattern pieces around a
  body; shrink to zero over pre-roll. Needs high quality (10+).
- Internal springs (`s.use_internal_springs`): cloth that holds volume (soft plush) *(check your Blender
  version)*.

## Soft body
| Setting | Meaning | Start |
|---|---|---|
| goal (use_goal) | pull back to the original / animated shape | on; strength 0.5-0.9 for jiggle |
| goal stiffness / damping | how fast / how bouncy | 0.5 / 0.5 |
| goal vertex group | where it jiggles (0) vs holds (1) | paint: belly 0.3, bones 1 |
| edges pull / push / bending | stiffness of edge springs | 0.5 / 0.5 / 0.1-1 |
| self collision, collision | ball size | off unless needed |
| solver min / max steps | accuracy | 10 / 300 |
- Use: jiggle (bellies, cheeks, antennae, jelly), squash on impact. For stylised squash-and-stretch,
  keyframed shape keys / lattice usually read better and hit beats (character-animation).
- Alternatives: GN simulation zone jiggle (geometry-nodes.md), Bone "Wiggle" add-ons (install = ask).

## Common explosions and fixes
| Symptom | Cause | Fix (in order) |
|---|---|---|
| spikes / verts shoot off at frame 1 | starts intersecting collider or itself | move cloth out; pre-roll from a clean rest pose; check distance_min |
| explodes on fast motion | too few steps | quality x2, collision quality +2, `thickness_inner` up |
| jitter / crawling at rest | collision distance too small, friction low | distance 0.015-0.02, friction 5-10, raise air damping |
| passes through character | proxy too thin / dense, low collision quality | inflated proxy, quality 4-5, thickness_outer 0.02 |
| rubbery, stretches like gum | tension too low, too few steps for density | tension up, quality up, check mass |
| stiff like cardboard | bending too high for density | bending down 10x, check scale applied |
| pinned edge creases hard | binary pin weights | gradient pin |
| cloth on character lags whole body | object-level motion with world space sim | parent / armature before cloth; pre-roll from T-pose to first pose over 24-48 frames |
| sim differs per render chunk | not baked | bake to disk (caching-and-render.md) |
| bake slow / RAM high | 50k verts, self-collision, quality 15 | decimate cage, self-collision only where needed, quality 8-10 |

## Directing cloth
- Wind / turbulence force fields (particles-and-hair.md) for flags, capes; key strength on beats.
- Cape in a toon film: sim, bake, then step on twos (stylised-fx.md) or convert to shape-key / mesh
  cache and edit poses that don't read.
- Character pre-roll: start the action at frame `shot_start - 48` in the rest pose, blend to the first
  pose by `shot_start - 12`, so cloth is settled when the shot begins.
