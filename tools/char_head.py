"""Head close-ups for face work: front, 3/4, side, low 3/4.  Preview materials only (skin, dark glossy eyes,
lid, nose, mouth by material name if present).
  Blender -b -Y <file.blend> --python tools/char_head.py -- <out_dir> [res]
"""
import math, os, sys
import bpy
from mathutils import Vector

a = sys.argv[sys.argv.index("--") + 1:]
OUT = a[0]; RES = int(a[1]) if len(a) > 1 else 800
os.makedirs(OUT, exist_ok=True)
sc = bpy.context.scene
for eng in ("BLENDER_EEVEE", "BLENDER_EEVEE_NEXT"):
    try: sc.render.engine = eng; break
    except TypeError: pass
sc.render.resolution_x = sc.render.resolution_y = RES
sc.view_settings.view_transform = "Standard"; sc.view_settings.look = "None"


def mat(name, col, rough=0.5, coat=0.0, sss=0.0):
    m = bpy.data.materials.get("prev_" + name) or bpy.data.materials.new("prev_" + name)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = (*col, 1); b.inputs["Roughness"].default_value = rough
    if "Coat Weight" in b.inputs: b.inputs["Coat Weight"].default_value = coat
    if sss and "Subsurface Weight" in b.inputs:
        b.inputs["Subsurface Weight"].default_value = sss
        b.inputs["Subsurface Radius"].default_value = (0.02, 0.008, 0.005)
    return m


PREV = {"skin": mat("skin", (0.86, 0.45, 0.42), 0.5, sss=0.15), "eye": mat("eye", (0.01, 0.01, 0.012), 0.05, 1.0),
        "lid": mat("lid", (0.82, 0.78, 0.86), 0.55), "nose": mat("nose", (0.80, 0.27, 0.30), 0.45, sss=0.15),
        "mouth": mat("mouth", (0.95, 0.80, 0.30), 0.4), "ink": mat("ink", (0.01, 0.01, 0.01), 0.6)}
for o in sc.objects:
    if o.type != "MESH": continue
    key = "eye" if o.name.startswith("eye") else None
    for n in ("mouth", "brow", "ink"):
        if o.name.startswith(n): key = "ink" if n in ("brow", "ink") else n
    if key and not o.data.materials:
        o.data.materials.append(PREV[key]); continue
    if not o.data.materials:
        o.data.materials.append(PREV["skin"])
    for p in o.data.polygons: p.use_smooth = True
    if o.name == "body" and not any(md.type == "SUBSURF" for md in o.modifiers):
        o.modifiers.new("sub", "SUBSURF").levels = 1
        o.modifiers["sub"].render_levels = 2

w = sc.world or bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True
bg = next(n for n in w.node_tree.nodes if n.type == "BACKGROUND"); bg.inputs[0].default_value = (0.12, 0.12, 0.14, 1)
for o in [o for o in sc.objects if o.type in ("LIGHT", "CAMERA")]: bpy.data.objects.remove(o)
body = bpy.data.objects["body"]
zs = [(body.matrix_world @ v.co) for v in body.data.vertices]
top = max(v.z for v in zs)
C = Vector((0, 0, top - 0.17))
def light(n, e, loc):
    L = bpy.data.lights.new(n, "AREA"); L.energy = e; L.size = 0.8
    ob = bpy.data.objects.new(n, L); sc.collection.objects.link(ob); ob.location = C + Vector(loc)
    ob.rotation_euler = (C - ob.location).to_track_quat("-Z", "Y").to_euler()
light("key", 60, (0.9, -1.2, 0.7)); light("fill", 18, (-1.2, -1.0, 0.1)); light("rim", 45, (0.3, 1.2, 0.6))
cd = bpy.data.cameras.new("c"); cd.lens = 85
cam = bpy.data.objects.new("c", cd); sc.collection.objects.link(cam); sc.camera = cam
for name, ang, el in (("front", 0, 0), ("threeq", 35, 0), ("side", 90, 0), ("low", -30, -15)):
    r, e = math.radians(ang), math.radians(el)
    d = 1.45
    cam.location = C + Vector((math.sin(r) * math.cos(e) * d, -math.cos(r) * math.cos(e) * d, math.sin(e) * d))
    cam.rotation_euler = (C - cam.location).to_track_quat("-Z", "Y").to_euler()
    sc.render.filepath = os.path.join(OUT, f"head_{name}.png")
    bpy.ops.render.render(write_still=True)
