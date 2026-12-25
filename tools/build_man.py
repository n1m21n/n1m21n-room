"""Build the 3D man (toon puppet matching ek-pinjare-mai man2d + owner model sheet) and export a skinned glTF.
Run headless:
  /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python tools/build_man.py
Blender axes: Z up, character faces -Y (glTF: +Z forward). Rest pose: standing, arms in a relaxed A.
Every garment is its own mesh so the site's ink pass outlines each piece, like the 2D drawing."""
import math
import os

import bmesh
import bpy
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "site", "public", "media", "man", "man.glb")

# ---------------------------------------------------------------- joints (m)
J = dict(
    hips=(0, 0, 0.96), spine=(0, 0, 1.12), chest=(0, 0, 1.30), neck=(0, 0, 1.44), head=(0, 0, 1.48), top=(0, 0, 1.89),
    hairp=(0, 0.012, 1.70), hairt=(0, 0.012, 1.52), hemp=(0, 0, 1.12), hemt=(0, 0, 0.90),
)
for s, x in (("L", 1), ("R", -1)):
    J.update({
        f"cl.{s}": (x * 0.035, 0.0, 1.385), f"sh.{s}": (x * 0.16, 0.0, 1.41), f"el.{s}": (x * 0.21, 0.015, 1.16), f"wr.{s}": (x * 0.235, -0.005, 0.93),
        f"fi.{s}": (x * 0.245, -0.015, 0.76),
        f"hip.{s}": (x * 0.088, 0.0, 0.93), f"kn.{s}": (x * 0.096, -0.01, 0.52), f"an.{s}": (x * 0.10, 0.015, 0.115),
        f"ball.{s}": (x * 0.103, -0.105, 0.042), f"toe.{s}": (x * 0.105, -0.19, 0.04),
    })
V = lambda k: Vector(J[k])
HAND_PARTS = {}                                                  # hand piece name -> how it is weighted
SLEEVE_AXIS = {}                                                 # side -> (shoulder end, hem end)

BONES = [  # name, head, tail, parent
    ("hips", "hips", "spine", None), ("spine", "spine", "chest", "hips"), ("chest", "chest", "neck", "spine"),
    ("neck", "neck", "head", "chest"), ("head", "head", "top", "neck"),
    # secondary-motion bones (site/src/secondary.js springs them): hair locks below the skull centre, the tee hem
    ("hair", "hairp", "hairt", "head"), ("hem", "hemp", "hemt", "hips"),
]
for s in "LR":
    BONES += [
        (f"shoulder.{s}", f"cl.{s}", f"sh.{s}", "chest"), (f"upperarm.{s}", f"sh.{s}", f"el.{s}", f"shoulder.{s}"), (f"forearm.{s}", f"el.{s}", f"wr.{s}", f"upperarm.{s}"),
        (f"hand.{s}", f"wr.{s}", f"fi.{s}", f"forearm.{s}"),
        (f"thigh.{s}", f"hip.{s}", f"kn.{s}", "hips"), (f"shin.{s}", f"kn.{s}", f"an.{s}", f"thigh.{s}"),
        (f"foot.{s}", f"an.{s}", f"ball.{s}", f"shin.{s}"),
        (f"toe.{s}", f"ball.{s}", f"toe.{s}", f"foot.{s}"),
    ]

PAL = dict(skin="#F7A39F", tee="#3B2BB0", sleeve="#3B2BB0", pants="#3A49C9", boot="#141026", sole="#E8263F",
           lace="#E8263F", hair="#1A1438", hair_hi="#7FA6FF", collar="#B8B5F0", face="#F7A39F", ear="#F7A39F")


def srgb(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c] + [1]


def material(name):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = srgb(PAL[name])
    bsdf.inputs["Roughness"].default_value = 1.0
    m.diffuse_color = srgb(PAL[name])
    return m


def finish(name, bm, mat, smooth=True):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    me.materials.append(material(mat))
    for p in me.polygons:
        p.use_smooth = smooth
    return ob


def skin_mesh(name, verts, edges, radii, mat, subd=2, root=0):
    """Tube shapes from a joint graph (Skin modifier), applied to a plain mesh."""
    me = bpy.data.meshes.new(name + "_src")
    me.from_pydata([tuple(v) for v in verts], edges, [])
    ob = bpy.data.objects.new(name + "_src", me)
    bpy.context.collection.objects.link(ob)
    sk = ob.modifiers.new("skin", "SKIN")
    sk.branch_smoothing = 0.6
    for i, r in enumerate(radii):
        r = r if isinstance(r, (tuple, list)) else (r, r)
        me.skin_vertices[0].data[i].radius = r
        me.skin_vertices[0].data[i].use_root = i == root
    sub = ob.modifiers.new("sub", "SUBSURF")
    sub.levels = subd
    dg = bpy.context.evaluated_depsgraph_get()
    bm = bmesh.new()
    bm.from_mesh(ob.evaluated_get(dg).to_mesh())
    bpy.data.objects.remove(ob)
    return finish(name, bm, mat)


