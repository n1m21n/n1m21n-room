#!/usr/bin/env python3
"""Pack the animation catalogue: sprite strips + metadata -> <out>/ (index.html is catalog_page.html).
   usage: python3 tools/catalog.py --sheets DIR --shots DIR --out DIR   (sheets = clip_check --sheet output, shots = catalog_shots output)"""
import argparse, base64, io, json, os, sys
from PIL import Image
ap = argparse.ArgumentParser(); ap.add_argument('--sheets'); ap.add_argument('--shots'); ap.add_argument('--out'); a = ap.parse_args()
here = os.path.dirname(os.path.abspath(__file__)); root = os.path.dirname(here)
idx = json.load(open(os.path.join(root, 'src/clips/index.json')))
chk = {r['name']: r for r in json.load(open(os.path.join(a.sheets, 'clip_check.json')))}
CW, CH, BOX = 104, 130, (60, 30, 300, 330)
def strip(files):
    ims = [Image.open(f).convert('RGB').crop(BOX).resize((CW, CH), Image.LANCZOS) for f in files]
    S = Image.new('RGB', (CW * len(ims), CH))
    for i, im in enumerate(ims): S.paste(im, (i * CW, 0))
    b = io.BytesIO(); S.save(b, 'JPEG', quality=62, optimize=True)
    return 'data:image/jpeg;base64,' + base64.b64encode(b.getvalue()).decode(), len(ims)
def frames(d): return sorted(os.path.join(d, f) for f in os.listdir(d) if f.endswith('.jpg'))
os.makedirs(os.path.join(a.out, 'data'), exist_ok=True)
groups = {}
for n, c in sorted(idx.items()):
    d = os.path.join(a.sheets, n)
    if not os.path.isdir(d): continue
    img, k = strip(frames(d)); r = chk.get(n, {}); src = c.get('source') or {}
    cat = c['tags']['category']
    groups.setdefault(cat, []).append({'n': n, 'img': img, 'k': k, 'dur': r.get('T'), 'fps': c.get('fps'), 'fr': c.get('frames'), 'loop': c.get('loop'),
        'mood': c['tags'].get('mood', []), 'lic': src.get('license'), 'src': src.get('title'), 'url': src.get('url'), 'by': src.get('author'),
        'chk': {k2: r.get(k2) for k2 in ('pen', 'slide', 'float', 'bal', 'warn')} if r else None})
for kind in ('poses', 'acts'):
    base = os.path.join(a.shots, kind); items = []
    if os.path.isdir(base):
        for n in sorted(os.listdir(base)):
            fr = frames(os.path.join(base, n))
            if not fr: continue
            img, k = strip(fr); items.append({'n': n, 'img': img, 'k': k, 'clipbased': kind == 'acts' and n.split('_')[0] in ('body', 'carry', 'bend')})
    groups[kind] = items
manifest = {}
for g, items in groups.items():
    fn = f'data/{g}.json'; json.dump(items, open(os.path.join(a.out, fn), 'w'), separators=(',', ':'))
    manifest[g] = {'file': fn, 'count': len(items), 'kb': os.path.getsize(os.path.join(a.out, fn)) // 1024}
json.dump(manifest, open(os.path.join(a.out, 'data/manifest.json'), 'w'))
print(json.dumps(manifest))
