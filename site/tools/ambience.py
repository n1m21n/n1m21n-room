#!/usr/bin/env python3
"""Open-world sound from Freesound CC0 recordings (research/open-world/sound-list.md).

Downloads each recording's public 128 kbps preview once (build-cache/sound-raw), then cuts what the engine plays:
  loop   a seamless bed: the steadiest window of L seconds, its tail crossfaded into its head, RMS-levelled
  pass   one one-shot of L seconds around the loudest moment (a car passing, a cooker whistle)
  events up to k one-shots of L seconds at the strongest onsets (barks, horns, bells, footsteps)
and writes site/public/media/amb/<name>[_n].mp3, index.json (what exists, loop lengths) and CREDITS.txt.
  python3 tools/ambience.py [--only=name,name] [--tour]   --tour also renders build-cache/review/sound-tour.mp3
The engine reads places.json (hand-kept, next to the files) for which beds and one-shots each place plays.
"""
import json, os, subprocess, sys, urllib.request
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
SITE = os.path.dirname(HERE)
RAW = os.path.join(SITE, '..', 'build-cache', 'sound-raw')
OUT = os.path.join(SITE, 'public', 'media', 'amb')
SR = 44100

# (freesound id, user id, name, kind, options)   L: seconds; k: how many events; gap: min seconds between events
M = [
  (36734, 43834, 'main_a', 'loop', {}), (462496, 2978883, 'main_b', 'loop', {}), (250268, 3968707, 'main_c', 'loop', {}), (264996, 4101863, 'main_d', 'loop', {}),
  (241005, 4163465, 'market_a', 'loop', {}), (483561, 10201334, 'market_b', 'loop', {}), (501074, 692114, 'market_c', 'loop', {}), (725605, 15753134, 'market_d', 'loop', {}),
  (135074, 658546, 'side_a', 'loop', {}), (481964, 6657854, 'side_b', 'loop', {}), (241135, 4387976, 'side_c', 'loop', {}),
  (546794, 4589736, 'morning_a', 'loop', {}), (164213, 2975570, 'morning_b', 'loop', {}),
  (237329, 3435865, 'night_a', 'loop', {}), (330427, 3287894, 'night_b', 'loop', {}), (871593, 300738, 'night_c', 'loop', {}), (396763, 5675578, 'crickets_city', 'loop', {}),
  (337101, 3474310, 'dogs', 'events', {'L': 1.6, 'k': 4, 'gap': 1.0}),
  (274175, 1196472, 'park_a', 'loop', {}), (345852, 387219, 'park_b', 'loop', {}),
  (371377, 3221239, 'kids', 'loop', {}), (432331, 2628405, 'crowd', 'loop', {}),
  (482990, 8972317, 'cafe_a', 'loop', {}), (46310, 43834, 'cafe_b', 'loop', {}), (214994, 4023529, 'cafe_kitchen', 'loop', {}), (573840, 3010666, 'bar', 'loop', {}),
  (244309, 3229685, 'grocery_a', 'loop', {}), (149444, 221578, 'grocery_b', 'loop', {}),
  (241469, 1750308, 'clothes_a', 'loop', {}), (577888, 2626411, 'clothes_b', 'loop', {}),
  (57746, 571436, 'vinyl_a', 'loop', {'L': 12}), (614342, 1282624, 'vinyl_b', 'loop', {'L': 8}),
  (57743, 571436, 'door_bell', 'events', {'L': 2.4, 'k': 2, 'gap': 2.0}), (209578, 2558531, 'till', 'pass', {'L': 2.6}),
  (327449, 3288322, 'fan_a', 'loop', {}), (345230, 6140900, 'fan_b', 'loop', {'L': 10}), (473718, 9961300, 'kitchen', 'loop', {'L': 20}), (329533, 4437257, 'room', 'loop', {'L': 12}),
  (217236, 4054839, 'rain_city', 'loop', {}), (507902, 9004329, 'rain_heavy', 'loop', {}), (607070, 11586060, 'rain_light', 'loop', {}), (466241, 1481531, 'rain_roof', 'loop', {}),
  (161705, 1116512, 'rain_inside', 'loop', {}), (447809, 6253486, 'rain_thunder', 'loop', {}), (244053, 2971247, 'thunder', 'pass', {'L': 9}),
  (459964, 6253486, 'step_concrete', 'events', {'L': 0.4, 'k': 8, 'gap': 0.25}), (244310, 3229685, 'step_pave', 'events', {'L': 0.4, 'k': 8, 'gap': 0.25}),
  (249933, 389377, 'step_sand', 'events', {'L': 0.45, 'k': 8, 'gap': 0.25}), (384082, 6892116, 'step_sand2', 'events', {'L': 0.45, 'k': 6, 'gap': 0.25}),
  (198962, 3138963, 'step_wood', 'events', {'L': 0.4, 'k': 8, 'gap': 0.25}), (50725, 179538, 'step_tile', 'events', {'L': 0.4, 'k': 8, 'gap': 0.25}),
  (411206, 7707368, 'step_grass', 'events', {'L': 0.45, 'k': 8, 'gap': 0.25}),
  (158891, 2559395, 'scooter_loop', 'loop', {'L': 8}), (450702, 612689, 'pass_scooter', 'events', {'L': 6, 'k': 4, 'gap': 5}),
  (484486, 9786444, 'pass_moto', 'pass', {'L': 7}), (171447, 3191786, 'pass_car', 'pass', {'L': 5}), (441881, 1933193, 'pass_cars', 'events', {'L': 6, 'k': 4, 'gap': 6}),
  (110130, 981397, 'pass_bus', 'pass', {'L': 9}), (442528, 6801313, 'pass_truck', 'pass', {'L': 8}),
  (330956, 2436991, 'bike_bell_a', 'events', {'L': 1.2, 'k': 3, 'gap': 1}), (400695, 2355196, 'bike_bell_b', 'events', {'L': 1.5, 'k': 3, 'gap': 1}),
  (182474, 3153523, 'horn_a', 'events', {'L': 1.2, 'k': 2, 'gap': 1}), (423990, 4023430, 'horn_b', 'pass', {'L': 1.2}), (461679, 9679617, 'horn_c', 'events', {'L': 1.5, 'k': 2, 'gap': 1}),
  (644989, 3288322, 'jungle_a', 'loop', {}), (578056, 2282212, 'jungle_dark', 'loop', {}), (328293, 1661766, 'jungle_night', 'loop', {}), (385280, 2341984, 'forest', 'loop', {}),
  (272169, 3186672, 'cicadas', 'loop', {}), (333221, 2098408, 'crickets', 'loop', {}),
  (531015, 9818404, 'waves_a', 'loop', {}), (59564, 571436, 'waves_b', 'loop', {}), (412308, 7707368, 'waves_rough', 'loop', {}), (130692, 1483235, 'wind_beach', 'loop', {}),
  (353416, 1149179, 'gull', 'events', {'L': 2, 'k': 4, 'gap': 1.5}),
  (409143, 85211, 'meadow', 'loop', {}), (458113, 300738, 'country', 'loop', {}), (447810, 6253486, 'wheat', 'loop', {}), (538197, 11335579, 'wind_trees', 'loop', {'L': 20}),
  (513565, 2898771, 'cow', 'pass', {'L': 4}), (177253, 276010, 'cows', 'events', {'L': 3, 'k': 3, 'gap': 2.5}),
  # the gali only
  (434854, 6253486, 'gali_a', 'loop', {}), (462737, 2978883, 'gali_b', 'loop', {}), (263633, 4536481, 'gali_c', 'loop', {}), (434826, 6253486, 'gali_d', 'loop', {}),
  (263636, 4536481, 'gali_e', 'loop', {}), (434853, 6253486, 'gali_mkt_a', 'loop', {}), (263635, 4536481, 'gali_mkt_b', 'loop', {}), (453005, 1441734, 'gali_mkt_c', 'loop', {}),
  (450730, 1147184, 'gali_mkt_d', 'loop', {}), (353664, 4762007, 'pass_auto', 'events', {'L': 7, 'k': 3, 'gap': 6}), (482687, 6996854, 'gali_night', 'loop', {}),
  (462922, 8031303, 'cooker', 'pass', {'L': 8}), (460466, 923357, 'koel', 'pass', {'L': 7}), (386768, 5768130, 'crows', 'loop', {}),
]
LOOP_L, XF, BED_RMS, SHOT_PEAK = 24.0, 1.5, -26.0, -3.0