def lerp(a, b, t):
    return a + (b - a) * t

def ring(bm, c, hx, hy, ax, ay, n=24, p=3.0):
    """Superellipse section (exponent p: 2 round .. 4 boxy) centred at c, spanned by unit axes ax / ay."""
    out = []
    for i in range(n):
        t = i / n * 2 * math.pi
        ct, st = math.cos(t), math.sin(t)
        x = math.copysign(abs(ct) ** (2 / p), ct) * hx
        y = math.copysign(abs(st) ** (2 / p), st) * hy
        out.append(bm.verts.new(c + ax * x + ay * y))
    return out


def bridge(bm, rings):
    for r0, r1 in zip(rings, rings[1:]):
        n = len(r0)
        for i in range(n):
            bm.faces.new((r0[i], r0[(i + 1) % n], r1[(i + 1) % n], r1[i]))


def loft(name, secs, mat, cap_bottom=False, subd=1):
    """Vertical loft of (z, half-width x, half-depth y) superellipse sections."""
    bm = bmesh.new()
    rings = [ring(bm, Vector((0, 0, z)), hx, hy, Vector((1, 0, 0)), Vector((0, 1, 0))) for z, hx, hy in secs]
    bridge(bm, rings)
    if cap_bottom:
        bm.faces.new(list(reversed(rings[0])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return subsurf(name, bm, mat, subd)


def tube(name, a, b, secs, mat, subd=1):
    """Open tube from a to b; secs = (t, half-width, half-depth) along the axis (width across the body = x)."""
    d = (b - a).normalized()
    ax = Vector((0, -1, 0)).cross(d).normalized()                 # across (sideways-ish)
    ay = d.cross(ax).normalized()
    bm = bmesh.new()
    rings = [ring(bm, lerp(a, b, t), hx, hy, ax, ay, p=2.6) for t, hx, hy in secs]
    bridge(bm, rings)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return subsurf(name, bm, mat, subd)


def subsurf(name, bm, mat, subd):
    me = bpy.data.meshes.new(name + "_src")
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name + "_src", me)
    bpy.context.collection.objects.link(ob)
    ob.modifiers.new("sub", "SUBSURF").levels = subd
    dg = bpy.context.evaluated_depsgraph_get()
    out = bmesh.new()
    out.from_mesh(ob.evaluated_get(dg).to_mesh())
    bpy.data.objects.remove(ob)
    return finish(name, out, mat)



# ---------------------------------------------------------------- body pieces
def build_body():
    objs = []
    # arms (skin): the skin starts inside the sleeve hem (the sleeve hides the shoulder) and ends in a round cap at the
    # wrist. The hand is its own pieces, rooted inside that cap: a ball joint, so the wrist can bend and twist (palm
    # down on the keys) without one ring of vertices taking the whole twist and collapsing.
    for s in "LR":
        sh, el, wr = V(f"sh.{s}"), V(f"el.{s}"), V(f"wr.{s}")
        pts = [lerp(sh, el, 0.34), lerp(sh, el, 0.6), el, lerp(el, wr, 0.4), wr + (wr - el).normalized() * 0.01]
        objs.append(skin_mesh(f"arm.{s}", pts, [(i, i + 1) for i in range(4)],
                              [0.05, 0.058, 0.05, 0.053, 0.043], "skin"))
        objs += hand(s)
    objs.append(skin_mesh("neck", [V("chest") + Vector((0, 0.005, 0.06)), V("neck"), V("head") + Vector((0, 0.005, 0.05))],
                          [(0, 1), (1, 2)], [0.056, 0.054, 0.052], "skin"))
    # tee: boxy torso lofted from rounded-rect sections, square shoulders (2D tee is a box with straight sides)
    objs.append(loft("tee", [(0.90, 0.148, 0.098), (0.915, 0.148, 0.098), (1.12, 0.138, 0.092), (1.30, 0.154, 0.098), (1.37, 0.166, 0.096),
                             (1.405, 0.158, 0.09), (1.425, 0.112, 0.074), (1.434, 0.066, 0.058)], "tee", cap_bottom=True))
    for s, x in (("L", 1), ("R", -1)):                         # short boxy sleeves: open flared tubes, square at the shoulder
        sh, el = V(f"sh.{s}"), V(f"el.{s}")
        a, b = sh + Vector((-x * 0.052, 0, -0.025)), lerp(sh, el, 0.5)
        objs.append(tube(f"sleeve.{s}", a, b, [(0.0, 0.074, 0.076), (0.28, 0.076, 0.078), (1.0, 0.082, 0.08)], "tee"))
        SLEEVE_AXIS[s] = (a, b)
    # collar rib: a torus around the neck base
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=False, segments=24, radius1=0.076, radius2=0.064, depth=0.03)
    bmesh.ops.translate(bm, verts=bm.verts, vec=Vector((0, -0.004, 1.442)))
    objs.append(finish("collar", bm, "collar"))
    # jeans: pelvis + straight wide legs to the boot top
    for s in "LR":                                              # straight legs; the tee hem hides the waist
        verts = [V(f"hip.{s}") + Vector((0, 0, 0.05)), V(f"kn.{s}"), V(f"an.{s}") + Vector((0, -0.01, 0.06))]
        objs.append(skin_mesh(f"jeans.{s}", verts, [(0, 1), (1, 2)], [(0.085, 0.092), 0.07, 0.068], "pants"))
    for s in "LR":
        objs += boot(s)
    return objs


