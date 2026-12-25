"""Build the V3 studio-quality 3D character:
- 70-bone anatomical rig (pelvis, 3-segment spine, 2-segment neck, jaw, clavicles,
  upperarm/forearm/thigh/shin TWIST bones with automatic COPY_ROTATION constraints,
  3-joint fingers on all 5 digits, ball-to-toe foot rig, multi-strand hair/hem springs)
- Sculpted continuous garment topology (NO sausage SKIN tubes, NO floating sleeves):
  sloped-shoulder torso with rolled hem, connected pelvis + sculpted knees & calves,
  anatomical arms with elbow bend loops, ribbed collar, detailed high-top boots.
- Full UV-mapped 1024x1024 PBR cloth textures (cotton jersey liquid tee, diagonal
  indigo denim twill with fade & gold stitching, ribbed knit collar, pebbled leather,
  rubber tread sole) packed into man.blend AND exported cleanly to man.glb.

Run headless:
  /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python tools/build_man_v3.py
"""
import math
import os

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector
from mathutils.bvhtree import BVHTree

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_GLB = os.path.join(ROOT, "site", "public", "media", "man", "man.glb")
OUT_BLEND = os.path.join(ROOT, "build-cache", "man.blend")
TEX_DIR = os.path.join(ROOT, "site", "public", "media", "man", "textures")


def lerp(a, b, t):
    return a + (b - a) * t


def smooth(e0, e1, x):
    t = max(0.0, min(1.0, (x - e0) / (e1 - e0)))
    return t * t * (3.0 - 2.0 * t)


def along(co, a, b):
    ab = b - a
    return (co - a).dot(ab) / max(ab.length_squared, 1e-8)


def srgb(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c] + [1.0]


# ------------------------------------------------------------------ 1. Joints (m)
J = dict(
    hips=(0.0, 0.0, 0.96),
    pelvis=(0.0, 0.0, 0.91),
    spine=(0.0, 0.0, 1.06),
    spine_mid=(0.0, 0.0, 1.19),
    chest=(0.0, 0.0, 1.31),
    neck=(0.0, 0.0, 1.43),
    neck_upper=(0.0, -0.004, 1.485),
    head=(0.0, -0.008, 1.52),
    top=(0.0, -0.008, 1.89),
    jaw=(0.0, -0.025, 1.555),
    jaw_t=(0.0, -0.105, 1.52),
    hairp=(0.0, 0.015, 1.71), hairt=(0.0, 0.015, 1.52),
    hair_lp=(0.14, 0.01, 1.69), hair_lt=(0.16, 0.02, 1.50),
    hair_rp=(-0.14, 0.01, 1.69), hair_rt=(-0.16, 0.02, 1.50),
    hair_bp=(0.0, 0.13, 1.69), hair_bt=(0.0, 0.15, 1.49),
    hemp=(0.0, 0.0, 1.08), hemt=(0.0, 0.0, 0.90),
    hem_fp=(0.0, -0.09, 1.07), hem_ft=(0.0, -0.105, 0.90),
    hem_bp=(0.0, 0.09, 1.07), hem_bt=(0.0, 0.105, 0.90),
)
for s, x in (("L", 1), ("R", -1)):
    sh = Vector((x * 0.168, 0.0, 1.395))
    el = Vector((x * 0.218, 0.018, 1.155))
    wr = Vector((x * 0.244, -0.006, 0.925))
    fi = Vector((x * 0.252, -0.015, 0.755))
    hip = Vector((x * 0.092, 0.0, 0.935))
    kn = Vector((x * 0.098, -0.016, 0.525))
    an = Vector((x * 0.102, 0.014, 0.115))
    ball = Vector((x * 0.104, -0.105, 0.042))
    toe = Vector((x * 0.106, -0.192, 0.040))
    J.update({
        f"cl.{s}": (x * 0.040, 0.004, 1.380),
        f"sh.{s}": tuple(sh),
        f"sh_tw.{s}": tuple(lerp(sh, el, 0.5)),
        f"el.{s}": tuple(el),
        f"el_tw.{s}": tuple(lerp(el, wr, 0.5)),
        f"wr.{s}": tuple(wr),
        f"fi.{s}": tuple(fi),
        f"hip.{s}": tuple(hip),
        f"th_tw.{s}": tuple(lerp(hip, kn, 0.5)),
        f"kn.{s}": tuple(kn),
        f"shn_tw.{s}": tuple(lerp(kn, an, 0.5)),
        f"an.{s}": tuple(an),
        f"ball.{s}": tuple(ball),
        f"toe.{s}": tuple(toe),
    })

V = lambda k: Vector(J[k])

BONES = [
    ("hips", "hips", "spine", None),
    ("pelvis", "hips", "pelvis", "hips"),
    ("spine", "spine", "spine_mid", "hips"),
    ("spine_mid", "spine_mid", "chest", "spine"),
    ("chest", "chest", "neck", "spine_mid"),
    ("neck", "neck", "neck_upper", "chest"),
    ("neck_upper", "neck_upper", "head", "neck"),
    ("head", "head", "top", "neck_upper"),
    ("jaw", "jaw", "jaw_t", "head"),
    ("hair", "hairp", "hairt", "head"),
    ("hair_l", "hair_lp", "hair_lt", "head"),
    ("hair_r", "hair_rp", "hair_rt", "head"),
    ("hair_b", "hair_bp", "hair_bt", "head"),
    ("hem", "hemp", "hemt", "hips"),
    ("hem_f", "hem_fp", "hem_ft", "hips"),
    ("hem_b", "hem_bp", "hem_bt", "hips"),
]
for s in "LR":
    BONES += [
        (f"shoulder.{s}", f"cl.{s}", f"sh.{s}", "chest"),
        (f"upperarm.{s}", f"sh.{s}", f"el.{s}", f"shoulder.{s}"),
        (f"upperarm_twist.{s}", f"sh_tw.{s}", f"el.{s}", f"upperarm.{s}"),
        (f"forearm.{s}", f"el.{s}", f"wr.{s}", f"upperarm.{s}"),
        (f"forearm_twist.{s}", f"el_tw.{s}", f"wr.{s}", f"forearm.{s}"),
        (f"hand.{s}", f"wr.{s}", f"fi.{s}", f"forearm.{s}"),
        (f"thigh.{s}", f"hip.{s}", f"kn.{s}", "hips"),
        (f"thigh_twist.{s}", f"th_tw.{s}", f"kn.{s}", f"thigh.{s}"),
        (f"shin.{s}", f"kn.{s}", f"an.{s}", f"thigh.{s}"),
        (f"shin_twist.{s}", f"shn_tw.{s}", f"an.{s}", f"shin.{s}"),
        (f"foot.{s}", f"an.{s}", f"ball.{s}", f"shin.{s}"),
        (f"toe.{s}", f"ball.{s}", f"toe.{s}", f"foot.{s}"),
    ]