def url(i, u): return f'https://cdn.freesound.org/previews/{i // 1000}/{i}_{u}-hq.mp3'


def fetch(i, u):
    p = os.path.join(RAW, f'{i}.mp3')
    if not os.path.exists(p) or os.path.getsize(p) < 1000:
        req = urllib.request.Request(url(i, u), headers={'User-Agent': 'ambience-tool'})
        with urllib.request.urlopen(req, timeout=60) as r, open(p + '.part', 'wb') as f: f.write(r.read())
        os.replace(p + '.part', p)
    return p


def decode(p):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).copy()


def encode(x, path, mono=False):
    ch = 1 if mono else 2
    if mono: x = x.mean(1, keepdims=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', str(ch), '-i', '-', '-c:a', 'libmp3lame', '-b:a', '64k' if mono else '96k', path],
                   input=np.ascontiguousarray(x, np.float32).tobytes(), check=True)


def db_frames(x, hop):
    m = x.mean(1); n = len(m) // hop
    return 10 * np.log10((m[:n * hop].reshape(n, hop) ** 2).mean(1) + 1e-12)


def rms_db(x): return 10 * np.log10(np.mean(x ** 2) + 1e-12)


def make_loop(x, L):
    L = min(L, len(x) / SR - XF - 0.5)
    hop = SR // 2; d = db_frames(x, hop); w = int(L * 2) + int(XF * 2) + 1; edge = 2
    best, bi = 1e9, edge
    for s in range(edge, max(edge + 1, len(d) - w - edge)):
        seg = d[s:s + w]; score = seg.std() + 0.5 * max(0, seg.max() - np.median(seg) - 8)
        if score < best: best, bi = score, s
    a = bi * hop; n = int(L * SR); f = int(XF * SR)
    seg = x[a:a + n + f]
    if len(seg) < n + f: seg = x[-(n + f):]
    out = seg[:n].copy(); t = np.linspace(0, np.pi / 2, f)[:, None]
    out[:f] = seg[:f] * np.sin(t) + seg[n:n + f] * np.cos(t)      # equal-power: the tail runs into the head
    out *= 10 ** ((BED_RMS - rms_db(out)) / 20)
    pk = np.abs(out).max()
    if pk > 0.89: out *= 0.89 / pk
    return out, n / SR


