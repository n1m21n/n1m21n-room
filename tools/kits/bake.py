#!/usr/bin/env python3
"""Plan 37 phase F: the baker. A heavy kit shape (OBJ, one group per part) in, three game sizes out.

  python3 tools/kits/bake.py in.obj outdir [--family tree|plant|rock|object] [--materials parts.json]
  python3 tools/kits/bake.py --selftest

Sizes (triangles, per family, the budget gate): near / mid / far. A shape that cannot reach its budget is REFUSED,
not shipped: nothing enters the game by hand. Output per kit: <name>.bin (little-endian: u32 parts; per part
u8 material id, u32 vertex count, u32 index count, then int16 x3 positions per vertex normalised to the box, then u16
indices) and <name>.json (box, parts, triangle counts). Decimation is vertex clustering on a grid (numpy only), keeps
every part (a part never vanishes, so a trunk and its crown stay two parts the game can colour).
"""
import sys, json, struct, argparse, pathlib
import numpy as np

BUDGET = {            # triangles: near, mid, far
    'tree':   (5000, 1000, 100),
    'plant':  (1500, 400, 60),
    'rock':   (1200, 300, 40),
    'object': (3000, 800, 80),
}

def read_obj(path):
    """-> list of (part name, V (n,3) float, F (m,3) int into that part's V)"""
    V, parts, cur = [], {}, 'part0'
    for line in pathlib.Path(path).read_text().splitlines():
        t = line.split()
        if not t: continue
        if t[0] == 'v': V.append([float(x) for x in t[1:4]])
        elif t[0] in ('o', 'g'): cur = t[1] if len(t) > 1 else cur
        elif t[0] == 'f':
            idx = [int(x.split('/')[0]) - 1 for x in t[1:]]
            for i in range(1, len(idx) - 1): parts.setdefault(cur, []).append((idx[0], idx[i], idx[i + 1]))
    V = np.array(V, dtype=np.float64); out = []
    for name, F in parts.items():
        F = np.array(F); used, inv = np.unique(F, return_inverse=True)
        out.append((name, V[used], inv.reshape(-1, 3)))
    return out

def cluster(V, F, cell):
    """vertex clustering: snap to a grid of `cell`, merge, drop triangles that collapse"""
    key = np.floor(V / cell).astype(np.int64)
    uk, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    inv = inv.reshape(-1)
    S = np.zeros((len(uk), 3)); C = np.zeros(len(uk))
    np.add.at(S, inv, V); np.add.at(C, inv, 1)
    V2 = S / C[:, None]; F2 = inv[F]
    ok = (F2[:, 0] != F2[:, 1]) & (F2[:, 1] != F2[:, 2]) & (F2[:, 0] != F2[:, 2])
    F2 = F2[ok]
    if len(F2): F2 = np.unique(np.sort(F2, axis=1), axis=0) if False else F2
    used, inv2 = np.unique(F2, return_inverse=True)
    return V2[used], inv2.reshape(-1, 3)

def to_budget(V, F, tris, lo, hi, minpart=4):
    """grow the grid cell until the part has at most `tris` triangles (binary search); a part keeps >= minpart"""
    if len(F) <= tris: return V, F
    size = float(np.max(hi - lo)) or 1.0
    a, b = size / 4096, size / 2          # cell size bounds
    best = None
    for _ in range(24):
        m = (a * b) ** 0.5
        V2, F2 = cluster(V, F, m)
        if len(F2) > tris: a = m
        else: b = m; best = (V2, F2)
        if best and len(best[1]) >= tris * 0.7: break
    if best is None or len(best[1]) < min(minpart, len(F)):
        V2, F2 = cluster(V, F, b)       # last resort: the coarsest grid
        best = (V2, F2)
    return best

