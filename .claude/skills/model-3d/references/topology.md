# Topology: flow, loops, poles, retopology, cleanup

Topology = how faces connect. It decides how a mesh subdivides, deforms, shades and unwraps. These
rules hold in any DCC. Items marked *(check your Blender version)* vary across 4.x / 5.x.

## Contents

- Quad flow
- Loops by region (characters)
- Poles
- Density for deformation
- Support (holding) edges for subdivision
- Triangles: where they are OK
- Retopology
- Cleanup checks (run before every handoff)
- Topology test sheet

## Quad flow
- Edge loops should follow the form (around cylinders, along muscles / folds) and the direction of
  deformation (perpendicular to the bend axis at joints).
- An edge loop = chain of edges through quads where every vertex has 4 edges; it stops at poles.
- Spacing: even on rigid areas; tighter where curvature or deformation is high.
- Rings (parallel loops) carry density; loops carry shape. Adding detail = add a loop where the
  silhouette changes, not uniformly.

## Loops by region (characters)
| Region | Loops | Why |
|---|---|---|
| eye | 3-5 concentric rings, lid edge loop | blink, squint without stretching |
| mouth | 3-5 concentric rings, lip-line loop | open, smile, phonemes |
| nasolabial fold | loop from nose wing to mouth corner | smile crease |
| neck | 6-8 loops around, 3-5 rings along | turn, swallow |
| shoulder | loops radiating so the deltoid can rotate 180 deg | arm raise is the hardest deformation |
| elbow / knee | 3 loops at the joint (centre + 1 each side), slight extra density on the inside | keeps volume when bent 90-140 deg |
| wrist / ankle | 2-3 loops | twist |
| finger knuckles | 3 loops per knuckle | curl |
| hips / groin | loops around each leg + diagonal flow to the pelvis | leg raise |
| spine / waist | 1 loop per 5-8 cm at human scale | bend |
| stylised simple toon | 2 loops per joint is enough if shots never bend > 90 deg | budget |
Stylised characters with rubber-hose limbs: uniform rings along the limb, no joint clustering, more
rings overall (8-12 per limb) so any point can bend.

## Poles
| Pole | Edges at vert | Where it is OK | Where it is bad |
|---|---|---|---|
| N (3-pole) | 3 | flat areas, corners of boxy shapes, cheek / under eye | on a curved highlight; on a bend line |
| E (5-pole) | 5 | where loops change direction: corner of mouth area, armpit edge, shoulder top | at the joint crease; at the centre of a specular highlight |
| 6+ pole | 6+ | caps of cylinders with fan (better: grid fill) | anywhere subdivided: pinches badly |
- Every closed form needs some poles (topology maths); place them where nothing bends or shines.
- A 3 + 5 pair redirects flow; use pairs to reduce density from 2 loops to 1.
- Count from code:
```python
import bmesh
bm = bmesh.new(); bm.from_mesh(obj.data)
from collections import Counter
print(Counter(len(v.link_edges) for v in bm.verts))     # expect mostly 4
poles6 = [v.index for v in bm.verts if len(v.link_edges) >= 6]
bm.free()
```

## Density for deformation
- Joints: 2-3x the density of the bone segment between joints.
- Faces: more density around eyes / mouth than forehead / back of head.
- Cloth sims (sim-3d): even quad grid, edge length ~1-3 cm at human scale; uneven density = uneven
  stiffness.
- Rigid props: density only where the silhouette curves; flat faces can be one n-gon if not subdivided.

## Support (holding) edges for subdivision
| Want | Do |
|---|---|
| sharp-ish corner after subdiv | 2 support loops close to the edge (distance sets the radius: 5-10% of face width = tight) |
| crisp line on a flat face | loop on both sides of the line |
| no geometry: crease | edge crease 0.8-1.0 (`edge.crease` / crease attribute *(check your Blender version)*) |
| hard surface w/o subdiv | Bevel modifier (2-3 seg) + Weighted Normal instead of support loops |
- Symptoms without support: corners melt into blobs; with too-close support: pinched sharp lines that
  alias. Test at render subdivision level with a glossy matcap.
- Support loops that run across the whole mesh: terminate them with a 3/5 pole pair or a quad-to-tri
  terminator on a flat area.

