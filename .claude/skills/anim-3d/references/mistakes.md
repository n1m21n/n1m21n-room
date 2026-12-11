# anim-3d mistakes and the checks that catch them

## Script / API
| Symptom | Root cause | Fix | Check |
|---|---|---|---|
| `KeyError: 'Principled BSDF'` | node looked up by display name (localized) | `n.type == "BSDF_PRINCIPLED"` | first run on any machine |
| `TypeError: enum "X" not found in (...)` | enum id from another version | read `enum_items`; the error lists valid ids | first run |
| engine assignment fails | dynamic engine enum (add-on engines, Eevee rename) | read current value, try/except, print error | build script log |
| `AttributeError` on an API that worked before | API moved (actions, GP v3, compositor, Eevee settings) | `bpy.app.version` branch + `hasattr` probe; search_api_docs | version guard at script top |
| `RuntimeError: context is incorrect` | operator needs a mode / area / active object | `activate()`, `temp_override`, or data API | script log |
| operator silently does nothing | wrong mode or nothing selected | set mode + active + selection | print counts after |
| objects duplicate on re-run (`Cube.001`) | create without get | create-or-get; use returned `.name` | get_scene_info count |
| world position wrong / stale | depsgraph not updated; read `location` not `matrix_world` | `view_layer.update()`; `matrix_world.translation` | printed values |
| edit-mode changes lost | mesh data API used in edit mode / no flush | bmesh + `update_edit_mesh`, or switch to object mode | viewport screenshot |
| headless run "succeeds" with errors | script exceptions do not set exit code | `--python-exit-code 1`, check frames exist | driver checks exit + frame count |

## Look
| Symptom | Root cause | Fix | Check |
|---|---|---|---|
| render colour differs from viewport | `diffuse_color` (viewport only) set | set the shader node input | render still |
| palette washed out / desaturated | AgX / Filmic view transform | Standard; hex -> linear conversion | swatch still vs palette PNG |
| cel bands missing | Cycles (no Shader to RGB) | Eevee | A/B still |
| bands crawl on curved surfaces | low-poly normals / shading smooth missing | shade smooth + more segments; weighted normals | close still |
| shadow acne / stripes in toon shadow | shadow bias / resolution | raise light shadow softness/bias; *check names per version* | close still |
| outlines doubled | Freestyle and Line Art both on | one method | toon still |
| Line Art lines missing on some objects | object outside the source collection, or excluded | check source / collection usage flags | toon still |
| inverted hull outline flickers | backface culling off on the outline material | `use_backface_culling = True` | viewport + render |

## Camera and light
| Symptom | Root cause | Fix | Check |
|---|---|---|---|
| framing differs between viewport and render | sensor fit AUTO with a non-16:9 preview | `sensor_fit = "HORIZONTAL"`, sensor 36 | camera sheet |
| faces distorted in close-ups | wide lens close to the subject | 65-85 mm, step back | camera sheet |
| camera roll flips at top-down | track-to up axis parallel to view | up axis change or small offset | top-down still |
| lighting "flat" | key and fill equal | 2:1 to 4:1 key:fill; warm/cool split | grey-override still |
| near objects clipped | clip_start too big | 0.01-0.05 for close inserts | insert still |

## Animation and rig
| Symptom | Root cause | Fix | Check |
|---|---|---|---|
| keys inserted but nothing plays | action without a slot (4.4+), or NLA track muted | assign action + slot; check NLA | scrub stills |
| hold drifts between equal keys | Bezier handles overshoot | `AUTO_CLAMPED` / `CONSTANT` | graph print min/max |
| motion too smooth for the style | characters on ones | Stepped modifier step 2 on character curves only | contact strip |
| knee / elbow flips | IK without pole, pole on the chain line, straight rest pose | pole target + angle; rest bend | ROM sheet |
| limb twists when pole added | wrong pole_angle | try -90/90/0/180 | ROM sheet rest frame |
| auto weights fail / tear | unapplied scale, non-manifold mesh, interior faces | apply scale, clean mesh, envelope + paint | ROM sheet |
| controls deform the mesh | non-DEF bones weighted | `use_deform = False` before binding | ROM sheet |
| wrist candy-wrapper | single twist bone, linear skinning | twist bones / preserve volume | ROM sheet |
| Rigify regenerate erases custom work | edits made on the generated rig | edits in metarig or post-generate script | diff after regenerate |

## Render
| Symptom | Root cause | Fix | Check |
|---|---|---|---|
| `-a` ignores `-o` / format | flag order: render flags processed first | `-o`, `-F`, `-E` before `-f`/`-a` | output dir listing |
| re-run renders everything again | `use_overwrite` on | off + placeholders | frame count before/after |
| missing frames after a crash | 0-byte placeholders | delete 0-byte files, re-run | `find -size 0` |
| Mac swaps / freezes | two Blenders or 4K textures | one instance; Simplify; 2K textures | Activity Monitor |
| old picture in a new film | frames from an older .blend reused | per-shot frame dirs keyed by hash; re-render shot | manifest |