FINGERS = ("idx", "mid", "rng", "pky")
HK = 1.32
HAND_PARTS = {}


def hand_joints(s):
    x = 1 if s == "L" else -1
    wr, fi = V(f"wr.{s}"), V(f"fi.{s}")
    d = (fi - wr).normalized()
    side, fwd, k = Vector((1, 0, 0)), Vector((0, -1, 0)), HK
    fingers = {}
    for i, off in enumerate((-0.03, -0.01, 0.01, 0.03)):
        L = (0.070, 0.082, 0.078, 0.062)[i] * k
        b = wr + d * 0.074 * k + fwd * (-off * k)
        fingers[FINGERS[i]] = [b, b + d * L * 0.44, b + d * L * 0.74, b + d * L]
    tb = wr + (d * 0.03 + fwd * 0.03 + side * x * -0.012) * k
    fingers["thb"] = [tb, tb + (d * 0.028 + fwd * 0.016) * k, tb + (d * 0.048 + fwd * 0.022) * k, tb + (d * 0.066 + fwd * 0.026) * k]
    return wr, wr + d * 0.07 * k, fingers


FINGER_BONES = []
for _s in "LR":
    _, _, _f = hand_joints(_s)
    for _n, (_a, _b, _c, _d) in _f.items():
        FINGER_BONES += [
            (f"{_n}1.{_s}", _a, _b, f"hand.{_s}"),
            (f"{_n}2.{_s}", _b, _c, f"{_n}1.{_s}"),
            (f"{_n}3.{_s}", _c, _d, f"{_n}2.{_s}"),
        ]


# ------------------------------------------------------------------ 2. PBR Materials
PAL = dict(
    skin="#F7A39F", tee="#3B2BB0", pants="#3A49C9", boot="#141026", sole="#E8263F",
    lace="#E8263F", hair="#1A1438", hair_hi="#7FA6FF", collar="#B8B5F0", face="#F7A39F", ear="#F7A39F",
)


def _load_img(name, non_color=False):
    path = os.path.join(TEX_DIR, name)
    if not os.path.exists(path):
        return None
    img = bpy.data.images.load(path, check_existing=True)
    if non_color:
        img.colorspace_settings.name = "Non-Color"
    return img


def make_mat(name, albedo=None, normal=None, rough=None, rough_val=0.82, spec=0.35, norm_str=1.0):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = srgb(PAL[name])
    bsdf.inputs["Roughness"].default_value = rough_val
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = spec
    m.diffuse_color = srgb(PAL[name])

    if albedo:
        img = _load_img(albedo, False)
        if img:
            tex = nt.nodes.new("ShaderNodeTexImage")
            tex.image = img
            nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    if rough:
        img = _load_img(rough, True)
        if img:
            tex = nt.nodes.new("ShaderNodeTexImage")
            tex.image = img
            nt.links.new(tex.outputs["Color"], bsdf.inputs["Roughness"])
    if normal:
        img = _load_img(normal, True)
        if img:
            tex = nt.nodes.new("ShaderNodeTexImage")
            tex.image = img
            nmap = nt.nodes.new("ShaderNodeNormalMap")
            nmap.inputs["Strength"].default_value = norm_str
            nt.links.new(tex.outputs["Color"], nmap.inputs["Color"])
            nt.links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])
    return m


def build_materials():
    make_mat("tee", "tee_albedo.png", "tee_normal.png", "tee_rough.png", rough_val=0.86, spec=0.18, norm_str=1.1)
    make_mat("collar", "collar_albedo.png", "collar_normal.png", None, rough_val=0.90, spec=0.15, norm_str=1.2)
    make_mat("pants", "jeans_albedo.png", "jeans_normal.png", "jeans_rough.png", rough_val=0.88, spec=0.15, norm_str=1.25)
    make_mat("boot", "boot_albedo.png", "boot_normal.png", "boot_rough.png", rough_val=0.45, spec=0.52, norm_str=0.95)
    make_mat("sole", "sole_albedo.png", "sole_normal.png", None, rough_val=0.72, spec=0.28, norm_str=1.0)
    make_mat("lace", None, None, None, rough_val=0.85, spec=0.18)
    make_mat("skin", None, None, None, rough_val=0.62, spec=0.28)
    make_mat("face", None, None, None, rough_val=0.62, spec=0.26)
    make_mat("ear", None, None, None, rough_val=0.62, spec=0.26)
    make_mat("hair", None, None, None, rough_val=0.55, spec=0.35)
    make_mat("hair_hi", None, None, None, rough_val=0.38, spec=0.55)


# ------------------------------------------------------------------ 3. Mesh Helpers + Cylindrical UV
def finish(name, bm, mat, uv_mode=None, uv_scale=(1.0, 1.0), smooth_sh=True):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    if uv_mode == "cyl_mirror":
        # Seamless mirrored cylindrical wrap: eliminates the hard vertical seam down the center back
        uv = bm.loops.layers.uv.verify()
        zs = [v.co.z for v in bm.verts]
        z0, z1 = min(zs), max(zs)
        dz = max(z1 - z0, 1e-4)
        xs = [v.co.x for v in bm.verts]
        cx = 0.5 * (min(xs) + max(xs))
        for f in bm.faces:
            for l in f.loops:
                co = l.vert.co
                ang = math.atan2(co.x - cx, -co.y)
                u = (abs(ang) / math.pi) * uv_scale[0]
                v = ((co.z - z0) / dz) * uv_scale[1]
                l[uv].uv = (u, v)
    elif uv_mode == "cyl":
        uv = bm.loops.layers.uv.verify()
        zs = [v.co.z for v in bm.verts]
        z0, z1 = min(zs), max(zs)
        dz = max(z1 - z0, 1e-4)
        xs = [v.co.x for v in bm.verts]
        cx = 0.5 * (min(xs) + max(xs))
        for f in bm.faces:
            for l in f.loops:
                co = l.vert.co
                ang = math.atan2(co.y, co.x - cx)
                u = (ang / (2.0 * math.pi) + 0.5) * uv_scale[0]
                v = ((co.z - z0) / dz) * uv_scale[1]
                l[uv].uv = (u, v)
    elif uv_mode == "box":
        uv = bm.loops.layers.uv.verify()
        for f in bm.faces:
            n = f.normal
            ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
            for l in f.loops:
                co = l.vert.co
                if az >= ax and az >= ay:
                    u, v = co.x, co.y
                elif ax >= ay:
                    u, v = co.y, co.z
                else:
                    u, v = co.x, co.z
                l[uv].uv = (u * uv_scale[0], v * uv_scale[1])

    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    me.materials.append(bpy.data.materials[mat])
    for p in me.polygons:
        p.use_smooth = smooth_sh
    return ob