FINGERS = ("idx", "mid", "rng", "pky")
HK = 1.35                                                         # 2D hands read big


def hand_joints(s):
    """Joint points of one hand: palm (wrist -> knuckles), four fingers [base, middle, tip], thumb [base, middle, tip]."""
    x = 1 if s == "L" else -1
    wr, fi = V(f"wr.{s}"), V(f"fi.{s}")
    d = (fi - wr).normalized()
    side, fwd, k = Vector((1, 0, 0)), Vector((0, -1, 0)), HK
    fingers = {}
    for i, off in enumerate((-0.03, -0.01, 0.01, 0.03)):          # index (front, -y) -> little (back)
        L = (0.07, 0.082, 0.078, 0.062)[i] * k
        b = wr + d * 0.075 * k + fwd * (-off * k)
        fingers[FINGERS[i]] = [b, b + d * L * 0.44, b + d * L * 0.74, b + d * L]
    tb = wr + (d * 0.03 + fwd * 0.03 + side * x * -0.012) * k
    fingers["thb"] = [tb, tb + (d * 0.028 + fwd * 0.016) * k, tb + (d * 0.048 + fwd * 0.022) * k, tb + (d * 0.066 + fwd * 0.026) * k]
    return wr, wr + d * 0.07 * k, fingers


def hand(s):
    """Big cartoon hand hanging down, in jointed pieces (palm, four fingers, thumb), each rooted inside the piece it
    hangs from so a bend turns it about a buried round end: no shared vertices to tear between fingers or at the wrist.
    The palm is rigid on the hand bone; each finger blends its two bones only around its middle knuckle."""
    k = HK
    wr, knuck, fingers = hand_joints(s)
    d = (knuck - wr).normalized()
    dA = (wr - V(f"el.{s}")).normalized()
    # the palm's root runs back up inside the forearm and is skinned to it: wrist = one continuous bend, its twist
    # buried inside the forearm's end (subsurf pulls a chain's end in by ~its radius, so ends that only meet leave a gap)
    palm = skin_mesh(f"hand.{s}", [wr - dA * 0.045, wr + d * 0.012, lerp(wr, knuck, 0.55), knuck + d * 0.006], [(0, 1), (1, 2), (2, 3)],
                     [(0.03, 0.026), (0.026 * k, 0.019 * k), (0.042 * k, 0.021 * k), (0.046 * k, 0.02 * k)], "skin", subd=2)
    HAND_PARTS[palm.name] = ("wrist", f"forearm.{s}", f"hand.{s}", wr, knuck)
    out = [palm]
    for n in FINGERS + ("thb",):
        b, m1, m2, t = fingers[n]
        root = b - (m1 - b).normalized() * 0.02 * k                 # buried in the palm
        r = (0.0145, 0.0138, 0.0128, 0.0115) if n != "thb" else (0.0175, 0.0155, 0.0138, 0.0122)
        f = skin_mesh(f"finger.{n}.{s}", [root, m1, m2, t], [(0, 1), (1, 2), (2, 3)], [x * k for x in r], "skin", subd=2)
        HAND_PARTS[f.name] = ("blend3", f"{n}1.{s}", f"{n}2.{s}", f"{n}3.{s}", root, t, m1, m2)
        out.append(f)
    return out


