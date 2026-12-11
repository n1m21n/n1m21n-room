#!/usr/bin/env python3
"""The offline half of the resampling pipeline (research/open-world/sound-resample.md).

Takes every source recording (the game's own CC0 sets and the new Freesound CC0 ones) and cuts them into a slice bank:
  transient  an onset found by spectral flux, from 6 ms before the hit to where it has died 35 dB, then run through a
             transient shaper (fast envelope over slow envelope) so every hit is sharper than the recording gave it
  tail       what is left after the first 30 ms of that hit (body and ring), so a runtime voice can put one hit's
             attack on another hit's body
  grain      a 0.25 to 0.7 s stretch with no onset and a steady level: raw material for granular beds
  long       a 1.5 to 3 s steady stretch of a loop: for slow beds, stretches and reversed swells
  tonal      a stretch with a clear pitch (autocorrelation), with its f0, so the runtime can retune it
Each slice is tagged by character (texture, transient, tail, tonal), by material (from the source: wood, glass,
water...), and by measured features (centroid, flatness, level, attack and decay times, f0, bright / dark).
Slices are packed into one mono mp3 per bank, with a JSON table, in site/public/media/slices/.
Reverse, pitch, time shift, filter, layer, delay and reverb are done by the runtime engine (site/src/sound/).

  python3 tools/resample/slicer.py [--only=bank,bank] [--list]
"""
import glob, json, os, re, subprocess, sys
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
SITE = os.path.abspath(os.path.join(HERE, '..', '..'))
ROOT = os.path.dirname(SITE)
AMB = os.path.join(SITE, 'public', 'media', 'amb')
FOLEY = os.path.join(SITE, 'public', 'media', 'foley')
SFX = os.path.join(SITE, 'public', 'media', 'sfx')
NEW = os.path.join(ROOT, 'build-cache', 'sound-new')
OUT = os.path.join(SITE, 'public', 'media', 'slices')
SR = 44100
LEAD = 0.1          # the marker click sits here; the runtime measures where the decoder put it and shifts every slice by the difference
GAP = 0.08          # silence between slices in the packed file

# per-bank ceiling on packed audio, seconds (64 kbps mono is 8 KB/s, so 100 s is 0.8 MB)
BUDGET = {'contact': 100, 'steps': 45, 'town': 45, 'nature': 45, 'interior': 45, 'weather': 45, 'vehicle': 25, 'animal': 20, 'crowd': 25, 'rooms': 50}

# material of a named source: (bank, material). The first matching prefix wins
NAMED = [
  ('step_concrete', 'steps', 'concrete'), ('step_pave', 'steps', 'stone'), ('step_sand', 'steps', 'sand'), ('step_wood', 'steps', 'wood'),
  ('step_tile', 'steps', 'tile'), ('step_grass', 'steps', 'grass'),
  ('coins', 'contact', 'coin'), ('deskbell', 'contact', 'bell'), ('dial', 'contact', 'plastic'), ('flap', 'contact', 'paper'), ('palms', 'contact', 'skin'),
  ('ringback', 'contact', 'bell'), ('stamp', 'contact', 'rubber'), ('tap', 'contact', 'wood'), ('typing', 'contact', 'keys'),
  ('bike_bell', 'contact', 'bell'), ('door_bell', 'contact', 'bell'), ('till', 'contact', 'metal'),
  ('horn', 'vehicle', 'horn'), ('pass_', 'vehicle', 'engine'), ('scooter', 'vehicle', 'engine'),
  ('dogs', 'animal', 'dog'), ('cow', 'animal', 'cow'), ('gull', 'animal', 'bird'), ('koel', 'animal', 'bird'), ('crows', 'animal', 'bird'),
  ('rain', 'weather', 'rain'), ('thunder', 'weather', 'thunder'), ('waves', 'weather', 'sea'), ('wind', 'weather', 'wind'),
  ('crowd', 'crowd', 'voices'), ('kids', 'crowd', 'voices'),
  ('room_', 'rooms', 'air'), ('fan_', 'rooms', 'fan'), ('room', 'rooms', 'air'), ('kitchen', 'interior', 'kitchen'),
  ('cafe', 'interior', 'cafe'), ('bar', 'interior', 'cafe'), ('grocery', 'interior', 'shop'), ('clothes', 'interior', 'cloth'), ('vinyl', 'interior', 'vinyl'),
  ('main', 'town', 'street'), ('market', 'town', 'market'), ('side', 'town', 'street'), ('morning', 'town', 'street'), ('night', 'town', 'street'),
  ('gali', 'town', 'gali'), ('crickets', 'nature', 'insect'), ('cicadas', 'nature', 'insect'), ('park', 'nature', 'birds'), ('jungle', 'nature', 'jungle'),
  ('forest', 'nature', 'leaves'), ('meadow', 'nature', 'grass'), ('country', 'nature', 'grass'), ('wheat', 'nature', 'grass'), ('cooker', 'interior', 'metal'),
]
SFX_MAT = {'book': 'paper', 'bump': 'wood', 'card': 'paper', 'click': 'plastic', 'cloth': 'cloth', 'crate': 'wood', 'creak': 'wood', 'doorOpen': 'door', 'doorShut': 'door',
           'key': 'metal', 'lamp': 'plastic', 'page': 'paper', 'place': 'hard', 'sit': 'upholstery', 'step': 'floor', 'stephard': 'floor', 'tick': 'plastic'}