def loft_rings(bm, secs, n=28, cx_fn=None, cy_fn=None, bump_fn=None, p=2.6):
    rings = []
    for z, hx, hy in secs:
        cx = cx_fn(z) if cx_fn else 0.0
        cy = cy_fn(z) if cy_fn else 0.0
        ring = []
        for i in range(n):
            t = i / n * 2.0 * math.pi
            ct, st = math.cos(t), math.sin(t)
            x = math.copysign(abs(ct) ** (2.0 / p), ct) * hx
            y = math.copysign(abs(st) ** (2.0 / p), st) * hy
            if bump_fn:
                dx, dy, dz = bump_fn(t, z, x, y)
                x += dx; y += dy; dz_ = dz
            else:
                dz_ = 0.0
            ring.append(bm.verts.new(Vector((cx + x, cy + y, z + dz_))))
        rings.append(ring)
    for r0, r1 in zip(rings, rings[1:]):
        for i in range(n):
            bm.faces.new((r0[i], r0[(i + 1) % n], r1[(i + 1) % n], r1[i]))
    return rings


def loft_axis(bm, pts_r, n=20):
    """Loft a smooth anatomical tube along (point, rx, ry, bulge_fwd) tuples with UVs."""
    rings = []
    for k, (pt, rx, ry, fwd_shift) in enumerate(pts_r):
        if k == 0:
            tan = (pts_r[1][0] - pt).normalized()
        elif k == len(pts_r) - 1:
            tan = (pt - pts_r[k - 1][0]).normalized()
        else:
            tan = (pts_r[k + 1][0] - pts_r[k - 1][0]).normalized()
        ref = Vector((0, -1, 0)) if abs(tan.dot(Vector((0, -1, 0)))) < 0.9 else Vector((1, 0, 0))
        ax = ref.cross(tan).normalized()
        ay = tan.cross(ax).normalized()
        c = pt + ay * fwd_shift
        ring = []
        for i in range(n):
            ang = i / n * 2.0 * math.pi
            co = c + ax * (math.cos(ang) * rx) + ay * (math.sin(ang) * ry)
            ring.append(bm.verts.new(co))
        rings.append(ring)
    for r0, r1 in zip(rings, rings[1:]):
        for i in range(n):
            bm.faces.new((r0[i], r0[(i + 1) % n], r1[(i + 1) % n], r1[i]))
    return rings


def skin_mesh(name, verts, edges, radii, mat, subd=2, root=0):
    me = bpy.data.meshes.new(name + "_src")
    me.from_pydata([tuple(v) for v in verts], edges, [])
    ob = bpy.data.objects.new(name + "_src", me)
    bpy.context.collection.objects.link(ob)
    sk = ob.modifiers.new("skin", "SKIN")
    sk.branch_smoothing = 0.65
    for i, r in enumerate(radii):
        r = r if isinstance(r, (tuple, list)) else (r, r)
        me.skin_vertices[0].data[i].radius = r
        me.skin_vertices[0].data[i].use_root = i == root
    ob.modifiers.new("sub", "SUBSURF").levels = subd
    dg = bpy.context.evaluated_depsgraph_get()
    bm = bmesh.new()
    bm.from_mesh(ob.evaluated_get(dg).to_mesh())
    bpy.data.objects.remove(ob)
    return finish(name, bm, mat, uv_mode="box", uv_scale=(2.0, 2.0))


# ------------------------------------------------------------------ 4. Sculpted Character Parts
def build_tee():
    """Relaxed boxy-yet-anatomical tee with rolled hem, chest contour, sloped shoulders, and dense bend loops."""
    bm = bmesh.new()
    secs = [
        (0.885, 0.158, 0.104),   # inner hem lip cleanly overlapping jeans waistband
        (0.900, 0.168, 0.112),   # rolled hem rim
        (0.928, 0.164, 0.108),
        (0.980, 0.150, 0.098),
        (1.045, 0.140, 0.092),   # natural waist
        (1.115, 0.139, 0.092),
        (1.190, 0.146, 0.096),   # lower ribcage
        (1.265, 0.156, 0.102),   # pec / chest fullness
        (1.330, 0.168, 0.102),   # upper chest
        (1.380, 0.174, 0.096),   # broad shoulder line
        (1.412, 0.154, 0.088),   # shoulder slope
        (1.430, 0.112, 0.075),   # trapezius slope
        (1.440, 0.068, 0.059),   # neck opening
    ]
    def chest_bump(t, z, x, y):
        # subtle front chest fullness + gentle back scapulae
        front = max(0.0, -math.sin(t))
        back = max(0.0, math.sin(t))
        dz = -0.012 * (abs(math.cos(t)) ** 2) * smooth(1.34, 1.43, z)
        dy = -0.012 * front * math.exp(-((z - 1.29) / 0.08) ** 2) + 0.008 * back * math.exp(-((z - 1.31) / 0.09) ** 2)
        return 0.0, dy, dz

    rings = loft_rings(bm, secs, n=32, bump_fn=chest_bump, p=2.7)
    bm.faces.new(list(reversed(rings[0])))
    tee = finish("tee", bm, "tee", uv_mode="cyl_mirror", uv_scale=(1.0, 1.0))

    # Integrated relaxed short sleeves anchored smoothly inside the shoulder torso (no pointy wing tips)
    sleeves = []
    for s, x in (("L", 1), ("R", -1)):
        sh, el = V(f"sh.{s}"), V(f"el.{s}")
        a = sh + Vector((-x * 0.045, 0.0, -0.022))   # anchored smoothly into shoulder without jutting up
        b = lerp(sh, el, 0.54)
        bm = bmesh.new()
        pts_r = [
            (lerp(a, b, 0.0),  0.068, 0.072, 0.0),
            (lerp(a, b, 0.22), 0.076, 0.078, 0.0),
            (lerp(a, b, 0.55), 0.078, 0.080, 0.0),
            (lerp(a, b, 0.85), 0.076, 0.078, 0.0),
            (lerp(a, b, 0.96), 0.078, 0.080, 0.0),   # subtle rolled sleeve cuff
            (lerp(a, b, 1.0),  0.070, 0.072, 0.0),   # clean inward turn
        ]
        loft_axis(bm, pts_r, n=24)
        sleeves.append(finish(f"sleeve.{s}", bm, "tee", uv_mode="cyl", uv_scale=(0.8, 0.5)))

    # Ribbed collar band around the neck base
    bm = bmesh.new()
    c_secs = [
        (1.425, 0.080, 0.070),
        (1.438, 0.078, 0.068),
        (1.454, 0.068, 0.060),
        (1.460, 0.061, 0.054),
    ]
    loft_rings(bm, c_secs, n=32, cy_fn=lambda z: -0.004, p=2.2)
    collar = finish("collar", bm, "collar", uv_mode="cyl", uv_scale=(2.2, 0.6))
    return [tee] + sleeves + [collar]


