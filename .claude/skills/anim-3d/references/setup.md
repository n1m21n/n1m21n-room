# Setup: version, inspection, safe bpy

Items marked *(check in your version)* changed across Blender 4.x / 5.x; verify them in the running
Blender before use. Installed here: Blender 5.1.0 (`/Applications/Blender.app`, from Info.plist).

## Contents

- Two ways in
- MCP order of calls
- Version guard
- Look things up safely
- Create-or-get (idempotent builds)
- Context, mode, selection
- Depsgraph and evaluated data
- bmesh in edit mode
- Scene defaults to set in build_scene.py
- Headless script skeleton
- Assets

## Two ways in
| Path | Use | Entry |
|---|---|---|
| live (MCP) | building, looking, iterating with screenshots | `mcp__blender__*` tools; Blender running with the add-on connected |
| headless | renders, batch builds, CI-like checks | `/Applications/Blender.app/Contents/MacOS/Blender -b file.blend --python script.py -- args` |
A second "Blender" MCP may offer `search_api_docs`, `get_python_api_docs`, `search_manual_docs` and
bundled RST manuals (`data/api/`, `data/manual/`): use them to check signatures and enum values.

## MCP order of calls
1. `get_addon_status()` -> read `blender_version` (and which integrations are on).
2. `get_scene_info()` -> objects, collections, frame range, engine; `get_object_info(name)` for detail.
3. `execute_blender_code(code)` -> small, idempotent chunks; print what you changed.
4. `get_viewport_screenshot()` + `get_scene_info()` -> confirm. Repeat.
Keep each code chunk < ~80 lines; a failure mid-chunk leaves partial state, so make chunks re-runnable.

## Version guard
```python
import bpy
V = bpy.app.version                       # e.g. (5, 1, 0)
print("blender", bpy.app.version_string)
def at_least(*v): return V >= v
```
Branch on `V` only where a documented API changed; otherwise probe with `hasattr` / `bl_rna`.

## Look things up safely
```python
def node(nt, typ):                        # by type, never by display name (localized)
    return next((n for n in nt.nodes if n.type == typ), None)
bsdf = node(mat.node_tree, "BSDF_PRINCIPLED")
inp = bsdf.inputs.get("Base Color") or bsdf.inputs[0]   # socket names are stable identifiers in English
                                                       # API, but print [s.identifier for s in bsdf.inputs] once

def enum_ids(obj, prop):                  # read valid identifiers, never hardcode
    return [i.identifier for i in obj.bl_rna.properties[prop].enum_items]
print(enum_ids(scene.render.image_settings, "file_format"))
print(enum_ids(scene.view_settings, "view_transform"))  # dynamic for some props: may need the live value

def set_engine(scene, want):              # engine enum is dynamic (add-on engines not in RNA)
    try: scene.render.engine = want
    except TypeError as e: print("engines:", e); raise
```
Engine ids *(check in your version)*: `BLENDER_EEVEE` / `BLENDER_EEVEE_NEXT` (4.2-4.x) / `CYCLES` /
`BLENDER_WORKBENCH`. Read `scene.render.engine` first; it is always valid.

## Create-or-get (idempotent builds)
```python
def get_coll(name, parent=None):
    c = bpy.data.collections.get(name) or bpy.data.collections.new(name)
    p = parent or bpy.context.scene.collection
    if c.name not in p.children: p.children.link(c)
    return c

def get_obj(name, data, coll):
    o = bpy.data.objects.get(name)
    if o is None: o = bpy.data.objects.new(name, data); coll.objects.link(o)
    return o

def get_mat(name):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True                    # *(check in your version)*: may be default / deprecated
    return m
```
Names can get `.001` suffixes if something already exists: always use the returned object's `.name`.

## Context, mode, selection
```python
def activate(o, mode="OBJECT"):
    if bpy.context.object and bpy.context.object.mode != "OBJECT":
        bpy.ops.object.mode_set(mode="OBJECT")
    for x in bpy.context.selected_objects: x.select_set(False)
    o.select_set(True); bpy.context.view_layer.objects.active = o
    if mode != "OBJECT": bpy.ops.object.mode_set(mode=mode)
```
- Operators need the right mode AND active object AND often selection; re-set between operators on
  different objects.
- Operators that need a specific area (view3d) fail headless: use `bpy.context.temp_override(area=...,
  region=...)` *(check in your version)*, or the data API.
- Prefer operators for standard actions (add primitive, apply modifier, set origin); data API for precise
  values and for anything in a loop.

## Depsgraph and evaluated data
```python
bpy.context.view_layer.update()                  # after moving / constraining, before reading matrices
dg = bpy.context.evaluated_depsgraph_get()
ev = obj.evaluated_get(dg); me = ev.to_mesh()    # mesh with modifiers; ev.to_mesh_clear() after
```
`obj.location` is the local channel; world position is `obj.matrix_world.translation`.

## bmesh in edit mode
```python
import bmesh
activate(obj, "EDIT"); bm = bmesh.from_edit_mesh(obj.data)
for v in bm.verts: v.co.z += 0.1
bmesh.update_edit_mesh(obj.data); bpy.ops.object.mode_set(mode="OBJECT")
```
Outside edit mode: `bm = bmesh.new(); bm.from_mesh(me); ...; bm.to_mesh(me); bm.free()`.

## Scene defaults to set in build_scene.py
```python
sc = bpy.context.scene
sc.unit_settings.system = "METRIC"; sc.unit_settings.scale_length = 1.0
sc.render.fps = 24; sc.frame_start = 1; sc.frame_end = 1 + round(DUR * 24)
sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = 1920, 1080, 100
```

## Headless script skeleton
```python
# blender -b scene.blend --python build.py -- --shot A-1
import bpy, sys, argparse
argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
a = argparse.ArgumentParser(); a.add_argument("--shot"); args = a.parse_args(argv)
...
bpy.ops.wm.save_as_mainfile(filepath=bpy.path.abspath("//scene_built.blend"))
```
- `-b` before the file; `--python` after it; script args after `--`.
- Exit code is 0 even if the script raised unless you add `--python-exit-code 1` *(check in your version)*.
- Paths: `//` = relative to the .blend; `bpy.path.abspath` to resolve.

## Assets
Prefer real assets over scripted geometry when the look is realistic (MCP integrations: Poly Haven,
Sketchfab, Poly Pizza; call their `get_*_status` first, credit CC-BY). Downloads need the user's yes.
After import: check world bounding box and scale, apply transforms, rename to project naming.