# Freesound categories (tools/resample/fetch.py) to a bank and a material
FS_BANK = {'glass': ('contact', 'glass'), 'ceramic': ('contact', 'ceramic'), 'metal': ('contact', 'metal'), 'wood': ('contact', 'wood'), 'drawer': ('contact', 'wood'),
           'water': ('contact', 'water'), 'cloth': ('contact', 'cloth'), 'paper': ('contact', 'paper'), 'gravel': ('steps', 'gravel'), 'plastic': ('contact', 'plastic'),
           'stone': ('contact', 'stone'), 'rope': ('contact', 'chain'), 'hum': ('rooms', 'hum'), 'wind': ('weather', 'wind'), 'machine': ('rooms', 'machine'), 'room': ('rooms', 'air')}


def sources():
    """every source: dict(name, path, bank, mat, role, credit, licence, url)"""
    out = []
    ids = {}
    txt = open(os.path.join(SITE, 'tools', 'ambience.py')).read()
    for m in re.finditer(r"\((\d+), (\d+), '(\w+)', '(\w+)'", txt): ids[m[3]] = (int(m[1]), int(m[2]))
    for p in sorted(glob.glob(os.path.join(AMB, '*.mp3'))):
        n = os.path.basename(p)[:-4]; base = re.sub(r'_\d+$', '', n)
        hit = next(((b, m) for pre, b, m in NAMED if n.startswith(pre)), None)
        if not hit: continue
        fid = ids.get(base)
        if n.startswith(('room_', 'fan_b')) or n in ('room', 'room_hall'): cred, lic, url = 'Infinite, by Naman Soni (n1m21n), https://infinitedevices.org', 'own work', ''
        elif fid: cred, lic, url = f'freesound.org/s/{fid[0]}', 'CC0 1.0', f'https://freesound.org/s/{fid[0]}/'
        else: cred, lic, url = 'game recording', 'CC0 1.0', ''
        role = 'loop' if re.search(r'_\d+$', n) is None and base in [k for k in ids] and False else None
        out.append(dict(name=n, path=p, bank=hit[0], mat=hit[1], cred=cred, lic=lic, url=url, role='any'))
    for p in sorted(glob.glob(os.path.join(FOLEY, '*.mp3'))):
        n = os.path.basename(p)[:-4]; base = re.sub(r'_\d+$', '', n); hit = next((m for pre, b, m in NAMED if n.startswith(pre)), 'misc')
        out.append(dict(name='foley_' + n, path=p, bank='contact', mat=hit, cred='Infinite, by Naman Soni (n1m21n), https://infinitedevices.org', lic='own work', url='', role='shot'))
    for p in sorted(glob.glob(os.path.join(SFX, '*.mp3'))):
        n = os.path.basename(p)[:-4]; base = re.sub(r'_\d+$', '', n)
        out.append(dict(name='sfx_' + n, path=p, bank='contact', mat=SFX_MAT.get(base, 'hard'), cred='Kenney, kenney.nl', lic='CC0 1.0', url='https://kenney.nl', role='shot'))
    fs = os.path.join(HERE, 'sources', 'freesound.json')
    if os.path.exists(fs):
        for k, v in json.load(open(fs)).items():
            p = os.path.join(NEW, f"{v['id']}.mp3")
            if not os.path.exists(p): continue
            bank, mat = FS_BANK.get(v['cat'], ('contact', v['family']))
            out.append(dict(name=f"fs{v['id']}", path=p, bank=bank, mat=mat, cred=f"{v['title']} by {v['user']}", lic=v['licence'], url=v['page'], role='shot' if bank in ('contact', 'steps') else 'any'))
    return out