def build_arms():
    """Sculpted anatomical arms: deltoid taper, bicep fullness, defined elbow crease, forearm taper, oval wrist."""
    objs = []
    for s in "LR":
        sh, el, wr = V(f"sh.{s}"), V(f"el.{s}"), V(f"wr.{s}")
        d_el = (el - sh).normalized()
        d_wr = (wr - el).normalized()
        pts_r = [
            (lerp(sh, el, 0.24), 0.054, 0.056, 0.0),    # buried in sleeve
            (lerp(sh, el, 0.45), 0.056, 0.058, -0.004), # bicep peak
            (lerp(sh, el, 0.72), 0.050, 0.052, 0.0),    # lower bicep taper
            (lerp(sh, el, 0.88), 0.048, 0.049, 0.004),  # elbow approach loop
            (el,                 0.047, 0.050, 0.008),  # elbow joint (subtle olecranon back bump)
            (lerp(el, wr, 0.14), 0.049, 0.050, 0.002),  # elbow exit loop
            (lerp(el, wr, 0.34), 0.052, 0.050, -0.003), # forearm brachioradialis fullness
            (lerp(el, wr, 0.68), 0.043, 0.040, 0.0),    # mid forearm taper
            (lerp(el, wr, 0.90), 0.038, 0.033, 0.0),    # wrist oval
            (wr + d_wr * 0.015,  0.036, 0.031, 0.0),    # cap buried in palm
        ]
        bm = bmesh.new()
        rings = loft_axis(bm, pts_r, n=24)
        bm.faces.new(rings[-1])
        objs.append(finish(f"arm.{s}", bm, "skin", uv_mode="cyl", uv_scale=(1.0, 1.0)))
        objs += build_hand(s)
    return objs


def build_hand(s):
    k = HK
    wr, knuck, fingers = hand_joints(s)
    d = (knuck - wr).normalized()
    dA = (wr - V(f"el.{s}")).normalized()
    palm = skin_mesh(
        f"hand.{s}",
        [wr - dA * 0.042, wr + d * 0.012, lerp(wr, knuck, 0.55), knuck + d * 0.006],
        [(0, 1), (1, 2), (2, 3)],
        [(0.030, 0.025), (0.026 * k, 0.019 * k), (0.042 * k, 0.020 * k), (0.045 * k, 0.019 * k)],
        "skin", subd=2,
    )
    HAND_PARTS[palm.name] = ("wrist", f"forearm_twist.{s}", f"hand.{s}", wr, knuck)
    out = [palm]
    for n in FINGERS + ("thb",):
        b, m1, m2, t = fingers[n]
        root = b - (m1 - b).normalized() * 0.018 * k
        r = (0.0142, 0.0134, 0.0124, 0.0112) if n != "thb" else (0.0172, 0.0150, 0.0134, 0.0118)
        f = skin_mesh(f"finger.{n}.{s}", [root, m1, m2, t], [(0, 1), (1, 2), (2, 3)], [x * k for x in r], "skin", subd=2)
        HAND_PARTS[f.name] = ("blend3", f"{n}1.{s}", f"{n}2.{s}", f"{n}3.{s}", root, t, m1, m2)
        out.append(f)
    return out


def build_neck():
    """Sculpted anatomical neck anchored cleanly into torso chest & head base."""
    bm = bmesh.new()
    secs = [
        (1.365, 0.068, 0.060),  # inside chest
        (1.410, 0.056, 0.052),  # base
        (1.445, 0.052, 0.049),  # mid neck (slight taper)
        (1.485, 0.052, 0.050),  # upper neck
        (1.530, 0.056, 0.054),  # inside skull
    ]
    loft_rings(bm, secs, n=24, cy_fn=lambda z: lerp(0.004, -0.006, smooth(1.38, 1.52, z)), p=2.1)
    return [finish("neck", bm, "skin", uv_mode="cyl", uv_scale=(1.0, 0.6))]


