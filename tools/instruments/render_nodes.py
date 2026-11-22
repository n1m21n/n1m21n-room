"""Render each room instrument's sound from Infinite's own synth nodes (Piano, String, Wind, Drum Sequencer) into one
audio sprite per instrument, plus a manifest the room's sampler reads (site/src/instruments/voices.js).

  python3 tools/instruments/render_nodes.py [piano guitar sax flute drums]   -> site/public/media/instruments/*.mp3 + manifest.json

Each pitched instrument is rendered as one MIDI file of single notes (every `step` semitones over its range), played by
the node headless (`Infinite --render`), cut back into notes at the known onsets, trimmed, peak-matched and packed into a
sprite with 80 ms of silence between notes. The browser repitches the nearest note (at most +-1.5 semitones), so the
sound is the node's own. Sound: Infinite, by Naman Soni (n1m21n), https://infinitedevices.org
"""
import json, os, struct, subprocess, sys, wave, array, math, tempfile

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'site', 'public', 'media', 'instruments')
INF = os.environ.get('INFINITE_BIN', os.path.expanduser('~/Infinite/repo/build/Infinite.app/Contents/MacOS/Infinite'))
KIT = os.path.expanduser('~/Infinite/repo/assets/drumkits/infinite-basic')
SR = 48000

# pitched instruments: node, its knobs, range, step (semitones), seconds between onsets, held seconds, kept seconds,
# loop = [start, end] seconds inside each kept note for sustained (breath) voices
SPECS = {
    'piano':  dict(node='Synths Piano',  params='  f decay 0.68\n  f body 0.6\n  f hardness 0.45\n', lo=33, hi=99, step=3, gap=5.0, hold=4.0, keep=4.0, vel=92, kbps='80k'),
    'guitar': dict(node='Synths String', params='  i exciter 0\n  i bodyType 1\n  f decay 4\n  f position 0.16\n  f tone 0.55\n', lo=40, hi=79, step=3, gap=4.0, hold=3.2, keep=3.4, vel=96),
    'sax':    dict(node='Synths Wind',   params='  i instrument 1\n  f breath 0.62\n  f vibrato 0.25\n  f noise 0.12\n', lo=49, hi=82, step=3, gap=3.0, hold=2.2, keep=2.45, vel=100, loop=[0.7, 1.9]),
    'flute':  dict(node='Synths Wind',   params='  i instrument 2\n  f breath 0.58\n  f vibrato 0.3\n  f noise 0.2\n', lo=60, hi=96, step=3, gap=3.0, hold=2.2, keep=2.45, vel=100, loop=[0.7, 1.9]),
}
DRUMS = ['kick', 'snare', 'closed-hat', 'open-hat', 'clap', 'low-tom', 'high-tom', 'bell']


def run(args, **kw):
    r = subprocess.run(args, capture_output=True, text=True, timeout=kw.pop('timeout', 900), **kw)
    last = (r.stdout.strip().splitlines() or ['{}'])[-1]
    try: j = json.loads(last)
    except Exception: j = {'ok': r.returncode == 0, 'raw': last}
    if r.returncode != 0 or not j.get('ok', True): raise SystemExit(f'failed: {" ".join(args[:3])} -> {j.get("errors") or last[:400]}')
    return j


def vlq(n):
    b = [n & 0x7f]; n >>= 7
    while n: b.insert(0, (n & 0x7f) | 0x80); n >>= 7
    return bytes(b)


def write_midi(path, notes, hold, gap, vel):
    tps = 960  # 480 ppq at 120 bpm
    ev = []
    for i, n in enumerate(notes):
        ev += [(int((0.25 + i * gap) * tps), 0x90, n, vel), (int((0.25 + i * gap + hold) * tps), 0x80, n, 0)]
    ev.sort(key=lambda e: (e[0], e[1]))
    trk, last = b'\x00\xff\x51\x03\x07\xa1\x20', 0
    for t, st, n, v in ev: trk += vlq(t - last) + bytes([st, n, v]); last = t
    trk += vlq(tps) + b'\xff\x2f\x00'
    open(path, 'wb').write(b'MThd' + struct.pack('>IHHH', 6, 0, 1, 480) + b'MTrk' + struct.pack('>I', len(trk)) + trk)


def patch(source_lines, synth_lines):
    return f"""infinite-patch 1
{source_lines}{synth_lines}node 8 Source Shape
  id picture
end
node 9 Utility Output
  id out
end
aud out 1 synth
cable out 0 picture
"""


def render(inf_text, seconds, tmp, name):
    p = os.path.join(tmp, name + '.inf'); open(p, 'w').write(inf_text)
    run([INF, '--validate', p])
    mp4 = os.path.join(tmp, name + '.mp4')
    run([INF, '--render', p, mp4, '--duration', f'{seconds:.2f}', '--fps', '5'])
    wav = os.path.join(tmp, name + '.wav')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', mp4, '-vn', '-ac', '2', '-ar', str(SR), '-c:a', 'pcm_s16le', wav], check=True)
    w = wave.open(wav); a = array.array('h', w.readframes(w.getnframes())); w.close()
    return a  # interleaved stereo


