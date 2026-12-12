#!/usr/bin/env python3
"""Cuts the generator corpus (tools/infinite/render_corpus.cjs -> build-cache/sound-gen/*.wav) into the `gen` slice bank:
public/media/slices/gen.mp3 + gen.json, in the same format as the recorded banks (tools/resample/slicer.py), so the contact
sounds (src/sound/contact.js) take hits from it exactly as from a recording.

Material is not trusted from the generator: each cut hit is measured (peak partial, ring decay, centroid, flatness, noisiness) and
kept for the material whose measured profile it matches best (PROFILES below, written from the ring model in src/sound/materials.js:
glass and ceramic ring high and clear, metal rings long and inharmonic, bell longest, wood knocks low and short, stone and tile are
short broadband clacks, plastic sits between). A hit that matches none is dropped. Per material the best, most varied hits are kept
within a seconds budget. Sources are anonymous ids (gen_NNN); the manifest in build-cache keeps the style and seed of each.

  python3 tools/infinite/build_gen_bank.py
Infinite, by Naman Soni (n1m21n), https://infinitedevices.org (MIT)."""
import glob, importlib.util, json, os, sys
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__)); SITE = os.path.abspath(os.path.join(HERE, '..', '..')); ROOT = os.path.dirname(SITE)
spec = importlib.util.spec_from_file_location('slicer', os.path.join(SITE, 'tools', 'resample', 'slicer.py')); S = importlib.util.module_from_spec(spec); spec.loader.exec_module(S)
SR = S.SR; CORPUS = os.path.join(ROOT, 'build-cache', 'sound-gen'); OUT = S.OUT

# material -> (peak partial Hz range, ring decay ms range, centroid Hz range, max flatness, min flatness)
PROFILES = {
  'glass':    dict(f=(2000, 7500), dec=(110, 900), c=(2600, 9000), fl=(0, 0.06)),
  'ceramic':  dict(f=(700, 2000), dec=(60, 260), c=(1800, 6500), fl=(0, 0.10)),
  'metal':    dict(f=(350, 3200), dec=(180, 1100), c=(1200, 6500), fl=(0, 0.20)),
  'bell':     dict(f=(450, 2200), dec=(650, 3000), c=(900, 4500), fl=(0, 0.04)),
  'coin':     dict(f=(2600, 8000), dec=(90, 420), c=(3200, 9000), fl=(0, 0.12)),
  'plastic':  dict(f=(700, 3200), dec=(60, 320), c=(1400, 4800), fl=(0.02, 0.3)),
  'wood':     dict(f=(110, 900), dec=(35, 230), c=(250, 2300), fl=(0, 0.30)),
  'stone':    dict(f=(250, 2200), dec=(20, 130), c=(1500, 5200), fl=(0.05, 1.0)),
  'tile':     dict(f=(500, 3500), dec=(30, 180), c=(2200, 7000), fl=(0.03, 1.0)),
}
SECS = {'ceramic': 2.4, 'glass': 2.4, 'metal': 4.2, 'wood': 2.4, 'tile': 1.2}   # seconds of audio per material (memory is the budget)
BUDGET_S = 17.0; PER_MAT = 20; GEN_GAP = 0.04   # silence between stored slices (rows carry their own offsets)

def lscore(v, lo, hi):
    """0 inside the range, else the distance in octaves"""
    return 0.0 if lo <= v <= hi else abs(np.log2(v / (lo if v < lo else hi)))

def partial(y):
    """strongest partial in the first 0.3 s after the attack (Hz)"""
    seg = y[int(0.004 * SR):int(0.3 * SR)]
    if len(seg) < 1024: return 0.0
    s = np.abs(np.fft.rfft(seg * np.hanning(len(seg)))); f = np.fft.rfftfreq(len(seg), 1 / SR); s[f < 80] = 0
    return float(f[int(np.argmax(s))])

def classify(it):
    """the material a hit is filed under: its profile must fit well AND beat the next profile by a margin, so a hit that could be two
    materials is kept out (it would blur the materials the game's contact sounds tell apart)"""
    f = partial(it['audio']); it['pf'] = f
    sc = []
    for m, P in PROFILES.items():
        sc.append((lscore(max(60, f), *P['f']) + lscore(max(10, it['dec']), *P['dec']) * 0.8 + lscore(max(100, it['c']), *P['c']) * 0.7 + lscore(max(1e-4, it['fl']), max(1e-4, P['fl'][0] or 1e-4), P['fl'][1]) * 0.25, m))
    sc.sort(); it['score'] = sc[0][0]
    return sc[0][1] if sc[0][0] <= 0.25 and sc[1][0] - sc[0][0] >= 0.12 else None