SOLE_T = 0.034                                                   # sole thickness (m)


def foot_outline(s, n=40):
    """Footprint of a shoe, heel (+y) to toe (-y): round heel, pinched waist, wide ball, round toe. (x, y) list."""
    an, toe = V(f"an.{s}"), V(f"toe.{s}")
    x0, heel_y, toe_y = an.x, 0.085, toe.y - 0.04
    L = heel_y - toe_y
    # half-width along the length u (0 heel .. 1 toe); the inner side (towards the other foot) is the straighter one
    W = [(0.0, 0.0), (0.03, 0.03), (0.1, 0.041), (0.25, 0.043), (0.45, 0.039), (0.68, 0.05), (0.82, 0.05), (0.93, 0.04), (0.985, 0.022), (1.0, 0.0)]

    def hw(u):
        for (u0, w0), (u1, w1) in zip(W, W[1:]):
            if u0 <= u <= u1:
                t = (u - u0) / (u1 - u0)
                return w0 + (w1 - w0) * (0.5 - 0.5 * math.cos(math.pi * t)) if u1 > 0.9 or u0 < 0.05 else w0 + (w1 - w0) * t
        return 0.0
    sx = 1 if s == "L" else -1
    left, right = [], []
    for i in range(n + 1):
        u = 0.5 - 0.5 * math.cos(math.pi * i / n)                 # dense at heel and toe, where the outline turns
        y = heel_y - u * L
        w = hw(u)
        bulge = 0.004 * math.sin(math.pi * min(1, max(0, (u - 0.55) / 0.4)))
        left.append((x0 + sx * (w + bulge), y))                   # outer side bulges at the little toe
        right.append((x0 - sx * w * 0.94, y))
    pts = left + right[::-1][1:-1]
    return pts, heel_y, toe_y


def toe_spring(y, heel_y, toe_y):
    u = (heel_y - y) / (heel_y - toe_y)
    return 0.022 * max(0.0, (u - 0.72) / 0.28) ** 2


