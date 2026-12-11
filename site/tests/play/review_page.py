#!/usr/bin/env python3
"""Buildings review page: every facility's front as you walk up to it, then each of its rooms.
   python3 tests/play/review_page.py  -> build-cache/review/page/index.html + img/*.jpg (publish that folder)
Reads the tour's shots (build-cache/review/play/tour/*.png and tour.json). Rerun after every tour."""
import shutil, json, os, html, datetime, sys, site
sys.path.append(site.getusersitepackages())   # so it also runs under python3 -I
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
# TOUR=<folder> reads a downloaded cloud tour (jpg shots) in place of the local one (png)
SRC = os.environ.get('TOUR') or os.path.join(ROOT, 'build-cache', 'review', 'play', 'tour')
OUT = os.path.join(ROOT, 'build-cache', 'review', 'page')
os.makedirs(os.path.join(OUT, 'img'), exist_ok=True)
slug = lambda s: ''.join(c if c.isalnum() else '-' for c in s.lower()).strip('-')
import sys
TJ = os.path.join(SRC, 'tour.json')
if os.path.exists(TJ): rows = json.load(open(TJ))
else:   # a tour still running: the rows it has printed so far (python3 review_page.py <its stdout file>)
    rows = [json.loads(l) for l in open(sys.argv[1]) if l.startswith('{"name"')] if len(sys.argv) > 1 else []
# keep rows from earlier runs for buildings this run did not visit (a partial tour updates only what it saw)
keep = os.path.join(OUT, 'rows.json')
old = {r['name']: r for r in json.load(open(keep))} if os.path.exists(keep) else {}
for r in rows: old[r['name']] = r
rows = sorted(old.values(), key=lambda r: r['name'])
json.dump(rows, open(keep, 'w'), indent=1)

def png(name):
    for ext in ('.png', '.jpg'):
        f = os.path.join(SRC, name + ext)
        if os.path.exists(f): return f
    return None
TW, TH = 960, 540
def strip(sl, files):
    """the building's shots stacked into one jpg; returns its path"""
    dst = os.path.join(OUT, 'img', sl + '.jpg')
    im = Image.new('RGB', (TW, TH * len(files)))
    for i, f in enumerate(files):
        t = Image.open(f).convert('RGB'); t = t.resize((TW, TH)); im.paste(t, (0, i * TH))
    im.save(dst, quality=74, optimize=True); return 'img/' + sl + '.jpg'

BEFORE = os.path.join(ROOT, 'build-cache', 'review', 'before-interiors')
def before(sl):
    """the same building before the last pass: its old strip, shown below, smaller and dimmed"""
    f = os.path.join(BEFORE, sl + '.jpg')
    if not os.path.exists(f): return ''
    os.makedirs(os.path.join(OUT, 'img', 'before'), exist_ok=True)
    dst = os.path.join(OUT, 'img', 'before', sl + '.jpg')
    if not os.path.exists(dst): shutil.copy(f, dst)
    n = Image.open(f).height // TH; src = 'img/before/' + sl + '.jpg'
    pos = lambda i: f'0 {i / (n - 1) * 100:.4f}%' if n > 1 else '0 0'
    figs = ''.join(f'<figure><button class="sh" aria-label="Open before shot {i + 1}" style="background-image:url({src});background-size:100% {n * 100}%;background-position:{pos(i)}"></button></figure>' for i in range(n))
    return f'<details class="bef"><summary>Before ({n} shots)</summary><div class="grid">{figs}</div></details>'

secs, nav = [], []
n_shots = n_walk = 0
for r in rows:
    s = slug(r['name'])
    front = png(s + '-a-front') or png(s + '-a-outside')
    shots = [(front, 'front, walking up')] if front else []
    if png(s + '-a-street'): shots.insert(0, (png(s + '-a-street'), 'from across the street'))
    if r.get('rooms'):
        for nm in r['rooms']:
            f = png(nm)
            if f: shots.append((f, nm.split('-c', 1)[-1][3:].replace('_', ' ')))
    elif r.get('inside'):
        f = png(s + '-b-inside')
        if f: shots.append((f, 'inside, at the door'))
    src = strip(s, [f for f, _ in shots]) if shots else None
    N = len(shots)
    n_shots += len(shots); n_walk += bool(r.get('walkIn'))
    state = 'walk-in' if r.get('inside') else ('walk-in, did not build' if r.get('walkIn') else 'no interior')
    pos = lambda i: f'0 {i / (N - 1) * 100:.4f}%' if N > 1 else '0 0'
    figs = ''.join(f'<figure><button class="sh" data-src="{src}" data-n="{N}" data-i="{i}" aria-label="Open {html.escape(cap)}" style="background-image:url({src});background-size:100% {N * 100}%;background-position:{pos(i)}"></button>'
                   f'<figcaption><span>{html.escape(cap)}</span><select data-k="{s}#{i}" aria-label="Score {html.escape(cap)}"><option value="">score</option>'
                   + ''.join(f'<option>{v}</option>' for v in ('0', '1', '2', '3')) + '</select></figcaption></figure>' for i, (_, cap) in enumerate(shots))
    secs.append(f'<section id="{s}"><header><h2>{html.escape(r["name"])}</h2><p>{state} · {len(shots)} shots'
                + (f' · {r["people"]} people inside' if r.get('people') is not None else '') + '</p></header>'
                + (f'<div class="grid">{figs}</div>' if figs else '<p class="none">No shots yet.</p>') + before(s) + '</section>')
    nav.append(f'<a href="#{s}">{html.escape(r["name"])}</a>')

