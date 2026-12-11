---
name: anim-3d
description: "Engine for 3D animation in Blender driven from code, live through the Blender MCP tools or headless with blender -b and bpy. Covers version-first setup (inspect before writing, nodes by type not name, enums read not hardcoded), toon / NPR looks (Shader to RGB cel bands, Freestyle, Grease Pencil Line Art, inverted-hull outlines), cameras and three-point lighting, keyframing through bpy (f-curves, slotted actions, NLA, drivers, shape keys), rigging (armatures, IK/FK, Rigify, weights, face rigs) and rendering (Eevee vs Cycles, CLI frame chunks, ffmpeg mux). Use when asked to \"do it in Blender\", \"make it 3D\", \"toon shade\", \"rig this\", \"render headless\", or when a Blender script fails on a node name, an enum, a mode or context error, renders wrong colours, or a rig flips. Modelling lives in model-3d, physics in sim-3d."
---

# anim-3d: Blender from code

Part of the film library; hub = film-studio (owner rules: stills first, max 3 workers on 8 GB - for Blender
that means ONE render instance, no master without the owner's go). This skill is HOW to drive Blender.
What to build comes from design skills; shot intent from camera-language.

## Core rules
1. **Version first.** `get_addon_status()` -> `blender_version`, or `bpy.app.version` headless. Many APIs
   below moved between 4.x and 5.x; every item marked *check in your version* must be verified against the
   running Blender (`search_api_docs` / `bpy_api_lookup` / `dir()` / `bl_rna`) before relying on it.
2. **Inspect before writing.** `get_scene_info()` and `get_object_info(name)`; respect existing names and
   collections; never delete or overwrite user objects without asking.
3. **Look up by type, never by display name.** Nodes: `next(n for n in nt.nodes if n.type ==
   "BSDF_PRINCIPLED")`; sockets by identifier or index checked once. Display names are localized.
4. **Read enums, never hardcode.** `[i.identifier for i in X.bl_rna.properties["prop"].enum_items]`.
   `scene.render.engine` is dynamic: read the current value, assign in `try/except TypeError` (the error
   lists accepted ids).
5. **Render colour lives in nodes.** With `use_nodes`, set Base Color on the shader input;
   `material.diffuse_color` is viewport display only.
6. **Set context explicitly.** Mode, active object and selection before each operator; operators change
   them as side effects. Prefer the data API (`bpy.data`) when an operator needs a UI context.
7. **Update the depsgraph** (`bpy.context.view_layer.update()`) before reading `matrix_world`, evaluated
   meshes or constraint results. Edit-mode geometry through `bmesh`, then `bmesh.update_edit_mesh`.
8. **Verify visually after every change.** `get_viewport_screenshot()` + `get_scene_info()`; for looks,
   a camera render still at 50% size, not the viewport.
9. **Scripts are the source of truth.** Build scenes from a `build_scene.py` (idempotent: create-or-get by
   name) checked into the project; the .blend is an output. Re-running the script must not duplicate.
10. **Render image sequences, never a movie file from Blender.** PNG / EXR frames in chunks, resumable;
    ffmpeg muxes once (compositing for encode settings).
11. **Time in seconds, keys in frames.** `frame = round(t * fps) + frame_start`; music bars converted in
    Python, so the edit stays a table (film-studio).
12. **One rig, one ROM test.** Every armature gets a range-of-motion action rendered as a contact sheet
    before shots use it.

## Adapt to the project
| Setting | Default | Change when |
|---|---|---|
| Blender | installed version (here 5.1.0 at /Applications/Blender.app) | project pins a version |
| engine | Eevee for toon / NPR and previews | glass, GI-heavy realism: Cycles |
| fps | 24 | motion graphics 30 / 60 |
| resolution | 1920 x 1080 stills at 50% for review | delivery spec |
| colour | view transform "Standard" for toon / flat palettes; AgX (or Filmic in older) for realism | match a reference grade; *check names in your version* |
| outlines | Line Art (Grease Pencil) or Freestyle | inverted hull for real-time / cheap |
| units | metric, 1 unit = 1 m | imported assets in cm: apply scale |
| samples | Eevee 32-64; Cycles 64-256 + denoise | noise in stills |
| workers | 1 Blender render at a time on 8 GB | more RAM |

## Workflow
1. Check version + scene (setup.md). Write `build_scene.py`: units, fps, frame range, collections.
2. Block: proxies for characters, set boxes, camera per shot (camera-and-lighting.md); viewport screenshots.
3. Look: toon materials + outline method on one test object; render 3 A/B stills (toon-npr.md).
4. Rig and ROM test (rigging-3d.md); animate keys from data (animation.md).
5. Stills per shot at key frames -> owner -> section render as frames -> mux (render.md).

## Common mistakes
| Symptom | Root cause | Fix | Caught by |
|---|---|---|---|
| `KeyError` / None on a node | lookup by display name | by `n.type` | first script run |
| `TypeError: enum "X" not found` | hardcoded enum from another version | read `enum_items`; try/except for engine | first run |
| colour right in viewport, wrong in render | set `diffuse_color` | set the shader node input | render still |
| operator "context is incorrect" / does nothing | wrong mode / no active object | set mode, active, selection first | script log |
| `matrix_world` stale | depsgraph not updated | `view_layer.update()` | printed values |
| script duplicates objects on re-run | create without get | create-or-get by name | get_scene_info count |
| toon bands missing in Cycles | Shader to RGB is Eevee only | Eevee, or fake bands with Light Path tricks | A/B still |
| outlines vanish or double | Line Art source / layer setup, or Freestyle + Line Art both on | one outline method; check collection source | toon still |
| knee / elbow flips mid-shot | IK without pole, or pole crosses the chain plane | pole target + pole angle; ROM test | ROM sheet |
| mesh tears when bending | bad auto-weights / unapplied scale | apply scale, fix weights, smooth | ROM sheet |
| keys not playing after script | action not assigned to a slot (4.4+) | assign action + slot | timeline scrub still |
| render crashes / swaps on 8 GB | parallel Blender instances, huge textures | one instance, chunks, smaller textures | Activity Monitor |
| colours washed out vs palette | AgX / Filmic transform on a flat palette | "Standard" view transform | palette swatch still |

## Related skills

Pairs with film-studio (hub), model-3d (modelling, topology, PBR, textures), sim-3d (physics, particles), camera-language, colour-and-light, character-design, character-animation, compositing, anim-25d.

## References
- references/setup.md: version check, MCP order, inspection, lookups by type, enums, context, depsgraph, bmesh, headless scripts.
- references/toon-npr.md: Shader to RGB + Color Ramp, cel bands, rim, Freestyle, Grease Pencil Line Art, inverted hull, flat colour management.
- references/camera-and-lighting.md: focal length per shot size, sensor, DOF, track-to, camera rigs, three-point light, toon light.
- references/animation.md: keyframes via bpy, f-curves and interpolation, slotted actions, NLA, drivers, shape keys, timing from music.
- references/rigging-3d.md: armatures, naming / symmetry, IK/FK + poles, Rigify, weights, face rigs, drivers, custom shapes, ROM test.
- references/render.md: Eevee vs Cycles, CLI flags, frame chunks, image sequences, ffmpeg mux, memory on 8 GB.
- references/mistakes.md: the full failure table with checks.
- Other 3D skills: model-3d (meshes, topology, sculpt, UVs, PBR materials, texture maps), sim-3d (physics, cloth, fluids, particles, geometry nodes).

## Case studies (examples)
- None in this library yet (ek-pinjare-mai is 2D). When a 3D project lands, add: version, engine, look
  recipe, render s/frame at delivery size, owner notes.
