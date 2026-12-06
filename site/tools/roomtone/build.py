"""Room tones made with Infinite (Infinite, by Naman Soni (n1m21n), https://infinitedevices.org).

Each room_<name>.field here is a Field Synth kernel (with _noise.field, a Wichmann-Hill noise and two one-poles,
in front). This script renders each one dry and headless with the `infinite` CLI (12.5 s), folds the last 1.5 s
into the head with an equal-power crossfade (a seamless 11 s loop), sets its loudness (TARGET, LUFS) and writes
site/public/media/amb/<name>.mp3 (44.1 kHz stereo 96 kb/s, like room_hall and room_school) and its index.json row.

    python3 site/tools/roomtone/build.py [name ...]
"""
import json, os, re, subprocess, sys, tempfile, wave
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
AMB = os.path.normpath(os.path.join(HERE, '../../public/media/amb'))
LOOP, XF, RENDER = 11.0, 1.5, 12.5
# loudness per bed (the hall and school tones sit at -36.4 LUFS); a hush is quieter, a kitchen or plant room louder
TARGET = {'room_fans': -35, 'room_office': -37, 'room_hush': -44, 'room_clinic': -37, 'room_kitchen': -30,
          'room_machine': -32, 'room_relay': -36, 'room_wet': -38, 'room_shed': -36, 'room_pool': -34,
          'room_cell': -40, 'room_gym': -34, 'room_projector': -33, 'room_glasshouse': -38}


def kernel(name):
    src = open(os.path.join(HERE, '_noise.field')).read() + '\n' + open(os.path.join(HERE, name + '.field')).read()
    lines = [l for l in src.splitlines() if l.strip() and not l.lstrip().startswith('#')]
    return '\n'.join([l for l in lines if l.startswith('state')] + [l for l in lines if not l.startswith('state')])


def render(name, tmp):
    code = kernel(name).replace('\\', '\\\\').replace('\n', '\\n')
    inf, wav = os.path.join(tmp, name + '.inf'), os.path.join(tmp, name + '.wav')
    open(inf, 'w').write('infinite-patch 1\nnode 1 Notes Random Note Generator\n  id notes\nend\nnode 2 Synths Field Synth\n  id fsynth\n'
                         f'  s code {code}\nend\nnode 3 Utility Audio Out\n  id speaker\nend\nnote fsynth 0 notes\naud speaker 0 fsynth\n')
    out = subprocess.run(['infinite', 'audio', inf, os.path.join(tmp, name + '.json'), '--duration', str(RENDER), '--wav', wav],
                         capture_output=True, text=True).stdout.strip().splitlines()[-1]
    if not json.loads(out)['ok']: raise SystemExit(name + ': ' + out)
    return wav


def read(wav):
    with wave.open(wav) as w:
        sr, ch, sw, n = w.getframerate(), w.getnchannels(), w.getsampwidth(), w.getnframes(); raw = w.readframes(n)
    x = np.frombuffer(raw, {2: np.int16, 4: np.int32}[sw]).astype(np.float64) / (2 ** (8 * sw - 1))
    return x.reshape(-1, ch).mean(axis=1), sr


def lufs(path):
    err = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', path, '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, text=True).stderr
    return float(re.findall(r'I:\s+(-?[\d.]+) LUFS', err)[-1])


def build(name, tmp):
    x, sr = read(render(name, tmp))
    x = x - x.mean()
    L, F = int(LOOP * sr), int(XF * sr)
    y = x[:L].copy(); t = np.linspace(0, np.pi / 2, F)
    y[:F] = x[:F] * np.sin(t) + x[L:L + F] * np.cos(t)      # the tail that runs past the loop point, folded into the head
    pre = os.path.join(tmp, name + '_loop.wav')
    with wave.open(pre, 'w') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes((np.clip(y / max(1e-9, np.abs(y).max()) * 0.5, -1, 1) * 32767).astype(np.int16).tobytes())
    g = TARGET[name] - lufs(pre)
    mp3 = os.path.join(AMB, name + '.mp3')
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', pre, '-af', f'volume={g:.2f}dB', '-ar', '44100', '-ac', '2', '-b:a', '96k',
                    '-metadata', 'comment=Made with Infinite, by Naman Soni (n1m21n), https://infinitedevices.org', mp3], check=True)
    print(f'{name}: {lufs(mp3):.1f} LUFS, {os.path.getsize(mp3) // 1024} KB')


if __name__ == '__main__':
    names = sys.argv[1:] or sorted(TARGET)
    with tempfile.TemporaryDirectory() as tmp:
        for n in names: build(n, tmp)
    idx_path = os.path.join(AMB, 'index.json'); idx = json.load(open(idx_path))
    for n in names: idx[n] = {'loop': LOOP}
    open(idx_path, 'w').write(json.dumps(idx, indent=0) + '\n')