def fade(y, a=0.01, b=0.3):
    na, nb = int(a * SR), int(min(b, len(y) / SR / 2) * SR)
    y[:na] *= np.linspace(0, 1, na)[:, None]; y[-nb:] *= np.linspace(1, 0, nb)[:, None] ** 2
    return y


def peak(y):
    pk = np.abs(y).max()
    return y * (10 ** (SHOT_PEAK / 20) / pk) if pk > 0 else y


def make_pass(x, L):
    hop = SR // 20; d = db_frames(x, hop); c = int(np.argmax(d)) * hop; n = int(min(L, len(x) / SR) * SR)
    a = max(0, min(len(x) - n, c - int(n * 0.55)))
    return [peak(fade(x[a:a + n].copy(), 0.05, 0.4))]


def make_events(x, L, k, gap):
    hop = SR // 100; d = db_frames(x, hop); base = np.median(d)
    rise = np.maximum(0, np.diff(d, prepend=d[0]))
    cand = [i for i in range(1, len(d) - 1) if d[i] > base + 10 and rise[i] > 3 and rise[i] >= rise[i - 1] and rise[i] >= rise[i + 1]]
    cand.sort(key=lambda i: -d[i:i + int(L * 100)].max())
    pick = []
    for i in cand:
        if all(abs(i - j) > gap * 100 for j in pick): pick.append(i)
        if len(pick) == k: break
    pick.sort(); n = int(L * SR)
    return [peak(fade(x[max(0, i * hop - int(0.02 * SR)):][:n].copy(), 0.005, L * 0.35)) for i in pick if i * hop + n // 2 < len(x)]


def build(only=None):
    os.makedirs(RAW, exist_ok=True); os.makedirs(OUT, exist_ok=True)
    index = {}
    for i, u, name, kind, o in M:
        if only and name not in only: continue
        x = decode(fetch(i, u))
        if kind == 'loop':
            y, L = make_loop(x, o.get('L', LOOP_L)); encode(y, f'{OUT}/{name}.mp3'); index[name] = {'loop': round(L, 3)}
        else:
            ys = make_pass(x, o['L']) if kind == 'pass' else make_events(x, o['L'], o['k'], o['gap'])
            for n, y in enumerate(ys): encode(y, f'{OUT}/{name}_{n}.mp3', mono=True)
            index[name] = {'n': len(ys)}
        print(f'{name:14s} {kind:6s} {index[name]}', flush=True)
    if not only:
        json.dump(index, open(f'{OUT}/index.json', 'w'), indent=0)
        with open(f'{OUT}/CREDITS.txt', 'w') as f:
            f.write('Open-world ambience: recordings from freesound.org, all CC0 1.0 (public domain); no credit required, given anyway.\n'
                    'Cut into loops and one-shots by site/tools/ambience.py.\n\n')
            for i, u, name, *_ in M: f.write(f'{name}: https://freesound.org/s/{i}/\n')
    return index


def texture(T, key, n, night=False, rng=np.random.default_rng(7)):
    """The micro texture audio.js synthesises (brown, crackle, dust, wind gusts), same levels, for the tour."""
    L = {**T['default'], **T.get(key, {})}
    def pole(x, a):                        # y[i] = a*y[i-1] + x[i], per channel
        y = np.empty_like(x); v = np.zeros(x.shape[1])
        for i in range(len(x)): v = a * v + x[i]; y[i] = v
        return y
    def lp(x, f): a = np.exp(-2 * np.pi * f / SR); return pole(x * (1 - a), a)
    def brown(): return pole(rng.uniform(-1, 1, (n, 2)) * 0.02 / 1.02, 1 / 1.02) * 3.5
    def filt(x, kind, f, f2=None):
        if kind == 'low': return lp(lp(x, f), f)
        if kind == 'high': return x - lp(x, f)
        return lp(x - lp(x, f), f2)
    out = filt(brown(), 'low', 320) * 0.2 * L['brown']
    c = rng.uniform(-1, 1, (n, 2)) * 0.015
    for _ in range(int(n / SR * 38)):
        at, k = rng.integers(0, n - 50), rng.integers(4, 44); a = rng.random() ** 3 * 0.9 * rng.choice([-1, 1]); ch = rng.integers(0, 2)
        c[at:at + k, ch] += a * np.exp(-np.arange(k) / (k * 0.25)) * np.where(np.arange(k) % 2, -0.6, 1)
    out += filt(c, 'high', 900) * 0.2 * L['crackle']
    d = np.zeros((n, 2))
    for _ in range(int(n / SR * 6)):
        at = rng.integers(0, n - 300); d[at:at + 300, rng.integers(0, 2)] += (0.2 + 0.4 * rng.random()) * rng.uniform(-1, 1, 300) * np.exp(-np.arange(300) / 40)
    out += d * 0.12 * L['dust']
    t = np.arange(n) / SR; gust = 0.5 + 0.5 * np.sin(t * 0.9 + rng.random() * 6) * np.sin(t * 0.37)
    wind = filt(brown(), 'band', 300, 1200) * (0.35 + 0.65 * gust)[:, None]
    out += wind * 0.28 * L['wind'] * (T['night_wind'] if night else 1)
    return out.astype(np.float32)


TEX_KEY = {'shop_cafe': 'shop_cafe', 'shop_records': 'shop_records', 'home': 'home', 'beach': 'beach', 'jungle': 'jungle', 'jungle_night': 'jungle', 'country': 'country', 'main_night': 'main', 'gali_night': 'gali', 'rain_out': 'market'}


TEX_GAIN = 1.0


def tour():
    """Eight seconds of each place's bed mix as places.json sets it, with the micro texture under it: a listening sheet."""
    P = json.load(open(f'{OUT}/places.json')); parts = []
    for key in P['tour']:
        mix = np.zeros((8 * SR, 2), np.float32)
        for layer in P['beds'][key]:
            y = decode(f'{OUT}/{layer["pool"][0]}.mp3'); y = np.tile(y, (int(np.ceil(8 * SR / len(y))), 1))[:8 * SR]
            mix += y * layer['g']
        for s in P['shots'].get(key, [])[:2]:
            nm = s['pool'][0]; y = decode(f'{OUT}/{nm}_0.mp3'); at = int(2.5 * SR) if not parts else int(3 * SR)
            mix[at:at + len(y)] += y[:8 * SR - at] * s['g']
        if '--no-texture' not in sys.argv: mix += texture(P['texture'], TEX_KEY.get(key, key), 8 * SR, night='night' in key) * TEX_GAIN
        parts.append(fade(mix, 0.3, 0.6))
        print('tour', key)
    out = os.path.join(SITE, '..', 'build-cache', 'review', 'sound-tour' + ('-raw' if '--no-texture' in sys.argv else '') + '.mp3'); os.makedirs(os.path.dirname(out), exist_ok=True)
    encode(np.concatenate(parts), out); print(out)


if __name__ == '__main__':
    only = next((a.split('=', 1)[1].split(',') for a in sys.argv if a.startswith('--only=')), None)
    if '--tour-only' not in sys.argv: build(only)
    if '--tour' in sys.argv or '--tour-only' in sys.argv: tour()
