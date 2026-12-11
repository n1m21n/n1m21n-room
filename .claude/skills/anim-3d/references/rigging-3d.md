# Rigging in Blender (armatures, IK/FK, Rigify, weights, faces)

Rig what the design needs and no more; every rig ends with a ROM test sheet. Bone collections replaced
armature layers in 4.0; Rigify ships with Blender but its packaging (core add-on vs extension) changed
around 4.2 *(check in your version)*.

## Contents

- Armature from code
- Naming and symmetry
- Bone collections (4.0+)
- IK with a pole target
- IK/FK switch
- Rigify
- Weights
- Face rigs
- Drivers and custom shapes
- ROM test (range of motion)

## Armature from code
```python
arm = bpy.data.armatures.get("RIG_man") or bpy.data.armatures.new("RIG_man")
rig = get_obj("RIG_man", arm, get_coll("Rigs"))
activate(rig, "EDIT")
eb = arm.edit_bones
def bone(name, head, tail, parent=None, connect=False, roll=0.0, deform=True):
    b = eb.get(name) or eb.new(name)
    b.head, b.tail, b.roll = head, tail, roll
    b.parent = eb.get(parent) if parent else None
    b.use_connect = connect; b.use_deform = deform
    return b
bone("root", (0, 0, 0), (0, 0.3, 0), deform=False)
bone("hips", (0, 0, 1.0), (0, 0, 1.12), "root")
bone("spine", (0, 0, 1.12), (0, 0, 1.4), "hips", True)
bone("thigh.L", (0.1, 0, 1.0), (0.1, 0.02, 0.55), "hips")
bone("shin.L", (0.1, 0.02, 0.55), (0.1, 0, 0.1), "thigh.L", True)
bpy.ops.object.mode_set(mode="OBJECT")
```
- Edit bones exist only in edit mode; pose bones (`rig.pose.bones`) for constraints / animation.
- Leave a slight bend at knees and elbows in the rest pose (knee 0.02 m forward), so IK knows the bend side.
- Roll: recalculate consistently (`bpy.ops.armature.calculate_roll(type="GLOBAL_POS_Z")` in edit mode,
  read enum) so mirrored bones rotate the same way.

## Naming and symmetry
| Rule | Why |
|---|---|
| suffix `.L` / `.R` (or `_L` / `_R`, `Left` / `Right`) | mirror tools, X-mirror editing, pose copy/paste flipped |
| prefixes by role: `DEF-` deform, `MCH-` mechanism, `CTRL-` / no prefix for controls, `ORG-` original | Rigify convention, keeps weights to DEF only |
| build the left side, then `bpy.ops.armature.symmetrize()` in edit mode | identical rolls and positions on both sides |
| `arm.use_mirror_x = True` while editing | live mirroring |
| one `root` at the origin, non-deforming | move / scale the whole character |

## Bone collections (4.0+)
```python
c = arm.collections.get("FK") or arm.collections.new("FK")
c.assign(arm.bones["forearm.L"])          # check in your version (assign on bone or collection)
c.is_visible = True
```

## IK with a pole target
```python
pb = rig.pose.bones["shin.L"]
ik = pb.constraints.get("IK") or pb.constraints.new("IK")
ik.target = rig; ik.subtarget = "CTRL-foot.L"
ik.pole_target = rig; ik.pole_subtarget = "CTRL-knee.L"
ik.pole_angle = -1.5708                    # usually -90 deg; tune until the knee points at the pole
ik.chain_count = 2
```
| Issue | Fix |
|---|---|
| knee flips when the foot passes under the hip | pole target placed forward of the knee at ~0.5 m, parented to the foot or root; never on the chain line |
| limb twists 90 deg on adding the pole | wrong `pole_angle`: try -90, 90, 0, 180; pick the one with no rest-pose change |
| straight limb jitters | rest-pose bend; IK `use_stretch` off unless stretchy is designed |
| foot slides on the floor | foot IK control in world (parented to root), not to the hips |
| limit bend | `ik_min_x` / `ik_max_x` with `use_ik_limit_x` on the pose bone; or LIMIT_ROTATION constraint |

## IK/FK switch
- Three chains: DEF (deforms), FK controls, IK (MCH + controls). DEF bones `COPY_TRANSFORMS` from FK and
  from IK; the IK constraint's `influence` is driven by a custom property `ik_fk` on a control (0 = FK,
  1 = IK) (driver setup: animation.md).
