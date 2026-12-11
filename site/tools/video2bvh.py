#!/usr/bin/env python3
"""Video of a person -> BVH motion capture on the puppet's own skeleton (then: node tools/bvh2clip.mjs).

    python3 tools/video2bvh.py clip.mp4 out.bvh [--model pose_landmarker_heavy.task] [--max-secs 20] [--report out.json]

What it does
  1. Pose tracking: MediaPipe Pose Landmarker (Apache-2.0 code and model; the model is downloaded on first use and not
     committed) gives 33 body landmarks per frame in metres, hip-centred ("world landmarks").
  2. Clean-up: One-Euro smoothing of every landmark (no jitter, no lag when moving fast); dropped frames interpolated.
  3. Skeleton: each bone's direction (shoulder -> elbow ...) is turned into a rotation on OUR rest skeleton (src/anim/rig.json),
     the swing taken relative to its parent, so the file already speaks in his proportions and axes. Torso and neck
     share their bend between the bones; the head takes its turn from the ears and nose. Hands are not tracked.
  4. Feet on the floor: hip height is set so the lowest foot point rests on y=0; the root travels so a planted foot stays
     where it is (foot-locked), with a dead-band so standing gestures don't drift.
Needs: pip install mediapipe opencv-python-headless scipy numpy.   The input video must be one you may use (see src/clips/README.md).
"""
import sys, json, math, os, argparse, urllib.request
import numpy as np
import cv2
from scipy.spatial.transform import Rotation as Rot, Slerp

HERE = os.path.dirname(os.path.abspath(__file__))
MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_heavy/float16/latest/pose_landmarker_heavy.task'
RIG = json.load(open(os.path.join(HERE, '..', 'src', 'anim', 'rig.json')))['bones']
LM = dict(nose=0, ear_l=7, ear_r=8, sh_l=11, sh_r=12, el_l=13, el_r=14, wr_l=15, wr_r=16, hip_l=23, hip_r=24, kn_l=25, kn_r=26, an_l=27, an_r=28, heel_l=29, heel_r=30, toe_l=31, toe_r=32)

class OneEuro:
    def __init__(s, fps, mincut=0.9, beta=0.35, dcut=1.0): s.fps, s.mc, s.b, s.dc, s.x, s.dx = fps, mincut, beta, dcut, None, None
    def _a(s, c): return 1 / (1 + (1 / (2 * math.pi * c)) * s.fps)
    def __call__(s, v):
        if s.x is None: s.x, s.dx = v.copy(), np.zeros_like(v); return v
        dx = (v - s.x) * s.fps; s.dx = s.dx + s._a(s.dc) * (dx - s.dx)
        c = s.mc + s.b * np.abs(s.dx); a = 1 / (1 + (1 / (2 * math.pi * c)) * s.fps)
        s.x = s.x + a * (v - s.x); return s.x.copy()

def track(path, model, max_secs):
    import mediapipe as mp
    from mediapipe.tasks.python import vision, BaseOptions
    if not os.path.exists(model):
        print('downloading pose model ->', model); os.makedirs(os.path.dirname(os.path.abspath(model)), exist_ok=True); urllib.request.urlretrieve(MODEL_URL, model)
    lm = vision.PoseLandmarker.create_from_options(vision.PoseLandmarkerOptions(base_options=BaseOptions(model_asset_path=model), running_mode=vision.RunningMode.VIDEO, num_poses=1))
    cap = cv2.VideoCapture(path); fps = cap.get(cv2.CAP_PROP_FPS) or 30.0; P, V = [], []; i = 0
    while i < max_secs * fps:
        ok, fr = cap.read()
        if not ok: break
        r = lm.detect_for_video(mp.Image(image_format=mp.ImageFormat.SRGB, data=cv2.cvtColor(fr, cv2.COLOR_BGR2RGB)), int(i * 1000 / fps)); i += 1
        if r.pose_world_landmarks:
            w, l = r.pose_world_landmarks[0], r.pose_landmarks[0]
            P.append([[p.x, -p.y, -p.z] for p in w]); V.append([p.visibility for p in l])   # x right, y UP, z toward camera: right-handed
        else: P.append(None); V.append(None)
    return fps, P, V

def fill(P):                                                   # frames the tracker dropped: interpolate from neighbours
    ok = [i for i, p in enumerate(P) if p is not None]
    if not ok: raise SystemExit('no person found in the video')
    A = np.array([P[i] for i in ok]); out = np.zeros((len(P), 33, 3))
    for j in range(33):
        for k in range(3): out[:, j, k] = np.interp(range(len(P)), ok, A[:, j, k])
    return out, 1 - len(ok) / len(P)