def cut(a, start, keep):
    i0, i1 = int(start * SR) * 2, int((start + keep) * SR) * 2
    seg = a[i0:i1]
    fade = int(0.06 * SR)  # fade the kept tail so a cut note never clicks
    n = len(seg) // 2
    out = array.array('h', seg)
    for k in range(max(0, n - fade), n):
        g = (n - k) / fade
        out[2 * k] = int(out[2 * k] * g); out[2 * k + 1] = int(out[2 * k + 1] * g)
    return out


def peak(seg): return max(1, max(abs(x) for x in seg))


def pack(name, segs, meta):
    """segs: list of (key, samples). Peak-match pitched notes to one level so the range is even; write sprite + offsets."""
    target = 0.7 * 32767
    gapz = array.array('h', [0] * int(0.08 * SR) * 2)
    sprite, offs, t = array.array('h'), {}, 0.0
    for key, seg in segs:
        g = target / peak(seg) if meta.get('level', True) else 1.0
        seg = array.array('h', (max(-32767, min(32767, int(x * g))) for x in seg))
        offs[str(key)] = [round(t, 4), round(len(seg) / 2 / SR, 4)]
        sprite += seg; sprite += gapz; t += (len(seg) + len(gapz)) / 2 / SR
    tmpwav = os.path.join(OUT, f'.{name}.wav')
    w = wave.open(tmpwav, 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(sprite.tobytes()); w.close()
    mp3 = os.path.join(OUT, f'{name}.mp3')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', tmpwav, '-c:a', 'libmp3lame', '-b:a', meta.get('kbps', '96k'), '-ar', '44100', mp3], check=True)
    os.remove(tmpwav)
    return {'url': f'/media/instruments/{name}.mp3', 'notes': offs, 'bytes': os.path.getsize(mp3)}


def do_pitched(name, tmp):
    s = SPECS[name]
    notes = list(range(s['lo'], s['hi'] + 1, s['step']))
    mid = os.path.join(tmp, name + '.mid'); write_midi(mid, notes, s['hold'], s['gap'], s['vel'])
    src = f"node 1 Notes MIDI File\n  id notes\n  s path {mid}\n  b loop 0\nend\n"
    syn = f"node 2 {s['node']}\n  id synth\n{s['params']}end\nnote synth 0 notes\n"
    a = render(patch(src, syn), 0.25 + len(notes) * s['gap'] + 0.5, tmp, name)
    segs = [(n, cut(a, 0.25 + i * s['gap'], s['keep'])) for i, n in enumerate(notes)]
    e = pack(name, segs, {'kbps': s.get('kbps', '96k')})
    e.update({'node': s['node'].split()[-1], 'step': s['step'], 'lo': s['lo'], 'hi': s['hi']})
    if 'loop' in s: e['loop'] = s['loop']
    return e


def do_drums(tmp):
    segs = []
    for i, lane in enumerate(DRUMS):
        wav = os.path.join(KIT, f'{i + 1:02d}-{lane}.wav')
        lines = f"node 2 Synths Drum Sequencer\n  id synth\n  i steps 8\n  s lane0_path {wav}\n  f lane0_step0 1\n"
        for k in range(1, 8): lines += f"  f lane0_step{k} 0\n"
        lines += "end\n"
        a = render(patch('', lines), 1.6, tmp, 'drum-' + lane)
        # find the onset (first sample over -40 dB) and keep 1.2 s from just before it
        thr = 0.01 * 32767; on = next((k // 2 for k, x in enumerate(a) if abs(x) > thr), 0)
        segs.append((lane, cut(a, max(0, on / SR - 0.002), 1.2 if lane in ('open-hat', 'bell', 'kick', 'low-tom') else 0.6)))
    e = pack('drums', segs, {'level': False, 'kbps': '128k'})
    e.update({'node': 'Drum Sequencer', 'kit': 'infinite-basic'})
    return e


def main():
    os.makedirs(OUT, exist_ok=True)
    want = sys.argv[1:] or list(SPECS) + ['drums']
    mpath = os.path.join(OUT, 'manifest.json')
    man = json.load(open(mpath)) if os.path.exists(mpath) else {}
    man['_credit'] = 'Sounds rendered from Infinite synth nodes. Infinite, by Naman Soni (n1m21n), https://infinitedevices.org'
    with tempfile.TemporaryDirectory() as tmp:
        for name in want:
            man[name] = do_drums(tmp) if name == 'drums' else do_pitched(name, tmp)
            print(name, man[name]['bytes'] // 1024, 'KB', len(man[name]['notes']), 'notes', flush=True)
    json.dump(man, open(mpath, 'w'), indent=1)


if __name__ == '__main__':
    main()