def build_jeans():
    """Connected pelvis block + sculpted anatomical thighs, DEFINED KNEES (patella + bend loops), tapered calves, cuffed hems."""
    objs = []
    # Continuous pelvis bridge joining hips seamlessly under the tee hem (NO gap between legs!)
    bm = bmesh.new()
    p_secs = [
        (0.835, 0.156, 0.104),   # lower crotch saddle
        (0.875, 0.164, 0.108),   # glute curve
        (0.915, 0.152, 0.098),   # hip crest tucked cleanly under tee
        (0.955, 0.138, 0.088),   # waistband well inside tee hem
    ]
    def glute_bump(t, z, x, y):
        back = max(0.0, math.sin(t))
        return 0.0, 0.014 * back * math.exp(-((z - 0.895) / 0.05) ** 2), 0.0
    rings = loft_rings(bm, p_secs, n=32, bump_fn=glute_bump, p=2.5)
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    objs.append(finish("pelvis", bm, "pants", uv_mode="cyl", uv_scale=(1.6, 0.45)))

    # Sculpted legs with explicit thigh, KNEE (patella forward bump + dense loops), calf, and cuffed hem
    for s in "LR":
        hip, kn, an = V(f"hip.{s}"), V(f"kn.{s}"), V(f"an.{s}")
        pts_r = [
            (hip + Vector((0, 0, -0.008)), 0.076, 0.084, 0.0),   # tucked cleanly inside pelvis
            (hip + Vector((0, 0, -0.045)), 0.082, 0.088, 0.004), # upper thigh
            (lerp(hip, kn, 0.35),          0.080, 0.084, 0.0),   # mid thigh
            (lerp(hip, kn, 0.72),          0.074, 0.076, -0.004),# lower thigh taper
            (lerp(hip, kn, 0.88),          0.070, 0.072, -0.010),# upper knee bend loop
            (kn,                           0.068, 0.074, -0.018),# SCULPTED KNEE (patella forward)
            (lerp(kn, an, 0.10),           0.069, 0.072, -0.008),# lower knee bend loop
            (lerp(kn, an, 0.30),           0.073, 0.075, 0.010), # calf muscle fullness (back)
            (lerp(kn, an, 0.65),           0.069, 0.070, 0.004), # lower shin taper
            (lerp(kn, an, 0.84),           0.072, 0.073, 0.0),   # pant hem cuff clear of boot collar
            (an + Vector((0, -0.006, 0.072)), 0.070, 0.071, 0.0),# rolled hem lip
        ]
        bm = bmesh.new()
        loft_axis(bm, pts_r, n=28)
        objs.append(finish(f"jeans.{s}", bm, "pants", uv_mode="cyl", uv_scale=(1.0, 2.2)))
    return objs


SOLE_T = 0.034


def foot_outline(s, n=40):
    an, toe = V(f"an.{s}"), V(f"toe.{s}")
    x0, heel_y, toe_y = an.x, 0.085, toe.y - 0.038
    L = heel_y - toe_y
    W = [(0.0, 0.0), (0.03, 0.031), (0.1, 0.042), (0.25, 0.044), (0.45, 0.040), (0.68, 0.051),
         (0.82, 0.051), (0.93, 0.041), (0.985, 0.022), (1.0, 0.0)]

    def hw(u):
        for (u0, w0), (u1, w1) in zip(W, W[1:]):
            if u0 <= u <= u1:
                t = (u - u0) / (u1 - u0)
                return w0 + (w1 - w0) * (0.5 - 0.5 * math.cos(math.pi * t)) if u1 > 0.9 or u0 < 0.05 else w0 + (w1 - w0) * t
        return 0.0

    sx = 1 if s == "L" else -1
    left, right = [], []
    for i in range(n + 1):
        u = 0.5 - 0.5 * math.cos(math.pi * i / n)
        y = heel_y - u * L
        w = hw(u)
        bulge = 0.004 * math.sin(math.pi * min(1, max(0, (u - 0.55) / 0.4)))
        left.append((x0 + sx * (w + bulge), y))
        right.append((x0 - sx * w * 0.94, y))
    return left + right[::-1][1:-1], heel_y, toe_y


def toe_spring(y, heel_y, toe_y):
    u = (heel_y - y) / (heel_y - toe_y)
    return 0.022 * max(0.0, (u - 0.72) / 0.28) ** 2


def build_boots():
    objs = []
    for s in "LR":
        an = V(f"an.{s}")
        pts, heel_y, toe_y = foot_outline(s)
        bm = bmesh.new()
        lo = [bm.verts.new((x, y, 0.004 + toe_spring(y, heel_y, toe_y))) for x, y in pts]
        hi = [bm.verts.new((x, y, 0.004 + SOLE_T + toe_spring(y, heel_y, toe_y) * 0.85)) for x, y in pts]
        for i in range(len(lo)):
            bm.faces.new((lo[i], lo[(i + 1) % len(lo)], hi[(i + 1) % len(hi)], hi[i]))
        bm.faces.new(list(reversed(lo)))
        bm.faces.new(hi)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        rim = [e for e in bm.edges if any(len(f.verts) > 4 for f in e.link_faces)]
        bmesh.ops.bevel(bm, geom=rim, offset=0.007, segments=3, affect="EDGES", profile=0.5)
        sole = finish(f"sole.{s}", bm, "sole", uv_mode="box", uv_scale=(4.0, 4.0))

        top = SOLE_T + 0.002
        L = heel_y - toe_y
        sx = 1 if s == "L" else -1
        SECS = [(0.02, 0.62, 0.105), (0.08, 0.90, 0.110), (0.25, 0.94, 0.102), (0.42, 0.92, 0.086),
                (0.60, 0.95, 0.064), (0.75, 0.96, 0.050), (0.88, 0.88, 0.042), (0.96, 0.62, 0.034), (0.995, 0.25, 0.022)]
        bm = bmesh.new()
        rings = []
        for u, wf, h in SECS:
            y = heel_y - u * L
            xs = [x for x, yy in pts if abs(yy - y) < L * 0.04] or [an.x]
            outer = max(xs) if sx > 0 else min(xs)
            inner = min(xs) if sx > 0 else max(xs)
            cx = (outer + inner) * 0.5
            hw = abs(outer - inner) * 0.5 * wf
            z0 = top + toe_spring(y, heel_y, toe_y) * 0.85 - 0.01
            c = Vector((cx, y, z0 + h * 0.5))
            ring = []
            for i in range(24):
                t = i / 24 * 2 * math.pi
                ct, st = math.cos(t), math.sin(t)
                vx = math.copysign(abs(ct) ** (2 / 3.2), ct) * hw
                vz = math.copysign(abs(st) ** (2 / 3.2), st) * (h * 0.5 + 0.006)
                ring.append(bm.verts.new(c + Vector((vx, 0.0, vz))))
            rings.append(ring)
        for r0, r1 in zip(rings, rings[1:]):
            for i in range(24):
                bm.faces.new((r0[i], r0[(i + 1) % 24], r1[(i + 1) % 24], r1[i]))
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])
        upper = finish(f"boot.{s}", bm, "boot", uv_mode="box", uv_scale=(3.5, 3.5))

        bm = bmesh.new()
        cc = Vector((an.x, 0.028, 0.0))
        loft_rings(bm, [(0.085, 0.052, 0.059), (0.145, 0.052, 0.057), (0.195, 0.055, 0.059), (0.218, 0.058, 0.062)],
                   n=24, cx_fn=lambda z: cc.x, cy_fn=lambda z: cc.y, p=2.4)
        collar = finish(f"boot_collar.{s}", bm, "boot", uv_mode="cyl", uv_scale=(1.2, 0.8))

        bm = bmesh.new()
        for i, u in enumerate((0.30, 0.38, 0.46, 0.54)):
            y = heel_y - u * L
            h = next(hh for uu, _, hh in SECS if uu >= u)
            zt = top - 0.01 + h + 0.011 - (u - 0.30) * 0.02
            g = bmesh.ops.create_cube(bm, size=1)["verts"]
            bmesh.ops.scale(bm, vec=(0.056, 0.013, 0.01), verts=g)
            bmesh.ops.rotate(bm, verts=g, cent=Vector((0, 0, 0)), matrix=Matrix.Rotation(-0.35 + (u - 0.30) * 0.5, 3, "X"))
            bmesh.ops.translate(bm, verts=g, vec=(an.x - sx * 0.002, y, zt))
        laces = finish(f"lace.{s}", bm, "lace", smooth_sh=False)
        objs += [upper, collar, sole, laces]
    return objs