def decode(p):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).copy()


def db(x): return 20 * np.log10(np.maximum(x, 1e-9))


def frames(x, n, hop):
    k = max(0, (len(x) - n) // hop + 1)
    if k == 0: return np.zeros((0, n), np.float32)
    idx = np.arange(n)[None, :] + hop * np.arange(k)[:, None]
    return x[idx]


NFFT, HOP = 1024, 256
WIN = np.hanning(NFFT).astype(np.float32)


def stft_mag(x):
    f = frames(np.pad(x, (NFFT // 2, NFFT // 2)), NFFT, HOP) * WIN
    return np.abs(np.fft.rfft(f, axis=1)).astype(np.float32)


def flux_curve(mag):
    lm = np.log1p(mag * 60)                   # compress so quiet detail counts
    d = np.maximum(0, np.diff(lm, axis=0, prepend=lm[:1]))
    w = np.linspace(0.5, 1.5, lm.shape[1])    # a little weight to the highs: clicks and ticks live there
    return (d * w).sum(1)


def onsets(x, mag):
    fl = flux_curve(mag)
    if len(fl) < 8: return []
    k = 12
    med = np.array([np.median(fl[max(0, i - k):i + k + 1]) for i in range(len(fl))])
    mad = np.array([np.median(np.abs(fl[max(0, i - k):i + k + 1] - med[i])) for i in range(len(fl))])
    thr = med + 3.2 * mad + 0.12 * fl.max()
    out = []
    for i in range(2, len(fl) - 2):
        if fl[i] > thr[i] and fl[i] >= fl[i - 1] and fl[i] > fl[i + 1] and (not out or (i - out[-1]) * HOP > 0.07 * SR): out.append(i)
    return [max(0, i * HOP - NFFT // 4) for i in out]      # in samples


def env_curve(x, win):
    n = max(1, int(win))
    return np.sqrt(np.convolve(x * x, np.ones(n) / n, mode='same'))


def shape_transient(y, amount=0.35):
    """transient shaper: gain follows (fast envelope / slow envelope) ** amount, so the attack stands out and the ring recedes slightly"""
    fast = env_curve(y, SR * 0.0012) + 1e-5; slow = env_curve(y, SR * 0.025) + 1e-5
    g = np.clip((fast / slow) ** amount, 0.6, 2.4)
    g = np.convolve(g, np.ones(int(SR * 0.0008)) / int(SR * 0.0008), mode='same')
    z = y * g
    pk = np.abs(z).max()
    return z * (np.abs(y).max() / pk) if pk > 0 else z


def centroid(y):
    if len(y) < 64: return 0.0
    s = np.abs(np.fft.rfft(y * np.hanning(len(y)))); f = np.fft.rfftfreq(len(y), 1 / SR)
    return float((s * f).sum() / (s.sum() + 1e-9))


def flatness(y):
    if len(y) < 64: return 1.0
    s = np.abs(np.fft.rfft(y * np.hanning(len(y)))) ** 2 + 1e-12
    return float(np.exp(np.mean(np.log(s))) / np.mean(s))


def pitch(y):
    """f0 by normalised autocorrelation in 60..2000 Hz; returns (f0, strength)"""
    y = y[: int(SR * 0.3)] - np.mean(y[: int(SR * 0.3)])
    if len(y) < 2048: return 0.0, 0.0
    n = len(y); f = np.fft.rfft(y, 2 * n); ac = np.fft.irfft(f * np.conj(f))[:n]; ac /= (ac[0] + 1e-9)
    lo, hi = int(SR / 2000), int(SR / 60)
    seg = ac[lo:hi]; i = int(np.argmax(seg)) + lo
    return float(SR / i), float(ac[i])


def feat(y):
    pk = float(np.abs(y).max()); rms = float(np.sqrt(np.mean(y * y)) + 1e-9)
    return dict(c=centroid(y), fl=flatness(y), rms=float(db(rms)), pk=float(db(pk + 1e-9)))


def fade(y, a=0.004, b=0.01):
    y = y.copy(); na, nb = min(len(y) // 2, int(a * SR)), min(len(y) // 2, int(b * SR))
    if na: y[:na] *= np.linspace(0, 1, na)
    if nb: y[-nb:] *= np.linspace(1, 0, nb)
    return y


def cut(x, mag, src):
    """slices of one source: list of dict(audio, char, ...)"""
    out = []
    ons = onsets(x, mag)
    dur = len(x) / SR
    isshot = src['role'] == 'shot' or dur < 3.0
    if isshot and not ons: ons = [int(np.argmax(np.abs(x) > 0.2 * np.abs(x).max()))] if len(x) else []
    # ---- transients and tails
    kept = 0
    for k, o in enumerate(ons):
        nxt = ons[k + 1] if k + 1 < len(ons) else len(x)
        a = max(0, o - int(0.006 * SR)); lim = min(nxt - int(0.004 * SR), a + int(0.5 * SR))
        if lim - a < int(0.03 * SR): continue
        seg = x[a:lim]
        e = env_curve(seg, SR * 0.004); pkI = int(np.argmax(e)); pk = e[pkI]
        if pk < 0.004: continue
        after = np.where(e[pkI:] < pk * 0.018)[0]                    # -35 dB
        end = pkI + (int(after[0]) if len(after) else len(e) - pkI)
        end = max(end, int(0.05 * SR)); seg = seg[:min(len(seg), end + int(0.02 * SR))]
        # an onset inside a loud bed is a flutter, not a hit: it has to rise 9 dB over the second before it
        pre = x[max(0, a - SR):a]
        if len(pre) > 2000 and db(pk) - db(np.sqrt(np.mean(pre * pre)) + 1e-9) < 9 and not isshot: continue
        y = shape_transient(fade(seg, 0.0015, 0.02))
        y = y / (np.abs(y).max() + 1e-9) * 0.89
        att = int(np.argmax(np.abs(y) > 0.5)) / SR * 1000
        e2 = env_curve(y, SR * 0.004); p2 = int(np.argmax(e2)); d = np.where(e2[p2:] < e2[p2] * 0.1)[0]
        decay = (int(d[0]) if len(d) else len(e2) - p2) / SR * 1000
        f = feat(y[:int(SR * 0.05)]); f.update(feat(y)); f['c'] = centroid(y[:int(SR * 0.05)])
        out.append(dict(audio=y, char='transient', att=att, dec=decay, f0=0, **{k2: f[k2] for k2 in ('c', 'fl', 'rms', 'pk')}))
        if len(y) > int(0.11 * SR):
            t = y[int(0.03 * SR):]; t = fade(t, 0.006, 0.02); t = t / (np.abs(t).max() + 1e-9) * 0.7
            ft = feat(t); out.append(dict(audio=t, char='tail', att=6, dec=decay, f0=0, c=centroid(t), fl=ft['fl'], rms=ft['rms'], pk=ft['pk']))
        kept += 1
    # ---- grains, long and tonal: steady stretches
    if dur >= 0.4:
        mag_env = db(env_curve(x, SR * 0.02) + 1e-6)
        fl = flux_curve(mag)
        hop = int(0.1 * SR)
        for L, char, step in ((0.35, 'grain', 0.25), (1.6, 'long', 1.1)):
            n = int(L * SR)
            if len(x) < n + 10: continue
            cands = []
            for s in range(0, len(x) - n, int(step * SR)):
                seg = x[s:s + n]
                fseg = fl[s // HOP: (s + n) // HOP]
                es = mag_env[s:s + n:int(0.02 * SR)]
                if len(es) < 3 or es.mean() < -62: continue
                steady = es.std()
                busy = (fseg.max() / (np.median(fl) + 1e-6)) if len(fseg) else 9
                cands.append((steady + 0.6 * busy, s))
            cands.sort()
            keep = []
            for sc, s in cands:
                if char == 'grain' and sc > 9 and not isshot: continue
                if all(abs(s - t) > n * 0.8 for t in keep): keep.append(s)
                if len(keep) >= (8 if char == 'grain' else 2): break
            for s in keep:
                y = fade(x[s:s + n], 0.02, 0.02); pk = np.abs(y).max()
                if pk < 1e-4: continue
                y = y / pk * 0.7
                ft = feat(y); f0, st = pitch(y)
                out.append(dict(audio=y, char=char, att=0, dec=0, f0=0, **{k2: ft[k2] for k2 in ('c', 'fl', 'rms', 'pk')}))
        # tonal
        n = int(0.3 * SR); best = []
        for s in range(0, max(1, len(x) - n), int(0.25 * SR)):
            seg = x[s:s + n]
            if len(seg) < n or np.abs(seg).max() < 0.01: continue
            f0, st = pitch(seg)
            if st > 0.62 and flatness(seg) < 0.08: best.append((st, s, f0))
        best.sort(reverse=True); got = []
        for st, s, f0 in best:
            if all(abs(s - t) > n for t in got): got.append(s)
            else: continue
            y = fade(x[s:s + n], 0.03, 0.05); y = y / (np.abs(y).max() + 1e-9) * 0.7; ft = feat(y)
            out.append(dict(audio=y, char='tonal', att=0, dec=0, f0=f0, **{k2: ft[k2] for k2 in ('c', 'fl', 'rms', 'pk')}))
            if len(got) >= 3: break
    return out


def pick_diverse(items, cap_s):
    """farthest-point sampling in (log centroid, flatness, level, character) until the seconds budget is spent"""
    if not items: return []
    X = np.array([[np.log2(max(60, it['c'])) / 12, it['fl'] ** 0.25, it['rms'] / 60, {'transient': 0, 'tail': .3, 'grain': .6, 'long': .8, 'tonal': 1}[it['char']]] for it in items])
    chosen = [int(np.argmax([len(i['audio']) for i in items]))]
    mind = np.linalg.norm(X - X[chosen[0]], axis=1); used = len(items[chosen[0]]['audio']) / SR
    while used < cap_s and len(chosen) < len(items):
        j = int(np.argmax(mind))
        if mind[j] <= 1e-9: break
        chosen.append(j); used += len(items[j]['audio']) / SR; mind = np.minimum(mind, np.linalg.norm(X - X[j], axis=1))
    return [items[i] for i in sorted(chosen)]


def tag(it):
    t = []
    t.append('bright' if it['c'] > 3200 else 'dark' if it['c'] < 900 else 'mid')
    t.append('noisy' if it['fl'] > 0.12 else 'pitched' if it['fl'] < 0.02 else 'mixed')
    if it['char'] == 'transient': t.append('sharp' if it['att'] < 2.5 else 'soft'); t.append('short' if it['dec'] < 90 else 'long' if it['dec'] > 260 else 'medium')
    return t


def encode(path, audio):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '64k', path], input=np.ascontiguousarray(audio, np.float32).tobytes(), check=True)


def build():
    only = next((a.split('=')[1].split(',') for a in sys.argv if a.startswith('--only=')), None)
    os.makedirs(OUT, exist_ok=True)
    banks = {}
    srcs = sources()
    print(len(srcs), 'sources')
    for k, s in enumerate(srcs):
        if only and s['bank'] not in only: continue
        try: x = decode(s['path'])
        except Exception as e: print('decode failed', s['name'], e); continue
        if len(x) < 2000: continue
        if len(x) > SR * 90: x = x[: SR * 90]
        x = x - np.mean(x)
        for it in cut(x, stft_mag(x), s): it['src'] = s['name']; it['mat'] = s['mat']; banks.setdefault(s['bank'], []).append(it)
        if k % 40 == 0: print(' ', k, s['name'], flush=True)
    index = {'banks': {}, 'sources': {}, 'lead': LEAD, 'gap': GAP, 'sr': SR}
    for s in srcs: index['sources'][s['name']] = [s['bank'], s['mat'], s['cred'], s['lic'], s['url']]
    for bank, items in banks.items():
        # per source cap so one long recording does not eat the bank; then diversity within the bank budget
        per = {}
        for it in items: per.setdefault(it['src'], []).append(it)
        pool = []
        for src, lst in per.items():
            for ch in ('transient', 'tail', 'grain', 'long', 'tonal'):
                sub = [i for i in lst if i['char'] == ch]
                cap = {'transient': 10, 'tail': 5, 'grain': 6, 'long': 1, 'tonal': 1}[ch]
                if bank in ('steps', 'contact') and ch in ('grain', 'long'): cap = 1 if ch == 'grain' else 0
                pool += pick_diverse(sub, cap * 0.5) if len(sub) > cap else sub
        # every material keeps a fair share before the global diversity cut
        chosen = pick_diverse(pool, BUDGET.get(bank, 60) - 3) if sum(len(i['audio']) for i in pool) / SR > BUDGET.get(bank, 60) - 3 else pool
        t = LEAD; marker = np.zeros(int(SR * 0.5), np.float32)
        mk = int(LEAD * SR); marker[mk:mk + 220] = (np.sin(2 * np.pi * 1800 * np.arange(220) / SR) * np.hanning(220)).astype(np.float32) * 0.95
        parts = [marker]; t = 0.5; rows = []
        srcs_l = sorted({i['src'] for i in chosen}); mats_l = sorted({i['mat'] for i in chosen}); chars = ['transient', 'tail', 'grain', 'long', 'tonal']
        for it in chosen:
            parts.append(it['audio'].astype(np.float32)); parts.append(np.zeros(int(GAP * SR), np.float32))
            tg = tag(it)
            rows.append([round(t, 4), round(len(it['audio']) / SR, 4), chars.index(it['char']), mats_l.index(it['mat']), srcs_l.index(it['src']),
                         int(it['c']), round(it['fl'], 4), round(it['rms'], 1), round(it['pk'], 1), round(it['att'], 1), int(it['dec']), round(it['f0'], 1), ''.join(x[0] for x in tg)])
            t += len(it['audio']) / SR + GAP
        audio = np.concatenate(parts)
        encode(os.path.join(OUT, bank + '.mp3'), audio)
        size = os.path.getsize(os.path.join(OUT, bank + '.mp3'))
        meta = dict(bank=bank, file=bank + '.mp3', dur=round(len(audio) / SR, 2), bytes=size, chars=chars, mats=mats_l, srcs=srcs_l,
                    fields=['t0', 'dur', 'char', 'mat', 'src', 'centroid', 'flat', 'rms', 'peak', 'attack', 'decay', 'f0', 'tags'], rows=rows)
        json.dump(meta, open(os.path.join(OUT, bank + '.json'), 'w'), separators=(',', ':'))
        index['banks'][bank] = dict(file=bank + '.mp3', json=bank + '.json', bytes=size, n=len(rows), dur=meta['dur'],
                                    counts={c: sum(1 for r in rows if chars[r[2]] == c) for c in chars}, mats=mats_l)
        print(f'{bank:9s} {len(rows):5d} slices {meta["dur"]:6.1f}s {size / 1024:7.0f} KB', index['banks'][bank]['counts'], flush=True)
    json.dump(index, open(os.path.join(OUT, 'index.json'), 'w'), separators=(',', ':'))
    # credits: every source that contributed a slice
    used = {}
    for b in index['banks']:
        for s in json.load(open(os.path.join(OUT, b + '.json')))['srcs']: used[s] = index['sources'][s]
    with open(os.path.join(OUT, 'CREDITS.txt'), 'w') as f:
        f.write('Resampled slice banks (site/tools/resample/slicer.py). Every source below is CC0 1.0 (public domain) or our own work;\n'
                'no credit is required for CC0, given anyway. Slices are cut, reversed, shifted and layered from these recordings.\n'
                'Own sounds and the DSP ideas (Field Synth, Resonator Bank, Metallic, Wind, String, Audio Filter, EQ, Drive): Infinite, by Naman Soni (n1m21n), https://infinitedevices.org\n\n')
        for n in sorted(used):
            b, m, c, lic, url = used[n]; f.write(f'{n}\t{b}/{m}\t{lic}\t{c}\t{url}\n')
    print('credits for', len(used), 'sources')


if __name__ == '__main__':
    if '--list' in sys.argv:
        for s in sources(): print(s['bank'], s['mat'], s['name'])
    else: build()