def unit(v): n = np.linalg.norm(v); return v / n if n > 1e-9 else v
def basis(x, y_hint, z_hint=None):                             # right-handed frame with x kept, y as close to the hint as possible
    x = unit(x); y = unit(y_hint - x * np.dot(y_hint, x)); z = np.cross(x, y); return Rot.from_matrix(np.stack([x, y, z], 1))
def swing(r, d):                                               # shortest rotation taking direction r to d
    r, d = unit(r), unit(d); c = np.cross(r, d); s = np.linalg.norm(c); dt = np.dot(r, d)
    if s < 1e-9: return Rot.identity() if dt > 0 else Rot.from_rotvec(unit(np.cross(r, [1, 0, 0])) * math.pi)
    return Rot.from_rotvec(c / s * math.atan2(s, dt))

R3 = lambda n: np.array(RIG[n]['pos'])
def rest_dir(a, b): return unit(R3(b) - R3(a))
TOE = np.array([0, -0.105, 0.19])

# the BVH skeleton: our rest joints, CMU-style names so tools/bvh2clip.mjs maps them without help
JOINTS = [  # name, parent, our bone (offset source), parent bone for the offset
    ('Hips', None, 'hips', None), ('Spine', 'Hips', 'spine', 'hips'), ('Spine1', 'Spine', 'chest', 'spine'), ('Neck', 'Spine1', 'neck', 'chest'), ('Head', 'Neck', 'head', 'neck'),
    ('LeftArm', 'Spine1', 'upperarmL', 'chest'), ('LeftForeArm', 'LeftArm', 'forearmL', 'upperarmL'), ('LeftHand', 'LeftForeArm', 'handL', 'forearmL'),
    ('RightArm', 'Spine1', 'upperarmR', 'chest'), ('RightForeArm', 'RightArm', 'forearmR', 'upperarmR'), ('RightHand', 'RightForeArm', 'handR', 'forearmR'),
    ('LeftUpLeg', 'Hips', 'thighL', 'hips'), ('LeftLeg', 'LeftUpLeg', 'shinL', 'thighL'), ('LeftFoot', 'LeftLeg', 'footL', 'shinL'),
    ('RightUpLeg', 'Hips', 'thighR', 'hips'), ('RightLeg', 'RightUpLeg', 'shinR', 'thighR'), ('RightFoot', 'RightLeg', 'footR', 'shinR'),
]
ENDS = {'Head': [0, 0.12, 0], 'LeftHand': [0, -0.08, 0], 'RightHand': [0, -0.08, 0], 'LeftFoot': TOE.tolist(), 'RightFoot': TOE.tolist()}