HS = 1.35
HC = Vector((0.0, -0.01, 1.645))
FX = 0.125


def build_head_and_hair():
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=40, v_segments=28, radius=1.0)
    for v in bm.verts:
        x, y, z = v.co
        v.co = Vector((x * FX, y * 0.115, z * 0.135)) * HS + HC
    for v in bm.verts:
        if v.co.z < HC.z - 0.118 * HS:
            v.co.z = HC.z - 0.118 * HS + (v.co.z - (HC.z - 0.118 * HS)) * 0.25
    uv = bm.loops.layers.uv.new("UVMap")
    for f in bm.faces:
        back = f.normal.y > 0.35
        for l in f.loops:
            co = l.vert.co
            l[uv].uv = (0.03, 0.03) if back else (0.5 + co.x * 0.112 / FX / (0.30 * HS), 0.5 + (co.z - HC.z) / (0.30 * HS))
    head = finish("head", bm, "face")

    ears = []
    for s, x in (("L", 1), ("R", -1)):
        bm = bmesh.new()
        bmesh.ops.create_uvsphere(bm, u_segments=14, v_segments=10, radius=1.0)
        bmesh.ops.scale(bm, vec=Vector((0.015, 0.024, 0.034)) * HS, verts=bm.verts)
        bmesh.ops.translate(bm, verts=bm.verts, vec=HC + Vector((x * (FX - 0.006), 0.012, -0.005)) * HS)
        ears.append(finish(f"ear.{s}", bm, "ear"))

    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=48, v_segments=24, radius=1.0)
    R = Vector((0.152, 0.140, 0.162)) * HS
    C = HC + Vector((0, 0.016, 0.028)) * HS

    def edge_h(az):
        f = abs(math.cos(az / 2))
        k = min(max((f - 0.80) / 0.17, 0.0), 1.0)
        return lerp(-0.80, 0.40, k * k * (3 - 2 * k))

    kill = [v for v in bm.verts if v.co.z < edge_h(math.atan2(v.co.x, -v.co.y)) - 0.02]
    bmesh.ops.delete(bm, geom=kill, context="VERTS")
    bnd = sorted([v for v in bm.verts if v.is_boundary], key=lambda v: math.atan2(v.co.x, -v.co.y))
    for i, v in enumerate(bnd):
        az = math.atan2(v.co.x, -v.co.y)
        front = abs(math.cos(az / 2))
        L = (0.16 + 0.12 * ((i * 7) % 3) / 2) * (0.8 if front > 0.8 else 0.75 if front > 0.35 else 1.2)
        if i % 2 == 0:
            v.co.z -= L; v.co.x *= 1.06; v.co.y *= 1.06
    for v in bm.verts:
        n = math.sin(v.co.x * 9.1) * math.cos(v.co.y * 7.3 + v.co.z * 5.0)
        v.co *= 1.0 + 0.05 * n
        v.co = Vector((v.co.x * R.x, v.co.y * R.y, v.co.z * R.z)) + C
    hair = finish("hair", bm, "hair")

    strands = bmesh.new()
    tree = BVHTree.FromObject(hair, bpy.context.evaluated_depsgraph_get())

    def on_hair(p):
        d = (p - C).normalized()
        hit = tree.ray_cast(C + d * 0.5, -d)
        return hit[0] + d * 0.004 if hit[0] else p

    for az0, z0, z1, w in ((-0.95, 0.8, -0.35, 0.016), (-0.4, 0.92, 0.42, 0.015), (0.4, 0.92, 0.42, 0.014),
                           (1.0, 0.8, -0.35, 0.016), (1.55, 0.6, -0.6, 0.015), (-1.55, 0.6, -0.6, 0.015)):
        ring = []
        for k in range(7):
            t = k / 6
            z = lerp(z0, z1, t)
            az = az0 + 0.15 * t * (1 if az0 > 0 else -1)
            h = math.sqrt(max(1 - z * z, 0.0))
            dirn = Vector((math.sin(az) * h, -math.cos(az) * h, z))
            p = on_hair(C + Vector((dirn.x * R.x, dirn.y * R.y, dirn.z * R.z)))
            side = Vector((math.cos(az), math.sin(az), 0)) * w * (1 - 0.6 * t)
            ring.append((strands.verts.new(on_hair(p - side)), strands.verts.new(on_hair(p + side))))
        for (a, b), (c, d) in zip(ring, ring[1:]):
            strands.faces.new((a, b, d, c))
    hi = finish("hair_hi", strands, "hair_hi")
    return [head] + ears + [hair, hi]