def boot(s):
    """A high-top shoe on a rubber cupsole: an extruded footprint sole with toe spring, a lofted upper on top of it
    (low at the toe, rising to the instep and the heel counter), an ankle collar the jeans cover, and a lace row."""
    an = V(f"an.{s}")
    pts, heel_y, toe_y = foot_outline(s)
    # -- sole: extrude the outline, bevel the rim so the ink reads it as a rounded rubber edge
    bm = bmesh.new()
    lo = [bm.verts.new((x, y, 0.004 + toe_spring(y, heel_y, toe_y))) for x, y in pts]
    hi = [bm.verts.new((x, y, 0.004 + SOLE_T + toe_spring(y, heel_y, toe_y) * 0.85)) for x, y in pts]
    bridge(bm, [lo, hi])
    bm.faces.new(list(reversed(lo)))
    bm.faces.new(hi)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    rim = [e for e in bm.edges if any(len(f.verts) > 4 for f in e.link_faces)]      # the top and bottom outline loops
    bmesh.ops.bevel(bm, geom=rim, offset=0.007, segments=3, affect="EDGES", profile=0.5)
    sole = finish(f"sole.{s}", bm, "sole")
    # -- upper: superellipse sections across the foot (x by z) lofted heel -> toe, sitting into the sole
    top = SOLE_T + 0.002
    L = heel_y - toe_y
    sx = 1 if s == "L" else -1
    # (u along the foot, half-width factor of the sole, top height above the sole)
    SECS = [(0.02, 0.62, 0.105), (0.08, 0.9, 0.11), (0.25, 0.94, 0.1), (0.42, 0.92, 0.086), (0.6, 0.95, 0.064),
            (0.75, 0.96, 0.05), (0.88, 0.88, 0.042), (0.96, 0.62, 0.034), (0.995, 0.25, 0.022)]
    bm = bmesh.new()
    rings = []
    for u, wf, h in SECS:
        y = heel_y - u * L
        xs = [x for x, yy in pts if abs(yy - y) < L * 0.04] or [an.x]
        # half-widths on each side at this y from the outline (nearest points)
        outer = max(xs) if sx > 0 else min(xs)
        inner = min(xs) if sx > 0 else max(xs)
        cx = (outer + inner) / 2
        hw = abs(outer - inner) / 2 * wf
        z0 = top + toe_spring(y, heel_y, toe_y) * 0.85 - 0.01
        c = Vector((cx, y, z0 + h / 2))
        rings.append(ring(bm, c, hw, h / 2 + 0.006, Vector((1, 0, 0)), Vector((0, 0, 1)), n=24, p=3.2))
    bridge(bm, rings)
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    upper = subsurf(f"boot.{s}", bm, "boot", 1)
    # -- ankle collar: a padded tube round the ankle, from inside the upper up under the jeans hem
    bm = bmesh.new()
    cc = Vector((an.x, 0.03, 0.0))
    rr = [ring(bm, cc + Vector((0, 0, z)), hx, hy, Vector((1, 0, 0)), Vector((0, 1, 0)), n=20, p=2.4)
          for z, hx, hy in ((0.09, 0.05, 0.058), (0.15, 0.05, 0.056), (0.2, 0.053, 0.057), (0.215, 0.056, 0.06))]
    bridge(bm, rr)
    bm.faces.new(list(reversed(rr[0])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    collar = subsurf(f"boot_collar.{s}", bm, "boot", 1)
    # -- laces: short flat bars across the instep, following the upper's top line
    bm = bmesh.new()
    for i, u in enumerate((0.3, 0.38, 0.46, 0.54)):
        y = heel_y - u * L
        h = next(hh for uu, _, hh in SECS if uu >= u)
        zt = top - 0.01 + h + 0.011 - (u - 0.3) * 0.02
        g = bmesh.ops.create_cube(bm, size=1)["verts"]
        bmesh.ops.scale(bm, vec=(0.056, 0.013, 0.01), verts=g)
        bmesh.ops.rotate(bm, verts=g, cent=Vector((0, 0, 0)), matrix=Matrix.Rotation(-0.35 + (u - 0.3) * 0.5, 3, "X"))
        bmesh.ops.translate(bm, verts=g, vec=(an.x - sx * 0.002, y, zt))
    laces = finish(f"lace.{s}", bm, "lace", smooth=False)
    return [upper, collar, sole, laces]


# ---------------------------------------------------------------- head, ears, hair
HS = 1.35                                         # head scale: the sheet's big cartoon head
HC = Vector((0, -0.01, 1.645))                    # head centre
FX = 0.125                                        # face half-width (x) at HS=1; 2D face is ~as wide as tall
FACE_W = [(1.0, 0.70), (0.80, 0.94), (0.55, 1.0), (0.30, 1.0), (0.12, 0.98), (-0.10, 0.92), (-0.30, 0.76), (-0.42, 0.50)]


def face_width(t):
    """Half-width factor from the 2D FACE polygon (t = height above centre / 0.12: crown 1 -> chin -1)."""
    t = max(min(t, FACE_W[0][0]), FACE_W[-1][0])
    for (t0, w0), (t1, w1) in zip(FACE_W, FACE_W[1:]):
        if t1 <= t <= t0:
            return lerp(w1, w0, (t - t1) / (t0 - t1))
    return FACE_W[-1][1]


def build_head():
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=40, v_segments=28, radius=1.0)
    for v in bm.verts:
        x, y, z = v.co
        # wide skull, square jaw, flat chin: squeeze x/y below the cheekbones following the 2D face outline
        # a plain ellipsoid already follows the 2D FACE outline (2D: half-widths 1 / .88 / .56 at 0 / -.5 / -.85);
        # the flattened bottom below gives the square chin
        v.co = Vector((x * FX, y * 0.115, z * 0.135)) * HS + HC
    # flatten the chin bottom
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
        bmesh.ops.create_uvsphere(bm, u_segments=12, v_segments=8, radius=1.0)
        bmesh.ops.scale(bm, vec=Vector((0.014, 0.022, 0.032)) * HS, verts=bm.verts)
        bmesh.ops.translate(bm, verts=bm.verts, vec=HC + Vector((x * (FX - 0.006), 0.012, -0.005)) * HS)
        ears.append(finish(f"ear.{s}", bm, "ear"))
    return [head] + ears


def build_hair():
    """Messy shag: a shell over the skull cut by a hairline curve, jagged pointed locks along the edge,
    a swept fringe of pointed locks over the brow, crown tufts. Highlights are separate thin strands."""
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=48, v_segments=24, radius=1.0)
    R = Vector((0.152, 0.140, 0.162)) * HS
    C = HC + Vector((0, 0.016, 0.028)) * HS

    def edge_h(az):
        """Lowest z (normalised -1..1) the hair reaches at azimuth az (0 = front/-y, pi = back)."""
        f = abs(math.cos(az / 2))                      # 1 front, 0 back
        k = min(max((f - 0.80) / 0.17, 0.0), 1.0)
        return lerp(-0.80, 0.40, k * k * (3 - 2 * k))   # fringe at the brow only; side locks hang to the jaw, back to the nape

    kill = [v for v in bm.verts if v.co.z < edge_h(math.atan2(v.co.x, -v.co.y)) - 0.02]
    bmesh.ops.delete(bm, geom=kill, context="VERTS")
    # pointed locks: every other boundary vertex pulled down / out
    bnd = [v for v in bm.verts if v.is_boundary]
    bnd.sort(key=lambda v: math.atan2(v.co.x, -v.co.y))
    for i, v in enumerate(bnd):
        az = math.atan2(v.co.x, -v.co.y)
        front = abs(math.cos(az / 2))
        L = (0.16 + 0.12 * ((i * 7) % 3) / 2) * (0.8 if front > 0.8 else 0.75 if front > 0.35 else 1.2)
        if i % 2 == 0:
            v.co.z -= L
            v.co.x *= 1.06
            v.co.y *= 1.06
    for v in bm.verts:                                   # irregular volume
        n = math.sin(v.co.x * 9.1) * math.cos(v.co.y * 7.3 + v.co.z * 5.0)
        v.co *= 1.0 + 0.05 * n
        v.co = Vector((v.co.x * R.x, v.co.y * R.y, v.co.z * R.z)) + C
    # a single-sided shell (drawn double-sided on the site): a solidified inner layer would grow its own ink hull
    # inward-out and black out the whole hair, highlights included
    hair = finish("hair", bm, "hair")

    # crown tufts + flyaways
    tufts = []
    for i, (az, el, ln) in enumerate(((-0.6, 0.85, 0.05), (0.2, 0.95, 0.06), (0.9, 0.8, 0.05), (2.6, 0.7, 0.045), (-2.4, 0.75, 0.05))):
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=5, radius1=0.022, radius2=0.0, depth=ln)
        d = Vector((math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el))).normalized()
        q = Vector((0, 0, 1)).rotation_difference(d)
        bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=q.to_matrix())
        base = C + Vector((d.x * R.x, d.y * R.y, d.z * R.z)) * 0.98
        bmesh.ops.translate(bm, verts=bm.verts, vec=base + d * ln * 0.4)
        tufts.append(bm)
    big = bmesh.new()
    for b in tufts:
        me = bpy.data.meshes.new("t")
        b.to_mesh(me)
        big.from_mesh(me)
        bpy.data.meshes.remove(me)
        b.free()
    big.free()

    # highlight strands: thin blue ribbons lying on the shell, following the locks (2D hair_hi lines)
    strands = bmesh.new()
    tree = BVHTree.FromObject(hair, bpy.context.evaluated_depsgraph_get())

    def on_hair(p):
        """Push p out to the outermost hair surface along the ray from the skull centre, then lift it clear."""
        d = (p - C).normalized()
        hit = tree.ray_cast(C + d * 0.5, -d)                     # from outside, inward: first hit = outer skin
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
    hi = finish("hair_hi", strands, "hair_hi", smooth=True)
    return [hair, hi]


