# The camera per medium

Same grammar, different machinery. Pick the medium in `film-studio`; engine code lives in `anim-2d`,
`anim-25d`, `anim-3d`. This file is how each one fakes or makes a camera.

## Contents

- 1. 2D camera: a transform of a flat plate
- 2. 2.5D projected camera
- 3. Blender 3D camera
- 4. Motion-design cameras
- 5. Checks per medium

## 1. 2D camera: a transform of a flat plate

A 2D camera is an affine transform applied to every canvas (all plates) before drawing the world:

```python
# world -> screen, order matters (read bottom-up as applied to points)
cv.translate(w / 2, h / 2)          # 3. put the camera centre at screen centre
cv.rotate(rot_deg)                  # 2. roll (dutch) about the screen centre
cv.scale(s, s)                      # 1b. zoom (s = resolution_k * zoom)
cv.translate(-cx, -cy)              # 1a. world point (cx, cy) becomes the origin
```

| Parameter | Camera meaning | Notes |
|---|---|---|
| `centre` (cx, cy) | where the camera looks (pan/truck/pedestal all become centre moves) | world units, not screen px |
| `zoom` | zoom / push (no parallax on a single plate) | interpolate geometrically |
| `rot` | dutch roll in degrees | 0 or 8 deg+ |
| `resolution_k` | `w / design_width` | keeps the framing identical at 1080p and 1440p |

Rules:
- Design in one world space (e.g. 1920-wide design units) and scale by `w / 1920`; never hand-tune per resolution.
- Map any world point to screen with the same transform (needed for masks, text anchors, focus points).
- Single-plate zoom = optical zoom (flat). A "push" with depth needs multiplane parallax or per-layer scale.
- Pans of a flat plate show no parallax: fine for paintings and graphic styles, cheap-looking for rooms.
- Camera on ones (every frame), characters on twos: compute camera from `t`, pose from `stepped(t)`.

### Multiplane parallax

Each layer i has a depth d_i (camera distance). A camera translate T moves layer i on screen by `T * d_ref / d_i`;
a dolly forward by D scales layer i by `(d_i) / (d_i - D)`.

| Layer | Parallax factor (subject plane = 1.0) | Typical content |
|---|---|---|
| Sky / far bg | 0.05-0.2 | sky, stars, distant hills |
| Bg | 0.3-0.5 | walls far away, city |
| Mg back | 0.7-0.9 | furniture behind the subject |
| Subject | 1.0 | characters, product |
| Fg | 1.3-2.0 | plants, frame-edge props, OTS shoulders |
| Near fg wipe | 2.5-4.0 | objects that cross the lens during a track |

- More spread between factors = "wider lens"; less spread = "long lens".
- Fg layers at 1.5x+ move fast: keep them simple, dark, and off the focal point.
- Scale layers so their content is the right size at its depth: size_on_screen proportional to 1/d_i.

### Fake dolly zoom in 2D

Zoom the whole world by z(t) and scale the subject about its own pivot by `k = z0 / z` so its screen size stays
constant while the background grows or shrinks:

```python
z = z0 * (z1 / z0) ** ease_io(u)        # e.g. 4.2 -> 1.6: background pulls away
man_k = z0 / z                          # subject scaled up by the same ratio, about its pivot
# draw world with zoom z; draw the subject inside save/translate(pivot)/scale(man_k)/translate(-pivot)/restore
```

- Pivot = the subject's anchor point in world space under the camera centre (face or feet), so it does not slide.
- Good ratio range: z1/z0 between 0.33 and 3. Beyond that the subject's line weight visibly changes
  (scale line widths by 1/k if the style needs constant ink).
- With multiplane, a truer version: dolly the camera (per-layer scale by depth) and zoom the subject plane back.

### Exponential zoom through frames (portals, Droste)

- Zoom through nested frames with `z = Z ** tau`, tau 0..1 per level, Z = frame-size ratio between levels.
  Equal tau steps = equal perceived speed.
