"""Phase 2 step 1: pull the CC0 'Body Male - Stylized' (Blender Studio Human Base Meshes v1.4.1) into its own file.
  Blender -b -Y <bundle.blend> --python tools/char_extract_base.py -- <out.blend>
"""
import sys, bpy
out = sys.argv[sys.argv.index("--") + 1]
KEEP = {"GEO-body_male_stylized", "GEO-body_male_stylized.eye.L", "GEO-body_male_stylized.eye.R"}
for o in list(bpy.data.objects):
    if o.name not in KEEP:
        bpy.data.objects.remove(o, do_unlink=True)
sc = bpy.context.scene
for o in bpy.data.objects:
    if o.name not in sc.collection.objects:
        sc.collection.objects.link(o)
    for c in list(o.users_collection):
        if c != sc.collection:
            c.objects.unlink(o)
    o.asset_clear() if o.asset_data else None
for c in list(bpy.data.collections):
    bpy.data.collections.remove(c)
body = bpy.data.objects["GEO-body_male_stylized"]
body.name = "body"
bpy.data.objects["GEO-body_male_stylized.eye.L"].name = "eye.L"
bpy.data.objects["GEO-body_male_stylized.eye.R"].name = "eye.R"
bpy.ops.outliner.orphans_purge(do_recursive=True)
bpy.ops.wm.save_as_mainfile(filepath=out, compress=True)
print("SAVED", out, [o.name for o in bpy.data.objects], tuple(round(x,3) for x in body.dimensions), tuple(round(x,3) for x in body.location))
