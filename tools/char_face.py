"""Phase 2 face sculpt: turn the base mesh's generic face into HIS drawn face (site/public/media/man/face-*.webp).

  Blender -b -Y build-cache/char-v4/hero_fit.blend --python tools/char_face.py -- <out.blend>

Design (from the 27 face textures): big dark glossy eyes under heavy pale-lavender upper lids, a thin ink brow
line, a long pointed pink nose that hooks down, and a round yellow spiral mouth (opens dark when talking).
No lips, no realistic brow ridge.

Steps, all as code "brushes" on the one body mesh (topology and vertex order kept):
  1. Taubin smooth (no shrink) over the face, eyes and lids masked out: erases the generic nose, lips, brows.
  2. Nose: grown along a bridge -> tip path, profile and width per point, tip hooked down.
  3. Heavy lids: the upper lid rotates down over the eyeball around the eye's own axis.
  4. Nape: smoothing where the skull meets the neck at the back.
  5. Material slots: skin, nose, lid (face polygons by region) so the look is painted per part.
  6. Separate pieces: mouth (spiral tube on a disc) and brows (thin ink strips), conformed to the face.
"""
import math, sys

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

OUT = sys.argv[sys.argv.index("--") + 1]
HEX = dict(skin="F7A39F", nose="F27C86", lid="ECE4EE", eye="0A0A0C", mouth="F6E279", mouth_disc="FBEFB4", ink="0A0A0A")


def lin(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c)
body = bpy.data.objects["body"]
me = body.data
assert body.matrix_world == Matrix.Identity(4) or True
MW = body.matrix_world.copy(); MWi = MW.inverted()
P = np.array([tuple(MW @ v.co) for v in me.vertices])
E = np.array([tuple(e.vertices) for e in me.edges])
N = len(P)
deg = np.bincount(E.ravel(), minlength=N).astype(float)


def sstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


def lap(X):
    acc = np.zeros_like(X)
    np.add.at(acc, E[:, 0], X[E[:, 1]]); np.add.at(acc, E[:, 1], X[E[:, 0]])
    return acc / deg[:, None] - X


def taubin(X, w, it, lam=0.55, mu=-0.57):
    w = w[:, None]
    for _ in range(it):
        X = X + lam * w * lap(X)
        X = X + mu * w * lap(X)
    return X


# eyes: centre + radius from the eyeball meshes (median distance: robust to the cornea bulge)
EYES = []
for n in ("eye.L", "eye.R"):
    o = bpy.data.objects[n]
    ws = np.array([tuple(o.matrix_world @ v.co) for v in o.data.vertices])
    c = ws.mean(0); r = float(np.median(np.linalg.norm(ws - c, axis=1)))
    EYES.append((n, o, c, r))
print("EYES", [(n, np.round(c, 4).tolist(), round(r, 4)) for n, o, c, r in EYES])
x, y, z = P[:, 0], P[:, 1], P[:, 2]

# ---- 1. smooth the face (eyes + lids masked out) ----
face = sstep(-0.01, -0.06, y) * sstep(1.46, 1.51, z) * (1 - sstep(1.71, 1.75, z)) * (1 - sstep(0.125, 0.155, np.abs(x)))
eyeguard = np.ones(N)
for n, o, c, r in EYES:
    d = np.linalg.norm(P - c, axis=1)
    eyeguard *= sstep(r * 1.25, r * 1.75, d)
P = taubin(P, face * eyeguard, 260)
skull = sstep(1.50, 1.55, P[:, 2]) * eyeguard
P = taubin(P, skull * 0.6, 25)
# nape: blend the skull into the neck at the back
nape = sstep(-0.02, 0.04, P[:, 1]) * sstep(1.36, 1.42, P[:, 2]) * (1 - sstep(1.56, 1.62, P[:, 2]))
P = taubin(P, nape, 90)
x, y, z = P[:, 0], P[:, 1], P[:, 2]