## Triangles: where they are OK
- Flat rigid areas, game/export meshes (they triangulate anyway), behind ears, under chin, inside mouth.
- Not OK: curved surfaces under subdivision, joints, cloth sim meshes, eyes / mouth rings.
- Two adjacent tris = a quad: `bpy.ops.mesh.tris_convert_to_quads()`.

## Retopology
| Method | Blender | Quality | Use |
|---|---|---|---|
| manual | Snap to Face (face project), Shrinkwrap mod on a new mesh, Poly Build tool | best flow | heroes, faces, anything rigged |
| Quad Remesher-style auto | QuadriFlow (Remesh operator, built in) or third-party add-ons (need install: ask) | fair, flow follows curvature | props, quick drafts |
| voxel remesh | `remesh.voxel_size`, `bpy.ops.object.voxel_remesh()` | even tris/quads, no flow | sculpt base only, booleans clean-up |
| Remesh modifier | `REMESH` mode Blocks / Smooth / Sharp / Voxel | uniform, no flow | stylised blocky, sculpt base |
| decimate | `DECIMATE` collapse ratio / planar | tris | static bg props, LOD |
Manual retopo setup:
```python
low = bpy.data.objects["CHR_lowpoly"]                     # a plane / start ring
sw = low.modifiers.new("SW", "SHRINKWRAP"); sw.target = bpy.data.objects["CHR_sculpt"]
sw.wrap_method = "PROJECT"; sw.use_negative_direction = True; sw.offset = 0.001   # read enums
mir = low.modifiers.new("Mirror", "MIRROR"); mir.use_clip = True
# order in stack: Mirror, then Shrinkwrap; snapping in UI: Face Project, Affect: Move
```
- Retopo budget: hero face 1.5k-4k quads (cage), body 3k-8k; stylised 1-3k total.
- Start with the loops (eyes, mouth), then the poles, then fill between.
- Keep a little offset (0.5-1 mm) so the low sits just outside the high for baking.

QuadriFlow from code (slow; run on a copy, 8 GB: target <= 20k faces):
```python
activate(obj)
bpy.ops.object.quadriflow_remesh(target_faces=5000, use_preserve_sharp=True,
                                 use_mesh_symmetry=True)       # check params with help()
```

## Cleanup checks (run before every handoff)
```python
import bmesh
def mesh_report(obj, merge=1e-4):
    bm = bmesh.new(); bm.from_mesh(obj.data)
    r = {
      "non_manifold_edges": sum(not e.is_manifold for e in bm.edges),
      "boundary_edges": sum(e.is_boundary for e in bm.edges),
      "loose_verts": sum(not v.link_edges for v in bm.verts),
      "loose_edges": sum(not e.link_faces for e in bm.edges),
      "zero_area_faces": sum(f.calc_area() < 1e-10 for f in bm.faces),
      "ngons": sum(len(f.verts) > 4 for f in bm.faces),
      "tris": sum(len(f.verts) == 3 for f in bm.faces),
      "poles6+": sum(len(v.link_edges) >= 6 for v in bm.verts),
    }
    dbl = bmesh.ops.find_doubles(bm, verts=bm.verts, dist=merge)["targetmap"]
    r["doubles"] = len(dbl); r["scale"] = tuple(round(s, 4) for s in obj.scale)
    bm.free(); return r
print(mesh_report(bpy.data.objects["CHR_body"]))
```
| Check | Target | Fix |
|---|---|---|
| non-manifold edges | 0 (except intentional open edges = boundary) | Select > Non Manifold; fill / merge / delete interior faces |
| loose verts / edges | 0 | `mesh.delete_loose()` |
| doubles | 0 at 0.0001 m | `mesh.remove_doubles(threshold=0.0001)` (Merge by Distance) |
| zero-area faces | 0 | `mesh.dissolve_degenerate()` |
| interior faces | 0 | Select > Interior Faces, delete |
| n-gons in deforming areas | 0 | knife / connect verts to quads |
| scale | (1, 1, 1) | apply scale |
| normals | consistent outside | recalc outside |
The 3D Print Toolbox add-on (bundled as an extension in 4.2+, *check your Blender version*; installing it
is a download: ask) adds intersect / thickness / distortion checks.

## Topology test sheet
Per asset: wireframe-over-shaded front / side / 3/4, subdiv 2 glossy matcap still, and for rigged assets
the ROM sheet (anim-3d rigging-3d.md) with joints at 90 and 140 deg. Owner reviews the sheet, not the file.