# ---------------------------------------------------------------- armature + weights
FINGER_BONES = []                                                 # name, head, tail, parent (points, not joint keys)
for _s in "LR":
    _wr, _kn, _f = hand_joints(_s)
    for _n, (_a, _b, _c, _d) in _f.items():
        FINGER_BONES += [
            (f"{_n}1.{_s}", _a, _b, f"hand.{_s}"),
            (f"{_n}2.{_s}", _b, _c, f"{_n}1.{_s}"),
            (f"{_n}3.{_s}", _c, _d, f"{_n}2.{_s}"),
        ]

def build_armature():
    arm = bpy.data.armatures.new("rig")
    ob = bpy.data.objects.new("man", arm)
    bpy.context.collection.objects.link(ob)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.mode_set(mode="EDIT")
    for name, h, t, parent in BONES + FINGER_BONES:
        b = arm.edit_bones.new(name)
        b.head, b.tail = (V(h), V(t)) if isinstance(h, str) else (h, t)
        b.align_roll(Vector((0, 0, 1)) if name.startswith(("foot", "toe")) else Vector((0, -1, 0)))   # local Z faces forward: bends are local-X turns
        if parent:
            b.parent = arm.edit_bones[parent]
            b.use_connect = (Vector(b.head) - Vector(arm.edit_bones[parent].tail)).length < 1e-4
    bpy.ops.object.mode_set(mode="OBJECT")
    return ob


def seg_dist(p, a, b):
    ab = b - a
    t = max(0.0, min(1.0, (p - a).dot(ab) / ab.length_squared))
    return (p - (a + ab * t)).length


