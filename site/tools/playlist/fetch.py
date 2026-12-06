# downloads the playlist audio (AAC m4a ~96k) into public/media/playlist/. Files are git-ignored; deployed by direct upload.
import json, subprocess, sys, os
here = os.path.dirname(os.path.abspath(__file__))
out_dir = os.path.abspath(here + '/../../public/media/playlist')
yt = sys.argv[1]
tr = json.load(open(here + '/tracks.json'))
log = []
for i, (t, a) in enumerate(tr, 1):
    n = f'{i:02d}'
    if any(f.startswith(n + '.') and f.endswith('.m4a') for f in os.listdir(out_dir)): continue
    q = f'ytsearch1:{a} {t} audio'
    r = subprocess.run([yt, q, '--no-playlist', '-x', '--audio-format', 'm4a', '--audio-quality', '96K',
        '--max-filesize', '25M', '--match-filter', 'duration<900', '-o', f'{out_dir}/{n}.%(ext)s',
        '--print', 'after_move:%(title)s | %(duration)s | %(uploader)s', '--no-warnings'], capture_output=True, text=True)
    out = r.stdout.strip().splitlines()[-1] if r.stdout.strip() else 'FAILED ' + r.stderr.strip()[-120:]
    log.append(f'{n} {t} - {a} => {out}'); print(log[-1], flush=True)
