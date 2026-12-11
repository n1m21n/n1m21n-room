# Rigid bodies: world, objects, constraints, breakage

Rigid body = an object that moves as one solid (no deformation). Blender uses Bullet. Concepts carry
to any DCC (Houdini RBD, Maya Bullet, Unreal Chaos). Items marked *(check your Blender version)*.

## Contents

- World
- Objects
- Collision shapes
- Constraints
- Breakage and fracture
- Directing the sim to the beat
- Baking
- Checks

## World
| Setting | bpy | Default -> recommended |
|---|---|---|
| world exists | `bpy.ops.rigidbody.world_add()`; `scene.rigidbody_world` | one per scene |
| gravity | `scene.gravity` | (0, 0, -9.81) m/s^2; stylised floaty: -5 to -7; heavier "punchy" feel: -15 to -20 |
| substeps per frame | `rbw.substeps_per_frame` | 10 -> 20-40 for stacks, small / fast objects |
| solver iterations | `rbw.solver_iterations` | 10 -> 20-50 for constraints / tall stacks |
| time scale | `rbw.time_scale` | 1.0; 0.25-0.5 for slow motion without changing gravity feel |
| cache range | `rbw.point_cache.frame_start / frame_end` | shot range + pre-roll |
| collection | `rbw.collection` | all rigid bodies live here (auto) |
```python
sc = bpy.context.scene
if sc.rigidbody_world is None: bpy.ops.rigidbody.world_add()
rbw = sc.rigidbody_world
rbw.substeps_per_frame = 20; rbw.solver_iterations = 20
rbw.point_cache.frame_start = shot_start - 10; rbw.point_cache.frame_end = shot_end
```
Property names (`substeps_per_frame` was `steps_per_second` before 2.91) *(check your Blender version)*.

## Objects
```python
def make_rigid(o, kind="ACTIVE", mass=1.0, shape="CONVEX_HULL", friction=0.5, bounce=0.1):
    activate(o)                                   # anim-3d setup.md helper; scale must be applied
    if o.rigid_body is None: bpy.ops.rigidbody.object_add(type=kind)
    rb = o.rigid_body
    rb.type = kind; rb.mass = mass; rb.collision_shape = shape     # read enum_ids(rb, "collision_shape")
    rb.friction = friction; rb.restitution = bounce
    rb.use_margin = True; rb.collision_margin = 0.001
    return rb
```
| Property | Meaning | Values |
|---|---|---|
| type ACTIVE | simulated | falling, colliding props |
| type PASSIVE | static collider | floor, walls; can be animated |
| animated (`kinematic`) | active object follows its keyframes until you turn it off | hand pushes a box, then lets go: key `kinematic` False on the release frame |
| enabled (`enabled`) | participates in sim | key False -> True to "wake" an object at a beat |
| mass | kg | ratio matters: keep touching objects within 10:1; wood cube 10 cm ~0.6 kg, brick ~2.5 kg, human ~70 |
| friction | 0-1 | ice 0.05, wood 0.4-0.6, rubber 0.8-1 |
| restitution (bounce) | 0-1 | clay 0, wood 0.2-0.3, rubber ball 0.7-0.9; effective bounce = product of both objects |
| linear / angular damping | 0-1 | 0.04 / 0.1 default; raise to calm jitter (0.2-0.5) |
| deactivation / start deactivated | sleeps until hit | big piles stay still until impact |

## Collision shapes
| Shape | Cost | Use |
|---|---|---|
| Box / Sphere / Capsule / Cylinder / Cone | lowest | anything that roughly fits; most props |
| Convex Hull | low | rocks, bottles, debris chunks (fracture pieces) |
| Mesh | high, unstable for active | passive concave colliders (bowl, room); avoid for active |
| Compound parent | medium | concave active objects: parent several convex children, parent shape Compound |
- Margin: 0.04 m default can leave visible gaps on small objects: 0.001-0.005 for small, keep margin on.
- Thin passive floors: give them thickness (Solidify 0.05-0.2 m, applied) or use a box.
- Origin at centre of mass (`origin_set(type="ORIGIN_CENTER_OF_MASS")`) or objects rotate oddly.

## Constraints
| Type | Use | Key settings |
|---|---|---|
| Fixed | glue pieces (breakable walls) | breakable, breaking threshold |
| Point | ball joint | chains, pendulum |
| Hinge | doors, lids | limits angle min / max |
| Slider / Piston | drawers, pistons | linear limits |
| Generic / Generic Spring | ragdoll-ish limits, springy props | limits per axis, spring stiffness / damping |
| Motor | spinning wheels, fans | target velocity, max impulse |
```python
def connect(a, b, kind="FIXED", breakable=True, threshold=10.0):
    e = bpy.data.objects.new(f"RBC_{a.name}_{b.name}", None)
    bpy.context.scene.collection.objects.link(e); e.location = (a.location + b.location) / 2
    activate(e); bpy.ops.rigidbody.constraint_add()
    c = e.rigid_body_constraint; c.type = kind; c.object1 = a; c.object2 = b
    c.use_breaking = breakable; c.breaking_threshold = threshold
    return c
```
Many pieces: `bpy.ops.rigidbody.connect(con_type="FIXED", connection_pattern="SELECTED_TO_ACTIVE")` with
selection set (read enums) *(check your Blender version)*.
- Breaking threshold is an impulse: start at mass x 10, halve until it breaks on the hit and not before.

## Breakage and fracture
| Method | How | Notes |
|---|---|---|
| Cell Fracture add-on | Voronoi pieces from points (own verts, particles, grease pencil) | shipped as an extension since 4.2: enabling may need a download, ask the owner *(check your Blender version)* |
| pre-split by hand / script | bisect mesh with planes (bmesh `bisect_plane` + fill) | deterministic, scriptable, low piece count |
| GN Voronoi-ish | instances of convex chunks masked by distance | stylised destruction, no real collisions |
| keyframed fake | pieces animated by hand / noise | toon and beat-locked shots |
- Piece count: 20-80 for a wall on screen, 200 max on 8 GB with substeps 20.
- Two-stage: pieces start as passive / deactivated / glued (Fixed, breakable), impact object wakes them.
- Add inner material (material offset on new faces) for the broken surface colour.
- Debris secondary: small particles at impact frame (particles-and-hair.md).

## Directing the sim to the beat
- Animated passive pusher (invisible) to start the motion on the beat frame.
- Key `enabled` / `kinematic` at the beat; pre-roll before keeps pieces settled.
- Time scale curve: slow-mo at impact (0.3) then 1.0; bake, then check the impact lands on the hit frame
  (film-direction B(bar, beat)).
- Need exact landing? Bake, then convert to keyframes (`bpy.ops.rigidbody.bake_to_keyframes`), tweak keys.

## Baking
```python
ov = {"scene": sc, "point_cache": rbw.point_cache}
with bpy.context.temp_override(**ov):
    bpy.ops.ptcache.bake(bake=True)                  # or bpy.ops.ptcache.bake_all(bake=True)
```
- Rigid body cache is stored in the .blend (memory), not on disk by default: save the .blend after
  baking; render chunks load the same .blend (caching-and-render.md).
- Changing any setting invalidates the bake; re-bake from scratch (`free_bake`).

## Checks
| Test | Pass |
|---|---|
| drop test: 1 m fall | ~0.45 s (11 frames at 24 fps) with g = 9.81 |
| rest test: stack sits 100 frames | no drift, no jitter > 1 mm |
| contact still | no visible gap (margin) or penetration |
| beat check | impact frame == planned hit frame |
