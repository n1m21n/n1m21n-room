"""Render crisp Blender EEVEE beauty & close-up joint shots for V3 man.blend."""
import os
import bpy
from mathutils import Euler, Vector

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BLEND = os.path.join(ROOT, "build-cache", "man.blend")
OUT_DIR = os.path.join(ROOT, "build-cache", "review", "v3")
os.makedirs(OUT_DIR, exist_ok=True)


def set_pose(rig, pose):
    for b in rig.pose.bones:
        b.rotation_mode = "XYZ"
        b.rotation_euler = (0.0, 0.0, 0.0)
        b.location = (0.0, 0.0, 0.0)
    for k, v in pose.items():
        if k == "_loc":
            rig.pose.bones["hips"].location = v
        elif k in rig.pose.bones:
            rig.pose.bones[k].rotation_euler = Euler(v, "XYZ")
    bpy.context.view_layer.update()


def add_light(name, loc, energy, color=(1, 1, 1), size=2.2):
    ld = bpy.data.lights.new(name, type="AREA")
    ld.energy = energy
    ld.color = color
    ld.size = size
    lo = bpy.data.objects.new(name, ld)
    bpy.context.collection.objects.link(lo)
    lo.location = loc
    lo.rotation_euler = (Vector((0, 0, 1.0)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()


def point_cam(cam, loc, target, lens=50):
    cam.data.lens = lens
    cam.location = loc
    cam.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()


def main():
    bpy.ops.wm.open_mainfile(filepath=BLEND)
    rig = bpy.data.objects["man"]
    print(f"[v3 verify] bones: {len(rig.data.bones)}")
    bad = [ob.name for ob in bpy.data.objects if ob.type == "MESH" and any(len(v.groups) == 0 for v in ob.data.vertices)]
    print(f"[v3 verify] unweighted meshes: {bad or 'NONE'}")

    sc = bpy.context.scene
    sc.render.engine = "BLENDER_EEVEE"
    sc.render.resolution_x = 640
    sc.render.resolution_y = 760
    if sc.world is None:
        sc.world = bpy.data.worlds.new("World")
    sc.world.use_nodes = True
    bg = sc.world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs[0].default_value = (0.09, 0.08, 0.13, 1.0)
        bg.inputs[1].default_value = 0.9

    add_light("Key", (2.2, -2.6, 2.4), 190, (1.0, 0.96, 0.90), 2.4)
    add_light("Fill", (-2.4, -1.8, 1.5), 75, (0.72, 0.80, 1.0), 3.0)
    add_light("Rim", (-0.6, 2.5, 2.2), 140, (0.95, 0.65, 1.0), 2.0)

    cam_d = bpy.data.cameras.new("cam")
    cam = bpy.data.objects.new("cam", cam_d)
    bpy.context.collection.objects.link(cam)
    sc.camera = cam

    # 1. Hero 3/4 rest
    set_pose(rig, {})
    point_cam(cam, (0.95, -3.1, 1.08), (0.0, 0.0, 0.98), 46)
    sc.render.filepath = os.path.join(OUT_DIR, "v3_hero_front.png")
    bpy.ops.render.render(write_still=True)

    # 2. Back 3/4 rest
    point_cam(cam, (-1.1, 2.8, 1.15), (0.0, 0.0, 0.98), 46)
    sc.render.filepath = os.path.join(OUT_DIR, "v3_back_3q.png")
    bpy.ops.render.render(write_still=True)

    # 3. Bent knee & denim twill close-up
    set_pose(rig, {
        "thigh.L": (0.85, 0.0, 0.08), "shin.L": (-1.15, 0.0, 0.0),
        "foot.L": (0.35, 0.0, 0.0), "toe.L": (-0.42, 0.0, 0.0),
        "thigh.R": (-0.25, 0.0, -0.06), "shin.R": (-0.25, 0.0, 0.0),
    })
    point_cam(cam, (1.15, -1.05, 0.56), (0.08, -0.05, 0.44), 52)
    sc.render.filepath = os.path.join(OUT_DIR, "v3_knee_closeup.png")
    bpy.ops.render.render(write_still=True)

    # 4. Arm twist + elbow bend + 3-joint fist + sleeve seam close-up
    fist = {}
    for f in ("idx", "mid", "rng", "pky"):
        fist[f"{f}1.L"] = (1.15, 0.0, 0.0)
        fist[f"{f}2.L"] = (1.25, 0.0, 0.0)
        fist[f"{f}3.L"] = (0.95, 0.0, 0.0)
    fist["thb1.L"] = (0.65, 0.0, 0.35)
    fist["thb2.L"] = (0.75, 0.0, 0.0)
    set_pose(rig, {
        "shoulder.L": (0.0, 0.0, 0.16),
        "upperarm.L": (0.65, 0.20, -0.35),
        "forearm.L": (1.15, 0.0, 0.0),
        "hand.L": (-0.20, 0.85, 0.0),   # heavy wrist twist to test forearm_twist bone!
        "shoulder.R": (0.0, 0.0, -0.05),
        "upperarm.R": (0.12, 0.0, 0.15),
        **fist,
    })
    point_cam(cam, (0.95, -1.45, 1.18), (0.14, -0.05, 1.16), 52)
    sc.render.filepath = os.path.join(OUT_DIR, "v3_arm_closeup.png")
    bpy.ops.render.render(write_still=True)

    print("Rendered 4 V3 EEVEE shots ->", OUT_DIR)


main()
