# UVs, texture painting, baking

UVs map 3D faces to 2D image space (0-1). Bad UVs = stretched, blurry or seamed textures. Items marked
*(check your Blender version)* changed in 4.x / 5.x (UV packer, bake settings, texture paint brushes as
assets in 4.3).

## Contents

- Unwrap methods
- Seams
- Islands, texel density, packing
- Check with a checker
- Texture painting
- Map types, colour spaces, procedurals
- Baking high -> low
- Hand-painted / toon texture approach

## Unwrap methods
| Method | Op | Use |
|---|---|---|
| Unwrap (angle based / conformal / minimum stretch) | `uv.unwrap(method=..., margin=0.002)` | anything with seams marked: characters, props |
| Smart UV Project | `uv.smart_project(angle_limit=1.15, island_margin=0.003)` | hard-surface, kitbash, bg props, bake targets with no care for seams |
| Cube / Cylinder / Sphere projection | `uv.cube_project` etc. | boxes, tubes; quick starts |
| Project from View | `uv.project_from_view` (needs view3d) | decals, flat fronts |
| Follow Active Quads | `uv.follow_active_quads` | straight strips: belts, roads, ropes, cables |
| Lightmap pack | `uv.lightmap_pack` | one face per island; bake-only |
Read method enums: `enum_ids` on the operator is not possible; print `help(bpy.ops.uv.unwrap)`.

## Seams
- Mark where a real object would have a sewing line or where it is hidden: under arms, inside legs,
  back of head behind hair, under the chin, along hard edges (> 60 deg) on props.
- Fewer seams = fewer visible breaks; more seams = less stretch. Balance: stretch < 5% area distortion.
- From code: `edge.seam = True` (mesh data) or `bpy.ops.mesh.mark_seam()`; sharp edges as seams on
  hard surface: `[setattr(e, "seam", True) for e in me.edges if e.use_edge_sharp]` *(sharp storage:
  check your Blender version)*.
- Cylinders need one seam along the length; caps separate islands.

## Islands, texel density, packing
- Texel density (TD) = texture px per metre on the surface. Keep one TD per shot tier (model-3d
  SKILL.md defaults: hero 1024 px/m, mid 512, bg 256). Varying TD = sharp next to blurry.
- Compute TD per object:
```python
import bmesh, math
def texel_density(obj, tex_px=2048):
    bm = bmesh.new(); bm.from_mesh(obj.data); uv = bm.loops.layers.uv.active
    a3 = sum(f.calc_area() for f in bm.faces)                     # m^2 (scale applied!)
    a2 = 0.0
    for f in bm.faces:
        p = [l[uv].uv for l in f.loops]
        a2 += abs(sum(p[i].x*p[i-1].y - p[i-1].x*p[i].y for i in range(len(p)))) / 2
    bm.free(); return tex_px * math.sqrt(a2 / a3) if a3 else 0     # px per metre
```
- Average island scale (`uv.average_islands_scale()`) before packing so islands share TD.
- Pack: `uv.pack_islands(margin=0.004, rotate=True)`; margin in UV units: 2-4 px at 1K = 0.002-0.004,
  8-16 px at 4K. 4.0 packer gained shape methods and options *(check your Blender version)*.
- Give the face / hands more TD (1.5-2x) on characters; inside of mouth, soles, top of head under hair
  less.
- Mirror-symmetric parts can overlap UVs (stack) to save space, except when baking AO / unique detail.
- UDIMs (tiles 1001+) for very high-res heroes; for this pipeline usually 1-2 x 2K is enough.

## Check with a checker
- Assign a UV Grid / Color Grid generated image (`bpy.ops.image.new(generated_type="COLOR_GRID")`, read
  enum) at the target size; squares must be square and the same size across the model.
- Stretch overlay in the UV editor (area / angle). Fix: more seams, relax (`uv.minimize_stretch`), re-unwrap.