def weight(ob, rig, bones):
    """Smooth weights over a short candidate list: inverse distance^4 to each bone segment, top 2 kept."""
    segs = {n: (V(h), V(t)) for n, h, t, _ in BONES if n in bones}
    segs.update({n: (h, t) for n, h, t, _ in FINGER_BONES if n in bones})
    for n in bones:                                              # the hand bone only owns the palm (wrist -> knuckles)
        if n.startswith("hand."):
            wr, kn, _ = hand_joints(n[-1])
            segs[n] = (wr, kn)
    groups = {n: ob.vertex_groups.new(name=n) for n in bones}
    for v in ob.data.vertices:
        d = sorted(((seg_dist(v.co, *segs[n]), n) for n in bones))[:2]
        w = [1 / (x + 1e-3) ** 4 for x, _ in d]
        s = sum(w)
        for (x, n), wi in zip(d, w):
            if wi / s > 0.02:
                groups[n].add([v.index], wi / s, "REPLACE")
    ob.parent = rig
    mod = ob.modifiers.new("rig", "ARMATURE")
    mod.object = rig


def smooth(e0, e1, x):
    t = max(0.0, min(1.0, (x - e0) / (e1 - e0)))
    return t * t * (3 - 2 * t)


def weight_fn(ob, rig, fn):
    """Explicit weights: fn(co) -> {bone: w}. Used where nearest-bone guessing tears cloth (sleeves, fingers, shoes)."""
    groups = {}
    for v in ob.data.vertices:
        ws = {n: w for n, w in fn(v.co).items() if w > 1e-3}
        s = sum(ws.values())
        for n, w in ws.items():
            if n not in groups:
                groups[n] = ob.vertex_groups.new(name=n)
            groups[n].add([v.index], w / s, "REPLACE")
    ob.parent = rig
    ob.modifiers.new("rig", "ARMATURE").object = rig


def along(co, a, b):
    ab = b - a
    return (co - a).dot(ab) / ab.length_squared


