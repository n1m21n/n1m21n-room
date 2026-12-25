"""Phase 2: fit the CC0 stylized male base (hero_base.blend) to the ORIGINAL character (V3 man) proportions.

  Blender -b -Y build-cache/char-v4/hero_base.blend --python tools/char_fit.py -- <out.blend>

The base mesh only supplies clean quad topology. Every target below is measured from the V3 man
(build-cache/man.blend, 2026-12-18), so the silhouette stays his: big round head, slim body.
Smooth deformation field, topology and vertex order untouched. Eyes move rigidly (stay spheres).
"""
import sys

import bpy
from mathutils import Vector

OUT = sys.argv[sys.argv.index("--") + 1]

# base landmarks (feet at z 0, body re-centred to x 0)
B_ANKLE, B_CROTCH, B_CHIN = 0.13, 0.803, 1.465
# V3 targets
T_ANKLE, T_CROTCH, T_CHIN = 0.115, 0.85, 1.49
HEAD_S = Vector((1.0, 1.0, 1.055))        # height only here; width / back of skull are matched per slice in pass 2
CHEST_XS = 0.88                           # V3 chest is slimmer than the muscular base
PIV = Vector((0.0, -0.01, B_CHIN))        # neck axis at the chin line


def sstep(e0, e1, x):
    t = max(0.0, min(1.0, (x - e0) / (e1 - e0)))
    return t * t * (3 - 2 * t)


def zmap(z):
    pts = [(0.0, 0.0), (B_ANKLE, T_ANKLE), (B_CROTCH, T_CROTCH), (B_CHIN, T_CHIN)]
    if z >= B_CHIN:
        return T_CHIN + (z - B_CHIN)
    for (a0, b0), (a1, b1) in zip(pts, pts[1:]):
        if z <= a1:
            return b0 + (z - a0) * (b1 - b0) / (a1 - a0)
    return z


def body_map(p):
    xs = 1.0 + (CHEST_XS - 1.0) * sstep(1.0, 1.3, p.z)
    return Vector((p.x * xs, p.y, zmap(p.z)))


PIV_T = body_map(PIV)


def head_map(p):
    d = p - PIV
    return PIV_T + Vector((d.x * HEAD_S.x, d.y * HEAD_S.y, d.z * HEAD_S.z))


def head_w(p):
    if p.z > B_CHIN + 0.05:
        return 1.0
    lat = 1 - sstep(0.09, 0.15, abs(p.x)) * (1 - sstep(B_CHIN - 0.02, B_CHIN + 0.04, p.z))
    return sstep(B_CHIN - 0.09, B_CHIN - 0.005, p.z) * lat


def field(p):
    w = head_w(p)
    if w <= 0:
        return body_map(p)
    if w >= 1:
        return head_map(p)
    return body_map(p).lerp(head_map(p), w)


body = bpy.data.objects["body"]
shift = Vector((-body.location.x, 0, 0))
body.location = (0, 0, 0)
for o in bpy.data.objects:
    if o.type == "MESH" and o is not body and o.parent is None:
        o.location = o.location + shift
bpy.context.view_layer.update()

uni = (HEAD_S.x * HEAD_S.y * HEAD_S.z) ** (1 / 3)
for o in bpy.data.objects:
    if o.type != "MESH":
        continue
    M = o.matrix_world.copy()
    Mi = M.inverted()
    if o is body:
        for v in o.data.vertices:
            v.co = Mi @ field(M @ v.co)
    else:  # eye: rigid, uniform scale about its own centre
        ws = [M @ v.co for v in o.data.vertices]
        c = sum(ws, Vector()) / len(ws)
        c2 = field(c)
        for v, w in zip(o.data.vertices, ws):
            v.co = Mi @ (c2 + (w - c) * uni)
    o.data.update()

bpy.context.view_layer.update()

# pass 2: match the V3 head slice by slice (measured from build-cache/man.blend "head"):
# z -> (half-width, back of skull y). Ratios are measured on the mesh after pass 1, so the face relief stays
# and only the skull's outline changes. Ears ride a soft knee so they sit just past the skull like V3's.
# 1.50 / 1.55 back values eased (V3 is a ball on a hidden neck; ours keeps a nape)
V3_HEAD = {1.50: (0.105, 0.040), 1.55: (0.143, 0.095), 1.60: (0.165, 0.141), 1.65: (0.169, 0.145),
           1.70: (0.159, 0.137), 1.75: (0.143, 0.121), 1.80: (0.090, 0.073)}
HC_Y, EAR_SLOPE = -0.01, 0.35
_vs = [body.matrix_world @ v.co for v in body.data.vertices]
PROF = []
for z, (hw_t, yb_t) in sorted(V3_HEAD.items()):
    band = [v for v in _vs if abs(v.z - z) < 0.006]
    hw = max(abs(v.x) for v in band if v.y < -0.03 or v.y > 0.07)  # skull, not ears
    yb = max(v.y for v in band)
    PROF.append((z, hw, max(0.75, min(1.9, hw_t / hw)), max(0.85, min(1.4, (yb_t - HC_Y) / (yb - HC_Y)))))
print("PROF", [(z, round(h, 3), round(rx, 2), round(ry, 2)) for z, h, rx, ry in PROF])


def prof_at(z):
    if z <= PROF[0][0]:
        return PROF[0][1:]
    for a0, a1 in zip(PROF, PROF[1:]):
        if z <= a1[0]:
            t = (z - a0[0]) / (a1[0] - a0[0])
            return tuple(x0 + (x1 - x0) * t for x0, x1 in zip(a0[1:], a1[1:]))
    return PROF[-1][1:]


def head2(p):
    w = sstep(T_CHIN - 0.02, T_CHIN + 0.03, p.z)
    if w <= 0:
        return p
    hw, rx, ry = prof_at(p.z)
    ax = abs(p.x)
    nx = ax * rx if ax <= hw else hw * rx + (ax - hw) * EAR_SLOPE
    q = Vector((nx if p.x >= 0 else -nx, p.y if p.y <= HC_Y else HC_Y + (p.y - HC_Y) * ry, p.z))
    return p.lerp(q, w)


for o in bpy.data.objects:
    if o.type != "MESH":
        continue
    M = o.matrix_world.copy(); Mi = M.inverted()
    if o is body:
        for v in o.data.vertices:
            v.co = Mi @ head2(M @ v.co)
    else:
        ws = [M @ v.co for v in o.data.vertices]
        c = sum(ws, Vector()) / len(ws); d = head2(c) - c
        for v, w in zip(o.data.vertices, ws):
            v.co = Mi @ (w + d)
    o.data.update()
bpy.context.view_layer.update()
zs = [(body.matrix_world @ v.co).z for v in body.data.vertices]
print("FIT", dict(height=round(max(zs), 3), chin=T_CHIN, crotch=T_CROTCH))
bpy.ops.wm.save_as_mainfile(filepath=OUT, compress=True)