- Snap before switching: copy IK world matrices to FK (or the reverse) on the switch frame, key both, so
  the pose does not pop. Rigify provides snap operators for its own rigs.

## Rigify
```python
import addon_utils
addon_utils.enable("rigify", default_set=True)          # module name / extension id: check in your version
bpy.ops.object.armature_human_metarig_add()            # metarig: fit bones to the mesh in edit mode
# ... fit, then with the metarig active:
bpy.ops.pose.rigify_generate()                          # creates "rig"; re-run after metarig edits
```
- Fit the metarig in edit mode (scale to the mesh first, apply scale), keep `.L` bones aligned and
  symmetrize. Face: the human metarig includes a face; delete face bones if the face is shape-key driven.
- Generated rig: DEF bones carry weights; animate the coloured controls only; IK/FK sliders live in the
  N-panel (`rig` properties).
- Regenerate overwrites the rig; keep custom additions in the metarig or a post-generate script.
- Toon characters with simple shapes often rig faster by hand (this file's armature + IK) than with Rigify.

## Weights
```python
# parent with automatic weights (needs mode + selection exactly so)
activate(mesh); rig.select_set(True); bpy.context.view_layer.objects.active = rig
bpy.ops.object.parent_set(type="ARMATURE_AUTO")
```
| Pitfall | Fix |
|---|---|
| "Bone Heat Weighting: failed to find solution" | apply scale on mesh and rig; merge by distance; remove interior faces; make mesh manifold; or use `ARMATURE_ENVELOPE` then paint |
| non-deform bones (controls) get weights | `use_deform = False` on every non-DEF bone before parenting |
| unapplied object scale | `bpy.ops.object.transform_apply(scale=True)` before binding |
| candy-wrapper twist at wrists / forearms | twist bones (2-3 segments), or Preserve Volume on the Armature modifier (dual quaternion) |
| elbows collapse | corrective shape key driven by elbow rotation, or extra helper bone |
| separate parts (eyes, teeth, props) | rigid parenting to one bone (`parent_type = "BONE"`) or weight 1.0 to one group |
| weights spill across the legs | paint with "Normalize" and limit total to 4 influences; `bpy.ops.object.vertex_group_limit_total` |

## Face rigs
| Approach | Use |
|---|---|
| shape keys (blink, smile, frown, A/E/O/M phonemes, brow up/down per side) + driver sliders | toon faces, stylised, best control over shapes |
| bones (jaw, eyelids, brows, lip corners) | realistic, flexible but needs good weights |
| eye look-at | eye bones with DAMPED_TRACK to one `eyes_target` control (with per-eye sub-targets) |
| 2D faces on 3D heads | Grease Pencil face layer, or texture swaps driven by an integer property (image sequence / mix by index) |
Name face parameters like the 2D face rig (anim-2d rigging-2d.md: blink, look, brow, mouth) so acting
notes transfer between engines.

## Drivers and custom shapes
- Drivers on shape keys from bone rotation (`TRANSFORMS` variable, local space) for correctives.
- Custom bone shapes: `pb.custom_shape = widget_obj` (circle / box meshes in a hidden `WGT` collection),
  `pb.custom_shape_scale_xyz` *(check in your version)*; colour via bone colour sets / palettes (4.0+).
- Lock what should not move (`pb.lock_location = (True, True, True)` on FK bones).

## ROM test (range of motion)
Write an action that swings every control through its full range in order, ~10 frames per extreme:
```python
ROM = [("upper_arm.L", "rotation_euler", 0, -1.4, 1.2), ("forearm.L", "rotation_euler", 0, 0, 2.4),
       ("thigh.L", "rotation_euler", 0, -1.6, 0.6), ("CTRL-foot.L", "location", 2, 0, 0.4), ...]
f = 1
for name, path, i, lo, hi in ROM:
    pb = rig.pose.bones[name]
    for v in (0, lo, hi, 0):
        getattr(pb, path)[i] = v; pb.keyframe_insert(path, index=i, frame=f); f += 10
```
Render every 5th frame from front, 3/4 and side cameras into a contact sheet (PIL grid). Look for:
mesh tearing, collapsing joints, knee/elbow flips, intersecting parts, controls that move the wrong
mesh area. Re-run after every weight or rig change.
