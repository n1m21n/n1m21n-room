# Sculpting: brushes, resolution modes, sculpt -> retopo -> bake

Sculpting is digital clay for organic forms. It is a hand tool: strokes are hard to drive from code.
Items marked *(check your Blender version)*: brushes became assets in 4.3 (Brush asset shelf; brush
data and names changed), sculpt operators changed often.

## Contents

- Resolution modes
- Brushes
- Stroke settings
- Symmetry
- Face sets and masks
- Stylised sculpt tips
- Sculpt -> retopo -> bake
- Driving sculpt from code: limits and alternatives
- Checks

## Resolution modes
| Mode | How | Pros | Cons | Use |
|---|---|---|---|---|
| Voxel Remesh | rebuild an even mesh at voxel size (`mesh.remesh_voxel_size`, Ctrl+R in sculpt) | uniform density, merges intersections, fast | destroys UVs, no flow, no layers | blocking / base forms; remesh often |
| Dyntopo | adds / removes tris under the brush (detail size px or constant) | detail only where you sculpt | tris, no UVs / vertex groups preserved, slow at high counts | concept sculpts, horns, creatures |
| Multires | stacked subdivision levels over a clean base | level-based (broad edits at low, pores at high), keeps UVs, bakes cleanly | needs clean quad base first | final detail on a retopo'd base |
| plain mesh | sculpt on an existing quad mesh | keeps topology, rig-safe | detail limited by density | corrective shape keys, tweaks on rigged meshes |
Pipeline: Voxel Remesh blockout (voxel 1-2% of object size) -> refine at 0.5% -> retopo -> Multires on
retopo (Shrinkwrap / Reproject to recapture) -> detail levels 3-5 -> bake to level 0-1.
8 GB Mac: keep sculpts under ~2-4 M faces; Multires level 5 on a 10k base = 10M, too much.

## Brushes
| Brush | Does | Typical strength | Use |
|---|---|---|---|
| Draw | pushes out (Ctrl = in) | 0.3-0.5 | general build-up, lines |
| Clay Strips | flat-bottomed square strokes, builds planes | 0.4-0.7 | primary / secondary forms, muscles; the main form brush |
| Clay | rounder clay build-up | 0.3-0.5 | soft masses |
| Inflate | pushes along normals, swells | 0.2-0.4 | lips, fingertips, cartoon volume |
| Grab | moves a region (no new detail) | 1.0 | proportions, silhouette |
| Elastic Deform | grab with falloff that preserves volume | 1.0 | proportion edits without lumps |
| Snake Hook | pulls geometry out, follows stroke | 1.0 | horns, tentacles, spikes (Dyntopo on) |
| Smooth | averages (Shift with any brush) | 0.3-0.6 | always between passes |
| Crease | sharp valley, pinches sides | 0.3-0.5 | wrinkles, eyelid folds, cloth folds |
| Pinch | pulls verts together | 0.3 | sharpen ridges, edges |
| Flatten / Scrape | levels to a plane | 0.3-0.5 | planar forms, stylised hard planes |
| Layer | raises to a fixed height | 0.3 | armour plates, scales, raised panels |
| Mask | paints a mask (Ctrl invert) | 1.0 | protect areas; extract masks to new meshes |
| Draw Face Sets | paints face groups | - | isolate / hide parts, edit by part |
| Pose / Boundary / Cloth | pose-like bends, edge bends, cloth drapes | - | quick posing, folds |

## Stroke settings
| Setting | Default | Note |
|---|---|---|
| radius | view-space px (F) | scene-space for consistent detail across zoom |
| strength | 0.5 (F with Shift) | lower + more passes = cleaner |
| falloff | smooth curve | sharper curve for crisp forms, constant for Layer |
| stroke method | Space (spacing 10%) | Dots, Drag Dot (single stamp), Anchored (one big stamp), Line, Curve (follow a Bezier) |
| stabilize stroke | off | on (radius 20-60) for long clean creases |
| front faces only | off | on for thin parts (ears, lips) so the back is not hit |
| auto-masking | off | Topology / Face Sets for thin parts |
| pen pressure | radius off, strength on | needs a tablet |

