"""Plan 20 T8: the fake-room atlas, 8 x 4 cells of 256 x 192, from the lab's straight-in stills (tests/lab-stills.mjs --fake=1).
  python3 tools/fake-atlas.py      -> site/public/world/fake-rooms.webp (and -low.webp, half size); the cell order is FAKE_CELLS in site/src/world/fakerooms.js"""
import os
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ST = os.path.join(ROOT, 'build-cache/review/stills')
CELLS = [('living', 7), ('bedroom', 7), ('kitchen', 5), ('study', 4), ('hall', 3), ('bathroom', 2), ('office', 2), ('classroom', 1), ('guest_room', 1)]
CW, CH, N = 256, 192, 8
A = Image.new('RGB', (CW * N, CH * 4), '#000000'); i = 0
for t, n in CELLS:
    for s in range(1, n + 1):
        im = Image.open(os.path.join(ST, f'lab-{t}-fake-{s}.png')).convert('RGB').resize((CW, CH), Image.LANCZOS)
        A.paste(im, ((i % N) * CW, (i // N) * CH)); i += 1
out = os.path.join(ROOT, 'site/public/world/fake-rooms.webp'); os.makedirs(os.path.dirname(out), exist_ok=True)
A.save(out, 'WEBP', quality=82); print(out, i, 'cells', os.path.getsize(out) // 1024, 'KB')
# plan 20 T10: the tablet tier's half-size copy (1024 x 384)
low = out.replace('.webp', '-low.webp'); A.resize((A.width // 2, A.height // 2), Image.LANCZOS).save(low, 'WEBP', quality=80); print(low, os.path.getsize(low) // 1024, 'KB')
