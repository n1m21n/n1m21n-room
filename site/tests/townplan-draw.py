# Draw the spiral town plan JSON (tests/townplan.mjs) top-down: land, water, roads, lots by era, facilities by group.
import sys, json, math
from PIL import Image, ImageDraw, ImageFont
P = json.load(open(sys.argv[1])); OUT = sys.argv[2]
X0, Z0, X1, Z1 = -1380, -1000, 1520, 1300; S = 0.62
W, H = int((X1 - X0) * S), int((Z1 - Z0) * S)
im = Image.new('RGB', (W, H), '#d6e6b8'); g = ImageDraw.Draw(im)
FT = lambda n: ImageFont.truetype('/System/Library/Fonts/Helvetica.ttc', n); f, fs, fb = FT(15), FT(12), FT(24)
p = lambda x, z: ((x - X0) * S, (z - Z0) * S)
L = P['land']
g.polygon([p(*q) for q in L['jungle']], fill='#86b27c')
g.rectangle([p(X0, L['beach']), p(X1, L['sea'])], fill='#efe0a8'); g.rectangle([p(X0, L['sea']), p(X1, Z1)], fill='#8fc0e0')
def line(pts, col, w): g.line([p(*q) for q in pts], fill=col, width=max(1, int(w * S)), joint='curve')
line(L['river'], '#5f9fd4', L['riverW']); line(L['canal'], '#86bde6', 6); line(L['drain'], '#5fb8c2', 8)
ERA = ['#b84a48', '#c9774c', '#c9a27a', '#8f86b4', '#9fb0a0', '#b8c4a8']
GC = {'education': '#2f9e44', 'health': '#e03131', 'safety': '#1c7ed6', 'civic': '#868e96', 'utility': '#7a5a3a', 'market': '#f59f00', 'play': '#74b816', 'culture': '#ae3ec9', 'transport': '#212529'}
def rect(o, fill, outline=None):
    c, s = math.cos(o['a']), math.sin(o['a']); w, d = o['w'] / 2, o['d'] / 2
    g.polygon([p(o['x'] + c * u - s * v, o['z'] + s * u + c * v) for u, v in [(-w, -d), (w, -d), (w, d), (-w, d)]], fill=fill, outline=outline)
RW = {'local': '#7a7486', 'spiral': '#4a4458', 'radial': '#4a4458', 'highway': '#55505f', 'cross': '#8a8494', 'lane': '#a09aa8', 'alley': '#9a8f88'}
def road(pts, col, w):
    r = w * S / 2; g.line([p(*q) for q in pts], fill=col, width=max(1, int(w * S)))
    for q in pts[::3] + [pts[-1]]: x, y = p(*q); g.ellipse([x - r, y - r, x + r, y + r], fill=col)
for R in sorted(P['roads'], key=lambda R: ['alley', 'lane', 'cross', 'local', 'highway', 'radial', 'spiral'].index(R['kind'])): road(R['pts'], RW[R['kind']], R['w'])
g.line([p(X0, L['rail']), p(X1, L['rail'])], fill='#222', width=3)
for L2 in P['lots']:
    if L2['use'] == 'site': rect(L2, None, '#8a7a5a')
    else: rect(L2, GC.get(L2.get('group')) if L2.get('group') else ERA[L2['band']], None)
for o in P['facilities']:
    for q in o.get('pieces') or [o]: rect({**q}, GC[o['group']], None)
for s in P['stops']: x, y = p(s['x'], s['z']); g.ellipse([x - 3, y - 3, x + 3, y + 3], fill='white', outline='black')
# label the big facilities
for o in P['facilities']:
    if o['area'] >= 4000 or o['name'] in ('hill shrine', 'hill water tank', 'police outpost'):
        x, y = p(o['x'], o['z']); t = o['name'] + (' (if built)' if o['maybe'] else ''); g.text((x + 4, y - 6), t, fill='black', font=fs, stroke_width=2, stroke_fill='white')
# ward numbers at each ward's people-weighted centre
acc = {}
for L2 in P['lots']:
    a = acc.setdefault(L2['ward'], [0, 0, 0]); a[0] += L2['x']; a[1] += L2['z']; a[2] += 1
for n, (sx, sz, k) in acc.items():
    if not n: continue
    x, y = p(sx / k, sz / k); g.text((x - 8, y - 12), str(n), fill='white', font=fb, stroke_width=3, stroke_fill='black')
def lab(x, y, t, font=f): tw = g.textlength(t, font=font); g.rectangle([x - 3, y - 2, x + tw + 4, y + font.size + 4], fill='white'); g.text((x, y), t, fill='black', font=font)
lab(10, 10, f"THE SPIRAL TOWN, from the code (townplan.js)  ·  {round(P['people'], -2):,.0f} people  ·  centre 1966, growing end 2026", fb)
y = 48
g.rectangle([4, 44, 200, 48 + 20 * (len(P['bands']) + len(GC) + 1) + 4], fill='white')
for col, n in zip(ERA, [b['label'] for b in P['bands']]): g.rectangle([10, y, 26, y + 14], fill=col); g.text((32, y), n, fill='black', font=f); y += 20
for k, col in GC.items(): g.rectangle([10, y, 26, y + 14], fill=col, outline='black'); g.text((32, y), k, fill='black', font=f); y += 20
g.ellipse([12, y + 2, 22, y + 12], fill='white', outline='black'); g.text((32, y), 'bus stop', fill='black', font=f)
K = P['spiral']['R_OUT'] / 430
for (x, z, t) in [(-760 * K, -700 * K, 'JUNGLE HILLS'), (-560 * K, -440 * K, 'river'), (560 * K, -470 * K, 'irrigation canal'), (600 * K, -40 * K, 'industry (downwind)'), (-200, L['sea'] + 40, 'SEA'), (-1300, L['rail'] - 40, 'railway · coast highway')]:
    lab(*p(x, z), t)
g.rectangle([W - 250, H - 30, W - 250 + 200 * S, H - 24], fill='black'); g.text((W - 190, H - 22), '200 m', fill='black', font=fs)
im.save(OUT, quality=88); print(OUT)