## Symmetry
- X symmetry on by default; works around the object origin in local space: origin at x = 0 first.
- Symmetrize (`bpy.ops.sculpt.symmetrize`) to repair drift; lock symmetry off only for asymmetry pass
  at the very end (asymmetry 2-5% reads natural).

## Face sets and masks
- Face sets: colour groups; Ctrl+click hides others; auto-create from loose parts / normals / materials.
- Use them to isolate head / hands, to drive auto-masking, and as UV / material split hints.
- Mask -> Extract (helmet, clothes shell with thickness 0.5-1 cm) and Mask -> Slice.

## Stylised sculpt tips
- Primary forms (silhouette) 70% of the time, secondary (muscle masses, folds) 20%, tertiary (pores,
  wrinkles) 10% or skip for toon: toon shading hides tertiary detail and noise reads as dirt.
- Design shapes (character-design): one big shape per mass; straights against curves; Clay Strips +
  Flatten for planes, Pinch for crisp transitions.
- Check silhouette from the shot camera every 10 minutes; matcap with a strong rim catches lumps.
- Exaggerate 10-20% beyond the ref: the render (and toon flattening) reduces it.
- Hair / cloth as solid sculpted chunks with crisp creases for toon looks.

## Sculpt -> retopo -> bake
1. Sculpt high (1-4M). Save as `CHR_x_high`.
2. Retopo low (topology.md). UV the low (uv-and-texturing.md).
3. Low with Multires (optional) reprojected to the high for intermediate levels.
4. Bake from high to low in Cycles: normal (tangent), AO, curvature / cavity, optionally displacement
   (uv-and-texturing.md baking section). Cage extrusion 1-3% of object size.
5. Check bake on a still under the shot light; fix seams by painting or re-cage.
Displacement for film (Cycles): bake displacement or keep Multires as a render-time modifier; Eevee
needs normal maps (no true displacement).

## Driving sculpt from code: limits and alternatives
- Sculpt strokes (`bpy.ops.sculpt.brush_stroke(stroke=[...])`) need a view3d context, the right brush
  asset and screen-space points; results depend on viewport and version. Treat as unsupported.
- Code-friendly equivalents:
| Want | Do in code |
|---|---|
| organic noise / bumps | Displace modifier + Clouds / Voronoi texture, or GN Set Position with Noise |
| inflate / shrink | Displace along normal, or GN offset * normal |
| smooth | Smooth / Corrective Smooth / Laplacian Smooth modifiers |
| even remesh | `voxel_remesh()` with `remesh_voxel_size` set |
| grab-like proportion change | Lattice / Simple Deform / Hook modifiers; Proportional edit via bmesh + numpy falloff |
| crease along a line | GN: distance to a curve -> offset |
| symmetrize | `bpy.ops.mesh.symmetrize` in edit mode |
```python
def soft_move(obj, centre, radius, offset):          # proportional "grab" in numpy
    import numpy as np, mathutils
    me = obj.data; co = np.empty(len(me.vertices)*3, np.float32)
    me.vertices.foreach_get("co", co); co = co.reshape(-1, 3)
    d = np.linalg.norm(co - np.array(centre), axis=1)
    w = np.clip(1 - d / radius, 0, 1); w = w*w*(3 - 2*w)       # smoothstep falloff
    co += w[:, None] * np.array(offset)
    me.vertices.foreach_set("co", co.ravel()); me.update()
```
- Live MCP: if a hand-sculpt is needed, say so to the owner; script the rest.

## Checks
- Sculpt face count printed; under 4M on 8 GB.
- Silhouette from shot camera matches design sheet; matcap still at 3 angles.
- Retopo low + bake: still at shot size, no seams, no waviness at UV borders.