- For a seamless loop, at tau = 1 the inner frame must fill the screen and show exactly the tau = 0 frame
  (same pose, same clock-driven details frozen or periodic).

## 2. 2.5D projected camera

3D joints and world positions are projected to 2D, then drawn as 2D silhouettes.

| Item | Rule |
|---|---|
| Camera | `Camera(pos, target, fov_vertical_deg, roll)`, world units metres, y up |
| FOV | 40-55 deg masters, 25-35 deg face CUs, 58-75 deg wide/low |
| Look-at | handle forward parallel to up (top-down) with a fallback up vector |
| Near plane | 0.1-0.3 m; cull props closer than the near plane on riding cameras |
| Drawing order | sort by camera-space depth per part, or use explicit layer hooks; re-check after every camera change |
| QC | render one pose from many angles (orbit sheet) to find angles that break the silhouette |

- Silhouette tricks (convex hulls, decals) break at grazing angles: forbid those angles in the shot list.
- Lens distortion is never automatic in a projection; add it only as a deliberate post pass.

## 3. Blender 3D camera

| Setting | Default | Notes |
|---|---|---|
| Focal length | 50 mm | 24-35 establishing, 50 general, 85-135 close / product |
| Sensor | 36 mm width, fit Auto | keep 36 mm so focal lengths match the full-frame table |
| Clip start / end | 0.1 m / 100 m | raise clip start for big scenes (z-fighting); never clip the subject |
| Shift X/Y | 0 | use shift instead of tilting to keep verticals straight (architecture, products) |
| Orthographic | off | ortho scale for isometric/motion-design looks; no perspective cues |
| DoF | off | f-stop 1.4-2.8 shallow, 4-8 moderate; focus object = the subject empty |
| Motion blur | off in Eevee by default | shutter 0.5 = 180 deg; disable for flat 2D-look styles |

- Rig: camera parented to an empty (orbit = rotate the empty), Track To / Damped Track constraint on a target
  empty, Follow Path for tracks; animate the empties, not the camera's raw rotation (no gimbal flips).
- Dolly zoom: drive focal length by distance, `f = f0 * d / d0`, via a driver.
- Keyframe interpolation: Bezier with auto-clamped handles = ease-in-out; set Linear for constant orbits.
- Handheld: Noise F-curve modifier on the empty: strength 0.01-0.03 m, scale 20-60 frames; roll 0.2-0.6 deg.
- Grease Pencil and toon shading still use this camera; line thickness may need to scale with distance.
- Check composition in camera view with the passepartout at 0.9-1.0 and safe-area overlays on
  (Camera > Viewport Display > Safe Areas).

## 4. Motion-design cameras

| Approach | When | Rules |
|---|---|---|
| No camera (layout moves) | UI, type, data-viz | elements move, frame stays; the "camera" is the grid |
| 2D group transform | explainers, product promos in 2D | as in section 1; keep text unrotated (dutch 0) |
| Orthographic 3D | isometric product/UI scenes | one angle family per film (e.g. 30 deg iso); no perspective change mid-film |
| Perspective 3D | product heroes, logo reveals | 50-85 mm, slow orbit 60-120 deg, push 1.0-1.15 |
| Zoom-through UI | "inside the app" moments | exponential zoom into a UI element, cut or match at full screen |

- Text stays in title/platform safe areas through every camera state; check the move's start, middle and end.
- Camera tilt of type and cards: 0 deg default, 6-12 deg only with a reason.
- Avoid virtual handheld on UI: it reads as a bug. Use slow drift (under 0.3% of width per second) instead.

## 5. Checks per medium

| Medium | Check |
|---|---|
| 2D | same framing at two resolutions; zoom ratios equal in equal time; subject constant during dolly zoom (< 2% drift) |
| 2.5D | orbit sheet passes for every camera; no near-plane intersections; depth order correct at every beat |
| 3D | sensor 36 mm; constraints, not raw rotation; safe areas on in camera view |
| Motion design | text safe and unrotated at start/mid/end of every camera move |
