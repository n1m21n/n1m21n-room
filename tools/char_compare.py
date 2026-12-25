"""Render the V3 man and a V4 candidate side by side (same ortho camera, same clay light) for fidelity checks.

  Blender -b build-cache/man.blend --python tools/char_compare.py -- <candidate.blend> <out_dir> [res]
Writes cmp_front.png, cmp_side.png, cmp_threeq.png (left: V3 as built, right: candidate in clay).
"""
import math, os, sys
import bpy
from mathutils import Vector

a = sys.argv[sys.argv.index("--") + 1:]
CAND, OUT = a[0], a[1]
RES = int(a[2]) if len(a) > 2 else 900
os.makedirs(OUT, exist_ok=True)
DX = 0.75

with bpy.data.libraries.load(CAND) as (src, dst):
    dst.objects = [n for n in src.objects]
clay = bpy.data.materials.new("clay"); clay.use_nodes = True
bs = next(n for n in clay.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
bs.inputs["Base Color"].default_value = (0.78, 0.76, 0.74, 1); bs.inputs["Roughness"].default_value = 0.55
cand = []
for o in dst.objects:
    if o is None or o.type != "MESH":
        continue
    bpy.context.scene.collection.objects.link(o)
    if o.parent is None:
        o.location.x += DX; cand.append(o)
    o.data.materials.clear(); o.data.materials.append(clay)
    for p in o.data.polygons: p.use_smooth = True

sc = bpy.context.scene
for eng in ("BLENDER_EEVEE", "BLENDER_EEVEE_NEXT"):
    try: sc.render.engine = eng; break
    except TypeError: pass
sc.render.resolution_x = int(RES * 1.3); sc.render.resolution_y = RES
sc.render.film_transparent = False
w = sc.world or bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True
bg = next(n for n in w.node_tree.nodes if n.type == "BACKGROUND"); bg.inputs[0].default_value = (0.09, 0.09, 0.1, 1); bg.inputs[1].default_value = 1
sc.view_settings.view_transform = "AgX"
for o in [o for o in sc.objects if o.type in ("LIGHT", "CAMERA")]:
    bpy.data.objects.remove(o)
def light(name, e, loc, rot):
    L = bpy.data.lights.new(name, "AREA"); L.energy = e; L.size = 3
    ob = bpy.data.objects.new(name, L); sc.collection.objects.link(ob); ob.location = loc; ob.rotation_euler = rot
light("key", 600, (2.5 + DX / 2, -3, 3), (math.radians(55), 0, math.radians(40)))
light("fill", 220, (-3 + DX / 2, -2.5, 1.5), (math.radians(70), 0, math.radians(-50)))
light("rim", 450, (DX / 2, 3.5, 3), (math.radians(-50), 0, math.radians(180)))
cd = bpy.data.cameras.new("cam"); cd.type = "ORTHO"; cd.ortho_scale = 2.6
cam = bpy.data.objects.new("cam", cd); sc.collection.objects.link(cam); sc.camera = cam
C = Vector((DX / 2, 0, 0.98))
for name, ang in (("front", 0), ("threeq", 35), ("side", 90)):
    r = math.radians(ang)
    for o in cand:  # side view: stand the candidate beside V3 along y, not behind it
        o.location.x, o.location.y = (0.0, DX) if name == "side" else (DX, 0.0)
    c = Vector((0, DX / 2, 0.98)) if name == "side" else C
    cam.location = c + Vector((math.sin(r) * 6, -math.cos(r) * 6, 0))
    cam.rotation_euler = (math.radians(90), 0, r)
    sc.render.filepath = os.path.join(OUT, f"cmp_{name}.png")
    bpy.ops.render.render(write_still=True)
print("CMP done", OUT)
