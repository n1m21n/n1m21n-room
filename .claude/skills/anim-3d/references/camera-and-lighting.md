# Camera and lighting in Blender

Shot intent (size, angle, move, why) comes from camera-language; light mood from colour-and-light.
This file is the Blender side.

## Camera basics
```python
cam_data = bpy.data.cameras.get("CAM_A1") or bpy.data.cameras.new("CAM_A1")
cam = get_obj("CAM_A1", cam_data, get_coll("Cameras"))
cam_data.lens = 35                       # focal length, mm
cam_data.sensor_width = 36; cam_data.sensor_fit = "HORIZONTAL"   # full frame, predictable FOV
cam_data.clip_start, cam_data.clip_end = 0.05, 200
bpy.context.scene.camera = cam
```
Horizontal FOV = `2*atan(sensor_width / (2*lens))`. With sensor 36 mm: 35 mm -> 54 deg, 50 -> 40, 85 -> 24.

## Focal length per shot size (36 mm sensor, human-scale subject)
| Shot | Lens | Camera distance (1.7 m person) | Note |
|---|---|---|---|
| extreme wide / establishing | 18-24 | 8-20 m | keep verticals vertical (camera level) |
| wide / full | 24-35 | 4-7 m | whole body + floor |
| medium | 35-50 | 2-3 m | waist up |
| medium close | 50-65 | 1.2-1.8 m | chest up |
| close-up | 65-85 | 0.8-1.2 m | flattering, less nose distortion |
| extreme close / insert | 85-135 | 0.3-1 m (macro feel) | DOF shallow |
| top-down observer | 35-50 | above at 1.5 x set width | orthographic option: `cam_data.type = "ORTHO"`, `ortho_scale` = width |
Wide lens close = distortion (big nose): use it only on purpose.

## Aim and rigs
| Rig | Build | Use |
|---|---|---|
| track-to | empty target + `TRACK_TO` constraint (track `TRACK_NEGATIVE_Z`, up `UP_Y`) | keep subject centred while camera moves |
| dolly | camera parented to an empty on a path (`FOLLOW_PATH` constraint, animate `offset_factor`) | smooth push / track along a curve |
| crane / boom | empty pivot (rotate = swing) -> child empty (z = boom height) -> camera | crane up, swing |
| orbit | empty at subject centre, camera child at radius, animate empty z-rotation | turnarounds, ROM orbits |
| handheld | noise F-Modifier on rotation (strength 0.2-0.5 deg, scale 20-40 frames) | subtle life; keep off for toon unless asked |
| dolly-zoom | animate `lens` and distance together: `dist = k * lens` keeps subject size | vertigo moment, once per film |
```python
tc = cam.constraints.get("Aim") or cam.constraints.new("TRACK_TO"); tc.name = "Aim"
tc.target = target_empty; tc.track_axis = "TRACK_NEGATIVE_Z"; tc.up_axis = "UP_Y"
```
- Constraint enum ids are stable but read them once (`enum_ids(tc, "track_axis")`).
- Animate the rig empties, not the camera's own transform, so moves stay separable (pan vs push).
- Camera roll (dutch): rotate the camera about its local Z after aiming (a child empty with roll).

## Depth of field
```python
cam_data.dof.use_dof = True; cam_data.dof.focus_object = subject; cam_data.dof.aperture_fstop = 2.8
```
Toon / flat styles usually avoid DOF (owner rules may ban blur: check film-studio / BRIEF). Focus pulls:
animate `focus_distance` or switch focus_object on a cut.

## Multiple cameras per shot
One camera object per shot (`CAM_<shot>`); bind cuts with timeline markers:
```python
m = sc.timeline_markers.new("A-1", frame=f0); m.camera = cam
```
Headless renders of one shot: set `sc.camera` and the frame range from the SHOTS table, not markers.

## Three-point lighting
| Light | Placement (relative to camera -> subject line) | Strength ratio | Type |
|---|---|---|---|
| key | 30-45 deg to one side, 30-45 deg up | 1.0 | Area (soft) or Sun (toon, hard) |
| fill | opposite side, lower, softer | 0.25-0.5 (2:1 to 4:1 ratio) | big Area or world colour |
| rim / back | behind subject, opposite the key, high | 0.5-1.5 | Spot or Area, narrow |
```python
def light(name, kind, loc, energy, color=(1, 1, 1), size=1.0):
    d = bpy.data.lights.get(name) or bpy.data.lights.new(name, kind)   # kinds: POINT SUN SPOT AREA
    d.energy = energy; d.color = color
    if kind == "AREA": d.size = size
    o = get_obj(name, d, get_coll("Lights")); o.location = loc
    aim(o, subject)                       # TRACK_TO constraint as for cameras
    return o
```
- Units: Sun = W/m2 irradiance (1-5 typical); Point / Spot / Area = watts (hundreds to thousands at room
  scale). Check with a still, not numbers.
- Warm key + cool fill (or the reverse for night) gives form without extra lights (colour-and-light).
- World: `bpy.data.worlds[...]` node tree Background colour / strength (by node type `BACKGROUND`), or an
  HDRI via Environment Texture for realism.

## Toon lighting
- ONE key (Sun) decides the cel shadow shape: rotate it until the shadow shape is designed (no shadow
  across the eyes, clear shadow under the chin).
- Fill comes from the shadow colour in the ramp, not from a second light (extra lights add bands).
- Rim: separate Layer Weight band in the material, or a rim light that only affects characters
  (light linking *(check in your version: 4.0+)*).
- Per-shot light tweaks are allowed (cheat like film lighting), keyed on the shot's first frame.

## Checks
- Camera sheet: start / mid / end still of each camera move at 25% size with lens and distance labelled.
- Light check: render with materials overridden to grey (`view_layer.material_override`) to judge light alone.
- Safe areas: enable title/action safe in the camera (viewport) and keep faces inside action safe.