# ------------------------------------------------------------------ 5. Armature + Constraints (Twist + Joint Limits)
def build_armature():
    arm = bpy.data.armatures.new("rig")
    ob = bpy.data.objects.new("man", arm)
    bpy.context.collection.objects.link(ob)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.mode_set(mode="EDIT")
    for name, h, t, parent in BONES + FINGER_BONES:
        b = arm.edit_bones.new(name)
        b.head, b.tail = (V(h), V(t)) if isinstance(h, str) else (h, t)
        b.align_roll(Vector((0, 0, 1)) if name.startswith(("foot", "toe")) else Vector((0, -1, 0)))
        if parent:
            b.parent = arm.edit_bones[parent]
            b.use_connect = (Vector(b.head) - Vector(arm.edit_bones[parent].tail)).length < 1e-4

    bpy.ops.object.mode_set(mode="POSE")

    def add_twist(bone_name, target_name, influence):
        pb = ob.pose.bones[bone_name]
        c = pb.constraints.new("COPY_ROTATION")
        c.name = "AutoTwist"
        c.target = ob
        c.subtarget = target_name
        c.use_x = False
        c.use_y = True
        c.use_z = False
        c.target_space = "LOCAL"
        c.owner_space = "LOCAL"
        c.influence = influence

    def add_limit(bone_name, rx=None, ry=None, rz=None):
        pb = ob.pose.bones[bone_name]
        c = pb.constraints.new("LIMIT_ROTATION")
        c.name = "AnatLimit"
        c.owner_space = "LOCAL"
        if rx:
            c.use_limit_x = True; c.min_x, c.max_x = rx
        if ry:
            c.use_limit_y = True; c.min_y, c.max_y = ry
        if rz:
            c.use_limit_z = True; c.min_z, c.max_z = rz

    for s in "LR":
        # Automatic 50-55% twist distribution so arms & legs never candy-wrapper
        add_twist(f"upperarm_twist.{s}", f"upperarm.{s}", 0.50)
        add_twist(f"forearm_twist.{s}", f"hand.{s}", 0.55)
        add_twist(f"thigh_twist.{s}", f"thigh.{s}", 0.50)
        add_twist(f"shin_twist.{s}", f"foot.{s}", 0.45)

        # Anatomical joint limits
        add_limit(f"forearm.{s}", rx=(0.0, 2.55), ry=(-1.45, 1.45), rz=(-0.15, 0.15))   # elbow only bends forward
        add_limit(f"shin.{s}", rx=(-2.45, 0.05), ry=(-0.25, 0.25), rz=(-0.12, 0.12))    # knee only bends back
        add_limit(f"foot.{s}", rx=(-0.95, 0.85), ry=(-0.45, 0.45), rz=(-0.35, 0.35))
        add_limit(f"toe.{s}", rx=(-0.85, 0.55), ry=(-0.1, 0.1), rz=(-0.1, 0.1))
        for f in FINGERS + ("thb",):
            add_limit(f"{f}1.{s}", rx=(-0.25, 1.65), rz=(-0.4, 0.4))
            add_limit(f"{f}2.{s}", rx=(-0.08, 1.75))
            add_limit(f"{f}3.{s}", rx=(-0.05, 1.45))

    add_limit("neck", rx=(-0.55, 0.55), ry=(-0.65, 0.65), rz=(-0.45, 0.45))
    add_limit("neck_upper", rx=(-0.55, 0.55), ry=(-0.65, 0.65), rz=(-0.45, 0.45))
    add_limit("jaw", rx=(0.0, 0.55), ry=(-0.1, 0.1), rz=(-0.05, 0.05))
    bpy.ops.object.mode_set(mode="OBJECT")
    return ob


