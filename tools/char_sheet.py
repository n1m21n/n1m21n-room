"""Character inspection sheet: front, 3/4, side, back (shaded) + front and side wireframe.

Used as the gate check after every phase of the character rebuild (CHARACTER_V4.md).

  ire run --name "char sheet" -- /Applications/Blender.app/Contents/MacOS/Blender -b <file.blend> \
      --python tools/char_sheet.py -- <out_dir> [res]

Writes <out_dir>/view_*.png and <out_dir>/sheet.png (tiled with PIL via /usr/bin/python3 afterwards,
see tile() at the bottom, run automatically if PIL is importable from Blender's Python, else by hand).
Also prints JSON stats: height, head height, heads-tall, mesh/quad counts, loose parts, non-manifold edges.
"""
import json
import math
import os
import sys

import bmesh
import bpy
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
OUT = os.path.abspath(argv[0] if argv else "char_sheet")
RES = int(argv[1]) if len(argv) > 1 else 900
os.makedirs(OUT, exist_ok=True)
sc = bpy.context.scene

meshes = [o for o in sc.objects if o.type == "MESH" and not o.hide_render]
dg = bpy.context.evaluated_depsgraph_get()

# ---- bounds + stats (evaluated, posed as saved)
lo = Vector((1e9,) * 3)
hi = Vector((-1e9,) * 3)
stats = {"objects": len(meshes), "verts": 0, "faces": 0, "quads": 0, "tris": 0, "ngons": 0,
         "loose_parts": 0, "non_manifold_edges": 0, "per_object": {}}
for o in meshes:
    ev = o.evaluated_get(dg)
    m = ev.to_mesh()
    for v in m.vertices:
        w = o.matrix_world @ v.co
        lo = Vector(map(min, lo, w))
        hi = Vector(map(max, hi, w))
    bm = bmesh.new()
    bm.from_mesh(o.data)
    nm = sum(1 for e in bm.edges if not e.is_manifold and not e.is_boundary)
    bnd = sum(1 for e in bm.edges if e.is_boundary)
    # connected parts
    seen, parts = set(), 0
    for v in bm.verts:
        if v.index in seen:
            continue
        parts += 1
        stack = [v]
        while stack:
            x = stack.pop()
            if x.index in seen:
                continue
            seen.add(x.index)
            stack.extend(e.other_vert(x) for e in x.link_edges)
    q = sum(1 for f in bm.faces if len(f.verts) == 4)
    t = sum(1 for f in bm.faces if len(f.verts) == 3)
    n = sum(1 for f in bm.faces if len(f.verts) > 4)
    stats["per_object"][o.name] = dict(v=len(bm.verts), f=len(bm.faces), quads=q, tris=t, ngons=n,
                                       parts=parts, boundary_edges=bnd, non_manifold=nm)
    stats["verts"] += len(bm.verts)
    stats["faces"] += len(bm.faces)
    stats["quads"] += q
    stats["tris"] += t
    stats["ngons"] += n
    stats["loose_parts"] += parts
    stats["non_manifold_edges"] += nm
    bm.free()
    ev.to_mesh_clear()
H = hi.z - lo.z
stats["height_m"] = round(H, 3)
stats["bounds"] = [list(map(lambda x: round(x, 3), lo)), list(map(lambda x: round(x, 3), hi))]
# head height: from the armature's head bone if present
arm = next((o for o in sc.objects if o.type == "ARMATURE"), None)
if arm:
    hb = next((b for b in arm.data.bones if b.name.lower() in ("head", "def-spine.006", "spine.006")), None)
    if hb:
        z0 = (arm.matrix_world @ hb.head_local).z
        chin = z0 - 0.04 * H / 1.8                 # chin sits a little under the head-bone root
        stats["head_m"] = round(hi.z - chin, 3)
        stats["heads_tall"] = round(H / (hi.z - chin), 2)
print("CHARSTATS" + json.dumps(stats))

# ---- render setup
for eng in ("BLENDER_EEVEE", "BLENDER_EEVEE_NEXT"):
    try:
        sc.render.engine = eng
        break
    except TypeError:
        pass