def solve(P, fps, plant):
    """P: (n,33,3) smoothed landmarks, y up. -> world rotation per joint per frame (rest = identity)."""
    n = len(P); W = {j[0]: [None] * n for j in JOINTS}
    ID = Rot.identity(); halfspan = lambda S: Slerp([0, 1], Rot.concatenate([ID, S]))(0.5)
    for f in range(n):
        p = lambda k: P[f][LM[k]]
        hipM, shM = (p('hip_l') + p('hip_r')) / 2, (p('sh_l') + p('sh_r')) / 2
        torso = shM - hipM
        Wh = basis(p('hip_l') - p('hip_r'), torso); W['Hips'][f] = Wh
        S = swing(rest_dir('hips', 'neck'), Wh.inv().apply(torso))
        Wsp = Wh * halfspan(S); Wc = Wh * S; W['Spine'][f], W['Spine1'][f] = Wsp, Wc
        earM = (p('ear_l') + p('ear_r')) / 2
        fwd = p('nose') - earM; fwd = fwd / max(np.linalg.norm(fwd), 1e-6)
        xh = p('ear_l') - p('ear_r'); xh = unit(xh)
        fz = unit(fwd - xh * np.dot(fwd, xh)); fz = unit(fz + np.array([0, 0.27, 0]) - xh * np.dot(np.array([0, 0.27, 0]), xh))   # nose sits below the ears at rest: tilt the forward axis up
        Wd = Rot.from_matrix(np.stack([xh, np.cross(fz, xh), fz], 1))
        W['Head'][f] = Wd; W['Neck'][f] = Slerp([0, 1], Rot.concatenate([Wc, Wd]))(0.45)
        for s, sd in (('Left', 'l'), ('Right', 'r')):
            S_ = 'L' if sd == 'l' else 'R'
            wu = Wc * swing(rest_dir('upperarm' + S_, 'forearm' + S_), Wc.inv().apply(p('el_' + sd) - p('sh_' + sd))); W[s + 'Arm'][f] = wu
            wf = wu * swing(rest_dir('forearm' + S_, 'hand' + S_), wu.inv().apply(p('wr_' + sd) - p('el_' + sd))); W[s + 'ForeArm'][f] = wf; W[s + 'Hand'][f] = wf
            wt = Wh * swing(rest_dir('thigh' + S_, 'shin' + S_), Wh.inv().apply(p('kn_' + sd) - p('hip_' + sd)))
            # a knee is a hinge: bends only about the thigh's lateral axis, only backwards; tiny bends are depth noise
            a, b = unit(p('kn_' + sd) - p('hip_' + sd)), unit(p('an_' + sd) - p('kn_' + sd)); flex = max(0.0, math.acos(np.clip(np.dot(a, b), -1, 1)) - math.radians(7))
            # standing prior: a planted foot almost under the hip is a straight, upright leg. Monocular depth is the weakest
            # axis, and it is exactly what makes a standing leg look bent; so the closer to upright, the less of the tilt we trust.
            reach = np.linalg.norm((p('an_' + sd) - p('hip_' + sd))[[0, 2]]) / max(np.linalg.norm(p('an_' + sd) - p('hip_' + sd)), 1e-6)
            up = float(np.clip(plant[f, 0 if sd == 'l' else 1], 0, 1)) * float(np.clip(1 - (reach - 0.15) / 0.15, 0, 1))
            wt = Slerp([0, 1], Rot.concatenate([wt, Wh]))(up) if up > 0 else wt; flex *= 1 - up
            W[s + 'UpLeg'][f] = wt; ws = wt * Rot.from_rotvec([flex, 0, 0]); W[s + 'Leg'][f] = ws
            wm = ws * swing(TOE, ws.inv().apply(p('toe_' + sd) - p('an_' + sd)))
            # planted: the foot lies flat on the floor, facing where the toe points (no tracker wobble under a locked foot)
            tz = p('toe_' + sd) - p('heel_' + sd); flat = Rot.from_euler('y', math.atan2(tz[0], tz[2]))
            wk = float(np.clip(plant[f, 0 if sd == 'l' else 1], 0, 1)); W[s + 'Foot'][f] = Slerp([0, 1], Rot.concatenate([wm, flat]))(wk) if wk > 0 else wm
    return W

def root_path(P, fps):
    """hip height above the lowest ankle, root travel from foot-locking, foot contact flags. Person scale (metres)."""
    n = len(P); low = P[:, [LM['an_l'], LM['an_r']], 1].min(1); H = -low           # hips are the origin: the lowest ankle is the floor (+ ankle height)
    H = np.convolve(np.pad(H, 3, mode='edge'), np.ones(7) / 7, 'valid')
    pos = np.zeros((n, 2)); planted = np.zeros((n, 2), bool)
    for k, sd in enumerate('lr'):
        planted[:, k] = (P[:, LM['an_' + sd], 1] - low) < 0.05
    v = np.zeros(2)
    for f in range(1, n):
        d = []
        for k, sd in enumerate('lr'):
            if planted[f, k] and planted[f - 1, k]: a = LM['an_' + sd]; d.append(-(P[f, a, [0, 2]] - P[f - 1, a, [0, 2]]))
        if d:
            m = np.mean(d, 0); v = m if np.linalg.norm(m) > 0.003 else np.zeros(2)    # dead-band: a standing gesture does not drift
        else: v = v * 0.9
        pos[f] = pos[f - 1] + v
    for c in range(2): pos[:, c] = np.convolve(np.pad(pos[:, c], 2, mode='edge'), np.ones(5) / 5, 'valid')
    return pos, H, planted

def pin_feet(P, pos, H, planted):
    """Foot lock: during a contact the ankle is held at the mean of where the tracker put it (in the world, root travel
    included), the knee follows by two-bone IK on the person's own limb lengths. Removes the wobble under a planted foot."""
    n = len(P); P = P.copy(); soft = np.zeros((n, 2))
    for k, sd in enumerate('lr'):
        hip, kn, an = LM['hip_' + sd], LM['kn_' + sd], LM['an_' + sd]
        a = np.median(np.linalg.norm(P[:, hip] - P[:, kn], axis=1)); b = np.median(np.linalg.norm(P[:, kn] - P[:, an], axis=1))
        f = 0
        while f < n:
            if not planted[f, k]: f += 1; continue
            e = f
            while e < n and planted[e, k]: e += 1
            if e - f >= 3:
                W = np.array([[pos[t, 0] + P[t, an, 0], P[t, an, 1] + H[t], pos[t, 1] + P[t, an, 2]] for t in range(f, e)]); anchor = W.mean(0)
                for t in range(f, e):
                    w = min(1.0, (t - f + 1) / 3, (e - t) / 3); soft[t, k] = w
                    target = np.array([anchor[0] - pos[t, 0], anchor[1] - H[t], anchor[2] - pos[t, 1]])
                    new = P[t, an] + (target - P[t, an]) * w; v = new - P[t, hip]; d = float(np.clip(np.linalg.norm(v), abs(a - b) + 1e-3, a + b - 1e-3)); vh = unit(v)
                    x = (a * a - b * b + d * d) / (2 * d); h = math.sqrt(max(a * a - x * x, 0)); perp = (P[t, kn] - P[t, hip]); perp = unit(perp - vh * np.dot(perp, vh))
                    shift = new - P[t, an]; P[t, kn] = P[t, hip] + vh * x + perp * h; P[t, an] = new
                    for m in ('heel_' + sd, 'toe_' + sd): P[t, LM[m]] += shift
            f = e
    return P, soft