def weight_fn(ob, rig, fn):
    groups = {}
    for v in ob.data.vertices:
        ws = {n: w for n, w in fn(v.co).items() if w > 1e-3}
        if not ws:
            ws = {"hips": 1.0}
        tot = sum(ws.values())
        for n, w in ws.items():
            if n not in groups:
                groups[n] = ob.vertex_groups.new(name=n)
            groups[n].add([v.index], w / tot, "REPLACE")
    ob.parent = rig
    ob.modifiers.new("rig", "ARMATURE").object = rig


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    build_materials()
    rig = build_armature()
    objs = build_tee() + build_arms() + build_neck() + build_jeans() + build_boots() + build_head_and_hair()

    for ob in objs:
        n = ob.name
        if n == "tee":
            def tee_w(co):
                z, ax = co.z, abs(co.x)
                w_sp = smooth(0.98, 1.07, z)
                w_sm = smooth(1.11, 1.20, z)
                w_ch = smooth(1.23, 1.32, z)
                ws = {
                    "hips": (1.0 - w_sp),
                    "spine": w_sp * (1.0 - w_sm),
                    "spine_mid": w_sp * w_sm * (1.0 - w_ch),
                    "chest": w_sp * w_sm * w_ch,
                }
                h = (1.0 - smooth(0.90, 1.04, z)) * 0.65
                if h > 0:
                    ws = {k: v * (1.0 - h) for k, v in ws.items()}
                    ws["hem_f" if co.y < 0 else "hem_b"] = h * 0.65
                    ws["hem"] = h * 0.35
                k = smooth(0.10, 0.165, ax) * smooth(1.28, 1.38, z) * (1.0 - smooth(1.40, 1.435, z)) * 0.72
                if k > 0:
                    ws = {kk: vv * (1.0 - k) for kk, vv in ws.items()}
                    ws["shoulder.L" if co.x > 0 else "shoulder.R"] = k
                return ws
            weight_fn(ob, rig, tee_w)
        elif n.startswith("sleeve."):
            s = n[-1]
            sh, el = V(f"sh.{s}"), V(f"el.{s}")
            x = 1 if s == "L" else -1
            a = sh + Vector((-x * 0.072, 0.0, -0.018))
            b = lerp(sh, el, 0.48)
            def sleeve_w(co, s=s, a=a, b=b):
                u = along(co, a, b)
                w_arm = smooth(0.12, 0.62, u)
                w_ch = (1.0 - smooth(0.0, 0.30, u)) * 0.50
                return {"chest": w_ch, f"shoulder.{s}": (1.0 - w_ch) * (1.0 - w_arm), f"upperarm.{s}": (1.0 - w_ch) * w_arm}
            weight_fn(ob, rig, sleeve_w)
        elif n == "collar":
            weight_fn(ob, rig, lambda co: (lambda w: {"chest": 1.0 - w, "neck": w})(0.22 * smooth(1.432, 1.458, co.z)))
        elif n == "neck":
            def neck_w(co):
                w1 = smooth(1.375, 1.432, co.z)
                w2 = smooth(1.445, 1.488, co.z)
                w3 = smooth(1.495, 1.530, co.z)
                return {"chest": 1.0 - w1, "neck": w1 * (1.0 - w2), "neck_upper": w1 * w2 * (1.0 - w3), "head": w1 * w2 * w3}
            weight_fn(ob, rig, neck_w)
        elif n.startswith("arm."):
            s = n[-1]
            sh, el, wr = V(f"sh.{s}"), V(f"el.{s}"), V(f"wr.{s}")
            def arm_w(co, s=s, sh=sh, el=el, wr=wr):
                u_up = along(co, sh, el)
                u_fo = along(co, el, wr)
                if co.z > el.z + 0.045:
                    w_tw = smooth(0.45, 0.85, u_up)
                    return {f"upperarm.{s}": 1.0 - w_tw, f"upperarm_twist.{s}": w_tw}
                if co.z < el.z - 0.045:
                    w_tw = smooth(0.35, 0.92, u_fo)
                    return {f"forearm.{s}": 1.0 - w_tw, f"forearm_twist.{s}": w_tw}
                w_el = smooth(el.z + 0.045, el.z - 0.045, co.z)
                return {f"upperarm_twist.{s}": 1.0 - w_el, f"forearm.{s}": w_el}
            weight_fn(ob, rig, arm_w)
        elif n in HAND_PARTS:
            spec = HAND_PARTS[n]
            if spec[0] == "wrist":
                _, b0, b1, wr_, kn_ = spec
                L = (kn_ - wr_).length
                weight_fn(ob, rig, lambda co, b0=b0, b1=b1, wr_=wr_, kn_=kn_, L=L:
                          (lambda w: {b0: 1.0 - w, b1: w})(smooth(-0.025, 0.020, along(co, wr_, kn_) * L)))
            else:
                _, b1, b2, b3, root, tip, m1, m2 = spec
                t1, t2 = along(m1, root, tip), along(m2, root, tip)
                def f3_w(co, b1=b1, b2=b2, b3=b3, root=root, tip=tip, t1=t1, t2=t2):
                    u = along(co, root, tip)
                    w12 = smooth(t1 - 0.10, t1 + 0.10, u)
                    w23 = smooth(t2 - 0.10, t2 + 0.10, u)
                    return {b1: 1.0 - w12, b2: w12 * (1.0 - w23), b3: w12 * w23}
                weight_fn(ob, rig, f3_w)
        elif n == "pelvis":
            weight_fn(ob, rig, lambda co: {"hips": 0.6, "pelvis": 0.4})
        elif n.startswith("jeans."):
            s = n[-1]
            hz, kz, az = V(f"hip.{s}").z, V(f"kn.{s}").z, V(f"an.{s}").z
            def jeans_w(co, s=s, hz=hz, kz=kz, az=az):
                if co.z > kz + 0.06:
                    w_hip = smooth(hz + 0.055, hz - 0.055, co.z)
                    w_ttw = smooth(lerp(hz, kz, 0.42), lerp(hz, kz, 0.72), co.z)
                    return {"hips": 1.0 - w_hip, f"thigh.{s}": w_hip * (1.0 - w_ttw), f"thigh_twist.{s}": w_hip * w_ttw}
                if co.z < kz - 0.06:
                    w_stw = smooth(lerp(kz, az, 0.35), lerp(kz, az, 0.80), co.z)
                    return {f"shin.{s}": 1.0 - w_stw, f"shin_twist.{s}": w_stw}
                w_k = smooth(kz + 0.06, kz - 0.06, co.z)
                return {f"thigh_twist.{s}": 1.0 - w_k, f"shin.{s}": w_k}
            weight_fn(ob, rig, jeans_w)
        elif n.startswith(("boot.", "sole.", "lace.")):
            s = n[-1]
            by = V(f"ball.{s}").y
            weight_fn(ob, rig, lambda co, s=s, by=by: (lambda w: {f"foot.{s}": 1.0 - w, f"toe.{s}": w})(smooth(by + 0.022, by - 0.022, co.y)))
        elif n.startswith("boot_collar."):
            s = n[-1]
            weight_fn(ob, rig, lambda co, s=s: (lambda w: {f"foot.{s}": 1.0 - w, f"shin_twist.{s}": w})(smooth(0.11, 0.19, co.z)))
        elif n in ("hair", "hair_hi"):
            def hair_w(co):
                w = 0.88 * (1.0 - smooth(1.56, 1.71, co.z))
                if w <= 1e-3:
                    return {"head": 1.0}
                if co.x > 0.09:
                    return {"head": 1.0 - w, "hair_l": w}
                if co.x < -0.09:
                    return {"head": 1.0 - w, "hair_r": w}
                if co.y > 0.08:
                    return {"head": 1.0 - w, "hair_b": w}
                return {"head": 1.0 - w, "hair": w}
            weight_fn(ob, rig, hair_w)
        else:
            weight_fn(ob, rig, lambda co: {"head": 1.0})

    # Pack all PBR textures into man.blend so the .blend file is completely self-contained
    bpy.ops.file.pack_all()
    print(f"[V3] Total bones: {len(rig.data.bones)}")
    os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)
    # Keep web man.glb lightweight (site/src/man.js uses custom toon shaders, ignores glTF embedded PBR PNGs)
    # Full 1024px PBR textures remain packed inside build-cache/man.blend for Blender reels.
    bpy.ops.export_scene.gltf(
        filepath=OUT_GLB, export_format="GLB", export_skins=True, export_animations=False,
        export_apply=False, export_yup=True, export_texcoords=True, export_normals=True,
        export_materials="EXPORT", export_image_format="NONE",
    )
    bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND)
    print("wrote", OUT_GLB, os.path.getsize(OUT_GLB) // 1024, "KB")
    print("wrote", OUT_BLEND, os.path.getsize(OUT_BLEND) // 1024, "KB")


main()