stamp = datetime.datetime.now().strftime('%-d %b %Y, %H:%M')
page = f'''<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Buildings review</title>
<meta name="claude:search" content="A review board of game screenshots: for each building in the town, the front as you walk up to it and every room inside. Click a shot to see it large and give each a score from 0 to 3. Dark contact-sheet layout like a film editor's light table.">
<style>
/* VOICE plain, a working review board
   IDEA a light table of contact prints, one strip per building
   PICTURE the shots themselves, large, nothing drawn around them
   COLOUR near-black table, white prints, one amber mark for scores
   TYPE Inter Tight titles, Inter body; LAYOUT sticky index row, strips of prints */
:root{{color-scheme:dark;--bg:#111214;--ink:#ECEDEF;--dim:#9A9DA3;--card:#1B1D21;--acc:#F2B705}}
*{{box-sizing:border-box;min-width:0}}
body{{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 Inter,system-ui,sans-serif;overflow-x:clip}}
.top{{padding:28px max(4vw,16px) 12px}}h1{{font:800 clamp(30px,4vw,44px)/1.05 "Inter Tight",Inter,sans-serif;margin:0 0 8px}}
.top p{{margin:0;color:var(--dim)}}
.scroll{{display:flex;gap:6px;overflow-x:auto;padding:10px max(4vw,16px);background:var(--bg);border-bottom:1px solid #26282d}}
@media(min-width:900px){{.scroll{{position:sticky;top:0;z-index:2}}}}
.scroll a{{flex:none;color:var(--ink);text-decoration:none;font-size:13px;padding:8px 10px;border-radius:6px;background:var(--card)}}
.scroll a:focus-visible,.sh:focus-visible,select:focus-visible{{outline:2px solid var(--acc);outline-offset:2px}}
section{{padding:24px max(4vw,16px);border-bottom:1px solid #26282d}}
header{{display:flex;flex-wrap:wrap;gap:4px 16px;align-items:baseline;margin-bottom:12px}}
h2{{font:700 24px/1.1 "Inter Tight",Inter,sans-serif;margin:0}}header p{{margin:0;color:var(--dim);font-size:14px}}
.grid{{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr));gap:12px}}
.grid figure:first-child{{grid-column:1/-1;max-width:960px}}
figure{{margin:0;background:var(--card);border-radius:8px;overflow:hidden}}
.bef{{margin-top:14px;opacity:.75}}.bef summary{{cursor:pointer;font-size:13px;margin-bottom:8px}}.sh{{display:block;width:100%;aspect-ratio:16/9;padding:0;border:0;background-color:#000;background-repeat:no-repeat;cursor:zoom-in}}
figcaption{{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 10px;font-size:14px}}
select{{font:inherit;font-size:16px;background:#26282d;color:var(--ink);border:0;border-radius:6px;padding:6px 8px;min-height:44px}}
select.set{{color:#111;background:var(--acc)}}.none{{color:var(--dim)}}
dialog{{border:0;padding:0;background:#000;max-width:96vw;max-height:94vh}}dialog::backdrop{{background:rgba(0,0,0,.85)}}
#lbi{{width:min(96vw,167vh);aspect-ratio:16/9;background-repeat:no-repeat;cursor:zoom-out}}
</style><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600&family=Inter+Tight:wght@700;800&display=swap"></head><body>
<div class="top"><h1>Buildings review</h1><p>{len(rows)} building types · {n_walk} walk-ins · {n_shots} shots · tour of {stamp}. Front as you walk up, then each ground-floor room. Scores stay in this browser.</p></div>
<nav class="scroll">{''.join(nav)}</nav>
{''.join(secs)}
<dialog id="lb" aria-label="Shot"><div id="lbi" role="img"></div></dialog>
<script>{{
const lb=document.getElementById('lb'),li=document.getElementById('lbi');
document.addEventListener('click',e=>{{const b=e.target.closest('.sh');if(b){{li.style.cssText=b.getAttribute('style');lb.showModal();}}else if(e.target===lb||e.target===li)lb.close();}});
let S={{}};try{{S=JSON.parse(localStorage.getItem('bscore')||'{{}}')}}catch(e){{}}
for(const s of document.querySelectorAll('select[data-k]')){{const v=S[s.dataset.k];if(v){{s.value=v;s.classList.add('set')}}
s.addEventListener('change',()=>{{S[s.dataset.k]=s.value;s.classList.toggle('set',!!s.value);try{{localStorage.setItem('bscore',JSON.stringify(S))}}catch(e){{}}}});}}
}}</script></body></html>'''
open(os.path.join(OUT, 'index.html'), 'w').write(page)
print(OUT, len(rows), 'buildings', n_shots, 'shots')
