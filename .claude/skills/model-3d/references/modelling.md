# Modelling: workflows, tools, modifier stack

General polygon-modelling craft with Blender names and bpy. Items marked *(check your Blender version)*
moved between 4.x / 5.x. Read mesh-basics.md first for transforms and normals.

## Contents

- Pick a workflow
- Key edit tools
- Modifier stack (top runs first)
- Booleans that work
- Curves
- Stylised vs realistic vs low-poly
- Blocking and scale checks

## Pick a workflow
| Workflow | Best for | Start | Watch out |
|---|---|---|---|
| box modelling | characters (stylised), furniture, organic blockouts | cube / cylinder, subdivide, extrude | keep quads; add loops only where shape changes |
| edge / poly extrusion | faces, ears, logos, precise topology | a single vert / edge, extrude along ref | density drifts: check with subdiv often |
| curve-based | pipes, cables, rails, handles, ropes, lettering, vases (spin) | Bezier / NURBS curve + bevel depth or profile | resolution (`resolution_u` 6-12); convert late |
| primitive kitbash | props, buildings, sci-fi, set dressing | library of parts, snap + array | intersecting parts fine if never deformed |
| boolean / hard surface | machines, product shots, cut panels | base mesh + cutters (Boolean mod) | clean manifold cutters; bevel + weighted normal after |
| sculpt-first | creatures, faces, rocks | sculpt, then retopo (sculpting.md) | needs retopo before rig / UV |
| procedural (geometry nodes) | repeated structures, scatter, parametric props | GN modifier (sim-3d geometry-nodes.md) | bake / apply before hand edits |

Rule of thumb: rigid, man-made = hard surface / kitbash / curves; bends or squashes = box or extrusion
with clean quads; organic detail = sculpt + retopo.

## Key edit tools
| Tool | Hotkey | bpy op | Use |
|---|---|---|---|
| extrude | E | `mesh.extrude_region_move` | grow faces / edges outward |
| inset | I | `mesh.inset(thickness, depth)` | panel, rim, start of an extrusion that keeps quads |
| bevel | Ctrl+B / Ctrl+Shift+B (verts) | `mesh.bevel(offset, segments, profile)` | round edges, catch light; 2-3 segments |
| loop cut | Ctrl+R | `mesh.loopcut_slide` (needs view3d context) | add an edge loop; prefer bmesh `subdivide_edgering` from code |
| knife | K | interactive only | custom cuts; from code use `bisect` or bmesh |
| bisect | - | `mesh.bisect(plane_co, plane_no)` | straight planar cut |
| bridge edge loops | - | `mesh.bridge_edge_loops` | connect two holes with equal vert counts |
| spin | - | `mesh.spin(steps, angle, center, axis)` | lathe: vases, bottles, wheels |
| screw | modifier | `SCREW` mod | springs, threads, spiral stairs |
| mirror | modifier | `MIRROR` mod, clipping on | symmetric objects; model one half |
| merge | M | `mesh.merge` / `remove_doubles` | close gaps, weld |
| fill / grid fill | F / - | `mesh.fill_grid` | quad-fill a hole with even vert count |
| slide / offset edge | G G | interactive | move loops along the surface |
| proportional edit | O | `proportional=True` on transforms | soft broad shape changes |
Operators needing a 3D view region (loop cut, knife) fail headless: use bmesh (mesh-basics.md) or
`context.temp_override` with a view3d area *(check your Blender version)*.

