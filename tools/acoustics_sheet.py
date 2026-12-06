"""Proof sheet for room acoustics (research/open-world/18-room-acoustics.md, pillar 5).
Reads build-cache/acoustics/decay.json + walk_off.wav + walk_on.wav (written by site/tests/acoustics-walk.mjs).
Top: each space's decay (Schroeder curve, dB) against its target RT60 band; the old single reverb in grey.
Bottom: the walk's loudness envelope, OFF (one reverb everywhere) above ON (the room bus).
  node site/tests/acoustics-walk.mjs && python3 tools/acoustics_sheet.py"""
import json, wave, os, numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
A = os.path.join(ROOT, 'build-cache/acoustics'); OUT = os.path.join(ROOT, 'build-cache/review/fundamentals'); os.makedirs(OUT, exist_ok=True)
D = json.load(open(os.path.join(A, 'decay.json')))
BG, INK, DIM, OLD, NEW, BAND = '#0A0618', '#F1E9D2', '#7C7391', '#6B6478', '#F6E27A', '#2B2347'
try: F = lambda s: ImageFont.truetype('/System/Library/Fonts/Menlo.ttc', s)
except OSError: F = lambda s: ImageFont.load_default()
W, H = 1800, 1180; im = Image.new('RGB', (W, H), BG); d = ImageDraw.Draw(im)
d.text((30, 20), 'Room acoustics: every space decays like its real size and materials', fill=INK, font=F(30))
d.text((30, 62), 'yellow = new room (decay of its impulse)   grey = old single reverb, same everywhere   band = target RT60 for that kind of room', fill=DIM, font=F(17))

# old reverb: 2.2 s noise with (1 - t/2.2)^3.2 envelope, its Schroeder curve
t = np.arange(0, 2.2, 0.001); e = ((1 - t / 2.2) ** 3.2) ** 2; old = 10 * np.log10(np.cumsum(e[::-1])[::-1] / e.sum() + 1e-12)
names = D['walk']; cols, pw, ph, x0, y0 = 4, 420, 230, 30, 160
TMAX, DBMIN = 3.0, -70
for i, n in enumerate(names):
    v = D['decay'][n]; px, py = x0 + (i % cols) * (pw + 20), y0 + (i // cols) * (ph + 90)
    d.rectangle([px, py, px + pw, py + ph], outline='#3A3150')
    X = lambda s: px + s / TMAX * pw; Y = lambda db: py + (db / DBMIN) * ph
    lo, hi = v['target']; d.rectangle([X(lo), py + 1, X(hi), py + ph - 1], fill=BAND)
    d.line([(px, Y(-60)), (px + pw, Y(-60))], fill='#3A3150')
    d.line([(X(s), Y(max(DBMIN, db))) for s, db in zip(t, old)], fill=OLD, width=2)
    edc = v['edc']; d.line([(X(k / 100), Y(max(DBMIN, db))) for k, db in enumerate(edc) if k / 100 <= TMAX], fill=NEW, width=3)
    m = next((k / 100 for k, db in enumerate(edc) if db < -60), None)
    d.text((px, py - 50), n.replace('_', ' '), fill=INK, font=F(20))
    d.text((px, py - 24), f"RT60 {m:.2f} s  (target {lo}-{hi})  wet {v['wet']:.2f}" if m else f"target {lo}-{hi}", fill=DIM, font=F(15))
    ok = m is not None and lo - 0.05 <= m <= hi + 0.05
    d.text((px + pw - 30, py - 50), 'ok' if ok else '!', fill='#7BE0A0' if ok else '#FF7A7A', font=F(20))
    d.text((px + 4, py + ph + 4), '0 s', fill=DIM, font=F(13)); d.text((px + pw - 34, py + ph + 4), f'{TMAX:.0f} s', fill=DIM, font=F(13))

def env(path):
    w = wave.open(path); x = np.frombuffer(w.readframes(w.getnframes()), np.int16).reshape(-1, 2).astype(float).mean(1) / 32768
    hop = w.getframerate() // 100; x = x[:len(x) // hop * hop].reshape(-1, hop); return 20 * np.log10(np.sqrt((x ** 2).mean(1)) + 1e-6)
ey = y0 + 2 * (ph + 90) - 30
d.text((30, ey), 'The walk: four footsteps and a bicycle bell in each space, 4 s each', fill=INK, font=F(22))
for j, (f, lab, c) in enumerate([('walk_off.wav', 'OFF  one reverb', OLD), ('walk_on.wav', 'ON   room bus', NEW)]):
    e = env(os.path.join(A, f)); ty = ey + 70 + j * 150; th = 120; lx, lw = 230, W - 260
    d.text((30, ty + 50), lab, fill=c if j else INK, font=F(18))
    d.rectangle([lx, ty, lx + lw, ty + th], outline='#3A3150')
    for k in range(1, len(names)): xx = lx + k * lw / len(names); d.line([(xx, ty), (xx, ty + th)], fill='#3A3150')
    pts = [(lx + k / len(e) * lw, ty + th - (max(-70, db) + 70) / 70 * th) for k, db in enumerate(e)]
    d.line(pts, fill=c, width=2)
    if j == 0:
        for k, n in enumerate(names): d.text((lx + k * lw / len(names) + 6, ty - 22), n.replace('_', ' '), fill=DIM, font=F(14))
d.text((30, H - 40), 'level -70..0 dB.  Infinite convolution reverb (DesignImpulse) ported to JS.  listen: build-cache/acoustics/walk_ab.wav (each space off then on)', fill=DIM, font=F(15))
p = os.path.join(OUT, 'acoustics-proof.jpg'); im.save(p, quality=90); print(p)