def main():
    files = sorted(glob.glob(os.path.join(CORPUS, '*.wav')))
    if not files: print('no corpus: run node tools/infinite/render_corpus.cjs'); sys.exit(1)
    man = json.load(open(os.path.join(CORPUS, 'manifest.json'))) if os.path.exists(os.path.join(CORPUS, 'manifest.json')) else {}
    pool = {m: [] for m in PROFILES}; seen = 0
    for k, p in enumerate(files):
        x = S.decode(p)
        if len(x) < 4000: continue
        x = x - np.mean(x); src = dict(role='shot', name='gen')
        sid = f'gen_{k:03d}'
        for it in S.cut(x, S.stft_mag(x), src):
            if it['char'] != 'transient' and it['char'] != 'tail': continue
            seen += 1
            m = classify(it)
            if not m: continue
            it['src'] = sid; it['mat'] = m; it['file'] = os.path.basename(p)[:-4]; pool[m].append(it)
    print('cut', seen, 'hits and tails from', len(files), 'loops; matched', {m: len(v) for m, v in pool.items()})
    chosen = []
    for m, items in pool.items():
        if m not in ('ceramic', 'glass', 'metal', 'wood', 'tile') or sum(1 for i in items if i['char'] == 'transient') < 12: continue   # the five the game's contact sounds name; memory is the budget   # a material the generator hardly makes stays out
        tr = [i for i in items if i['char'] == 'transient']; tl = [i for i in items if i['char'] == 'tail']
        tr.sort(key=lambda i: i['score']); tr = tr[:90]
        pick = S.pick_diverse(tr, SECS[m]) if tr else []
        pick = pick[:PER_MAT]
        tl.sort(key=lambda i: i['score']); tl = []   # no tails: the recorded banks bring the ring
        chosen += pick + tl
    rows = []; parts = []; mats = sorted({i['mat'] for i in chosen}); srcs = sorted({i['src'] for i in chosen}); chars = ['transient', 'tail', 'grain', 'long', 'tonal']
    marker = np.zeros(int(SR * 0.5), np.float32); mk = int(S.LEAD * SR)
    marker[mk:mk + 220] = (np.sin(2 * np.pi * 1800 * np.arange(220) / SR) * np.hanning(220)).astype(np.float32) * 0.95
    parts = [marker]; t = 0.5
    for it in chosen:
        parts.append(it['audio'].astype(np.float32)); parts.append(np.zeros(int(GEN_GAP * SR), np.float32)); tg = S.tag(it)
        rows.append([round(t, 4), round(len(it['audio']) / SR, 4), chars.index(it['char']), mats.index(it['mat']), srcs.index(it['src']), int(it['c']), round(it['fl'], 4),
                     round(it['rms'], 1), round(it['pk'], 1), round(it['att'], 1), int(it['dec']), round(it['pf'], 1), ''.join(x[0] for x in tg)])
        t += len(it['audio']) / SR + GEN_GAP
    audio = np.concatenate(parts); os.makedirs(OUT, exist_ok=True)
    S.encode(os.path.join(OUT, 'gen.mp3'), audio); size = os.path.getsize(os.path.join(OUT, 'gen.mp3'))
    meta = dict(bank='gen', file='gen.mp3', dur=round(len(audio) / SR, 2), bytes=size, chars=chars, mats=mats, srcs=srcs,
                fields=['t0', 'dur', 'char', 'mat', 'src', 'centroid', 'flat', 'rms', 'peak', 'attack', 'decay', 'f0', 'tags'], rows=rows)
    json.dump(meta, open(os.path.join(OUT, 'gen.json'), 'w'), separators=(',', ':'))
    # provenance kept in the repo: which generator call made each source (style, part, seed): the bank is reproducible from this
    prov = {s: man.get(next((i['file'] for i in chosen if i['src'] == s), ''), {}) for s in srcs}
    json.dump(prov, open(os.path.join(HERE, 'gen_provenance.json'), 'w'), indent=0, sort_keys=True)
    # index.json entry + credits, in the same shape as the other banks
    ip = os.path.join(OUT, 'index.json'); idx = json.load(open(ip))
    idx['banks']['gen'] = dict(file='gen.mp3', json='gen.json', bytes=size, n=len(rows), dur=meta['dur'], counts={c: sum(1 for r in rows if chars[r[2]] == c) for c in chars}, mats=mats)
    for s in srcs: idx['sources'][s] = ['gen', 'mixed', 'Infinite Generate Samples (wasm), by Naman Soni (n1m21n), https://infinitedevices.org', 'own work, MIT', '']
    json.dump(idx, open(ip, 'w'), separators=(',', ':'))
    cp = os.path.join(OUT, 'CREDITS.txt'); txt = open(cp).read().split('\n')
    txt = [l for l in txt if not l.startswith('gen_')]
    open(cp, 'w').write('\n'.join(txt).rstrip('\n') + '\n' + '\n'.join(f'{s}\tgen/generated\town work, MIT\tInfinite Generate Samples (wasm), by Naman Soni (n1m21n), https://infinitedevices.org\t' for s in srcs) + '\n')
    print(f'gen bank: {len(rows)} slices, {meta["dur"]}s, {size / 1024:.0f} KB; per material', {m: sum(1 for r in rows if mats[r[3]] == m and chars[r[2]] == 'transient') for m in mats})

if __name__ == '__main__': main()