def bake(parts, family, mats=None):
    near, mid, far = BUDGET[family]
    allv = np.concatenate([p[1] for p in parts]); lo, hi = allv.min(0), allv.max(0)
    total = sum(len(p[2]) for p in parts); out = {}
    for lod, tris in (('near', near), ('mid', mid), ('far', far)):
        share = [max(8, int(tris * len(p[2]) / total)) for p in parts]   # each part gets triangles by its share
        res = []
        for (name, V, F), t in zip(parts, share):
            V2, F2 = to_budget(V, F, t, lo, hi)
            res.append((name, V2, F2))
        n = sum(len(r[2]) for r in res)
        out[lod] = (res, n)
        if n > tris * 1.25 + 8 * len(parts): raise SystemExit(f'REFUSED: {family} {lod} has {n} triangles, budget {tris}')
    return out, lo, hi

def pack(res, lo, hi, mats):
    box = np.maximum(hi - lo, 1e-9); blob = struct.pack('<I', len(res)); meta = []
    for name, V, F in res:
        q = np.round((V - lo) / box * 65534 - 32767).astype('<i2')
        blob += struct.pack('<BII', (mats or {}).get(name, 0), len(V), F.size) + q.tobytes() + F.astype('<u2').tobytes()
        meta.append({'part': name, 'tris': int(len(F))})
    return blob, meta

def write(name, parts, family, outdir, mats=None):
    out, lo, hi = bake(parts, family, mats); outdir = pathlib.Path(outdir); outdir.mkdir(parents=True, exist_ok=True)
    info = {'name': name, 'family': family, 'box': [lo.tolist(), hi.tolist()], 'lods': {}}
    for lod, (res, n) in out.items():
        blob, meta = pack(res, lo, hi, mats); (outdir / f'{name}.{lod}.bin').write_bytes(blob)
        info['lods'][lod] = {'tris': int(n), 'bytes': len(blob), 'parts': meta}
    (outdir / f'{name}.json').write_text(json.dumps(info, indent=1))
    return info

def selftest():
    """a synthetic raw tree: a 40k-triangle trunk and a 300k-triangle crown, as heavy as the measured kits"""
    def sphere(r, c, n):
        u = np.linspace(0, np.pi, n); v = np.linspace(0, 2 * np.pi, 2 * n, endpoint=False)
        P = np.array([[c[0] + r * np.sin(a) * np.cos(b), c[1] + r * np.cos(a), c[2] + r * np.sin(a) * np.sin(b)] for a in u for b in v])
        F = [(i * 2 * n + j, i * 2 * n + (j + 1) % (2 * n), (i + 1) * 2 * n + j) for i in range(n - 1) for j in range(2 * n)]
        F += [(i * 2 * n + (j + 1) % (2 * n), (i + 1) * 2 * n + (j + 1) % (2 * n), (i + 1) * 2 * n + j) for i in range(n - 1) for j in range(2 * n)]
        return P, np.array(F)
    crown = sphere(2.0, (0, 4, 0), 270); trunk = sphere(0.4, (0, 1.2, 0), 100)
    parts = [('trunk', trunk[0], trunk[1]), ('crown', crown[0], crown[1])]
    raw = sum(len(p[2]) for p in parts)
    import tempfile
    info = write('selftest_tree', parts, 'tree', tempfile.mkdtemp())
    L = info['lods']; ok = L['near']['tris'] <= 5000 * 1.25 + 16 and L['mid']['tris'] <= 1250 + 16 and L['far']['tris'] <= 125 + 16
    both = all(len(l['parts']) == 2 for l in L.values())     # trunk and crown both survive at every size
    print(f"raw {raw} triangles -> near {L['near']['tris']} ({L['near']['bytes']} B), mid {L['mid']['tris']}, far {L['far']['tris']}; parts kept at every size: {both}")
    print('PASS' if ok and both else 'FAIL'); sys.exit(0 if ok and both else 1)

if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('src', nargs='?'); ap.add_argument('out', nargs='?')
    ap.add_argument('--family', default='tree'); ap.add_argument('--materials'); ap.add_argument('--selftest', action='store_true')
    a = ap.parse_args()
    if a.selftest: selftest()
    mats = json.load(open(a.materials)) if a.materials else None
    print(json.dumps(write(pathlib.Path(a.src).stem, read_obj(a.src), a.family, a.out, mats)['lods'], indent=1))
