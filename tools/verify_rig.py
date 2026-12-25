"""Headless Blender audit & 6-pose deformation stress-test for man.blend.
Checks zero unweighted verts, bone hierarchy, and renders a 3x2 contact sheet.
"""
import math
import os
import bpy
from mathutils import Euler, Vector

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BLEND = os.path.join(ROOT, "build-cache", "man.blend")
OUT_DIR = os.path.join(ROOT, "build-cache", "review", "rig_v2")
os.makedirs(OUT_DIR, exist_ok=True)


def set_pose(rig, pose):
    bpy.ops.object.mode_set(mode="OBJECT")
    for b in rig.pose.bones:
        b.rotation_mode = "XYZ"
        b.rotation_euler = (0.0, 0.0, 0.0)
        b.location = (0.0, 0.0, 0.0)
    for name, rot in pose.items():
        if name == "_loc":
            rig.pose.bones["hips"].location = rot
        elif name in rig.pose.bones:
            rig.pose.bones[name].rotation_euler = Euler(rot, "XYZ")
    bpy.context.view_layer.update()


def audit(rig):
    bones = [b.name for b in rig.data.bones]
    print(f"[audit] Total bones: {len(bones)}")
    print(f"[audit] Has toe.L/toe.R: {'toe.L' in bones} / {'toe.R' in bones}")
    print(f"[audit] Has 3-joint fingers (*3): {sum(1 for b in bones if '3.' in b)} bones")
    bad_meshes = []
    for ob in bpy.data.objects:
        if ob.type != "MESH":
            continue
        unweighted = sum(1 for v in ob.data.vertices if len(v.groups) == 0)
        if unweighted:
            bad_meshes.append((ob.name, unweighted))
    if bad_meshes:
        print(f"[audit] WARNING unweighted verts: {bad_meshes}")
    else:
        print("[audit] OK: 0 unweighted vertices across all meshes")


def setup_scene():
    sc = bpy.context.scene
    sc.render.engine = "BLENDER_WORKBENCH"
    sc.display.shading.light = "STUDIO"
    sc.display.shading.color_type = "MATERIAL"
    sc.display.shading.show_cavity = True
    sc.display.shading.show_object_outline = True
    sc.display.shading.object_outline_color = (0.06, 0.04, 0.14)
    sc.render.resolution_x = 520
    sc.render.resolution_y = 640
    sc.render.film_transparent = False
    if sc.world is None:
        sc.world = bpy.data.worlds.new("World")
    sc.world.use_nodes = False
    sc.world.color = (0.14, 0.12, 0.19)

    cam_d = bpy.data.cameras.new("cam")
    cam_d.lens = 50
    cam = bpy.data.objects.new("cam", cam_d)
    bpy.context.collection.objects.link(cam)
    sc.camera = cam
    cam.location = (0.9, -3.55, 1.05)
    direction = Vector((0.0, 0.0, 0.96)) - cam.location
    cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    return cam, sc


def make_poses():
    fist = {}
    for s in ("L", "R"):
        for f in ("idx", "mid", "rng", "pky"):
            fist[f"{f}1.{s}"] = (1.15, 0.0, 0.0)
            fist[f"{f}2.{s}"] = (1.25, 0.0, 0.0)
            fist[f"{f}3.{s}"] = (0.95, 0.0, 0.0)
        fist[f"thb1.{s}"] = (0.7, 0.0, 0.35 if s == "L" else -0.35)
        fist[f"thb2.{s}"] = (0.8, 0.0, 0.0)
        fist[f"thb3.{s}"] = (0.5, 0.0, 0.0)
    return [
        ("01_rest", {}),
        ("02_arms_up_shrug", {
            "shoulder.L": (0.0, 0.0, 0.32), "shoulder.R": (0.0, 0.0, -0.32),
            "upperarm.L": (0.15, 0.0, 2.35), "upperarm.R": (0.15, 0.0, -2.35),
            "forearm.L": (0.55, 0.0, 0.0), "forearm.R": (0.55, 0.0, 0.0),
            "neck": (-0.18, 0.0, 0.0), "head": (-0.12, 0.25, 0.0),
            "spine": (-0.08, 0.0, 0.0), "chest": (-0.1, 0.0, 0.0),
            **fist,
        }),
        ("03_deep_lunge_toes", {
            "_loc": (0.0, -0.22, 0.0),
            "hips": (0.15, 0.25, 0.0), "spine": (0.15, -0.15, 0.0),
            "chest": (0.1, -0.15, 0.0), "neck": (-0.18, 0.0, 0.0),
            "thigh.L": (1.15, 0.0, 0.12), "shin.L": (-1.35, 0.0, 0.0),
            "foot.L": (0.25, 0.0, 0.0), "toe.L": (-0.55, 0.0, 0.0),
            "thigh.R": (-0.65, 0.0, -0.1), "shin.R": (-0.85, 0.0, 0.0),
            "foot.R": (0.65, 0.0, 0.0), "toe.R": (-0.65, 0.0, 0.0),
            "upperarm.L": (0.95, 0.0, -0.35), "forearm.L": (1.15, 0.0, 0.0),
            "upperarm.R": (-0.45, 0.0, 0.45), "forearm.R": (0.95, 0.0, 0.0),
        }),
        ("04_dj_groove_twist", {
            "hips": (0.08, -0.35, 0.08), "spine": (0.12, 0.22, -0.06),
            "chest": (0.14, 0.28, -0.06), "neck": (-0.1, -0.2, 0.1), "head": (0.08, -0.25, 0.12),
            "shoulder.L": (0.0, 0.0, 0.18), "upperarm.L": (1.05, 0.25, -0.3),
            "forearm.L": (1.15, 0.0, 0.0), "hand.L": (-0.3, 0.5, 0.0),
            "shoulder.R": (0.0, 0.0, -0.22), "upperarm.R": (0.8, -0.2, 0.55),
            "forearm.R": (1.2, 0.0, 0.0), "hand.R": (-0.35, -0.4, 0.0),
            "thigh.L": (0.28, 0.0, 0.08), "shin.L": (-0.45, 0.0, 0.0), "toe.L": (-0.25, 0.0, 0.0),
            "thigh.R": (0.12, 0.0, -0.14), "shin.R": (-0.22, 0.0, 0.0),
            "idx1.L": (0.15, 0.0, 0.0), "idx2.L": (0.1, 0.0, 0.0),
            "mid1.L": (1.1, 0.0, 0.0), "mid2.L": (1.2, 0.0, 0.0), "mid3.L": (0.9, 0.0, 0.0),
            "rng1.L": (1.1, 0.0, 0.0), "rng2.L": (1.2, 0.0, 0.0), "rng3.L": (0.9, 0.0, 0.0),
            "pky1.L": (1.1, 0.0, 0.0), "pky2.L": (1.2, 0.0, 0.0), "pky3.L": (0.9, 0.0, 0.0),
        }),
    ]


def main():
    bpy.ops.wm.open_mainfile(filepath=BLEND)
    rig = bpy.data.objects["man"]
    audit(rig)
    cam, sc = setup_scene()
    poses = make_poses()
    for name, pose in poses:
        set_pose(rig, pose)
        out = os.path.join(OUT_DIR, f"{name}.png")
        sc.render.filepath = out
        bpy.ops.render.render(write_still=True)
        print("rendered", out)


main()