# ---- 1b. big drawn eyes: widen the eye openings (x, z) and scale the eyeballs ----
ES = 1.45
NEW = []
for n, o, c, r in EYES:
    rel = P - c
    d = np.linalg.norm(rel, axis=1)
    side = (np.sign(P[:, 0]) == np.sign(c[0])) * sstep(0.004, 0.02, np.abs(P[:, 0]))
    f = 1 + (ES - 1) * (1 - sstep(r * 1.3, r * 3.0, d)) * side * sstep(0.03, -0.02, rel[:, 1])
    P[:, 0] = c[0] + rel[:, 0] * f
    P[:, 2] = c[2] + rel[:, 2] * f
    mw = o.matrix_world.copy(); mwi = mw.inverted()
    back = Vector((0, (ES - 1) * r * 0.55, 0))
    for v in o.data.vertices:
        w = mw @ v.co
        w = Vector(c) + (w - Vector(c)) * ES + back
        v.co = mwi @ w
    NEW.append((n, o, np.array(c) + np.array(back), r * ES))
EYES = NEW
x, y, z = P[:, 0], P[:, 1], P[:, 2]

# ---- 2. nose: long, pointed, hooks down (path in the x=0 plane, face-front coordinates) ----
eye_z = float(np.mean([c[2] for _, _, c, _ in EYES]))
NB, NT = eye_z - 0.005, eye_z - 0.085          # bridge (between the eyes) -> tip height
# (t, protrusion m, half-width m)
PROF = [(0.0, 0.006, 0.013), (0.25, 0.022, 0.015), (0.55, 0.040, 0.018), (0.78, 0.058, 0.023),
        (0.90, 0.066, 0.027), (0.98, 0.062, 0.028), (1.06, 0.040, 0.026), (1.14, 0.012, 0.020), (1.22, 0.0, 0.016)]
pt = np.array([p[0] for p in PROF]); pp = np.array([p[1] for p in PROF]); pw = np.array([p[2] for p in PROF])
t = (NB - z) / (NB - NT)
prot = np.interp(t, pt, pp, left=0, right=0)
half = np.interp(t, pt, pw, left=pw[0], right=pw[-1])
across = np.clip(1 - (x / half) ** 2, 0, 1) ** 1.6
front = sstep(-0.06, -0.11, y)
h = prot * across * front
NOSE_W = np.clip(h / 0.006, 0, 1)
P[:, 1] -= h
P[:, 2] -= 0.12 * h * sstep(0.6, 1.0, t)          # tip droops
# nostril wings: small bulbs either side of the base
for sx in (-1, 1):
    c = np.array([sx * 0.022, 0, NT + 0.006])
    dxz = np.hypot(x - c[0], z - c[2])
    P[:, 1] -= 0.012 * np.clip(1 - (dxz / 0.016) ** 2, 0, 1) ** 2 * front
x, y, z = P[:, 0], P[:, 1], P[:, 2]

# ---- 3. heavy upper lids: rotate lid skin above the eye centre down over the eyeball ----
LID_DEG = 30
for n, o, c, r in EYES:
    rel = P - c
    d = np.linalg.norm(rel, axis=1)
    upper = sstep(-0.1 * r, 0.25 * r, rel[:, 2]) * sstep(-0.2 * r, -0.6 * r, rel[:, 1])
    near = 1 - sstep(r * 1.15, r * 1.9, d)
    w = upper * near
    ang = np.radians(LID_DEG) * w
    # rotate about the eye's x axis: front-top moves down
    cy, sz = rel[:, 1], rel[:, 2]
    ca, sa = np.cos(ang), np.sin(ang)
    ny = cy * ca - sz * sa
    nz = cy * sa + sz * ca
    P[:, 1] = c[1] + ny; P[:, 2] = c[2] + nz
P = taubin(P, face * (1 - eyeguard) * 0.25, 4)   # settle the lid ring a touch

for i, v in enumerate(me.vertices):
    v.co = MWi @ Vector(P[i])
me.update()

