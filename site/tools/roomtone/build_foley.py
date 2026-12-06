"""Foley one-shots made with Infinite (Infinite, by Naman Soni (n1m21n), https://infinitedevices.org).

Each foley/<name>.field is a Field Synth kernel that plays three takes, one every 1.5 s. This renders it headless
(4.5 s), cuts the takes, trims the tail, sets a peak level and writes site/public/media/foley/<name>_<k>.mp3
(44.1 kHz mono 96 kb/s) and the take counts in foley.json (the shape of media/sfx/sfx.json).

    python3 site/tools/roomtone/build_foley.py [name ...]
"""
import json, os, subprocess, sys, tempfile, wave
import numpy as np
import build as B

OUT = os.path.normpath(os.path.join(B.HERE, '../../public/media/foley'))
SLOT, TAKES = 1.5, 3
PEAK = {'coins': -9, 'stamp': -6, 'typing': -9, 'flap': -7, 'tap': -12, 'deskbell': -8, 'dial': -9, 'ringback': -16, 'palms': -12}


def build(name, tmp):
    B.RENDER = SLOT * TAKES
    x, sr = B.read(B.render('foley/' + name, tmp))
    S = int(SLOT * sr)
    for k in range(TAKES):
        y = x[k * S:(k + 1) * S].copy(); y -= y.mean()
        pk = np.abs(y).max(); idx = np.nonzero(np.abs(y) > pk * 0.003)[0]
        y = y[:min(len(y), idx[-1] + int(0.03 * sr))]
        F = int(0.03 * sr); y[-F:] *= np.linspace(1, 0, F); y[:64] *= np.linspace(0, 1, 64)
        y = y / pk * 10 ** (PEAK[name] / 20)
        pre = os.path.join(tmp, f'{name}_{k}.wav')
        with wave.open(pre, 'w') as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes((np.clip(y, -1, 1) * 32767).astype(np.int16).tobytes())
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', pre, '-ar', '44100', '-ac', '1', '-b:a', '96k',
                        '-metadata', 'comment=Made with Infinite, by Naman Soni (n1m21n), https://infinitedevices.org',
                        os.path.join(OUT, f'{name}_{k}.mp3')], check=True)
    print(name, 'ok')


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    names = sys.argv[1:] or sorted(PEAK)
    with tempfile.TemporaryDirectory() as tmp:
        os.makedirs(os.path.join(tmp, 'foley'))
        for n in names: build(n, tmp)
    p = os.path.join(OUT, 'foley.json'); idx = json.load(open(p)) if os.path.exists(p) else {}
    for n in names: idx[n] = TAKES
    open(p, 'w').write(json.dumps(idx) + '\n')