## Modifier stack (top runs first)
| Modifier | Type id | Key settings | Notes |
|---|---|---|---|
| Mirror | `MIRROR` | axis, clipping, merge 0.001 | first; centre verts on x = 0 |
| Array | `ARRAY` | count / fit length, relative offset, merge | fences, stairs, chains; + Curve mod to follow a path |
| Boolean | `BOOLEAN` | operation, solver Exact / Fast | cutters hidden (display as wire); Exact for clean results |
| Bevel | `BEVEL` | width 1-3% of size, segments 2-3, limit Angle 30 deg, clamp overlap | after booleans; harden normals option |
| Subdivision Surface | `SUBSURF` | viewport 1, render 2, Catmull-Clark | after bevel; needs support loops |
| Solidify | `SOLIDIFY` | thickness, offset -1/0/1, even thickness | single-sided cloth, walls, leaves |
| Displace | `DISPLACE` | texture, strength, midlevel 0.5, direction normal | needs density (subdiv before it) |
| Shrinkwrap | `SHRINKWRAP` | target, nearest surface / project, offset | retopo, decals on surfaces |
| Weighted Normal | `WEIGHTED_NORMAL` | face area, keep sharp | hard surface shading fix; last |
| Smooth by Angle | geometry-nodes asset | angle 30 deg | 4.1+ replacement for auto smooth *(check your Blender version)* |
| Armature | `ARMATURE` | object, vertex groups | characters: before Subdivision |
| Triangulate | `TRIANGULATE` | quad method | export only |

Order rules:
1. Generate shape (Mirror, Array) -> cut (Boolean) -> round (Bevel) -> smooth (Subdivision) ->
   thickness (Solidify) -> shading (Weighted Normal / Smooth by Angle).
2. Deformers on characters: Armature (and Shape keys, which are pre-modifier) before Subdivision, so
   only the cage is deformed (fast, smooth).
3. Displace after Subdivision (it needs vertices to move).
4. Solidify before Subdivision for cloth-like shells with rounded edges; after for hard thin panels.
5. Mirror before Armature; if Mirror is after, weights on the hidden half do nothing.
```python
def mod(obj, name, typ, **kw):
    m = obj.modifiers.get(name) or obj.modifiers.new(name, typ)
    for k, v in kw.items(): setattr(m, k, v)
    return m
mod(o, "Mirror", "MIRROR", use_clip=True, use_mirror_merge=True, merge_threshold=0.001)
mod(o, "Bevel", "BEVEL", width=0.01, segments=2, limit_method="ANGLE", use_clamp_overlap=True)
mod(o, "Subd", "SUBSURF", levels=1, render_levels=2)
mod(o, "WN", "WEIGHTED_NORMAL", keep_sharp=True)
# reorder: bpy.ops.object.modifier_move_to_index(modifier="WN", index=len(o.modifiers)-1)
```
Read `limit_method` and other enums with `enum_ids(m, "limit_method")` before setting.

## Booleans that work
- Cutters: closed manifold, normals out, applied scale. Coplanar faces with the base fail: offset 0.001 m.
- Exact solver for final; Fast for interactive / many cutters.
- Collection operand type to cut with many cutters at once.
- After apply: dissolve degenerate, merge 0.0001, recalc normals; n-gons from booleans OK on flat areas,
  then Bevel (harden normals) + Weighted Normal.

## Curves
- Bevel depth (round tube), or bevel object / profile for custom cross-sections; `resolution_u` 6-12.
- Taper object for thick-to-thin (tails, horns, vines).
- Text objects: extrude 0.02-0.1, bevel 0.005; convert to mesh only when needed.
- Convert late: `bpy.ops.object.convert(target="MESH")`; then clean and recalc normals.

## Stylised vs realistic vs low-poly
| Style | Shape | Edges | Density | Shading |
|---|---|---|---|---|
| realistic | measured proportions | small bevels everywhere (nothing is perfectly sharp) | high + normal maps | smooth + PBR |
| stylised | exaggerated (1.2-2x key features), simplified forms | wide soft bevels, chunky | medium | smooth, hand-painted or toon |
| low-poly faceted | silhouette in 6-20 sides per round form | none | 50-2000 faces per prop | Flat shading, one colour per face or gradient texture |
| toon / cel | clean, few large planes | crisp silhouette, few creases | medium, very clean normals | anim-3d toon-npr.md; custom normals to steer shadow shapes |
Low-poly rules: consistent face size across the scene; no subdivision; triangles fine; palette texture
(one 256 px swatch image, UVs collapsed onto swatches) instead of materials per face.

## Blocking and scale checks
- Primitives first at true size from the shot camera; screenshot at shot focal length (camera-language).
- Ortho refs: image empties front / side, opacity 0.3, aligned to dimensions in metres.
- Measure: `obj.dimensions`; print it for every asset in the asset sheet.