## Texture painting
| Tool | Use |
|---|---|
| Draw | base colour blocks, gradients |
| Soften / Smear | blend, soften edges |
| Clone | copy from another area / image |
| Fill | flat fills per island / face |
| Mask | protect areas (stencil mask image or face selection masking) |
- Projection painting paints across seams (paint on the 3D model); bleed 2-8 px so seams do not show.
- Stencil: an image overlaid in screen space, paint through it (decals, patterns, logos).
- Paint at 2x final need then downscale for clean edges; save often: painted images live in memory
  until saved (`image.save()` / pack), and are lost on crash.
- Painting from code is not practical: compose textures in Python (PIL / numpy) and load them as
  images instead; paint in Blender by hand only for touch-ups.

## Map types, colour spaces, procedurals
Map types, sRGB vs Non-Color, channel packing, formats: texture-maps.md. Procedural textures,
masks and layered materials: procedural-and-layered.md. PBR values: pbr-shading.md.

## Baking high -> low
Cycles only; Eevee cannot bake. Steps:
1. Low has UVs, applied scale, same object space as high; high slightly inside / overlapping.
2. On the low's material add an Image Texture node with a new image (Non-Color for normals), make it the
   active node (`nt.nodes.active = img_node`), not connected (or connected, but active).
3. Select high, then low active; bake with selected-to-active:
```python
sc = bpy.context.scene
try: sc.render.engine = "CYCLES"
except TypeError as e: print(e)
sc.cycles.samples = 16; sc.cycles.device = "CPU"           # GPU (Metal) if available
b = sc.render.bake
b.use_selected_to_active = True; b.cage_extrusion = 0.02; b.max_ray_distance = 0.0
b.margin = 16                                               # px; 8 at 1K, 16 at 2K-4K
b.normal_space = "TANGENT"                                  # read enum_ids(b, "normal_space")
for o in bpy.context.selected_objects: o.select_set(False)
high.select_set(True); low.select_set(True); bpy.context.view_layer.objects.active = low
bpy.ops.object.bake(type="NORMAL")                          # AO, DIFFUSE (pass_filter), ROUGHNESS, EMIT ...
img.filepath_raw = "//textures/chr_normal.png"; img.file_format = "PNG"; img.save()
```
| Map | Bake type | Settings | Use |
|---|---|---|---|
| normal | `NORMAL` tangent | Non-Color image, 16-bit PNG or EXR | detail without geometry |
| AO | `AO` | 16-64 samples, distance ~10% size | cavity darkening, masks for dirt |
| curvature / cavity | `EMIT` of Pointiness (Geometry node) or Bevel-node vs normal dot product | colour ramp to tighten | edge wear, toon edge highlights |
| diffuse / albedo | `DIFFUSE` with pass filter Color only | no direct / indirect | flatten procedural to image |
| displacement | via Multires bake or `EMIT` of height | 32-bit EXR | Cycles true displacement |
| combined / lightmap | `COMBINED` | many samples | baked lighting for fast Eevee bg |
- Bake type enum ids and `pass_filter` set *(check your Blender version)*: read
  `enum_ids(bpy.types.BakeSettings, ...)` or the operator help.
- Cage: if bake has holes or wavy edges, raise `cage_extrusion` (1-3% of object size) or use a cage object.
- Bake artifacts on hard edges: split UVs on hard edges and mark them sharp on the low.
- Save every baked image explicitly; unsaved baked images vanish on reload.

## Hand-painted / toon texture approach
- Paint light and shadow into the albedo (top-lit gradient, darker under-planes, warm-cool shift) and
  render flat (Emission) for a painted look; or paint only local colour and let the toon ramp shade
  (anim-3d toon-npr.md). Pick one, A/B on one asset.
- Limited palette: 3-5 values per material (colour-and-light), hue-shifted shadows, no pure black.
- Brush texture / paper grain painted in at 1-2% so it holds when the camera moves; screen-space grain
  belongs in compositing, not textures.
- Low-poly palette atlas: one 256 x 256 swatch image; collapse each face's UVs to its swatch
  (`uv` coords to the swatch centre); one material for the whole set.
- Edge highlights: curvature bake -> ramp -> lighter band on convex edges (hand-painted look cheaply).