# ---------------------------------------------------------------- main
def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    rig = build_armature()
    body = build_body()
    head = build_head()
    hair = build_hair()
    for ob in body + head + hair:
        n = ob.name
        if n.startswith("arm."):
            s = n[-1]
            sh, el = V(f"sh.{s}"), V(f"el.{s}")
            arm_len = (el - sh).length
            # upper arm -> forearm blended over a wider smooth band round the elbow; top slightly tracks shoulder shrug
            def arm_w(co, s=s, sh=sh, el=el, arm_len=arm_len):
                pos = along(co, sh, el) * arm_len
                w_el = smooth(-0.042, 0.042, pos - arm_len)
                w_sh = (1.0 - smooth(arm_len * 0.15, arm_len * 0.45, pos)) * 0.25
                return {f"shoulder.{s}": w_sh, f"upperarm.{s}": (1.0 - w_sh) * (1.0 - w_el), f"forearm.{s}": (1.0 - w_sh) * w_el}
            weight_fn(ob, rig, arm_w)
        elif n in HAND_PARTS:
            spec = HAND_PARTS[n]
            if spec[0] == "rigid":
                weight_fn(ob, rig, lambda co, b=spec[1]: {b: 1.0})
            elif spec[0] == "wrist":
                _, b0, b1, wr_, kn_ = spec
                L = (kn_ - wr_).length
                weight_fn(ob, rig, lambda co, b0=b0, b1=b1, wr_=wr_, kn_=kn_, L=L:
                          (lambda w: {b0: 1 - w, b1: w})(smooth(-0.025, 0.02, along(co, wr_, kn_) * L)))
            elif spec[0] == "blend3":
                _, b1, b2, b3, root, tip, m1, m2 = spec
                t1 = along(m1, root, tip)
                t2 = along(m2, root, tip)
                def f3_w(co, b1=b1, b2=b2, b3=b3, root=root, tip=tip, t1=t1, t2=t2):
                    u = along(co, root, tip)
                    w12 = smooth(t1 - 0.10, t1 + 0.10, u)
                    w23 = smooth(t2 - 0.10, t2 + 0.10, u)
                    return {b1: 1.0 - w12, b2: w12 * (1.0 - w23), b3: w12 * w23}
                weight_fn(ob, rig, f3_w)
            else:
                _, b1, b2, root, tip, mid = spec
                tm = along(mid, root, tip)
                weight_fn(ob, rig, lambda co, b1=b1, b2=b2, root=root, tip=tip, tm=tm:
                          (lambda w: {b1: 1 - w, b2: w})(smooth(tm - 0.12, tm + 0.12, along(co, root, tip))))
        elif n == "tee":
            # the torso is cloth on the spine only: the sleeves bridge to the arms (an arm-weighted shoulder tears)
            # spine bands, and the shoulder caps ride the shoulder bones so a raised arm lifts the tee's shoulder line
            def tee_w(co):
                z, ax = co.z, abs(co.x)
                ws = {"hips": 1 - smooth(0.98, 1.08, z), "spine": smooth(0.98, 1.08, z) * (1 - smooth(1.18, 1.3, z)), "chest": smooth(1.18, 1.3, z)}
                h = (1 - smooth(0.9, 1.05, z)) * 0.85                   # the hem swings on its own bone (secondary.js)
                if h > 0:
                    ws = {n: w * (1 - h) for n, w in ws.items()}
                    ws["hem"] = h
                k = smooth(0.105, 0.16, ax) * smooth(1.28, 1.38, z) * (1 - smooth(1.395, 1.425, z)) * 0.8
                if k > 0:
                    ws = {n: w * (1 - k) for n, w in ws.items()}
                    ws["shoulder.L" if co.x > 0 else "shoulder.R"] = k
                return ws
            weight_fn(ob, rig, tee_w)
        elif n.startswith("sleeve."):
            s = n[-1]
            a, b = SLEEVE_AXIS[s]
            # anchor inner shoulder seam to chest/shoulder so overhead arms never detach the sleeve corner
            def sleeve_w(co, s=s, a=a, b=b):
                u = along(co, a, b)
                w_arm = smooth(0.08, 0.58, u)
                w_ch = (1.0 - smooth(0.0, 0.28, u)) * 0.45
                return {"chest": w_ch, f"shoulder.{s}": (1.0 - w_ch) * (1.0 - w_arm), f"upperarm.{s}": (1.0 - w_ch) * w_arm}
            weight_fn(ob, rig, sleeve_w)
        elif n.startswith(("boot.", "sole.", "lace.")):
            s = n[-1]
            by = V(f"ball.{s}").y
            # flexible ball-of-foot crease: heel/midfoot follow foot.s, forefoot/toe follow toe.s
            weight_fn(ob, rig, lambda co, s=s, by=by: (lambda w: {f"foot.{s}": 1 - w, f"toe.{s}": w})(
                smooth(by + 0.022, by - 0.022, co.y)))
        elif n.startswith("boot_collar."):
            s = n[-1]
            weight_fn(ob, rig, lambda co, s=s: (lambda w: {f"foot.{s}": 1 - w, f"shin.{s}": w})(smooth(0.11, 0.19, co.z)))
        elif n == "collar":
            # mostly chest, slight neck follow at top edge so tilts stay seated
            weight_fn(ob, rig, lambda co: (lambda w: {"chest": 1 - w, "neck": w})(0.18 * smooth(1.432, 1.458, co.z)))
        elif n == "neck":
            # clean vertical blend chest -> neck -> head (no abrupt distance^4 jump on short 4cm neck bone)
            def neck_w(co):
                w_n = smooth(1.365, 1.435, co.z)
                w_h = smooth(1.455, 1.525, co.z)
                return {"chest": 1.0 - w_n, "neck": w_n * (1.0 - w_h), "head": w_n * w_h}
            weight_fn(ob, rig, neck_w)
        elif n.startswith("jeans."):
            s = n[-1]
            hz, kz = V(f"hip.{s}").z, V(f"kn.{s}").z
            def jeans_w(co, s=s, hz=hz, kz=kz):
                w_t = smooth(hz + 0.055, hz - 0.055, co.z)
                w_s = smooth(kz + 0.050, kz - 0.050, co.z)
                return {"hips": 1.0 - w_t, f"thigh.{s}": w_t * (1.0 - w_s), f"shin.{s}": w_t * w_s}
            weight_fn(ob, rig, jeans_w)
        elif n in ("hair", "hair_hi"):
            # the shell stays on the head; locks below the skull centre ride the hair bone (a spring in secondary.js)
            weight_fn(ob, rig, lambda co: (lambda w: {"head": 1 - w, "hair": w} if w > 0 else {"head": 1.0})(
                0.9 * (1 - smooth(1.56, 1.70, co.z))))
        else:                                            # head, ears, hair: rigid on the head bone
            weight(ob, rig, ["head"])
    for ob in body + head + hair:
        print(f"{ob.name:12s} verts {len(ob.data.vertices):5d}")
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_skins=True, export_animations=False,
                              export_apply=False, export_yup=True, export_texcoords=True, export_normals=True,
                              export_materials="EXPORT", export_image_format="NONE")
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, "build-cache", "man.blend"))
    print("wrote", OUT, os.path.getsize(OUT) // 1024, "KB")


main()