sc.render.resolution_x = RES
sc.render.resolution_y = int(RES * 1.25)
sc.render.film_transparent = False
sc.render.image_settings.file_format = "PNG"
try:
    sc.view_settings.view_transform = "AgX"
except TypeError:
    pass
world = sc.world or bpy.data.worlds.new("sheet")
sc.world = world
world.use_nodes = True
bg = next(n for n in world.node_tree.nodes if n.type == "BACKGROUND")
bg.inputs[0].default_value = (0.18, 0.18, 0.2, 1)
bg.inputs[1].default_value = 0.6

for o in list(sc.objects):                        # hide any lights/cameras the file brought
    if o.type in ("LIGHT", "CAMERA"):
        o.hide_render = True

ctr = (lo + hi) / 2
def light(name, loc, energy, size=2.0):
    d = bpy.data.lights.new(name, "AREA")
    d.energy = energy
    d.size = size
    ob = bpy.data.objects.new(name, d)
    sc.collection.objects.link(ob)
    ob.location = ctr + Vector(loc)
    ob.rotation_euler = (ctr - ob.location).to_track_quat("-Z", "Y").to_euler()
    return ob
light("key", (-2.2, -3.0, 1.6), 600)
light("fill", (2.6, -2.0, 0.4), 220, 3)
light("rim", (0.8, 3.0, 1.8), 450)

camd = bpy.data.cameras.new("sheetcam")
camd.type = "ORTHO"
camd.ortho_scale = H * 1.12
cam = bpy.data.objects.new("sheetcam", camd)
sc.collection.objects.link(cam)
sc.camera = cam

VIEWS = [("front", 0), ("threeq", 35), ("side", 90), ("back", 180)]
def place(deg):
    a = math.radians(deg)
    cam.location = ctr + Vector((math.sin(a) * 6, -math.cos(a) * 6, 0))
    cam.rotation_euler = (ctr - cam.location).to_track_quat("-Z", "Y").to_euler()

for name, deg in VIEWS:
    place(deg)
    sc.render.filepath = os.path.join(OUT, f"view_{name}.png")
    bpy.ops.render.render(write_still=True)

# ---- wireframe pass: grey clay + wire overlay modifier on a copy
clay = bpy.data.materials.new("clay")
clay.use_nodes = True
p = next(n for n in clay.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
p.inputs["Base Color"].default_value = (0.55, 0.55, 0.58, 1)
p.inputs["Roughness"].default_value = 0.7
wire = bpy.data.materials.new("wire")
wire.use_nodes = True
p = next(n for n in wire.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
p.inputs["Base Color"].default_value = (0.02, 0.02, 0.05, 1)
for o in meshes:
    o.data.materials.clear() if o.data.users == 1 else None
    o.active_material = clay
    o.data.materials.append(wire) if o.data.users == 1 else None
    w = o.copy()
    w.data = o.data
    sc.collection.objects.link(w)
    for md in list(w.modifiers):
        if md.type not in ("ARMATURE", "MIRROR", "SHRINKWRAP"):
            w.modifiers.remove(md)
    wm = w.modifiers.new("wire", "WIREFRAME")
    wm.thickness = 0.0016 * H / 1.8
    wm.use_replace = True
    wm.material_offset = 1
for name, deg in (("wire_front", 0), ("wire_side", 90)):
    place(deg)
    sc.render.filepath = os.path.join(OUT, f"view_{name}.png")
    bpy.ops.render.render(write_still=True)

with open(os.path.join(OUT, "stats.json"), "w") as f:
    json.dump(stats, f, indent=1)

try:
    from PIL import Image
except ImportError:
    Image = None
if Image:
    names = ["front", "threeq", "side", "back", "wire_front", "wire_side"]
    ims = [Image.open(os.path.join(OUT, f"view_{n}.png")) for n in names]
    w, h = ims[0].size
    sheet = Image.new("RGB", (w * 3, h * 2))
    for i, im in enumerate(ims):
        sheet.paste(im, ((i % 3) * w, (i // 3) * h))
    sheet.save(os.path.join(OUT, "sheet.png"))