def write_bvh(path, W, root, fps):
    n = len(root[0]); names = [j[0] for j in JOINTS]; par = {j[0]: j[1] for j in JOINTS}
    local = {}
    for nm in names:
        pr = par[nm]; seq = [(W[pr][f].inv() * W[nm][f]) if pr else W[nm][f] for f in range(n)]
        e = np.array([r.as_euler('ZYX', degrees=True) for r in seq]); e = np.rad2deg(np.unwrap(np.deg2rad(e), axis=0)); local[nm] = e
    kids = {nm: [j[0] for j in JOINTS if j[1] == nm] for nm in names}; off = {}
    for nm, pr, b, pb in JOINTS: off[nm] = (R3(b) - R3(pb)) if pb else R3(b) * 0
    lines = ['HIERARCHY']
    def emit(nm, d):
        pad = '  ' * d; o = off[nm]
        lines.extend([f"{pad}{'ROOT' if d == 0 else 'JOINT'} {nm}", pad + '{', f'{pad}  OFFSET {o[0]:.5f} {o[1]:.5f} {o[2]:.5f}',
                  pad + ('  CHANNELS 6 Xposition Yposition Zposition Zrotation Yrotation Xrotation' if d == 0 else '  CHANNELS 3 Zrotation Yrotation Xrotation')])
        for k in kids[nm]: emit(k, d + 1)
        if nm in ENDS: e = ENDS[nm]; lines.extend([pad + '  End Site', pad + '  {', f'{pad}    OFFSET {e[0]:.5f} {e[1]:.5f} {e[2]:.5f}', pad + '  }'])
        lines.append(pad + '}')
    emit('Hips', 0); lines.extend(['MOTION', f'Frames: {n}', f'Frame Time: {1 / fps:.6f}'])
    for f in range(n):
        row = [root[0][f, 0], root[1][f], root[0][f, 1]]
        for nm in names: row += list(local[nm][f])
        lines.append(' '.join(f'{v:.4f}' for v in row))
    open(path, 'w').write('\n'.join(lines) + '\n')

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('video'); ap.add_argument('out'); ap.add_argument('--model', default=os.path.join(HERE, 'models', 'pose_landmarker_heavy.task'))
    ap.add_argument('--max-secs', type=float, default=20); ap.add_argument('--report'); a = ap.parse_args()
    fps, P, V = track(a.video, a.model, a.max_secs); P, dropped = fill(P)
    fl = [OneEuro(fps) for _ in range(33)]; P = np.array([[fl[j](P[f, j]) for j in range(33)] for f in range(len(P))])
    leg = np.median([np.linalg.norm(P[f, LM['hip_' + s]] - P[f, LM['kn_' + s]]) + np.linalg.norm(P[f, LM['kn_' + s]] - P[f, LM['an_' + s]]) for f in range(len(P)) for s in 'lr'])
    s_p = 0.815 / leg                                             # our legs are 0.815 m
    pos, H, planted = root_path(P, fps)
    P, soft = pin_feet(P, pos, H, planted)
    W = solve(P, fps, soft)
    y = H * s_p + 0.115 + (R3('hips')[1] - R3('thighL')[1]); pos = pos * s_p
    write_bvh(a.out, W, (pos, y), fps)
    rep = dict(video=os.path.basename(a.video), frames=len(P), fps=fps, dropped=round(dropped, 3), mean_visibility=round(float(np.nanmean([np.mean(v) for v in V if v is not None])), 3), person_leg_m=round(float(leg), 3), travel_m=round(float(np.linalg.norm(pos[-1] - pos[0])), 3), planted_share=planted.mean(0).round(2).tolist())
    print(json.dumps(rep)); 
    if a.report: json.dump(rep, open(a.report, 'w'), indent=1)
main()
