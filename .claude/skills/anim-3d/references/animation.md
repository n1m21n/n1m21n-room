# Animation via bpy: keys, f-curves, actions, NLA, drivers, shape keys

Acting and timing decisions come from character-animation / motion-animation. This is the mechanics.
The action data model changed in 4.4 (slotted / layered actions) and legacy accessors were removed later
*(check in your version)*; the helpers below try the new path first.

## Contents

- Time
- Inserting keys
- Getting f-curves (version-safe)
- Interpolation and easing
- Driving from a pure function (the 2D-engine way)
- NLA (reusable clips)
- Drivers
- Shape keys
- Checks

## Time
```python
FPS = 24; F0 = 1
def fr(t): return F0 + round(t * FPS)               # seconds -> frame
def B(bar, beat=1, bpm=120, t0=0.0): return t0 + ((bar - 1) * 4 + beat - 1) * 60 / bpm
```
Keep the film's SHOTS / keys as Python data (seconds or bars) and write keys from it; never hand-key in
the UI and lose the table.

## Inserting keys
```python
obj.location = (0, 0, 1); obj.keyframe_insert("location", frame=fr(1.0))
obj.rotation_euler.z = 1.57; obj.keyframe_insert("rotation_euler", index=2, frame=fr(2.0))
pb = rig.pose.bones["forearm.L"]; pb.rotation_mode = "XYZ"
pb.rotation_euler.x = 0.8; pb.keyframe_insert("rotation_euler", frame=fr(2.0))
sk = obj.data.shape_keys.key_blocks["blink"]; sk.value = 1; sk.keyframe_insert("value", frame=fr(2.1))
cam.data.keyframe_insert("lens", frame=fr(3.0))
```
- `keyframe_insert` is the safe path in every version: it creates the action, slot and f-curve.
- Pose bones default to quaternion rotation; set `rotation_mode` before keying euler, or key
  `rotation_quaternion`.
- Bulk keys (thousands): build f-curves directly and `fc.keyframe_points.add(n)` then
  `fc.keyframe_points.foreach_set("co", flat_list)`; then `fc.update()`.

## Getting f-curves (version-safe)
```python
def fcurves(id_):
    ad = id_.animation_data
    if not ad or not ad.action: return []
    act = ad.action
    slot = getattr(ad, "action_slot", None)
    if slot is not None:                              # 4.4+: layered action, channelbag per slot
        from bpy_extras import anim_utils
        cb = anim_utils.action_get_channelbag_for_slot(act, slot)   # check in your version
        return list(cb.fcurves) if cb else []
    return list(act.fcurves)                          # legacy (< 4.4)
def fcurve(id_, path, index=0):
    return next((f for f in fcurves(id_) if f.data_path == path and f.array_index == index), None)
```
Assigning an existing action to another object (4.4+): set `ad.action = act` and then the slot
(`ad.action_slot = act.slots[0]` or a matching one); without a slot nothing plays *(check in your version)*.

## Interpolation and easing
```python
for f in fcurves(obj):
    for k in f.keyframe_points:
        k.interpolation = "BEZIER"                     # CONSTANT, LINEAR, BEZIER, SINE, QUAD, CUBIC, EXPO, BACK, ELASTIC, BOUNCE ...
        k.easing = "EASE_IN_OUT"                       # AUTO, EASE_IN, EASE_OUT, EASE_IN_OUT
        k.handle_left_type = k.handle_right_type = "AUTO_CLAMPED"   # no overshoot on holds
```
| Need | Setting |
|---|---|
| hold (no drift between equal keys) | `AUTO_CLAMPED` handles or `CONSTANT` |
| hand-drawn on twos | Stepped F-Modifier `frame_step=2` on character curves only |
| snap / hit on the beat | `EXPO` or `BACK` ease-out landing on the beat frame |
| cyclic idle (breath, bob) | `f.modifiers.new("CYCLES")` + matching first / last keys |
| noise (handheld, flicker) | `f.modifiers.new("NOISE")`, set `strength`, `scale`, `phase` |
| custom curve | set handles: `k.handle_right = (frame, value)` with `FREE` type |
Read valid enums with `enum_ids(k, "interpolation")` once; lists grow between versions.

## Driving from a pure function (the 2D-engine way)
For procedural acting, compute values in Python per frame and bake keys, so the .blend stays editable:
```python
for f in range(sc.frame_start, sc.frame_end + 1, 2):  # on twos
    st = state((f - F0) / FPS)                         # the same state(t) idea as anim-2d
    pb.rotation_euler.x = st["arm"]; pb.keyframe_insert("rotation_euler", index=0, frame=f)
```
Avoid frame-change handlers for renders: they run per frame, break in some headless setups and are hard
to debug; bake instead.

## NLA (reusable clips)
```python
tr = obj.animation_data.nla_tracks.new(); tr.name = "walk"
strip = tr.strips.new("walk", start=fr(2.0), action=walk_action)
strip.repeat = 4; strip.blend_type = "REPLACE"; strip.extrapolation = "NOTHING"
strip.blend_in = strip.blend_out = 3
obj.animation_data.action = None                      # let the NLA play
```
- One action per reusable motion (walk cycle, blink, nod); place strips per shot.
- Slots matter for actions shared across objects in 4.4+ (`strip.action_slot`) *(check in your version)*.
- Push down from the UI equivalent: create strip from the current action, then clear `ad.action`.

## Drivers
```python
fc = obj.driver_add("location", 2)                    # returns the driver f-curve
d = fc.driver; d.type = "SCRIPTED"
v = d.variables.new(); v.name = "a"; v.type = "SINGLE_PROP"
v.targets[0].id = ctrl; v.targets[0].data_path = '["open"]'   # custom property on a control
d.expression = "a * 0.2"
```
- Custom properties on a control empty / bone (`ctrl["open"] = 0.0`) are the animator's sliders; drive
  shape keys, bone rotations, material values from them.
- `TRANSFORMS` variable type reads a bone/object channel without Python (`v.targets[0].transform_type =
  "ROT_X"`, `transform_space = "LOCAL_SPACE"`).
- Scripted expressions with Python functions need "Auto Run Python Scripts" enabled: keep expressions
  simple (they run in the fast path).

## Shape keys
```python
if not obj.data.shape_keys: obj.shape_key_add(name="Basis")
k = obj.data.shape_keys.key_blocks.get("smile") or obj.shape_key_add(name="smile", from_mix=False)
for i, v in enumerate(k.data): v.co = base_co[i] + delta[i]
k.slider_min, k.slider_max = 0, 1
```
- Use for faces (blink, phonemes, brows), corrective shapes (elbow bulge) driven by bone rotation.
- Shape keys apply before modifiers (armature) in the stack: sculpt them on the rest pose.

## Checks
- Scrub test: render frames at every key and the midpoints between (key sheet), 25% size.
- Graph sanity: print per curve `min, max` and count keys; flag unexpected overshoot past limits.
- Re-run the key script twice: the result must be identical (clear the action or the keys first).
