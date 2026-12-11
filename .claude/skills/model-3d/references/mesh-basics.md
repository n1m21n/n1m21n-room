# Mesh basics: elements, normals, transforms, bmesh

Applies to any polygon DCC; code is Blender bpy. Items marked *(check your Blender version)* changed in
4.x / 5.x. Helpers (`activate`, `get_obj`, `get_coll`) are in `../../anim-3d/references/setup.md`.

## Contents

- Elements
- Normals
- Object vs mesh data
- Transforms
- Origins
- Mesh from python: from_pydata
- bmesh: topology edits from code
- Attributes (4.x+)
- Checks

## Elements
| Element | What it is | Notes |
|---|---|---|
| vertex | a point (x, y, z) | the only thing that stores position |
| edge | 2 verts | loops / rings are chains of edges |
| face | 3+ verts, ordered | winding order defines the normal direction |
| tri | 3-sided face | always planar; fine on flat rigid areas, game export |
| quad | 4-sided | subdivides cleanly, forms loops; default for anything that bends |
| n-gon | 5+ sides | OK on flat caps that never subdivide or deform; shading errors when curved |
| loop (corner) | a face's use of a vertex | UVs, vertex colours, custom normals live per corner |

Euler check for a closed manifold mesh: V - E + F = 2 (per shell, genus 0). Not 2 = holes or handles.

## Normals
| Kind | Lives on | Controls | Edit |
|---|---|---|---|
| face normal | face, from winding | facing, backface culling, solidify / inset direction | flip / recalc |
| vertex normal | averaged from faces | smooth shading interpolation | via shading mode |
| custom (split) normals | per corner | shading only, geometry unchanged | Weighted Normal mod, Normal Edit mod, `normals_split_custom_set` |

- Flipped normal symptoms: black faces in Eevee/Cycles with backface culling, solidify going inward,
  bevel / inset inverted, outlines (inverted hull) appearing on the front.
- Recalc: edit mode, select all, `bpy.ops.mesh.normals_make_consistent(inside=False)`. Fails on
  non-manifold or inside-out shells: fix topology first.
- Smooth vs flat: `bpy.ops.object.shade_smooth()`; per-face `poly.use_smooth`.
- Auto smooth was removed in 4.1: use the "Smooth by Angle" modifier (a geometry-nodes asset) or
  `bpy.ops.object.shade_smooth_by_angle(angle=0.5236)` *(check your Blender version)*. Before 4.1:
  `mesh.use_auto_smooth = True; mesh.auto_smooth_angle = 0.5236`.
- Sharp edges (`edge.use_edge_sharp`, 4.1+ stored as a `sharp_edge` attribute) split shading;
  hard-surface: mark sharp at > 30 deg and keep smooth elsewhere.
- Reading corner normals: 4.1+ `mesh.corner_normals`; older `mesh.calc_normals_split()` then
  `loop.normal` *(check your Blender version)*.

## Object vs mesh data
- Object = transform (location, rotation, scale), modifiers, constraints, parent; points to data.
- Mesh = verts / edges / faces / attributes / materials slots; can be shared by many objects (linked
  duplicate Alt+D). Editing shared mesh data changes all users: `mesh.users > 1` check before edits.
- `obj.data.copy()` to make it single-user before destructive edits.
- Materials can link to object or data (`slot.link = "OBJECT" | "DATA"`).

## Transforms
| Rule | Why |
|---|---|
| apply scale before bevel, solidify, array offsets, physics, UVs, rigging, export | modifiers and sims read object scale; non-uniform scale skews bevels, sims, weights |
| apply rotation for physics and export | rigid body and exporters assume clean axes |
| never negative scale left on an object | flips normals, breaks mirror and sims; apply then recalc normals |
| keep location unapplied on props | origin = pivot for animation |
```python
activate(obj)
bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
assert all(abs(s - 1) < 1e-6 for s in obj.scale)
```
Linked-data objects cannot apply scale without making single-user first.