# ---- 5. material slots ----
def mat(name, col, rough, sss=0.0, coat=0.0):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    b = next(nd for nd in m.node_tree.nodes if nd.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = (*lin(HEX[col]), 1); b.inputs["Roughness"].default_value = rough
    if sss:
        b.inputs["Subsurface Weight"].default_value = sss
        b.inputs["Subsurface Radius"].default_value = (0.012, 0.005, 0.004)
    if coat:
        b.inputs["Coat Weight"].default_value = coat
    return m

me.materials.clear()
# painted masks (point attributes, interpolated by subdivision -> clean curved edges, not jagged face borders)
lidw = np.zeros(N)
for n, o, cc, r in EYES:
    rel = P - cc
    d = np.linalg.norm(rel, axis=1)
    el = np.degrees(np.arctan2(rel[:, 2], -rel[:, 1]))
    w = (1 - sstep(r * 1.38, r * 1.62, d)) * sstep(2, 12, el) * (1 - sstep(55, 70, el)) * (1 - sstep(r * 1.1, r * 1.35, np.abs(rel[:, 0])))
    lidw = np.maximum(lidw, w)
for nm, vals in (("m_nose", NOSE_W), ("m_lid", lidw)):
    at = me.attributes.get(nm) or me.attributes.new(nm, "FLOAT", "POINT")
    at.data.foreach_set("value", vals.astype(np.float32))

skin = bpy.data.materials.get("skin") or bpy.data.materials.new("skin")
skin.use_nodes = True
nt = skin.node_tree; nt.nodes.clear()
outn = nt.nodes.new("ShaderNodeOutputMaterial"); bs = nt.nodes.new("ShaderNodeBsdfPrincipled")
nt.links.new(bs.outputs[0], outn.inputs[0])
bs.inputs["Roughness"].default_value = 0.5
bs.inputs["Subsurface Weight"].default_value = 0.2
bs.inputs["Subsurface Radius"].default_value = (0.012, 0.005, 0.004)
col = nt.nodes.new("ShaderNodeRGB"); col.outputs[0].default_value = (*lin(HEX["skin"]), 1)
cur = col.outputs[0]
for nm, key in (("m_nose", "nose"), ("m_lid", "lid")):
    a = nt.nodes.new("ShaderNodeAttribute"); a.attribute_name = nm
    mr = nt.nodes.new("ShaderNodeMapRange"); mr.interpolation_type = "SMOOTHSTEP"
    mr.inputs["From Min"].default_value = 0.42; mr.inputs["From Max"].default_value = 0.58
    nt.links.new(a.outputs["Fac"], mr.inputs["Value"])
    c2 = nt.nodes.new("ShaderNodeRGB"); c2.outputs[0].default_value = (*lin(HEX[key]), 1)
    mx = nt.nodes.new("ShaderNodeMix"); mx.data_type = "RGBA"
    nt.links.new(mr.outputs[0], mx.inputs["Factor"]); nt.links.new(cur, mx.inputs[6]); nt.links.new(c2.outputs[0], mx.inputs[7])
    cur = mx.outputs[2]
nt.links.new(cur, bs.inputs["Base Color"])
me.materials.append(skin)
eye_m = mat("eye", "eye", 0.04, coat=1.0)
for n, o, c, r in EYES:
    o.data.materials.clear(); o.data.materials.append(eye_m)

# ---- 6. separate pieces: spiral mouth + ink brows, conformed to the face ----
dg = bpy.context.evaluated_depsgraph_get()
bm = bmesh.new(); bm.from_mesh(me); bm.transform(MW)
bvh = BVHTree.FromBMesh(bm)


def on_face(xx, zz, lift):
    # walk all hits front -> back; keep the deepest outward-facing skin hit still in front of the mouth bag
    o_, best = Vector((xx, -0.5, zz)), None
    for _ in range(12):
        hit = bvh.ray_cast(o_, Vector((0, 1, 0)))
        if hit[0] is None or hit[0].y > -0.11:
            break
        if hit[1].y < 0:
            best = hit[0]
        o_ = hit[0] + Vector((0, 1e-4, 0))
    return None if best is None else best + Vector((0, -lift, 0))


def tube(name, pts, radius, material, cyclic=False):
    cu = bpy.data.curves.new(name, "CURVE"); cu.dimensions = "3D"
    cu.bevel_depth = radius; cu.bevel_resolution = 3; cu.use_fill_caps = True
    sp = cu.splines.new("POLY"); sp.points.add(len(pts) - 1)
    for p_, q in zip(sp.points, pts):
        p_.co = (*q, 1)
    sp.use_cyclic_u = cyclic
    ob = bpy.data.objects.new(name, cu); bpy.context.scene.collection.objects.link(ob)
    cu.materials.append(material)
    bpy.context.view_layer.objects.active = ob
    for s in bpy.context.view_layer.objects.selected: s.select_set(False)
    ob.select_set(True)
    bpy.ops.object.convert(target="MESH")
    ob = bpy.context.view_layer.objects.active
    ob.parent = body; ob.matrix_parent_inverse = body.matrix_world.inverted()
    return ob


mouth_m = mat("mouth", "mouth", 0.4)
disc_m = mat("mouth_disc", "mouth_disc", 0.5)
ink_m = mat("ink", "ink", 0.6)
MZ = NT - 0.046                       # mouth centre: just under the nose
R0, TURNS = 0.026, 2.6
spiral = []
for i in range(220):
    u = i / 219
    ang = u * TURNS * 2 * math.pi
    rr = R0 * (0.12 + 0.88 * u)
    q = on_face(rr * math.cos(ang), MZ + rr * math.sin(ang), 0.003)
    if q is not None:
        spiral.append(tuple(q))
tube("mouth", spiral, 0.0034, mouth_m)
# disc under the spiral (polar grid conformed to the face)
RS, AS = 6, 40
dv, df = [], []
for i in range(RS + 1):
    for j in range(AS):
        rr = R0 * 1.12 * i / RS; a_ = 2 * math.pi * j / AS
        q = on_face(rr * math.cos(a_), MZ + rr * math.sin(a_), 0.0012) or Vector((0, -0.15, MZ))
        dv.append(tuple(q))
for i in range(RS):
    for j in range(AS):
        a0, a1 = i * AS + j, i * AS + (j + 1) % AS
        df.append((a0, a1, a1 + AS, a0 + AS))
dm = bpy.data.meshes.new("mouth_disc"); dm.from_pydata(dv, [], df); dm.materials.append(disc_m)
for p_ in dm.polygons: p_.use_smooth = True
dob = bpy.data.objects.new("mouth_disc", dm); bpy.context.scene.collection.objects.link(dob)
bpy.ops.object.select_all(action="DESELECT"); dob.select_set(True); bpy.context.view_layer.objects.active = dob
bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.remove_doubles(threshold=1e-5); bpy.ops.object.mode_set(mode="OBJECT")
dob.modifiers.new("thick", "SOLIDIFY").thickness = 0.0015
dob.parent = body; dob.matrix_parent_inverse = body.matrix_world.inverted()
for sx, (n, o, c, r) in zip((1, -1), EYES):
    brow = []
    for i in range(24):
        u = i / 23
        bx = c[0] + sx * (-0.040 + 0.080 * u)
        bz = c[2] + r * 0.95 + 0.006 * math.sin(u * math.pi) + 0.004 * (u if sx > 0 else 1 - u)
        q = on_face(bx, bz, 0.0015)
        if q is not None:
            brow.append(tuple(q))
    tube(f"brow.{n[-1]}", brow, 0.0022, ink_m)

bm.free()
print("FACE done", dict(nose_bridge=round(NB, 3), nose_tip=round(NT, 3), mouth=round(MZ, 3)))
bpy.ops.wm.save_as_mainfile(filepath=OUT, compress=True)