## Origins
| Asset | Origin at |
|---|---|
| prop on floor (chair, table) | bottom centre (so z = 0 sits on the floor) |
| door | hinge edge |
| wheel, fan | axle centre |
| character | between feet at floor; armature root same point |
| sim objects (rigid body) | centre of mass (`origin_set(type="ORIGIN_CENTER_OF_MASS")`, read enum) |
```python
bpy.context.scene.cursor.location = (x, y, z)
bpy.ops.object.origin_set(type="ORIGIN_CURSOR")
```
Data-API alternative (no operator): translate all verts by -offset, then move the object by +offset.

## Mesh from python: from_pydata
```python
import bpy
def mesh_from(name, verts, faces, coll):
    me = bpy.data.meshes.get(name) or bpy.data.meshes.new(name)
    me.clear_geometry()                       # idempotent rebuild
    me.from_pydata(verts, [], faces)          # edges inferred from faces
    me.validate(verbose=True); me.update()
    return get_obj(name, me, coll)
# unit cube, faces wound CCW seen from outside -> normals out
V = [(-.5,-.5,0),(.5,-.5,0),(.5,.5,0),(-.5,.5,0),(-.5,-.5,1),(.5,-.5,1),(.5,.5,1),(-.5,.5,1)]
F = [(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
cube = mesh_from("BOX_test", V, F, get_coll("Props"))
```
- Winding: counter-clockwise viewed from the outside = outward normal.
- `validate()` removes invalid / duplicate geometry and returns True if it changed anything: print it.
- Bulk reads / writes: `foreach_get` / `foreach_set` with numpy for > 10k verts (100x faster than loops).
```python
import numpy as np
co = np.empty(len(me.vertices) * 3, dtype=np.float32)
me.vertices.foreach_get("co", co); co = co.reshape(-1, 3)
co[:, 2] += 0.1 * np.sin(co[:, 0] * 6.28)
me.vertices.foreach_set("co", co.ravel()); me.update()
```

## bmesh: topology edits from code
```python
import bmesh
bm = bmesh.new(); bm.from_mesh(obj.data)                 # object mode path
bm.verts.ensure_lookup_table(); bm.faces.ensure_lookup_table()
top = [f for f in bm.faces if f.normal.z > 0.9]
r = bmesh.ops.extrude_face_region(bm, geom=top)
moved = [e for e in r["geom"] if isinstance(e, bmesh.types.BMVert)]
bmesh.ops.translate(bm, verts=moved, vec=(0, 0, 0.3))
bmesh.ops.inset_region(bm, faces=top, thickness=0.05, depth=0)
bmesh.ops.bevel(bm, geom=[e for e in bm.edges if e.calc_face_angle(0) > 1.0],
                offset=0.02, segments=2, profile=0.5, affect="EDGES")   # read enum if it fails
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
bm.to_mesh(obj.data); bm.free(); obj.data.update()
```
| Task | bmesh op |
|---|---|
| extrude | `extrude_face_region`, `extrude_edge_only`, `extrude_vert_indiv` |
| inset | `inset_region`, `inset_individual` |
| bevel | `bevel` (edges or verts) |
| loop cut equivalent | `subdivide_edgering` or `subdivide_edges` on a ring |
| bridge | `bridge_loops` |
| spin / screw | `spin` (angle, steps, axis, cent) |
| merge | `remove_doubles`, `pointmerge` |
| triangulate / quad | `triangulate`, `join_triangles` |
| cleanup | `dissolve_degenerate`, `delete` (context "VERTS" / "FACES") |
- Edit mode: `bmesh.from_edit_mesh(me)` then `bmesh.update_edit_mesh(me)`; never `to_mesh` in edit mode.
- After adding / removing elements call `ensure_lookup_table()` before indexing.
- bmesh op argument enums differ slightly between versions *(check your Blender version)*:
  `help(bmesh.ops.bevel)` prints the signature.

## Attributes (4.x+)
- Generic attributes on point / edge / face / corner domains: `me.attributes.new("wear", "FLOAT", "POINT")`
  (read enum ids). Geometry nodes and shaders (Attribute node) read them; use for masks, wear, colour IDs.
- Vertex colours are colour attributes (`me.color_attributes`) since 3.2 *(check your Blender version)*.

## Checks
- Object scale (1,1,1), no negative scale; Face Orientation all blue from outside.
- `me.validate()` returns False; V - E + F per shell as expected.
- `mesh.users == 1` before destructive edits.
